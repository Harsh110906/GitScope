export type DomainCategory = 
  | 'All Domains'
  | 'AI & Machine Learning'
  | 'Fintech & Payments'
  | 'Productivity & Tools'
  | 'EdTech & Learning'
  | 'E-Commerce & Retail'
  | 'Developer Tools & Infra'
  | 'Cybersecurity'
  | 'SaaS & Web Apps'
  | 'Health & Fitness'
  | 'Social & Community';

export type DifficultyLevel = 'Beginner' | 'Beginner-Friendly' | 'Intermediate' | 'Advanced' | 'Expert';

export type SaturationBadge = 
  | 'Frequently Made'
  | 'Unique'
  | 'High Demand'
  | 'High Portfolio Value'
  | 'High Learning Value'
  | 'Monetizable'
  | 'Beginner-Friendly';

export type ActivityStatus = 'Active' | 'Quiet' | 'Inactive' | 'Archived' | 'Draft';

export interface ScoreAxis {
  label: string;
  value: number; // 0-100
  weight: number;
}

export interface Project {
  id: string;
  name: string;
  repoUrl: string;
  owner: {
    login: string;
    avatarUrl: string;
    type: string;
  };
  description: string;
  domain: DomainCategory;
  stars: number;
  forks: number;
  openIssues: number;
  lastPush: string;
  primaryLanguage: string | null;
  topics: string[];
  license: string | null;
  status: ActivityStatus;

  // Computed from GitHub listing data by listingScoring.ts
  numericScore: number; // 0 - 100
  scoreBreakdown: ScoreAxis[];
  strengths: string[];
  weaknesses: string[];
  improvementSteps: string[];
  isPrivatePreCheck?: boolean;
}

export interface ProfileEvaluation {
  username: string;
  name: string;
  avatarUrl: string;
  bio: string;
  followers: number;
  publicRepos: number;
  originalRepos: number;
  isPartial: boolean; // Only the latest 100 repositories were read
  totalStars: number;
  languageCount: number;
  accountAgeYears: number;
  topTopics: string[];

  overallScore: number; // 0 - 100
  scoreBreakdown: ScoreAxis[];

  topLanguages: { name: string; percentage: number }[];
  keyStrengths: string[];
  portfolioGaps: string[];
  recommendedActions: {
    title: string;
    description: string;
    priority: 'High' | 'Medium' | 'Low';
    area: string;
  }[];
}

export interface ProjectIdea {
  id: string;
  title: string;
  domain: DomainCategory;
  difficulty: DifficultyLevel;
  demandLevel: 'High' | 'Medium' | 'Emerging';
  saturationBadge: SaturationBadge;
  saturationText: string;
  whyBuildIt: string;
  coreFeatures: string[];
  recommendedTechStack: string[];
  targetUser: string;
  resumeImpactScore: number; // 0 - 100
  estimatedHours: number;
}

export interface FilterOptions {
  searchKeyword: string;
  domain: DomainCategory;
  status: 'All' | ActivityStatus;
  sortBy: 'relevance' | 'score' | 'stars';
  viewMode: 'grid' | 'list';
}

export interface UserSession {
  isAuthenticated: boolean;
  username: string;
  name: string;
  avatarUrl: string;
  email?: string;
  savedProjectIds: string[];
  savedIdeaIds: string[];
  privateEvaluations: Project[];
  savedIntelligenceReports?: import('./repoIntelligenceTypes').RepositoryIntelligenceReport[];
}
