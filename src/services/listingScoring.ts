import { ActivityStatus, DomainCategory, ProfileEvaluation, Project, ScoreAxis } from '../types';
import { classifyDomain } from './aiIntelligence.js';

/**
 * Scores built only from fields GitHub returns in repository listings.
 * They cannot see files, tests or CI: the full repository report covers those.
 */

const DAY_MS = 86_400_000;

const daysSince = (date: string | null | undefined): number =>
  date ? Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / DAY_MS)) : Infinity;

const formatDays = (days: number): string =>
  days === 0 ? 'today' : days < 60 ? `${days} day${days === 1 ? '' : 's'} ago`
    : days < 730 ? `${Math.floor(days / 30)} months ago` : `${Math.floor(days / 365)} years ago`;

function recencyScore(days: number): number {
  if (days <= 30) return 100;
  if (days <= 90) return 80;
  if (days <= 180) return 60;
  if (days <= 365) return 40;
  if (days <= 730) return 20;
  return 0;
}

/** Log scale: 10 → 21, 1,000 → 60, 100,000 or more → 100. */
const reachScore = (count: number): number => Math.min(100, Math.round(Math.log10(1 + count) * 20));

const weightedTotal = (axes: ScoreAxis[]): number =>
  Math.round(axes.reduce((sum, a) => sum + a.value * a.weight, 0) / axes.reduce((sum, a) => sum + a.weight, 0));

function activityStatus(archived: boolean, days: number): ActivityStatus {
  if (archived) return 'Archived';
  if (days <= 90) return 'Active';
  return days <= 365 ? 'Quiet' : 'Inactive';
}

/** Turns a repository object from GitHub's REST API into a scored project. */
export function scoreRepository(item: any): Project {
  const topics: string[] = item.topics || [];
  const stars: number = item.stargazers_count || 0;
  const forks: number = item.forks_count || 0;
  const archived = Boolean(item.archived);
  const days = daysSince(item.pushed_at);
  const status = activityStatus(archived, days);
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const improvementSteps: string[] = [];

  const check = (ok: boolean, points: number, good: string, bad: string, fix: string): number => {
    if (ok) {
      strengths.push(good);
      return points;
    }
    weaknesses.push(bad);
    improvementSteps.push(fix);
    return 0;
  };

  if (archived) weaknesses.push('Archived by its owner, so it no longer accepts changes');
  else if (days <= 90) strengths.push(`Last push ${formatDays(days)}`);
  else weaknesses.push(days === Infinity ? 'No pushes yet' : `Last push ${formatDays(days)}`);

  // GitHub reports NOASSERTION when a license file exists but is not a standard one.
  const license: string | null = item.license
    ? (item.license.spdx_id && item.license.spdx_id !== 'NOASSERTION' ? item.license.spdx_id : 'Custom license')
    : null;

  const presentation =
    check(Boolean(item.description), 40, 'Has a description', 'No description', 'Add a one-line description on GitHub') +
    check(topics.length > 0, 30, `${topics.length} topic${topics.length === 1 ? '' : 's'} set`, 'No topics', 'Add topics so people can find the repository') +
    check(Boolean(item.homepage), 30, 'Links to a website or demo', 'No website or demo link', 'Add a website, docs or demo link to the repository details');
  const openness =
    check(Boolean(license), 60, `License: ${license}`, 'No license detected', 'Add a LICENSE file so others know how they may use the code') +
    check(Boolean(item.has_issues), 40, 'Issues are open to the public', 'Issues are turned off', 'Turn on issues so people can report problems');

  const scoreBreakdown: ScoreAxis[] = [
    { label: 'Activity', value: archived ? 0 : recencyScore(days), weight: 30 },
    { label: 'Adoption', value: reachScore(stars + forks), weight: 25 },
    { label: 'Presentation', value: presentation, weight: 20 },
    { label: 'Openness', value: openness, weight: 25 },
  ];

  return {
    id: `gh-${item.id}`,
    name: item.name,
    repoUrl: item.html_url,
    owner: { login: item.owner.login, avatarUrl: item.owner.avatar_url, type: item.owner.type },
    description: item.description || 'No description provided.',
    domain: classifyDomain(item.name, item.description || '', topics),
    stars,
    forks,
    openIssues: item.open_issues_count || 0,
    lastPush: days === Infinity ? 'Never' : formatDays(days),
    primaryLanguage: item.language || null,
    topics,
    license,
    status,
    numericScore: weightedTotal(scoreBreakdown),
    scoreBreakdown,
    strengths,
    weaknesses,
    improvementSteps,
  };
}

export interface PreCheckInput {
  projectName: string;
  domain: DomainCategory;
  description: string;
  techStack: string;
  hasTests: boolean;
  hasDocs: boolean;
  hasDeployment: boolean;
}

/** Scores a draft project from the answers in the pre-check form, and nothing else. */
export function evaluatePrivatePreCheck(data: PreCheckInput): Project {
  const description = data.description.trim();
  const items = [
    { label: 'Tests', ok: data.hasTests, weight: 30, good: 'Has unit tests', bad: 'No unit tests', fix: 'Add tests for the core logic' },
    { label: 'Docs', ok: data.hasDocs, weight: 30, good: 'Has a README or docs', bad: 'No README or docs', fix: 'Write a README covering what it does, setup and usage' },
    { label: 'Live demo', ok: data.hasDeployment, weight: 20, good: 'Has a live deployment', bad: 'No live deployment', fix: 'Deploy it and link the demo from the README' },
    { label: 'Description', ok: description.length >= 30, weight: 20, good: 'Has a clear description', bad: 'Description is missing or very short', fix: 'Describe what it does and who it is for in a sentence or two' },
  ];
  const scoreBreakdown = items.map(({ label, ok, weight }) => ({ label, value: ok ? 100 : 0, weight }));

  return {
    id: `precheck-${Date.now()}`,
    name: data.projectName,
    repoUrl: '',
    owner: { login: 'You (Private Pre-Check)', avatarUrl: '', type: 'User' },
    description: description || 'No description provided.',
    domain: data.domain,
    stars: 0,
    forks: 0,
    openIssues: 0,
    lastPush: 'Not published',
    primaryLanguage: data.techStack.split(',')[0].trim() || null,
    topics: [],
    license: null,
    status: 'Draft',
    numericScore: weightedTotal(scoreBreakdown),
    scoreBreakdown,
    strengths: items.filter(i => i.ok).map(i => i.good),
    weaknesses: items.filter(i => !i.ok).map(i => i.bad),
    improvementSteps: items.filter(i => !i.ok).map(i => i.fix),
    isPrivatePreCheck: true,
  };
}

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

const REPOS_PER_PAGE = 100;

/** Scores a profile from GitHub's user object and its most recently pushed repositories. */
export function scoreProfile(user: any, repos: any[]): ProfileEvaluation {
  // Forks are other people's work, so only original repositories count.
  const own = repos.filter(r => !r.fork);
  const totalStars = own.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const daysSincePush = own.reduce((min, r) => Math.min(min, daysSince(r.pushed_at)), Infinity);

  const missing = (has: (r: any) => boolean) => own.filter(r => !has(r));
  const noDescription = missing(r => Boolean(r.description));
  const noLicense = missing(r => Boolean(r.license));
  const noTopics = missing(r => (r.topics || []).length > 0);
  const documented = own.length === 0 ? 0
    : Math.round(100 - ((noDescription.length + noLicense.length + noTopics.length) / (own.length * 3)) * 100);

  const scoreBreakdown: ScoreAxis[] = [
    { label: 'Activity', value: recencyScore(daysSincePush), weight: 25 },
    { label: 'Reach', value: reachScore(totalStars + user.followers), weight: 25 },
    { label: 'Documentation', value: documented, weight: 30 },
    { label: 'Projects', value: Math.min(100, own.length * 10), weight: 20 },
  ];

  const tally = (values: string[]): [string, number][] => {
    const counts = new Map<string, number>();
    values.forEach(v => counts.set(v, (counts.get(v) || 0) + 1));
    return [...counts].sort((a, b) => b[1] - a[1]);
  };
  const languages = tally(own.map(r => r.language).filter(Boolean));
  const languageTotal = languages.reduce((sum, [, n]) => sum + n, 0);

  const keyStrengths: string[] = [];
  const top = [...own].sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))[0];
  if (daysSincePush <= 90) keyStrengths.push(`Last push to an original repository: ${formatDays(daysSincePush)}`);
  if (top?.stargazers_count > 0) keyStrengths.push(`Most starred repository: ${top.name} (${plural(top.stargazers_count, 'star')})`);
  if (own.length >= 5) keyStrengths.push(`${own.length} original repositories`);
  if (languages.length >= 3) keyStrengths.push(`Works in ${languages.length} languages, most often ${languages[0][0]}`);
  if (own.length > 0 && documented >= 70) keyStrengths.push(`${documented}% of descriptions, licenses and topics are filled in`);

  const portfolioGaps: string[] = [];
  const recommendedActions: ProfileEvaluation['recommendedActions'] = [];
  const addGap = (gap: string, action: ProfileEvaluation['recommendedActions'][number]) => {
    portfolioGaps.push(gap);
    recommendedActions.push(action);
  };
  const examples = (list: any[]) => {
    const byStars = [...list].sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0));
    return byStars.slice(0, 3).map(r => r.name).join(', ');
  };
  const priority = (list: any[]) => (list.length * 2 >= own.length ? 'High' as const : 'Medium' as const);

  if (own.length === 0) {
    addGap('No original public repositories', {
      title: 'Publish your first project', area: 'Projects', priority: 'High',
      description: 'Put something you have built in a public repository, even if it is small.',
    });
  } else {
    if (noDescription.length) addGap(`${noDescription.length} of ${own.length} repositories have no description`, {
      title: 'Add missing descriptions', area: 'Documentation', priority: priority(noDescription),
      description: `Start with ${examples(noDescription)}.`,
    });
    if (noLicense.length) addGap(`${noLicense.length} of ${own.length} repositories have no license`, {
      title: 'Add licenses', area: 'Documentation', priority: priority(noLicense),
      description: `Without one, others cannot safely reuse the code. Start with ${examples(noLicense)}.`,
    });
    if (noTopics.length) addGap(`${noTopics.length} of ${own.length} repositories have no topics`, {
      title: 'Add topics', area: 'Discoverability', priority: 'Medium',
      description: `Topics help people find a repository on GitHub. Start with ${examples(noTopics)}.`,
    });
    if (daysSincePush > 180) addGap(`Last push to an original repository was ${formatDays(daysSincePush)}`, {
      title: 'Update a project', area: 'Activity', priority: 'Medium',
      description: `Pick one you still care about${top ? `, such as ${top.name},` : ''} and ship a small improvement.`,
    });
  }
  if (!user.bio) addGap('Profile has no bio', {
    title: 'Write a bio', area: 'Profile', priority: 'Medium',
    description: 'Say what you build in one line, so visitors know who you are.',
  });

  return {
    username: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatar_url,
    bio: user.bio || '',
    followers: user.followers,
    publicRepos: user.public_repos,
    originalRepos: own.length,
    isPartial: user.public_repos > REPOS_PER_PAGE,
    totalStars,
    languageCount: languages.length,
    accountAgeYears: Math.floor(daysSince(user.created_at) / 365.25),
    topTopics: tally(own.flatMap(r => r.topics || [])).slice(0, 5).map(([name]) => name),
    overallScore: weightedTotal(scoreBreakdown),
    scoreBreakdown,
    topLanguages: languages.slice(0, 5).map(([name, n]) => ({ name, percentage: Math.round((n / languageTotal) * 100) })),
    keyStrengths,
    portfolioGaps,
    recommendedActions,
  };
}
