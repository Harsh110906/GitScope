import { Project, ProfileEvaluation } from '../types';
import { expandSearchIntent } from './aiIntelligence.js';
import { scoreProfile, scoreRepository } from './listingScoring.js';
import { expandRepoShorthand } from './githubUrlParser.js';

const GITHUB_API_BASE = 'https://api.github.com';

/** Raised when GitHub could not answer, as opposed to answering with no results. */
export class GithubApiError extends Error {
  constructor(public status: number) {
    super(status === 403 || status === 429
      ? 'GitHub is rate limiting requests right now. Please try again in a few minutes.'
      : 'Could not load data from GitHub. Please try again.');
  }
}

type GithubTransport = (path: string, params: Record<string, string>) => Promise<Response>;
let serverTransport: GithubTransport | null = null;

/** Lets server code, which has no /api/github to call, supply its own GitHub access. */
export function setGithubTransport(transport: GithubTransport): void {
  serverTransport = transport;
}

/**
 * Calls GitHub through our /api/github proxy, which holds the token server-side.
 * Falls back to a direct unauthenticated call (60 req/hr per visitor) when the
 * proxy is missing (e.g. `vite dev`), failing, or rate limited.
 */
export async function githubFetch(path: string, params: Record<string, string> = {}): Promise<Response> {
  if (serverTransport) return serverTransport(path, params);
  try {
    const res = await fetch(`/api/github?${new URLSearchParams({ path, ...params })}`);
    // Without the function, the SPA rewrite answers with index.html, not JSON.
    const isJson = res.headers.get('content-type')?.includes('application/json');
    if (isJson && (res.ok || res.status === 404 || res.status === 422)) return res;
  } catch {
    // Proxy unreachable: use the direct call below.
  }
  const query = new URLSearchParams(params).toString();
  return fetch(`${GITHUB_API_BASE}${path}${query ? `?${query}` : ''}`, {
    headers: { 'Accept': 'application/vnd.github+json' }
  });
}

/**
 * Parses GitHub URL (e.g. https://github.com/facebook/react) into owner & repo name
 */
export function parseGithubUrl(urlOrQuery: string): { owner: string; repo: string } | null {
  try {
    const trimmed = expandRepoShorthand(urlOrQuery.trim());
    if (trimmed.includes('github.com')) {
      const urlObj = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      const parts = urlObj.pathname.split('/').filter(Boolean);
      if (parts.length >= 2) {
        return { owner: parts[0], repo: parts[1].replace(/\.git$/, '') };
      }
    }
  } catch (err) {
    // Not a valid URL
  }
  return null;
}

/**
 * Searches real GitHub API or fetches trending repos
 */
export async function searchGithubProjects(query: string, domainFilter = 'All Domains'): Promise<Project[]> {
  const parsedRepo = parseGithubUrl(query);
  
  if (parsedRepo) {
    const singleRepo = await fetchGithubRepoDetails(parsedRepo.owner, parsedRepo.repo);
    if (singleRepo) return [singleRepo];
  }

  try {
    let searchQuery = 'stars:>5000';
    const trimmedQuery = query.trim();

    // Default to top starred repositories if no query is provided
    if (trimmedQuery && trimmedQuery !== 'All Domains') {
      const intentKeywords = expandSearchIntent(trimmedQuery);
      searchQuery = intentKeywords.slice(0, 3).join(' OR ');
    }
    
    const response = await githubFetch('/search/repositories', {
      q: searchQuery, sort: 'stars', order: 'desc', per_page: '12'
    });

    if (response.ok) {
      const data = await response.json();
      if (data.items && data.items.length > 0) {
        const processedProjects: Project[] = data.items.map(scoreRepository);

        if (domainFilter !== 'All Domains') {
          return processedProjects.filter(p => p.domain === domainFilter);
        }
        return processedProjects;
      }
    } else {
      throw new GithubApiError(response.status);
    }
  } catch (error) {
    console.error('Failed to search GitHub API:', error);
    throw error instanceof GithubApiError ? error : new GithubApiError(0);
  }

  return [];
}

/**
 * Fetches single repository from GitHub REST API and scores it
 */
export async function fetchGithubRepoDetails(owner: string, repo: string): Promise<Project | null> {
  try {
    const response = await githubFetch(`/repos/${owner}/${repo}`);
    if (response.ok) {
      return scoreRepository(await response.json());
    }
  } catch (error) {
    console.error('Failed to fetch repository from GitHub API', error);
  }
  return null;
}

/**
 * Fetches real user profile data and user's public repositories from GitHub REST API
 */
export async function fetchGithubUserProfile(username: string): Promise<ProfileEvaluation | null> {
  if (!username || !username.trim()) return null;

  try {
    let cleanUsername = username.trim().replace(/^@/, '');
    try {
      if (cleanUsername.includes('github.com')) {
        const url = new URL(cleanUsername.startsWith('http') ? cleanUsername : `https://${cleanUsername}`);
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length > 0) {
          cleanUsername = parts[0];
        }
      }
    } catch (e) {
      // Ignore
    }
    
    // Fetch User Info
    const userRes = await githubFetch(`/users/${encodeURIComponent(cleanUsername)}`);
    if (!userRes.ok) {
      return null;
    }
    const user = await userRes.json();
    
    const reposRes = await githubFetch(`/users/${encodeURIComponent(cleanUsername)}/repos`, { per_page: '100', sort: 'pushed' });
    if (!reposRes.ok) throw new GithubApiError(reposRes.status);
    return scoreProfile(user, await reposRes.json());
  } catch (err) {
    console.error('Failed to fetch GitHub user profile:', err);
    return null;
  }
}
