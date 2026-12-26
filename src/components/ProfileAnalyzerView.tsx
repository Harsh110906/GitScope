import React, { useState, useEffect } from 'react';
import { Search, UserCheck, CheckCircle2, TrendingUp, Code, ArrowRight, CircleAlert } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { ProfileEvaluation } from '../types';
import { fetchGithubUserProfile } from '../services/githubService';
import { parseShareTarget } from '../services/shareLinks';
import { ShareMenu } from './ShareMenu';

interface ProfileAnalyzerViewProps {
  currentUsername: string;
  onNavigateToRecommender: () => void;
  onProfileLoaded?: (profile: ProfileEvaluation) => void;
  onSearchAttempt?: () => boolean;
}

export const ProfileAnalyzerView: React.FC<ProfileAnalyzerViewProps> = ({
  currentUsername, onNavigateToRecommender, onProfileLoaded, onSearchAttempt
}) => {
  const [handle, setHandle] = useState(currentUsername || '');
  const [profile, setProfile] = useState<ProfileEvaluation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const load = async (u: string) => {
    if (!u.trim()) return;
    setIsLoading(true);
    setHasSearched(true);
    const prof = await fetchGithubUserProfile(u.trim());
    setProfile(prof);
    if (prof && onProfileLoaded) {
      onProfileLoaded(prof);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    // Skip the profile that was just loaded from the search box
    if (currentUsername && currentUsername.toLowerCase() !== profile?.username.toLowerCase()) {
      setHandle(currentUsername);
      load(currentUsername);
    }
  }, [currentUsername]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim()) return;
    if (onSearchAttempt && !onSearchAttempt()) return;
    load(handle.trim());
  };

  const shareTarget = profile && parseShareTarget(profile.username);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      
      <div>
        <h1 className="text-xl font-bold text-gh-fg flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-gh-fgMuted" /> Profile Analyzer
        </h1>
        <p className="text-[13px] text-gh-fgMuted mt-0.5">See how any public GitHub profile looks to visitors, and what to improve.</p>
      </div>

      <form onSubmit={handleSearch} className="max-w-xl">
        <div className="flex items-center gap-2 bg-gh-bg border border-gh-border rounded-md p-1.5 focus-within:border-gh-accent transition-colors">
          <Search className="w-4 h-4 text-gh-fgSubtle ml-2 shrink-0" />
          <input type="text" value={handle} onChange={e => setHandle(e.target.value)}
            placeholder="Enter GitHub username (e.g. torvalds, gaearon)" className="flex-1 bg-transparent text-sm text-gh-fg font-mono focus:outline-none placeholder:text-gh-fgSubtle py-1" />
          <button type="submit" disabled={isLoading} className="gh-btn-primary shrink-0">
            {isLoading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Analyze'}
          </button>
        </div>
      </form>

      {isLoading ? (
        <div className="py-16 text-center">
          <div className="w-8 h-8 border-3 border-gh-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gh-fgMuted">Fetching public GitHub data for @{handle}…</p>
        </div>
      ) : profile ? (
        <div className="space-y-5">
          
          {/* Profile Card */}
          <div className="gh-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <img src={profile.avatarUrl} alt={profile.username}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-gh-border object-cover shrink-0" />
              <div className="min-w-0">
                <h2 className="font-bold text-base sm:text-lg text-gh-fg truncate">{profile.name}</h2>
                <p className="text-xs text-gh-fgMuted font-mono truncate">@{profile.username}</p>
                <p className="text-xs text-gh-fgMuted mt-1 max-w-md line-clamp-2">{profile.bio}</p>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-gh-fgSubtle mt-1.5 font-mono">
                  <span>{profile.publicRepos} repos</span>
                  <span>·</span>
                  <span>{profile.followers} followers</span>
                  <span>·</span>
                  <span>{profile.totalStars.toLocaleString()} stars{profile.isPartial ? ' (latest 100 repos)' : ''}</span>
                  <span>·</span>
                  <span>{profile.accountAgeYears < 1 ? 'Joined this year' : `${profile.accountAgeYears} year${profile.accountAgeYears === 1 ? '' : 's'} on GitHub`}</span>
                </div>
                {profile.topTopics && profile.topTopics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {profile.topTopics.map(topic => (
                      <span key={topic} className="text-[10px] font-medium bg-gh-accent/10 text-gh-accent px-1.5 py-0.5 rounded border border-gh-accent/20">
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="gh-card p-3 sm:p-4 text-center shrink-0 w-full sm:w-auto min-w-[150px]">
              <div className="text-[10px] sm:text-[11px] text-gh-fgSubtle uppercase mb-1">Profile Score</div>
              <div className="text-2xl font-bold text-gh-accent">{profile.overallScore}<span className="text-sm font-normal text-gh-fgMuted">/100</span></div>
              {shareTarget && (
                <div className="mt-2 flex justify-center">
                  <ShareMenu target={shareTarget} text={`@${profile.username}'s GitHub profile scores ${profile.overallScore}/100 on GitScope`} />
                </div>
              )}
            </div>
          </div>

          {/* Score Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {profile.scoreBreakdown.map(a => (
              <div key={a.label} className="bg-gh-bg border border-gh-borderMuted rounded-md p-3 text-center">
                <div className="text-[11px] text-gh-fgSubtle uppercase">{a.label}</div>
                <div className="text-xl font-bold text-gh-fg">{a.value}<span className="text-sm font-normal text-gh-fgMuted">/100</span></div>
              </div>
            ))}
          </div>
          <p className="text-xs text-gh-fgMuted">
            Based on {profile.originalRepos} original public {profile.originalRepos === 1 ? 'repository' : 'repositories'}{profile.isPartial ? ' among the 100 most recently pushed' : ''}. Activity: latest push. Reach: stars and followers. Documentation: descriptions, licenses and topics. Projects: 10 points per repository, up to 100. It does not measure skill or seniority.
          </p>

          {/* Languages + Strengths */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="gh-card p-4">
              <h3 className="text-xs font-semibold text-gh-fgMuted uppercase mb-3 flex items-center gap-1"><Code className="w-3.5 h-3.5" /> Top Languages</h3>
              {profile.topLanguages.length === 0 ? <p className="text-[13px] text-gh-fgMuted">No languages detected yet.</p> : <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={profile.topLanguages} layout="vertical" margin={{ top: 5, right: 15, bottom: 5, left: 5 }}>
                    <XAxis type="number" domain={[0, 100]} stroke="#30363d" tick={{ fontSize: 10, fill: '#8b949e' }} />
                    <YAxis type="category" dataKey="name" stroke="#30363d" tick={{ fontSize: 11, fill: '#e6edf3' }} width={75} />
                    <Tooltip contentStyle={{ backgroundColor: '#161b22', borderColor: '#30363d', borderRadius: '6px', fontSize: '12px', color: '#e6edf3' }} />
                    <Bar dataKey="percentage" fill="#58a6ff" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>}
            </div>
            <div className="gh-card p-4 border-green-500/15">
              <h3 className="text-xs font-semibold text-gh-success uppercase mb-3 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Strengths</h3>
              {profile.keyStrengths.length === 0 && <p className="text-[13px] text-gh-fgMuted">Nothing stands out yet.</p>}
              <ul className="space-y-2">{profile.keyStrengths.map((s, i) => (
                <li key={i} className="text-[13px] text-gh-fg flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-gh-success mt-1.5 shrink-0" />{s}</li>
              ))}</ul>
            </div>
          </div>

          {/* Recommendations */}
          <div className="gh-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gh-fg flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-gh-accent" /> Profile Upgrade Recommendations</h3>
              <button onClick={onNavigateToRecommender} className="gh-btn-primary text-xs">
                View Blueprints <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {profile.recommendedActions.length === 0 && <p className="text-[13px] text-gh-fgMuted">Every check passed. Nothing to recommend.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {profile.recommendedActions.map((a, i) => (
                <div key={i} className="bg-gh-bg border border-gh-borderMuted rounded-md p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-gh-fgMuted bg-gh-canvas px-2 py-0.5 rounded border border-gh-borderMuted">{a.area}</span>
                    <span className={`text-[11px] font-semibold ${a.priority === 'High' ? 'text-gh-danger' : 'text-gh-warning'}`}>{a.priority}</span>
                  </div>
                  <h4 className="font-semibold text-[13px] text-gh-fg">{a.title}</h4>
                  <p className="text-xs text-gh-fgMuted leading-relaxed">{a.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : hasSearched ? (
        <div className="py-16 text-center gh-card p-8 space-y-3">
          <CircleAlert className="w-10 h-10 text-gh-fgSubtle mx-auto" />
          <h3 className="font-semibold text-gh-fg">GitHub User Not Found or Rate Limited</h3>
          <p className="text-xs text-gh-fgMuted max-w-md mx-auto">
            Please check the username spelling. If it is correct, GitHub may be rate limiting requests, so try again in a few minutes.
          </p>
        </div>
      ) : (
        <div className="py-16 text-center gh-card p-8 space-y-3">
          <UserCheck className="w-10 h-10 text-gh-fgSubtle mx-auto" />
          <h3 className="font-semibold text-gh-fg">No Profile Analyzed Yet</h3>
          <p className="text-xs text-gh-fgMuted max-w-md mx-auto">
            Enter any public GitHub username above (e.g. <code className="text-gh-accent cursor-pointer" onClick={() => { setHandle('torvalds'); load('torvalds'); }}>torvalds</code>, <code className="text-gh-accent cursor-pointer" onClick={() => { setHandle('gaearon'); load('gaearon'); }}>gaearon</code>) to inspect repository statistics, top languages, and what to improve.
          </p>
        </div>
      )}
    </div>
  );
};
