import { Project, ProfileEvaluation } from '../types';
import { evaluateProject, expandSearchIntent } from './aiIntelligence';
import { expandRepoShorthand } from './githubUrlParser';

const GITHUB_API_BASE = 'https://api.github.com';

/** Raised when GitHub could not answer, as opposed to answering with no results. */
export class GithubApiError extends Error {
  constructor(public status: number) {
    super(status === 403 || status === 429
      ? 'GitHub is rate limiting requests right now. Please try again in a few minutes.'
      : 'Could not load data from GitHub. Please try again.');
  }
}

/**
 * Calls GitHub through our /api/github proxy, which holds the token server-side.
 * Falls back to a direct unauthenticated call (60 req/hr per visitor) when the
 * proxy is missing (e.g. `vite dev`), failing, or rate limited.
 */
export async function githubFetch(path: string, params: Record<string, string> = {}): Promise<Response> {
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
        const processedProjects: Project[] = data.items.map((item: any) => {
          return evaluateProject({
            id: `gh-${item.id}`,
            name: item.name,
            repoUrl: item.html_url,
            owner: {
              login: item.owner.login,
              avatarUrl: item.owner.avatar_url,
              type: item.owner.type
            },
            description: item.description || 'Public GitHub repository analyzed by GitScope.',
            primaryLanguage: item.language || 'TypeScript',
            stars: item.stargazers_count,
            forks: item.forks_count,
            openIssues: item.open_issues_count,
            updatedAt: item.updated_at,
            createdAt: item.created_at,
            topics: item.topics && item.topics.length > 0 
              ? item.topics 
              : [item.language?.toLowerCase() || 'github'],
          }, query);
        });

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
 * Fetches single repository from GitHub REST API and runs AI evaluation
 */
export async function fetchGithubRepoDetails(owner: string, repo: string): Promise<Project | null> {
  try {
    const response = await githubFetch(`/repos/${owner}/${repo}`);
    if (response.ok) {
      const item = await response.json();
      return evaluateProject({
        id: `gh-${item.id}`,
        name: item.name,
        repoUrl: item.html_url,
        owner: {
          login: item.owner.login,
          avatarUrl: item.owner.avatar_url,
          type: item.owner.type
        },
        description: item.description || 'Public GitHub repository analyzed by GitScope.',
        primaryLanguage: item.language || 'TypeScript',
        stars: item.stargazers_count,
        forks: item.forks_count,
        openIssues: item.open_issues_count,
        updatedAt: item.updated_at,
        createdAt: item.created_at,
        topics: item.topics || [],
      }, item.name);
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
    
    // Fetch User Repos (up to 100)
    let totalStars = 0;
    const languageCounts: Record<string, number> = {};
    const topicCounts: Record<string, number> = {};

    const reposRes = await githubFetch(`/users/${encodeURIComponent(cleanUsername)}/repos`, { per_page: '100', sort: 'updated' });
    if (reposRes.ok) {
      const repos = await reposRes.json();
      if (Array.isArray(repos)) {
        repos.forEach((r: any) => {
          totalStars += (r.stargazers_count || 0);
          if (r.language) {
            languageCounts[r.language] = (languageCounts[r.language] || 0) + 1;
          }
          if (r.topics && Array.isArray(r.topics)) {
            r.topics.forEach((t: string) => {
              topicCounts[t] = (topicCounts[t] || 0) + 1;
            });
          }
        });
      }
    }

    // Process Languages Percentage
    const totalLangCount = Object.values(languageCounts).reduce((a, b) => a + b, 0);
    const topLanguages = Object.entries(languageCounts)
      .map(([name, count]) => ({
        name,
        percentage: totalLangCount > 0 ? Math.round((count / totalLangCount) * 100) : 0
      }))
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 5);

    // Process Top Topics
    const topTopics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(entry => entry[0]);

    // Calculate Account Age
    const createdYear = new Date(user.created_at).getFullYear();
    const currentYear = new Date().getFullYear();
    const ageYears = Math.max(1, currentYear - createdYear);

    // Calculate Overall Score based on real metrics (Refined Algorithm)
    // We boost the base score to ensure active but "average" profiles land around 55-65.
    const repoScore = Math.min(35, user.public_repos * 1.5);
    const starScore = Math.min(30, totalStars * 1.5 + user.followers * 0.8);
    const ageScore = Math.min(10, ageYears * 2);
    const activityScore = Math.min(15, (user.public_repos * 0.5 + ageYears) * 1.2);
    
    // Average profiles usually get around 45 base + repoScore + starScore + ...
    // Setting base to 40, so an average person with ~10 repos and ~5 stars might get 40 + 15 + 7 + 5 + 6 = 73? That's too high.
    // Let's make base 30.
    const overallScore = Math.min(99, Math.max(30, Math.round(30 + repoScore + starScore + ageScore + activityScore)));

    let devLevel: ProfileEvaluation['developerLevel'] = 'Intermediate Developer';
    if (overallScore >= 92) devLevel = 'Elite Thought Leader';
    else if (overallScore >= 80) devLevel = 'Senior Architect';
    else if (overallScore >= 65) devLevel = 'Advanced Engineer';
    else if (overallScore < 50) devLevel = 'Junior Builder';

    // Estimate total commits & active days based on repos and age
    const estimatedTotalCommits = Math.round((user.public_repos * 15) + (ageYears * 120));
    const estimatedActiveDays = Math.round(ageYears * 65 + user.public_repos * 5);

    // Real key strengths & gaps based on data
    const keyStrengths: string[] = [
      `Active public GitHub profile with ${user.public_repos} public repositories`,
      `Accumulated ${totalStars.toLocaleString()} stars across public projects`,
      `Consistent developer history over ${ageYears} years on GitHub`,
      `Estimated ${estimatedTotalCommits.toLocaleString()} commits reflecting steady contributions`
    ];

    const portfolioGaps: string[] = [];
    if (user.public_repos < 5) {
      portfolioGaps.push('Low total repository count — publish more projects to demonstrate domain breadth.');
    }
    if (topLanguages.length < 2) {
      portfolioGaps.push('Limited language diversity — consider exploring multi-language stacks (e.g. Go, Rust, TypeScript).');
    }
    if (totalStars < 10) {
      portfolioGaps.push('Low overall star signals — focus on high UX polish, documentation, and live demo links to drive engagement.');
    }
    if (portfolioGaps.length === 0) {
      portfolioGaps.push('Opportunity to build specialized AI tools or Zero-Knowledge security microservices to reach Top 1% rank.');
    }

    const recommendedActions: ProfileEvaluation['recommendedActions'] = [
      {
        title: 'Build a Specialized Developer Tool / CLI',
        description: `Ship a focused open-source CLI or GitHub Action in ${topLanguages[0]?.name || 'TypeScript'} with automated testing and documentation.`,
        priority: 'High',
        suggestedDomain: 'Developer Tools & Infra'
      },
      {
        title: 'Deploy an Interactive Full-Stack Project',
        description: 'Host a production web application with live demo badges and Web Vitals benchmarks on Vercel or Render.',
        priority: 'High',
        suggestedDomain: 'SaaS & Web Apps'
      }
    ];

    return {
      username: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatar_url,
      bio: user.bio || 'GitHub Developer.',
      followers: user.followers,
      following: user.following,
      publicRepos: user.public_repos,
      totalStars,
      accountAgeYears: ageYears,
      
      estimatedTotalCommits,
      estimatedActiveDays,
      topTopics,
      
      starRating: Number((overallScore / 10).toFixed(1)), // Scale out of 10
      overallScore,
      developerLevel: devLevel,
      globalPercentile: Math.min(99, Math.round(overallScore * 0.95)),
      
      qualitySignals: {
        repoCompletenessScore: Math.min(98, overallScore + 4),
        techDiversityScore: Math.min(95, topLanguages.length * 20),
        contributionConsistencyScore: Math.min(99, overallScore + 6),
        documentationScore: Math.min(90, overallScore - 2),
        portfolioImpactScore: overallScore
      },
      
      topLanguages: topLanguages.length > 0 ? topLanguages : [{ name: 'TypeScript', percentage: 100 }],
      keyStrengths,
      portfolioGaps,
      recommendedActions
    };
  } catch (err) {
    console.error('Failed to fetch GitHub user profile:', err);
    return null;
  }
}
