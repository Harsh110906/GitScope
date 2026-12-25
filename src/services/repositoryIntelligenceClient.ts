import { AnalyzeRepositoryResponse } from '../types/analysisApiTypes';
import { CategoryScore, RepositoryIntelligenceReport, ScanMode, UserProfilePreferences } from '../types/repoIntelligenceTypes';
import { parseAndValidateGithubUrl } from './githubUrlParser';
import { GithubApiError } from './githubService';
import { fetchRepositorySnapshot, RepositorySnapshot } from './repositorySnapshot';
import { computeDeterministicReport } from './deterministicScoringEngine';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

/**
 * Initiates an asynchronous repository intelligence scan.
 * Sends request to canonical endpoint / Supabase Edge Function.
 */
export async function startRepositoryAnalysis(
  repositoryUrl: string,
  scanMode: ScanMode = 'standard',
  userProfile?: UserProfilePreferences
): Promise<AnalyzeRepositoryResponse> {
  const urlCheck = parseAndValidateGithubUrl(repositoryUrl);
  if (!urlCheck.valid || !urlCheck.parsed) {
    return {
      analysisId: '',
      status: 'failed',
      progress: 0,
      currentStep: 'Validation failed',
      error: {
        code: 'INVALID_URL',
        message: urlCheck.error || 'Invalid GitHub repository URL',
        retryable: false
      }
    };
  }

  const { owner, repo } = urlCheck.parsed;

  try {
    // 1. Attempt to invoke Supabase Edge Function directly
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      const edgeEndpoint = `${SUPABASE_URL}/functions/v1/analyze-repository`;
      const res = await fetch(edgeEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
        },
        body: JSON.stringify({
          repositoryUrl: urlCheck.parsed.canonicalUrl,
          scanMode,
          userProfile
        })
      });

      if (res.status === 429) {
        const errorData = await res.json().catch(() => ({}));
        return {
          analysisId: '',
          status: 'failed',
          progress: 0,
          currentStep: 'Quota Exceeded',
          error: {
            code: 'ANALYSIS_QUOTA_EXCEEDED',
            message: errorData.error?.message || 'You have used your free analyses for today. Sign in to continue.',
            retryable: false,
            remaining: 0
          }
        };
      }

      if (res.ok) {
        const data: AnalyzeRepositoryResponse = await res.json();
        // The Edge Function only queues a job and has no worker, so use its
        // answer only when it already holds a finished report.
        if (data.report) return data;
      }
    }
  } catch (err) {
    console.warn('Edge Function unreachable, analyzing in the browser instead.');
  }

  // 2. Analyze in the browser from live GitHub data
  let snapshot: RepositorySnapshot | null;
  try {
    snapshot = await fetchRepositorySnapshot(owner, repo);
  } catch (err) {
    const rateLimited = err instanceof GithubApiError && (err.status === 403 || err.status === 429);
    return {
      analysisId: '',
      status: 'failed',
      progress: 0,
      currentStep: 'GitHub unavailable',
      error: {
        code: rateLimited ? 'RATE_LIMITED' : 'REPO_UNAVAILABLE',
        message: err instanceof GithubApiError ? err.message : 'Could not load data from GitHub. Please try again.',
        retryable: true
      }
    };
  }
  if (!snapshot) {
    return {
      analysisId: '',
      status: 'failed',
      progress: 0,
      currentStep: 'Repository Not Found',
      error: {
        code: 'REPO_NOT_FOUND',
        message: `No public repository found at "${owner}/${repo}". Please check the name and that it is public.`,
        retryable: false
      }
    };
  }

  const report = buildReport(snapshot, scanMode);
  return {
    analysisId: report.id,
    status: 'completed',
    progress: 100,
    currentStep: 'Report ready',
    report
  };
}

const lostShare = (c: CategoryScore) => (c.maxScore - c.score) / c.maxScore;

/** Turns a snapshot into a report. Every statement comes from the snapshot or its scores. */
export function buildReport(snapshot: RepositorySnapshot, scanMode: ScanMode): RepositoryIntelligenceReport {
  const { evidence, codeFileCount } = snapshot;
  const meta = evidence.metadata;
  const scored = computeDeterministicReport(evidence);
  const categories = Object.values(scored.categories);
  const now = new Date().toISOString();

  const totalBytes = Object.values(snapshot.languages).reduce((a, b) => a + b, 0);
  const languageShares = Object.fromEntries(
    Object.entries(snapshot.languages).map(([name, bytes]) => [name, Math.round((bytes / totalBytes) * 1000) / 10])
  );

  const strengths = categories
    .filter(c => c.score / c.maxScore >= 0.7 && c.positiveFindings.length > 0)
    .sort((a, b) => lostShare(a) - lostShare(b))
    .slice(0, 3);

  // Worst categories first; the same advice can apply to two categories, so list it once.
  const seen = new Set<string>();
  const improvements = [...categories]
    .sort((a, b) => lostShare(b) - lostShare(a))
    .flatMap(c => c.recommendations.map((rec, i) => ({ c, rec, missing: c.missingData[i] })))
    .filter(({ rec }) => !seen.has(rec) && seen.add(rec))
    .slice(0, 4);

  const best = [...categories].sort((a, b) => lostShare(a) - lostShare(b))[0];
  const worst = [...categories].sort((a, b) => lostShare(b) - lostShare(a))[0];
  const kind = meta.primaryLanguage ? `${meta.primaryLanguage} repository` : 'repository';
  const summary = `${meta.name} is a ${kind} with ${codeFileCount.toLocaleString()} source file${codeFileCount === 1 ? '' : 's'}, scoring ${scored.overallScore}/100. `
    + (worst.score === worst.maxScore
      ? 'It passes every check.'
      : `Strongest area: ${best.categoryTitle} (${best.score}/${best.maxScore}). Most room to improve: ${worst.categoryTitle} (${worst.score}/${worst.maxScore}).`);

  const level = codeFileCount < 50 ? 'Beginner' : codeFileCount < 300 ? 'Intermediate' : codeFileCount < 1500 ? 'Intermediate to Advanced' : 'Advanced';
  const guide = evidence.filePaths.find(p => /^(\.github\/|docs\/)?contributing(\.\w+)?$/i.test(p));

  return {
    id: `analysis-${Date.now()}`,
    owner: meta.owner,
    repositoryName: meta.name,
    repositoryUrl: snapshot.repoUrl,
    analyzedCommitSha: snapshot.commitSha,
    defaultBranch: snapshot.defaultBranch,
    scanMode,
    analysisVersion: '2.0.0',
    status: evidence.isPartial ? 'partial' : 'completed',
    overallScore: scored.overallScore,
    confidence: scored.confidence,
    metadata: {
      ...meta,
      ownerAvatarUrl: snapshot.ownerAvatarUrl,
      otherLanguages: languageShares,
      watchers: snapshot.watchers,
      visibility: 'public',
      latestCommitDate: meta.updatedAt,
      defaultBranch: snapshot.defaultBranch,
      homepage: snapshot.homepage,
      hasLicense: Boolean(meta.license)
    },
    categories: scored.categories,
    summary,
    projectType: kind,
    difficultyRating: {
      level,
      explanation: `Estimated from codebase size (${codeFileCount.toLocaleString()} source files).`
    },
    topStrengths: strengths.map(c => ({
      title: `${c.categoryTitle} (${c.score}/${c.maxScore})`,
      description: `${c.positiveFindings.join('. ')}.`,
      evidenceIds: c.evidenceIds
    })),
    priorityImprovements: improvements.map(({ c, rec, missing }) => ({
      priority: lostShare(c) >= 0.5 ? 'high' : 'medium',
      title: missing,
      description: rec,
      reason: `${c.categoryTitle} scored ${c.score}/${c.maxScore}.`,
      evidenceIds: []
    })),
    securityInsights: {
      disclaimer: 'This advisory check only looks at which security-related files exist. It does not scan code or dependencies for vulnerabilities.',
      findings: scored.securityFindings,
      scanLimitations: snapshot.limitations
    },
    contributionGuide: {
      firstStep: meta.isArchived
        ? 'This repository is archived and does not accept contributions.'
        : guide ? `Read ${guide}, then fork and clone the repository.`
        : meta.hasContributing ? 'Read the owner\'s contribution guidelines on GitHub, then fork and clone the repository.'
        : 'Read the README, then open an issue describing your idea before starting work.',
      starterIssues: meta.isArchived ? [] : snapshot.starterIssues
    },
    evidenceItems: scored.evidenceItems,
    scanLimitations: snapshot.limitations,
    createdAt: now,
    completedAt: now
  };
}

/**
 * Polls for progress of an asynchronous analysis job.
 */
export async function pollRepositoryAnalysisStatus(analysisId: string): Promise<AnalyzeRepositoryResponse> {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/analyze-repository/${analysisId}`, {
        headers: { 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {}
  }

  return {
    analysisId,
    status: 'completed',
    progress: 100,
    currentStep: 'Report ready'
  };
}
