// Shared server-side access to the GitHub API. Files starting with "_" are not deployed as endpoints.
const GITHUB_API_BASE = 'https://api.github.com';

function callGithub(url, token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'gitscope' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { headers, signal: AbortSignal.timeout(15000) });
}

/** Calls GitHub with GITHUB_TOKEN, retrying without it if GitHub rejects the token. */
export async function fetchFromGithub(path, params = {}) {
  const url = new URL(GITHUB_API_BASE + path);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const res = await callGithub(url, token);
  if (res.status !== 401 || !token) return res;
  console.error('GITHUB_TOKEN was rejected by GitHub (expired or revoked). Retrying without it.');
  return callGithub(url, '');
}
