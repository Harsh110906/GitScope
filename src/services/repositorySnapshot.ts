import { githubFetch, GithubApiError } from './githubService.js';
import { RawRepoEvidence } from './deterministicScoringEngine.js';

export interface StarterIssue {
  number: number;
  title: string;
  url: string;
  comments: number;
}

/** Everything a report is built from. Each value is read from GitHub, never assumed. */
export interface RepositorySnapshot {
  evidence: RawRepoEvidence;
  repoUrl: string;
  ownerAvatarUrl: string;
  homepage?: string;
  defaultBranch: string;
  commitSha: string;
  watchers: number;
  languages: Record<string, number>;
  starterIssues: StarterIssue[];
  codeFileCount: number;
  limitations: string[];
}

const TEST_FILE = /(^|\/)(__tests__|tests?|specs?)\/.*\.\w+$|[._-](test|spec)s?\.\w+$|(^|\/)test_[^/]+\.py$|(Test|Tests|Spec)\.(java|kt|cs|scala|swift|php)$/;
const CODE_FILE = /\.(jsx?|tsx?|mjs|cjs|vue|svelte|py|go|rs|java|kt|scala|cs|fs|c|h|cc|cpp|cxx|hpp|m|mm|swift|rb|php|ex|exs|erl|hs|ml|clj|lua|r|jl|dart|zig|nim|pl|sh|sol)$/i;
const VENDORED = /(^|\/)(node_modules|vendor|third_party|dist|build)\//;
const CI_FILE = /^(\.github\/workflows\/[^/]+\.ya?ml|\.circleci\/config\.yml|\.gitlab-ci\.yml|\.travis\.yml|azure-pipelines\.yml|Jenkinsfile|\.buildkite\/[^/]+\.ya?ml)$/;
const LOCKFILE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Pipfile\.lock|pdm\.lock|go\.sum|Gemfile\.lock|composer\.lock|mix\.lock|pubspec\.lock|packages\.lock\.json|gradle\.lockfile)$/;
const MANIFEST = /(^|\/)(package\.json|Cargo\.toml|pyproject\.toml|requirements[^/]*\.txt|Pipfile|setup\.py|go\.mod|Gemfile|composer\.json|mix\.exs|pubspec\.yaml|pom\.xml|build\.gradle(\.kts)?|[^/]+\.csproj)$/;

/** Matches a community file in the places GitHub recognises: root, .github/ or docs/. */
const communityFile = (name: string) => new RegExp(`^(\\.github/|docs/)?${name}(\\.[a-z]+)?$`, 'i');

/** Runs an optional request: 404 means "none", any other failure is reported as a limitation. */
async function optional<T>(request: Promise<Response>, empty: T, failNote: string, notes: string[]): Promise<T | any> {
  try {
    const res = await request;
    if (res.ok) return await res.json();
    if (res.status !== 404 && res.status !== 409) notes.push(failNote);
  } catch {
    notes.push(failNote);
  }
  return empty;
}

function decodeBase64Utf8(content: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, '')), c => c.charCodeAt(0)));
}

const blobPaths = (tree: any[]): string[] => tree.filter(t => t.type === 'blob').map(t => t.path);

/** Reads a public repository. Returns null if it does not exist; throws GithubApiError on failure. */
export async function fetchRepositorySnapshot(owner: string, repo: string): Promise<RepositorySnapshot | null> {
  const repoRes = await githubFetch(`/repos/${owner}/${repo}`);
  if (repoRes.status === 404) return null;
  if (!repoRes.ok) throw new GithubApiError(repoRes.status);
  const info = await repoRes.json();

  const base = `/repos/${info.full_name}`;
  const limitations: string[] = [];

  const [treeRes, readme, languages, commits, community, issues] = await Promise.all([
    githubFetch(`${base}/git/trees/HEAD`, { recursive: '1' }),
    optional(githubFetch(`${base}/readme`), null, 'README contents could not be read, so its install and usage sections were not checked.', limitations),
    optional(githubFetch(`${base}/languages`), {}, 'The language breakdown could not be read.', limitations),
    optional(githubFetch(`${base}/commits`, { per_page: '1' }), [], 'The latest commit could not be read; the last push date was used instead.', limitations),
    optional(githubFetch(`${base}/community/profile`), null, 'Organization-wide community files could not be checked.', limitations),
    optional(githubFetch(`${base}/issues`, { labels: 'good first issue', state: 'open', per_page: '10' }), [], 'Starter issues could not be read.', limitations),
  ]);

  // An empty repository answers 404/409; anything else means we cannot score it honestly.
  if (!treeRes.ok && treeRes.status !== 404 && treeRes.status !== 409) throw new GithubApiError(treeRes.status);
  const treeData = treeRes.ok ? await treeRes.json() : { tree: [], truncated: false };
  let filePaths = blobPaths(treeData.tree);
  const treeTruncated = Boolean(treeData.truncated);
  if (treeTruncated) {
    // Root files can fall outside a truncated listing, so read them separately.
    const root = await optional(githubFetch(`${base}/git/trees/HEAD`), { tree: [] }, 'Root files could not be read separately.', limitations);
    filePaths = Array.from(new Set([...blobPaths(root.tree), ...filePaths]));
    limitations.push(`This repository is too large to list completely. ${filePaths.length.toLocaleString()} files were checked, so counts are minimums.`);
  }

  const ownFiles = filePaths.filter(p => !VENDORED.test(p));
  const has = (name: string) => filePaths.some(p => communityFile(name).test(p));
  const inherited = community?.files || {};
  const latest = Array.isArray(commits) ? commits[0] : undefined;
  const licenseId = info.license?.spdx_id;

  let readmeContent: string | undefined;
  if (readme?.content) {
    try { readmeContent = decodeBase64Utf8(readme.content); } catch { /* left undefined: not checked */ }
  }

  limitations.push(
    'Checks use file names, the README and GitHub metadata. Source code is not read or executed.',
    'Open issue counts from GitHub include open pull requests.'
  );

  return {
    evidence: {
      metadata: {
        name: info.name,
        owner: info.owner.login,
        description: info.description || '',
        stars: info.stargazers_count,
        forks: info.forks_count,
        openIssues: info.open_issues_count,
        updatedAt: latest?.commit?.committer?.date || info.pushed_at,
        createdAt: info.created_at,
        primaryLanguage: info.language || '',
        license: licenseId === 'NOASSERTION' ? 'Custom license' : licenseId || (has('(LICENSE|LICENCE|COPYING)') ? 'Custom license' : ''),
        topics: info.topics || [],
        isArchived: info.archived,
        hasReadme: Boolean(readme) || has('README'),
        hasContributing: has('CONTRIBUTING') || Boolean(inherited.contributing),
        hasCodeOfConduct: has('CODE[_-]OF[_-]CONDUCT') || Boolean(inherited.code_of_conduct),
        hasSecurityPolicy: has('SECURITY'),
      },
      filePaths,
      readmeContent,
      workflows: filePaths.filter(p => CI_FILE.test(p)),
      testFiles: ownFiles.filter(p => TEST_FILE.test(p) && CODE_FILE.test(p)),
      lockfiles: ownFiles.filter(p => LOCKFILE.test(p)),
      manifests: ownFiles.filter(p => MANIFEST.test(p)),
      codeFiles: ownFiles.filter(p => CODE_FILE.test(p)),
      isPartial: treeTruncated,
    },
    repoUrl: info.html_url,
    ownerAvatarUrl: info.owner.avatar_url,
    homepage: info.homepage || undefined,
    defaultBranch: info.default_branch,
    commitSha: latest?.sha || '',
    watchers: info.subscribers_count ?? 0,
    languages: languages || {},
    starterIssues: (Array.isArray(issues) ? issues : [])
      .filter((i: any) => !i.pull_request)
      .slice(0, 4)
      .map((i: any) => ({ number: i.number, title: i.title, url: i.html_url, comments: i.comments })),
    codeFileCount: ownFiles.filter(p => CODE_FILE.test(p)).length,
    limitations,
  };
}
