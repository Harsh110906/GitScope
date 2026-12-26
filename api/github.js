// Server-side proxy for the few public GitHub endpoints the app reads.
// Keeps GITHUB_TOKEN out of the browser bundle.
import { fetchFromGithub } from './_upstream.js';

const NAME = '[A-Za-z0-9_.-]+';
const ALLOWED_PATHS = [
  /^\/search\/repositories$/,
  new RegExp(`^/repos/${NAME}/${NAME}(/(readme|languages|commits|issues|community/profile|git/trees/HEAD))?$`),
  new RegExp(`^/users/${NAME}$`),
  new RegExp(`^/users/${NAME}/repos$`),
];
const ALLOWED_PARAMS = ['q', 'sort', 'order', 'per_page', 'recursive', 'labels', 'state'];
const MAX_TREE_ENTRIES = 30000;

// Raw file trees can exceed Vercel's response size limit, so keep only what the app reads.
function trimTree(body) {
  const { tree, truncated } = JSON.parse(body);
  return JSON.stringify({
    tree: tree.slice(0, MAX_TREE_ENTRIES).map(({ path, type }) => ({ path, type })),
    truncated: truncated || tree.length > MAX_TREE_ENTRIES,
  });
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const fail = (status, message) => {
    res.statusCode = status;
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ message }));
  };

  if (req.method !== 'GET') return fail(405, 'Method not allowed');

  const incoming = new URL(req.url, 'http://localhost').searchParams;
  const path = incoming.get('path') || '';
  if (path.split('/').some((p) => p === '.' || p === '..') || !ALLOWED_PATHS.some((re) => re.test(path))) {
    return fail(400, 'Unsupported GitHub path');
  }

  const params = {};
  for (const key of ALLOWED_PARAMS) {
    if (incoming.has(key)) params[key] = incoming.get(key);
  }

  try {
    const upstream = await fetchFromGithub(path, params);
    let body = await upstream.text();
    if (upstream.ok && path.endsWith('/git/trees/HEAD')) body = trimTree(body);
    res.statusCode = upstream.status;
    res.setHeader('Cache-Control', upstream.ok ? 'public, s-maxage=300, stale-while-revalidate=600' : 'no-store');
    res.end(body);
  } catch (error) {
    console.error('GitHub proxy request failed:', error);
    fail(502, 'Could not reach GitHub');
  }
}
