export interface ShareTarget {
  kind: 'user' | 'repo';
  /** `username` or `owner/repo` */
  name: string;
  /** Page path in the app */
  path: string;
  /** Query string understood by /api/share */
  query: string;
}

const USERNAME = /^[A-Za-z0-9-]{1,39}$/;
const REPO = /^[A-Za-z0-9-]{1,39}\/(?!\.{1,2}$)[A-Za-z0-9_.-]{1,100}$/;

export function parseShareTarget(user?: string | null, repo?: string | null): ShareTarget | null {
  if (user && USERNAME.test(user)) return { kind: 'user', name: user, path: `/u/${user}`, query: `u=${user}` };
  if (repo && REPO.test(repo)) return { kind: 'repo', name: repo, path: `/r/${repo}`, query: `r=${repo}` };
  return null;
}

/** Reads `/u/username` and `/r/owner/repo`; returns null for any other path. */
export function parseSharePath(pathname: string): ShareTarget | null {
  const match = pathname.match(/^\/(u|r)\/(.+?)\/?$/);
  if (!match) return null;
  return match[1] === 'u' ? parseShareTarget(match[2]) : parseShareTarget(null, match[2]);
}
