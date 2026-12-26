/**
 * Unit & Integration Test Suite for GitScope Repository Intelligence
 */

import { parseAndValidateGithubUrl } from '../services/githubUrlParser';
import { redactSecrets } from '../services/secretRedactionService';
import { computeDeterministicReport } from '../services/deterministicScoringEngine';
import { getGithubUsername } from '../services/githubIdentity';
import { evaluatePrivatePreCheck, scoreProfile, scoreRepository } from '../services/listingScoring';

export function runRepositoryIntelligenceTests(): { passed: number; failed: number; log: string[] } {
  const log: string[] = [];
  let passed = 0;
  let failed = 0;

  const assert = (condition: boolean, testName: string) => {
    if (condition) {
      passed++;
      log.push(`[PASS] ${testName}`);
    } else {
      failed++;
      log.push(`[FAIL] ${testName}`);
    }
  };

  // ── 1. GitHub URL Parsing & SSRF Rejection Tests ──
  const validUrl1 = parseAndValidateGithubUrl('https://github.com/facebook/react');
  assert(Boolean(validUrl1.valid && validUrl1.parsed?.owner === 'facebook' && validUrl1.parsed?.repo === 'react'), 'Valid URL parsing (facebook/react)');

  const validUrl2 = parseAndValidateGithubUrl('github.com/expressjs/express.git');
  assert(Boolean(validUrl2.valid && validUrl2.parsed?.owner === 'expressjs' && validUrl2.parsed?.repo === 'express'), 'URL with .git extension stripped');

  const invalidSsrf = parseAndValidateGithubUrl('https://malicious-domain.com/evil/repo');
  assert(Boolean(!invalidSsrf.valid && invalidSsrf.error?.includes('GitHub.com')), 'SSRF rejection for non-github hostname');

  const invalidPath = parseAndValidateGithubUrl('https://github.com/just-owner');
  assert(Boolean(!invalidPath.valid), 'Rejection of URL lacking repository name');

  // ── 2. Secret Redaction Pipeline Tests ──
  const syntheticGhp = 'My token is ghp_1234567890abcdefghijklmnopqrstuvwxyz';
  const redactedGhp = redactSecrets(syntheticGhp);
  assert(redactedGhp.redactedText.includes('[REDACTED_SECRET: GitHub Token]') && redactedGhp.redactedCount === 1, 'High-confidence GitHub Token redaction');

  const syntheticGoogleKey = 'Key is AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6';
  const redactedGoogleKey = redactSecrets(syntheticGoogleKey);
  assert(redactedGoogleKey.redactedText.includes('[REDACTED_SECRET: Google API Key]'), 'High-confidence Google API Key redaction');

  const cleanText = 'This is a clean README file with no credentials.';
  const redactedClean = redactSecrets(cleanText);
  assert(redactedClean.redactedCount === 0 && redactedClean.redactedText === cleanText, 'Clean text remains un-redacted');

  // ── 3. Deterministic 100-Point Scoring Engine Tests ──
  const mockReport = computeDeterministicReport({
    metadata: {
      name: 'test-repo',
      owner: 'test-owner',
      description: 'A test project',
      stars: 150,
      forks: 40,
      openIssues: 5,
      updatedAt: new Date().toISOString(),
      createdAt: '2023-01-01T00:00:00Z',
      primaryLanguage: 'TypeScript',
      license: 'MIT',
      topics: ['typescript', 'react'],
      isArchived: false,
      hasReadme: true,
      hasContributing: true,
      hasCodeOfConduct: true,
      hasSecurityPolicy: true
    },
    filePaths: ['README.md', 'LICENSE', 'src/App.tsx', 'tests/app.test.ts', '.github/workflows/ci.yml', 'package-lock.json'],
    readmeContent: '# Test Repo\n\n## Getting Started\n\nnpm install\n\n## Usage\n\nExample code',
    workflows: ['.github/workflows/ci.yml'],
    testFiles: ['tests/app.test.ts'],
    lockfiles: ['package-lock.json'],
    manifests: ['package.json'],
    codeFiles: ['src/App.tsx', 'tests/app.test.ts']
  });

  assert(mockReport.overallScore > 70 && mockReport.overallScore <= 100, 'Deterministic score calculation in expected high range');
  assert(mockReport.categories.documentation.evidenceCoverage.percentage === 100, 'Evidence coverage calculation');
  assert(mockReport.categories.security.score > 0, 'Security score calculation with lockfile and policy');

  const bareReport = computeDeterministicReport({
    metadata: {
      name: 'bare', owner: 'test-owner', description: '', stars: 0, forks: 0, openIssues: 0,
      updatedAt: '2020-01-01T00:00:00Z', createdAt: '2020-01-01T00:00:00Z', primaryLanguage: 'Python',
      license: '', topics: [], isArchived: false,
      hasReadme: false, hasContributing: false, hasCodeOfConduct: false, hasSecurityPolicy: false
    },
    filePaths: ['main.py', 'requirements.txt'],
    workflows: [], testFiles: [], lockfiles: [], manifests: ['requirements.txt'], codeFiles: ['main.py']
  });
  assert(bareReport.overallScore < 20, 'Bare repository scores low');
  assert(bareReport.categories.testingCicd.score === 0, 'No testing points without tests or CI');
  assert(
    Object.values(bareReport.categories).every(c => c.missingData.length === c.recommendations.length),
    'Every gap has a matching recommendation'
  );

  // ── Listing & Profile Scoring Tests ──
  const now = new Date().toISOString();
  const repo = (over: object = {}) => ({
    id: 1, name: 'demo', html_url: 'https://github.com/a/demo', owner: { login: 'a', avatar_url: '', type: 'User' },
    description: 'A demo', homepage: 'https://demo.dev', topics: ['demo'], license: { spdx_id: 'MIT' }, has_issues: true,
    stargazers_count: 100000, forks_count: 0, pushed_at: now, archived: false, language: 'Go', ...over
  });
  const complete = scoreRepository(repo());
  assert(complete.numericScore === 100 && complete.weaknesses.length === 0, 'Complete, active, popular repository scores 100');

  const bare = scoreRepository(repo({ description: null, homepage: '', topics: [], license: null, has_issues: false, stargazers_count: 0, pushed_at: '2015-01-01T00:00:00Z', language: null }));
  assert(bare.numericScore === 0 && bare.primaryLanguage === null && bare.status === 'Inactive', 'Bare repository scores 0 and invents no language');
  assert(scoreRepository(repo({ archived: true })).status === 'Archived', 'Archived repository is not reported as active');

  const user = { login: 'a', name: null, avatar_url: '', bio: null, followers: 0, public_repos: 0, created_at: now };
  const emptyProfile = scoreProfile(user, []);
  assert(emptyProfile.overallScore === 0 && emptyProfile.topLanguages.length === 0, 'Empty profile scores 0 and invents no languages');
  const forkOnly = scoreProfile({ ...user, public_repos: 1 }, [repo({ fork: true })]);
  assert(forkOnly.totalStars === 0 && forkOnly.originalRepos === 0, 'Forks do not count toward a profile');

  const draft = { projectName: 'X', domain: 'Cybersecurity' as const, description: '', techStack: '', hasTests: false, hasDocs: false, hasDeployment: false };
  assert(evaluatePrivatePreCheck(draft).numericScore === 0 && evaluatePrivatePreCheck({ ...draft, hasTests: true }).numericScore === 30, 'Pre-check scores only what was answered');

  const identity = (provider: string, identity_data: object) => ({ provider, identity_data }) as any;
  assert(getGithubUsername({ identities: [identity('email', { email: 'octocat@example.com' })] }) === '', 'Email sign-in is not matched to a GitHub user');
  assert(getGithubUsername({ identities: [identity('google', { email: 'octocat@example.com', name: 'Octo' })] }) === '', 'Google sign-in is not matched to a GitHub user');
  assert(getGithubUsername({ identities: [identity('email', {}), identity('github', { user_name: 'octocat' })] }) === 'octocat', 'GitHub sign-in uses the GitHub username');

  return { passed, failed, log };
}

// Self-execute in test mode
if (import.meta.env.DEV) {
  const result = runRepositoryIntelligenceTests();
  console.log(`[TEST SUITE] Passed: ${result.passed}, Failed: ${result.failed}`);
}
