import { RepositoryIntelligenceReport, CategoryScore, FindingConfidence, SecurityFinding } from '../types/repoIntelligenceTypes';

export interface RawRepoEvidence {
  metadata: {
    name: string;
    owner: string;
    description: string;
    stars: number;
    forks: number;
    openIssues: number;
    /** Date of the latest commit */
    updatedAt: string;
    createdAt: string;
    primaryLanguage: string;
    /** Empty when the repository has no license */
    license: string;
    topics: string[];
    isArchived: boolean;
    hasReadme: boolean;
    hasContributing: boolean;
    hasCodeOfConduct: boolean;
    hasSecurityPolicy: boolean;
  };
  filePaths: string[];
  /** Undefined when the README is missing or could not be read */
  readmeContent?: string;
  workflows: string[];
  testFiles: string[];
  lockfiles: string[];
  manifests: string[];
  codeFiles: string[];
  /** True when GitHub could not list every file, so "not found" is not certain */
  isPartial?: boolean;
}

const CONTRIBUTING_REC = 'Add CONTRIBUTING.md explaining setup, PR workflow, and coding standards';

/** Collects the checks of one category. missingData[i] always pairs with recommendations[i]. */
class CategoryBuilder {
  private score = 0;
  private total = 0;
  private available = 0;
  private evidenceIds: string[] = [];
  private positives: string[] = [];
  private missing: string[] = [];
  private recs: string[] = [];

  constructor(
    private category: CategoryScore['category'],
    private title: string,
    private maxScore: number,
    private isPartial: boolean
  ) {}

  pass(points: number, finding: string, evidenceId?: string) {
    this.count(points);
    this.positives.push(finding);
    if (evidenceId) this.evidenceIds.push(evidenceId);
  }

  fail(points: number, finding: string, recommendation: string) {
    this.count(points);
    this.missing.push(finding);
    this.recs.push(recommendation);
  }

  /** The check could not be made; it earns nothing and lowers evidence coverage. */
  skip() {
    this.total++;
  }

  private count(points: number) {
    this.total++;
    this.available++;
    this.score += points;
  }

  build(timestamp: string): CategoryScore {
    const percentage = Math.round((this.available / this.total) * 100);
    return {
      category: this.category,
      categoryTitle: this.title,
      score: Math.min(this.maxScore, this.score),
      maxScore: this.maxScore,
      confidence: percentage < 60 ? 'low' : percentage < 100 || this.isPartial ? 'medium' : 'high',
      evidenceCoverage: { availableChecks: this.available, totalChecks: this.total, percentage },
      evidenceIds: this.evidenceIds,
      positiveFindings: this.positives,
      missingData: this.missing,
      recommendations: this.recs,
      scanTimestamp: timestamp
    };
  }
}

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

export function computeDeterministicReport(evidence: RawRepoEvidence): {
  overallScore: number;
  confidence: FindingConfidence;
  categories: RepositoryIntelligenceReport['categories'];
  securityFindings: SecurityFinding[];
  evidenceItems: RepositoryIntelligenceReport['evidenceItems'];
} {
  const nowIso = new Date().toISOString();
  const isPartial = Boolean(evidence.isPartial);
  const meta = evidence.metadata;
  const evidenceItems: RepositoryIntelligenceReport['evidenceItems'] = [];
  const securityFindings: SecurityFinding[] = [];

  const addEv = (category: string, title: string, detail: string, filePath?: string): string => {
    const id = `EV-${category.substring(0, 3).toUpperCase()}-${String(evidenceItems.length + 1).padStart(2, '0')}`;
    evidenceItems.push({ id, category, title, detail, filePath });
    return id;
  };
  const findFile = (re: RegExp) => evidence.filePaths.find(p => re.test(p));
  const sample = (files: string[]) => files.slice(0, 3).join(', ') + (files.length > 3 ? ', …' : '');

  // ── 1. DOCUMENTATION (6 + 4 + 4 + 3 + 3 = 20) ──
  const doc = new CategoryBuilder('documentation', 'Documentation Quality', 20, isPartial);
  if (meta.hasReadme) {
    doc.pass(6, 'Repository includes a README file', addEv('Documentation', 'README present', 'GitHub serves a README for this repository', findFile(/^(\.github\/|docs\/)?readme(\.\w+)?$/i)));
  } else {
    doc.fail(0, 'Missing README file', 'Create a README describing the project, installation, and usage');
  }
  if (meta.license) {
    doc.pass(4, `License detected (${meta.license})`, addEv('Documentation', 'License present', `Licensed under: ${meta.license}`, findFile(/^(licen[sc]e|copying)(\.\w+)?$/i)));
  } else {
    doc.fail(0, 'No license detected', 'Add a LICENSE file (e.g. MIT, Apache 2.0) so others know how they may use the code');
  }
  if (meta.hasContributing) {
    const file = findFile(/^(\.github\/|docs\/)?contributing(\.\w+)?$/i);
    doc.pass(4, 'Contribution guidelines available', addEv('Documentation', 'Contribution guide present', file ? 'Found in this repository' : 'Provided by the owner\'s shared .github repository', file));
  } else {
    doc.fail(0, 'No CONTRIBUTING.md found', CONTRIBUTING_REC);
  }
  if (evidence.readmeContent !== undefined) {
    if (/\binstall|getting started|quick ?start|\bsetup\b/i.test(evidence.readmeContent)) doc.pass(3, 'README covers installation or getting started');
    else doc.fail(0, 'README has no installation or getting-started section', 'Add a "Getting Started" section with step-by-step setup commands');
    if (/\bexamples?\b|\busage\b|```/i.test(evidence.readmeContent)) doc.pass(3, 'README includes usage or code examples');
    else doc.fail(0, 'README has no usage examples', 'Include code snippets or screenshots demonstrating usage');
  } else if (meta.hasReadme) {
    doc.skip();
    doc.skip();
  } else {
    doc.fail(0, 'No installation instructions', 'Document how to install and run the project');
    doc.fail(0, 'No usage examples', 'Include code snippets or screenshots demonstrating usage');
  }

  // ── 2. CODE ORGANIZATION (8 + 6 + 6 = 20) ──
  const org = new CategoryBuilder('code_organization', 'Code Organization', 20, isPartial);
  const nested = evidence.codeFiles.filter(p => p.includes('/')).length;
  if (evidence.codeFiles.length === 0) {
    org.fail(0, 'No source code files found', 'If this is a code project, commit its source files');
  } else if (nested / evidence.codeFiles.length >= 0.5) {
    org.pass(8, `${plural(nested, 'source file')} organized in directories`, addEv('Code Organization', 'Structured source tree', `${nested.toLocaleString()} of ${plural(evidence.codeFiles.length, 'source file')} are inside directories`));
  } else {
    org.fail(0, 'Most source files sit in the repository root', 'Move implementation files into a dedicated source directory');
  }
  if (evidence.manifests.length > 0) {
    org.pass(6, 'Project manifest present', addEv('Code Organization', 'Project manifest', `Found: ${sample(evidence.manifests)}`, evidence.manifests[0]));
  } else {
    org.fail(0, 'No recognized dependency or build manifest', 'Add a manifest (e.g. package.json, pyproject.toml, go.mod) so the project can be built consistently');
  }
  if (evidence.codeFiles.length > 10) org.pass(6, 'Code is split across multiple files');
  else if (evidence.codeFiles.length > 0) org.fail(evidence.codeFiles.length > 1 ? 3 : 0, `Only ${plural(evidence.codeFiles.length, 'source file')}`, 'As the project grows, split it into focused modules');

  // ── 3. MAINTENANCE (7 + 4 + 4 = 15) ──
  const maint = new CategoryBuilder('maintenance', 'Maintenance & Project Health', 15, false);
  const days = Math.max(0, Math.floor((Date.now() - new Date(meta.updatedAt).getTime()) / 86_400_000));
  const lastCommit = days === 0 ? 'Last commit today' : `Last commit ${plural(days, 'day')} ago`;
  if (days <= 90) {
    maint.pass(days <= 30 ? 7 : 5, lastCommit, addEv('Maintenance', 'Recent commits', `${lastCommit} (${meta.updatedAt.slice(0, 10)})`));
  } else {
    maint.fail(days <= 365 ? 2 : 0, lastCommit, 'Review open issues and publish a maintenance release, or state the project status in the README');
  }
  const community = `${plural(meta.stars, 'star')}, ${plural(meta.forks, 'fork')}`;
  if (meta.stars > 50) maint.pass(4, `Community adoption (${community})`, addEv('Maintenance', 'Community adoption', community));
  else maint.fail(meta.stars >= 5 ? 2 : 0, `Limited community adoption so far (${community})`, 'Share the project where its users are and ask early users for feedback');
  if (!meta.isArchived) maint.pass(4, 'Repository is not archived');
  else maint.fail(0, 'Repository has been archived by its owner', 'Look for a maintained fork or successor before depending on this project');

  // ── 4. TESTING & CI/CD (8 + 7 = 15) ──
  const test = new CategoryBuilder('testing_cicd', 'Testing & CI/CD Maturity', 15, isPartial);
  if (evidence.testFiles.length > 0) {
    test.pass(8, `${plural(evidence.testFiles.length, 'test file')} found`, addEv('Testing', 'Automated test files', `Found: ${sample(evidence.testFiles)}`, evidence.testFiles[0]));
  } else if (isPartial) {
    test.skip();
  } else {
    test.fail(0, 'No test files found', 'Add automated tests covering the core logic');
  }
  if (evidence.workflows.length > 0) {
    test.pass(7, `${plural(evidence.workflows.length, 'CI configuration file')} found`, addEv('CI/CD', 'CI configuration', `Found: ${sample(evidence.workflows)}`, evidence.workflows[0]));
  } else {
    test.fail(0, 'No CI configuration found in the usual places', 'Add a GitHub Actions workflow that builds and tests every pull request');
  }

  // ── 5. SECURITY & DEPENDENCIES (6 + 5 + 4 = 15) ──
  const sec = new CategoryBuilder('security', 'Security & Dependency Insights', 15, isPartial);
  if (evidence.lockfiles.length > 0) {
    sec.pass(6, `Dependency lockfile present (${sample(evidence.lockfiles)})`, addEv('Security', 'Lockfile present', `Found: ${sample(evidence.lockfiles)}`, evidence.lockfiles[0]));
  } else if (evidence.manifests.length === 0) {
    sec.pass(6, 'No dependency manifest, so no lockfile is needed');
  } else if (isPartial) {
    sec.skip();
  } else {
    sec.fail(0, 'No dependency lockfile found', 'Commit a lockfile so builds use the same dependency versions');
    securityFindings.push({
      id: 'SEC-FINDING-01',
      title: 'Missing Dependency Lockfile',
      severity: 'low',
      confidence: 'high',
      status: 'confirmed_by_rule',
      description: 'Dependencies are declared but not pinned, so installs can differ over time. Some libraries leave lockfiles out on purpose.',
      evidenceIds: [],
      filePath: evidence.manifests[0],
      lineNumber: null,
      redactedEvidence: `Manifest found (${evidence.manifests[0]}), but no matching lockfile`,
      recommendation: 'Commit a lockfile, especially if this is an application.'
    });
  }
  if (meta.hasSecurityPolicy) {
    const file = findFile(/^(\.github\/|docs\/)?security(\.\w+)?$/i);
    sec.pass(5, 'Security policy present', addEv('Security', 'Security policy present', 'Explains how to report vulnerabilities', file));
  } else {
    sec.fail(0, 'No SECURITY.md in this repository', 'Add SECURITY.md explaining how to report vulnerabilities privately');
    securityFindings.push({
      id: 'SEC-FINDING-02',
      title: 'Missing Security Policy (SECURITY.md)',
      severity: 'informational',
      confidence: 'high',
      status: 'confirmed_by_rule',
      description: 'Without a security policy, researchers may not know how to report vulnerabilities privately.',
      evidenceIds: [],
      filePath: null,
      lineNumber: null,
      redactedEvidence: 'No SECURITY file in the root, .github/ or docs/ directories',
      recommendation: 'Add a SECURITY.md file with private disclosure contacts.'
    });
  }
  if (evidence.workflows.length > 0) sec.pass(4, 'Changes can be checked automatically by CI');
  else sec.fail(0, 'No automated checks on changes', 'Run tests and dependency checks in CI');

  // ── 6. CONTRIBUTION READINESS (6 + 4 + 5 = 15) ──
  const contrib = new CategoryBuilder('contribution', 'Contribution Readiness', 15, false);
  if (meta.hasContributing) contrib.pass(6, 'Contributor guide available');
  else contrib.fail(0, 'No CONTRIBUTING.md found', CONTRIBUTING_REC);
  if (meta.hasCodeOfConduct) contrib.pass(4, 'Code of Conduct available');
  else contrib.fail(0, 'No Code of Conduct found', 'Add CODE_OF_CONDUCT.md to set community expectations');
  if (meta.isArchived) contrib.fail(0, 'Archived repositories do not accept contributions', 'Contribute to a maintained fork or successor instead');
  else if (meta.openIssues > 0) contrib.pass(5, `${plural(meta.openIssues, 'open issue')} and pull requests to join`);
  else contrib.fail(2, 'No open issues to pick up', 'Open a few well-described issues to invite contributions');

  const categories = {
    documentation: doc.build(nowIso),
    codeOrganization: org.build(nowIso),
    maintenance: maint.build(nowIso),
    testingCicd: test.build(nowIso),
    security: sec.build(nowIso),
    contribution: contrib.build(nowIso)
  };
  const all = Object.values(categories);

  return {
    overallScore: all.reduce((sum, c) => sum + c.score, 0),
    confidence: all.some(c => c.confidence === 'low') ? 'low' : all.some(c => c.confidence === 'medium') ? 'medium' : 'high',
    categories,
    securityFindings,
    evidenceItems
  };
}
