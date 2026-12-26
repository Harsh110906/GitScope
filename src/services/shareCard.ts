import { githubFetch, GithubApiError } from './githubService.js';
import { computeDeterministicReport } from './deterministicScoringEngine.js';
import { scoreProfile } from './listingScoring.js';
import { fetchRepositorySnapshot } from './repositorySnapshot.js';
import { parseShareTarget, ShareTarget } from './shareLinks.js';

export { parseShareTarget };

export interface ShareCard {
  kind: ShareTarget['kind'];
  name: string;
  score: number;
  axes: { label: string; value: number }[];
  avatar: string | null;
}

const REPO_AXES = [
  ['documentation', 'Documentation'],
  ['codeOrganization', 'Organization'],
  ['maintenance', 'Maintenance'],
  ['testingCicd', 'Tests and CI'],
  ['security', 'Security'],
  ['contribution', 'Contributing'],
] as const;

/** Inlines an avatar so the image renderer needs no network access. Optional: null on any problem. */
async function inlineAvatar(url: string): Promise<string | null> {
  try {
    const src = new URL(url);
    if (src.hostname !== 'avatars.githubusercontent.com') return null;
    src.searchParams.set('s', '176');
    const res = await fetch(src, { signal: AbortSignal.timeout(4000) });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !/^image\/(png|jpeg)$/.test(type)) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    let binary = '';
    bytes.forEach(b => { binary += String.fromCharCode(b); });
    return `data:${type};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

/** Scores a shared result exactly as the app does. Null if it does not exist; throws if GitHub fails. */
export async function loadShareCard(target: ShareTarget): Promise<ShareCard | null> {
  if (target.kind === 'user') {
    const [userRes, reposRes] = await Promise.all([
      githubFetch(`/users/${target.name}`),
      githubFetch(`/users/${target.name}/repos`, { per_page: '100', sort: 'pushed' }),
    ]);
    if (userRes.status === 404) return null;
    if (!userRes.ok || !reposRes.ok) throw new GithubApiError(userRes.ok ? reposRes.status : userRes.status);
    const profile = scoreProfile(await userRes.json(), await reposRes.json());
    return {
      kind: 'user',
      name: `@${profile.username}`,
      score: profile.overallScore,
      axes: profile.scoreBreakdown.map(({ label, value }) => ({ label, value })),
      avatar: await inlineAvatar(profile.avatarUrl),
    };
  }

  const [owner, repo] = target.name.split('/');
  const snapshot = await fetchRepositorySnapshot(owner, repo);
  if (!snapshot) return null;
  const report = computeDeterministicReport(snapshot.evidence);
  const c = report.categories;
  const percent = ({ score, maxScore }: { score: number; maxScore: number }) => Math.round((score / maxScore) * 100);
  return {
    kind: 'repo',
    name: `${snapshot.evidence.metadata.owner}/${snapshot.evidence.metadata.name}`,
    score: report.overallScore,
    axes: REPO_AXES.map(([key, label]) => ({ label, value: percent(c[key]) })),
    avatar: await inlineAvatar(snapshot.ownerAvatarUrl),
  };
}
