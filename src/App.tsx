import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingView } from './components/LandingView';
import { SearchDiscoveryView } from './components/SearchDiscoveryView';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { PrivatePreCheckView } from './components/PrivatePreCheckView';
import { ProfileAnalyzerView } from './components/ProfileAnalyzerView';
import { ProjectSuggestionsView } from './components/ProjectSuggestionsView';
import { PersonalizedRecommenderView } from './components/PersonalizedRecommenderView';
import { ProjectCompareMatrix } from './components/ProjectCompareMatrix';
import { SavedDashboardView } from './components/SavedDashboardView';
import { RepositoryIntelligenceView } from './components/RepositoryIntelligenceView';
import { AuthModal, AuthMode, AuthReason } from './components/AuthModal';
import { SearchQuotaToast } from './components/SearchQuotaToast';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { TermsConditionsView } from './components/TermsConditionsView';
import { CookiePolicyView } from './components/CookiePolicyView';
import { CookieBanner } from './components/CookieBanner';
import { SaveErrorNotice } from './components/SaveErrorNotice';

import { Project, UserSession, ProfileEvaluation } from './types';
import { RepositoryIntelligenceReport, ScanMode, UserProfilePreferences } from './types/repoIntelligenceTypes';
import { startRepositoryAnalysis, pollRepositoryAnalysisStatus } from './services/repositoryIntelligenceClient';
import { parseAndValidateGithubUrl } from './services/githubUrlParser';
import { fetchGithubUserProfile } from './services/githubService';
import { parseSharePath } from './services/shareLinks';
import type { User } from '@supabase/supabase-js';
import { onAuthStateChange, signOut } from './services/authService';
import { getGithubUsername } from './services/githubIdentity';
import { ideaItem, isSameItem, projectItem, readPreChecks, reportItem, writePreChecks } from './services/savedItems';
import { useSavedItems } from './hooks/useSavedItems';

const DAILY_FREE_SEARCH_LIMIT = 3;

const GUEST_SESSION: UserSession = { isAuthenticated: false, username: '', name: '', avatarUrl: '' };

// Shared result the page was opened with, if any
const initialShare = parseSharePath(window.location.pathname);

const getTodayDateKey = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getDailySearchCount = (): number => {
  try {
    const raw = localStorage.getItem('gitscope_daily_search');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.date === getTodayDateKey()) {
        return typeof parsed.count === 'number' ? parsed.count : 0;
      }
    }
  } catch (e) {}
  return 0;
};

const saveDailySearchCount = (count: number) => {
  try {
    const data = { date: getTodayDateKey(), count };
    localStorage.setItem('gitscope_daily_search', JSON.stringify(data));
  } catch (e) {}
};

export function App() {
  const [activeTab, setActiveTab] = useState<string>(
    initialShare ? (initialShare.kind === 'user' ? 'profile' : 'intelligence') : 'landing'
  );
  // Profile shown in the analyzer, when it is not the signed-in user's own
  const [profileTarget, setProfileTarget] = useState(initialShare?.kind === 'user' ? initialShare.name : '');
  
  // User session state — default unauthenticated guest mode
  const [userSession, setUserSession] = useState<UserSession>(GUEST_SESSION);
  const [userId, setUserId] = useState('');

  const saved = useSavedItems(userId);
  const savedProjects = saved.items.flatMap(i => i.kind === 'project' ? [i.data] : []);
  const savedIdeaIds = saved.items.flatMap(i => i.kind === 'idea' ? [i.itemId] : []);
  const savedReports = saved.items.flatMap(i => i.kind === 'report' ? [i.data] : []);
  const savedProjectIds = savedProjects.map(p => p.id);

  const [currentProfile, setCurrentProfile] = useState<ProfileEvaluation | null>(null);

  // Daily Anonymous Search Counter (persisted in localStorage with date key)
  const [searchCount, setSearchCount] = useState<number>(() => getDailySearchCount());

  // Auth modal states
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('signup');
  const [authModalReason, setAuthModalReason] = useState<AuthReason>('user_click');

  // App workspace states
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [selectedProjectModal, setSelectedProjectModal] = useState<Project | null>(null);
  const [comparedProjects, setComparedProjects] = useState<Project[]>([]);
  const [privateEvaluations, setPrivateEvaluations] = useState<Project[]>(readPreChecks);

  // Repository Intelligence States
  const [intelReport, setIntelReport] = useState<RepositoryIntelligenceReport | null>(null);
  const opensReport = initialShare?.kind === 'repo';
  const [intelLoading, setIntelLoading] = useState(opensReport);
  const [intelStatus, setIntelStatus] = useState<string>(opensReport ? 'validating' : 'idle');
  const [intelProgress, setIntelProgress] = useState(0);
  const [intelStep, setIntelStep] = useState('');
  const [intelErrorCode, setIntelErrorCode] = useState<string | undefined>(undefined);
  const [intelErrorMessage, setIntelErrorMessage] = useState<string | undefined>(undefined);

  const lastAnalyzedUrl = useRef('');

  const handleAnalyzeRepositoryUrl = (url: string, mode?: ScanMode, profile?: UserProfilePreferences) => {
    if (handleSearchAttempt()) runAnalysis(url, mode, profile);
  };

  // Opening a shared link or retrying after a failure does not use up a free search.
  const runAnalysis = async (
    url: string,
    mode: ScanMode = 'standard',
    profile?: UserProfilePreferences
  ) => {
    lastAnalyzedUrl.current = url;

    setActiveTab('intelligence');
    setIntelLoading(true);
    setIntelStatus('validating');
    setIntelProgress(10);
    setIntelStep('Validating repository URL...');
    setIntelErrorCode(undefined);
    setIntelErrorMessage(undefined);

    try {
      const res = await startRepositoryAnalysis(url, mode, profile);
      
      if (res.error) {
        setIntelStatus('failed');
        setIntelProgress(0);
        setIntelErrorCode(res.error.code);
        setIntelErrorMessage(res.error.message);
        setIntelLoading(false);

        if (res.error.code === 'ANALYSIS_QUOTA_EXCEEDED') {
          setAuthModalReason('limit_reached');
          setAuthModalMode('signup');
          setIsAuthModalOpen(true);
        }
        return;
      }

      if (res.report) {
        setIntelReport(res.report);
        setIntelStatus('completed');
        setIntelProgress(100);
        setIntelStep('Report ready.');
      } else {
        setIntelStatus(res.status);
        setIntelProgress(res.progress || 50);
        setIntelStep(res.currentStep || 'Processing scan job...');
      }
    } catch (err: any) {
      setIntelStatus('failed');
      setIntelProgress(0);
      setIntelErrorCode('INTERNAL_ERROR');
      setIntelErrorMessage(err.message || 'An unexpected analysis error occurred.');
    } finally {
      setIntelLoading(false);
    }
  };

  // Set when the browser's own history entry already covers what is being shown
  const reuseHistoryEntry = useRef(true);

  // Back and forward buttons, and the first page load
  useEffect(() => {
    if (initialShare?.kind === 'repo') runAnalysis(initialShare.name);

    const onPopState = (e: PopStateEvent) => {
      const share = parseSharePath(window.location.pathname);
      reuseHistoryEntry.current = false;
      if (!share) {
        setActiveTab(e.state?.tab || 'landing');
        return;
      }
      reuseHistoryEntry.current = true;
      if (share.kind === 'user') {
        setProfileTarget(share.name);
        setActiveTab('profile');
      } else {
        runAnalysis(share.name);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep the address in step with the result on screen, so it can be copied or shared
  useEffect(() => {
    let path = '/';
    if (activeTab === 'profile' && profileTarget) {
      path = `/u/${profileTarget}`;
    } else if (activeTab === 'intelligence' && intelStatus !== 'idle') {
      if (intelLoading || intelErrorCode || !intelReport) return;
      path = `/r/${intelReport.owner}/${intelReport.repositoryName}`;
    }
    const state = { tab: activeTab };
    // One entry per tab and per result; an empty tab's entry becomes its first result
    const current = window.location.pathname;
    const sameTab = window.history.state?.tab === activeTab;
    if (reuseHistoryEntry.current || (sameTab && (path === current || current === '/'))) {
      window.history.replaceState(state, '', path);
    } else {
      window.history.pushState(state, '', path);
    }
    reuseHistoryEntry.current = false;
  }, [activeTab, profileTarget, intelReport, intelLoading, intelErrorCode, intelStatus]);

  // Supabase Auth Session Listener
  const signedInId = useRef('');
  useEffect(() => {
    // Also reports the initial session. Fires again on every token refresh and tab focus,
    // so act only when the account changes.
    const { data: { subscription } } = onAuthStateChange((_event, session) => {
      const id = session?.user.id || '';
      if (id === signedInId.current) return;
      signedInId.current = id;
      setUserId(id);
      if (session) startUserSession(session.user);
      else endUserSession();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const startUserSession = (user: User) => {
    const meta = user.user_metadata || {};
    const email = user.email || '';
    const username = getGithubUsername(user);

    setUserSession({
      isAuthenticated: true,
      username,
      name: meta.full_name || meta.name || username || email.split('@')[0],
      avatarUrl: meta.avatar_url || meta.picture || '',
      email
    });
    setIsAuthModalOpen(false);

    // Recommendations use the signed-in user's own GitHub profile
    setCurrentProfile(null);
    if (username) {
      fetchGithubUserProfile(username).then(prof => {
        if (prof && signedInId.current === user.id) setCurrentProfile(prof);
      });
    }
  };

  const endUserSession = () => {
    setUserSession(GUEST_SESSION);
    setCurrentProfile(null);
  };

  const handleLogout = async () => {
    await signOut();
    setActiveTab('landing');
  };

  // Daily Search Gatekeeper Check
  const handleSearchAttempt = (): boolean => {
    if (userSession.isAuthenticated) return true;

    const currentDailyCount = getDailySearchCount();

    if (currentDailyCount >= DAILY_FREE_SEARCH_LIMIT) {
      setAuthModalReason('limit_reached');
      setAuthModalMode('signup');
      setIsAuthModalOpen(true);
      return false;
    }

    const newCount = currentDailyCount + 1;
    saveDailySearchCount(newCount);
    setSearchCount(newCount);
    return true;
  };

  const handleOpenAuth = (mode: AuthMode = 'signup') => {
    setAuthModalReason('user_click');
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleSearchSubmit = (query: string) => {
    const urlCheck = parseAndValidateGithubUrl(query);
    if (urlCheck.valid) {
      handleAnalyzeRepositoryUrl(query);
    } else if (handleSearchAttempt()) {
      setActiveSearchQuery(query);
      setActiveTab('search');
    }
  };

  const handleSelectProject = (project: Project) => {
    setSelectedProjectModal(project);
  };

  const handleCompareProject = (project: Project) => {
    if (!comparedProjects.some(p => p.id === project.id)) {
      if (comparedProjects.length >= 3) {
        setComparedProjects([...comparedProjects.slice(1), project]);
      } else {
        setComparedProjects([...comparedProjects, project]);
      }
    }
    setActiveTab('compare');
  };

  const handleRemoveFromCompare = (projectId: string) => {
    setComparedProjects(prev => prev.filter(p => p.id !== projectId));
  };

  const updatePrivateEvaluations = (next: Project[]) => {
    setPrivateEvaluations(next);
    try {
      writePreChecks(next);
    } catch {
      // Storage is full or blocked: the change lasts until the page is closed
    }
  };

  const handleSavePrivatePreCheck = (evalResult: Project) => {
    updatePrivateEvaluations([evalResult, ...privateEvaluations]);
    setActiveTab('dashboard');
  };

  return (
    <div className="min-h-screen flex flex-col bg-gh-bg text-gh-fg font-sans">
      
      {/* NAVBAR */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          // The menu item means "my profile" once signed in
          if (tab === 'profile' && userSession.isAuthenticated) setProfileTarget('');
          setActiveTab(tab);
        }}
        userSession={userSession}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
        savedCount={saved.items.length + privateEvaluations.length}
      />

      {/* MAIN VIEW CONTENT */}
      <main className="flex-1">
        {activeTab === 'landing' && (
          <LandingView
            setActiveTab={setActiveTab}
            onSearchSubmit={handleSearchSubmit}
            onSelectProjectObj={handleSelectProject}
          />
        )}

        {activeTab === 'search' && (
          <SearchDiscoveryView
            initialQuery={activeSearchQuery}
            onSelectProject={handleSelectProject}
            onCompareProject={handleCompareProject}
            onToggleSaveProject={(project) => saved.toggle(projectItem(project))}
            savedProjectIds={savedProjectIds}
            comparedProjectIds={comparedProjects.map(p => p.id)}
            isAuthenticated={userSession.isAuthenticated}
            searchCount={searchCount}
            onSearchAttempt={handleSearchAttempt}
            onOpenAuth={handleOpenAuth}
            onAnalyzeUrl={handleAnalyzeRepositoryUrl}
          />
        )}

        {activeTab === 'intelligence' && (
          <RepositoryIntelligenceView
            report={intelReport}
            isLoading={intelLoading}
            status={intelStatus}
            progress={intelProgress}
            currentStep={intelStep}
            errorCode={intelErrorCode}
            errorMessage={intelErrorMessage}
            onAnalyzeUrl={handleAnalyzeRepositoryUrl}
            onRetry={() => runAnalysis(lastAnalyzedUrl.current)}
            onSaveReport={(report) => saved.toggle(reportItem(report))}
            isSaved={Boolean(intelReport && saved.items.some(i => isSameItem(i, reportItem(intelReport))))}
            onOpenAuth={handleOpenAuth}
            onGoBack={() => setActiveTab('landing')}
          />
        )}

        {activeTab === 'suggestions' && (
          <ProjectSuggestionsView
            onToggleSaveIdea={(ideaId) => saved.toggle(ideaItem(ideaId))}
            savedIdeaIds={savedIdeaIds}
            onSelectIdeaForRecommender={() => setActiveTab('recommender')}
          />
        )}

        {activeTab === 'precheck' && (
          <PrivatePreCheckView
            onSaveEvaluation={handleSavePrivatePreCheck}
            onSearchAttempt={handleSearchAttempt}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileAnalyzerView
            currentUsername={profileTarget || userSession.username}
            onNavigateToRecommender={() => setActiveTab('recommender')}
            onSearchAttempt={handleSearchAttempt}
            onProfileLoaded={(prof) => {
              setCurrentProfile(prof);
              setProfileTarget(prof.username);
              if (!userSession.isAuthenticated) {
                setUserSession(prev => ({
                  ...prev,
                  username: prof.username,
                  name: prof.name,
                  avatarUrl: prof.avatarUrl
                }));
              }
            }}
          />
        )}

        {activeTab === 'recommender' && (
          <PersonalizedRecommenderView
            profile={currentProfile}
            onOpenAuth={() => handleOpenAuth('signup')}
            onSelectIdea={() => setActiveTab('suggestions')}
          />
        )}

        {activeTab === 'compare' && (
          <ProjectCompareMatrix
            comparedProjects={comparedProjects}
            onRemoveFromCompare={handleRemoveFromCompare}
            onClose={() => setActiveTab('search')}
          />
        )}

        {activeTab === 'dashboard' && (
          <SavedDashboardView
            savedProjects={savedProjects}
            savedIdeaIds={savedIdeaIds}
            privateEvaluations={privateEvaluations}
            savedIntelligenceReports={savedReports}
            onSelectProject={handleSelectProject}
            onRemoveSavedProject={(project) => saved.toggle(projectItem(project))}
            onRemoveSavedIdea={(ideaId) => saved.toggle(ideaItem(ideaId))}
            onSelectIntelligenceReport={(rep) => { setIntelReport(rep); setIntelStatus('completed'); setIntelErrorCode(undefined); setActiveTab('intelligence'); }}
            onRemoveSavedReport={(report) => saved.toggle(reportItem(report))}
            onRemovePrivateEvaluation={(ev) => updatePrivateEvaluations(privateEvaluations.filter(p => p !== ev))}
            isAuthenticated={userSession.isAuthenticated}
            onOpenAuth={() => handleOpenAuth('signup')}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'privacy' && <PrivacyPolicyView />}
        {activeTab === 'terms' && <TermsConditionsView />}
        {activeTab === 'cookie' && <CookiePolicyView />}
      </main>

      {/* FOOTER */}
      <Footer setActiveTab={setActiveTab} />

      {/* AI DEEP DIVE INSPECTOR MODAL */}
      <ProjectDetailModal
        project={selectedProjectModal}
        onClose={() => setSelectedProjectModal(null)}
        onToggleSave={() => {
          if (selectedProjectModal) saved.toggle(projectItem(selectedProjectModal));
        }}
        isSaved={selectedProjectModal ? savedProjectIds.includes(selectedProjectModal.id) : false}
        onCompare={handleCompareProject}
        onOpenReport={(project) => {
          setSelectedProjectModal(null);
          handleAnalyzeRepositoryUrl(project.repoUrl);
        }}
      />

      {/* AUTHENTICATION MODAL */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        reason={authModalReason}
      />

      {/* LANDING BOTTOM-RIGHT FLOATING TOAST (3 seconds auto-fade) */}
      <SearchQuotaToast
        isAuthenticated={userSession.isAuthenticated}
        remainingSearches={Math.max(0, DAILY_FREE_SEARCH_LIMIT - searchCount)}
        onOpenAuth={() => handleOpenAuth('signup')}
      />

      <SaveErrorNotice message={saved.error} onRetry={userId ? saved.retry : undefined} onDismiss={saved.dismissError} />

      <CookieBanner />
    </div>
  );
}

export default App;
