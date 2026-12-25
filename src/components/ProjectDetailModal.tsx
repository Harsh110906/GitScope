import React from 'react';
import { X, ExternalLink, FileSearch, CheckCircle2, AlertTriangle, TrendingUp, Bookmark, Layers } from 'lucide-react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { Project } from '../types';

interface ProjectDetailModalProps {
  project: Project | null;
  onClose: () => void;
  onToggleSave: (projectId: string) => void;
  isSaved: boolean;
  onCompare: (project: Project) => void;
  onOpenReport: (project: Project) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project, onClose, onToggleSave, isSaved, onCompare, onOpenReport
}) => {
  if (!project) return null;

  const isDraft = Boolean(project.isPrivatePreCheck);
  const radarData = project.scoreBreakdown.map(a => ({ subject: a.label, value: a.value }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl bg-gh-canvas border border-gh-border rounded-lg shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-gh-border flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="font-bold text-base sm:text-lg text-gh-fg truncate">{project.name}</h2>
            <p className="text-xs text-gh-fgMuted font-mono truncate">{project.owner.login} · {project.domain}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-gh-fgMuted hover:text-gh-fg hover:bg-gh-card active:scale-95 shrink-0"
            aria-label="Close details modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-4 sm:p-5 space-y-5 sm:space-y-6 overflow-y-auto flex-1">
          
          {/* Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-2.5 sm:p-3 text-center">
              <div className="text-[10px] sm:text-[11px] text-gh-fgSubtle uppercase">Score</div>
              <div className="text-lg sm:text-xl font-bold text-gh-fg">{project.numericScore}<span className="text-xs sm:text-sm font-normal text-gh-fgMuted">/100</span></div>
            </div>
            <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-2.5 sm:p-3 text-center">
              <div className="text-[10px] sm:text-[11px] text-gh-fgSubtle uppercase">Status</div>
              <div className="text-lg sm:text-xl font-bold text-gh-accent">{project.status}</div>
            </div>
            <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-2.5 sm:p-3 text-center">
              <div className="text-[10px] sm:text-[11px] text-gh-fgSubtle uppercase">Stars</div>
              <div className="text-lg sm:text-xl font-bold text-yellow-400">{isDraft ? '—' : project.stars.toLocaleString()}</div>
            </div>
            <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-2.5 sm:p-3 text-center">
              <div className="text-[10px] sm:text-[11px] text-gh-fgSubtle uppercase">Last Push</div>
              <div className="text-lg sm:text-xl font-bold text-gh-fg">{project.lastPush}</div>
            </div>
          </div>

          {/* Summary + Radar */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <div className="space-y-3">
              <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-3.5 sm:p-4">
                <h4 className="text-xs font-semibold text-gh-fgMuted uppercase mb-1.5">Description</h4>
                <p className="text-xs sm:text-[13px] text-gh-fg leading-relaxed">{project.description}</p>
              </div>
              <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-3.5 sm:p-4">
                <h4 className="text-xs font-semibold text-gh-fgMuted uppercase mb-1.5">How this is scored</h4>
                <p className="text-xs sm:text-[13px] text-gh-fg leading-relaxed">{isDraft
                  ? 'Based only on the answers you gave in the pre-check form.'
                  : 'A quick score from public GitHub details: recent pushes, stars and forks, how complete the listing is, and whether it is licensed and open to issues. Open the full report to check its files, tests, CI and security.'}</p>
              </div>
            </div>
            <div className="bg-gh-bg border border-gh-borderMuted rounded-md p-3.5 sm:p-4 h-64">
              <h4 className="text-xs font-semibold text-gh-fgMuted uppercase mb-1 text-center">Score Breakdown</h4>
              <ResponsiveContainer width="100%" height="90%">
                <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                  <PolarGrid stroke="#30363d" />
                  <PolarAngleAxis dataKey="subject" stroke="#8b949e" tick={{ fill: '#8b949e', fontSize: 10 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#21262d" />
                  <Radar dataKey="value" stroke="#58a6ff" fill="#58a6ff" fillOpacity={0.2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Strengths & Weaknesses */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div className="bg-gh-bg border border-green-500/20 rounded-md p-3.5 sm:p-4">
              <h4 className="text-xs font-semibold text-gh-success uppercase mb-2 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Strengths</h4>
              <ul className="space-y-1.5">{project.strengths.map((s, i) => (
                <li key={i} className="text-xs sm:text-[13px] text-gh-fg flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-gh-success mt-1.5 shrink-0" /><span>{s}</span></li>
              ))}</ul>
            </div>
            <div className="bg-gh-bg border border-yellow-500/20 rounded-md p-3.5 sm:p-4">
              <h4 className="text-xs font-semibold text-gh-warning uppercase mb-2 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Gaps</h4>
              <ul className="space-y-1.5">{project.weaknesses.map((w, i) => (
                <li key={i} className="text-xs sm:text-[13px] text-gh-fg flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-gh-warning mt-1.5 shrink-0" /><span>{w}</span></li>
              ))}</ul>
            </div>
          </div>

          {/* Improvement Steps */}
          {project.improvementSteps.length > 0 && <div className="bg-gh-bg border border-gh-accent/20 rounded-md p-3.5 sm:p-4">
            <h4 className="text-xs font-semibold text-gh-accent uppercase mb-3 flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> What to improve</h4>
            <div className="space-y-2">
              {project.improvementSteps.map((s, i) => (
                <div key={i} className="flex items-start gap-2.5 sm:gap-3 p-2.5 bg-gh-canvas border border-gh-borderMuted rounded-md">
                  <span className="w-5 h-5 rounded-full bg-gh-accent/20 text-gh-accent text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                  <p className="text-xs sm:text-[13px] text-gh-fg">{s}</p>
                </div>
              ))}
            </div>
          </div>}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-gh-border flex flex-wrap items-center justify-between gap-2 shrink-0 bg-gh-canvas">
          <div className="flex items-center gap-2">
            <button onClick={() => onToggleSave(project.id)}
              className={`gh-btn-secondary text-xs py-1.5 px-3 ${isSaved ? 'text-gh-accent border-gh-accent/30' : ''}`}>
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} /> {isSaved ? 'Saved' : 'Save'}
            </button>
            {!isDraft && <button onClick={() => onCompare(project)} className="gh-btn-secondary text-xs py-1.5 px-3">
              <Layers className="w-3.5 h-3.5" /> Compare
            </button>}
          </div>
          {!isDraft && <div className="flex items-center gap-2">
          <button onClick={() => onOpenReport(project)} className="gh-btn-secondary text-xs py-1.5 px-3">
            <FileSearch className="w-3.5 h-3.5" /> Full report
          </button>
          <a href={project.repoUrl} target="_blank" rel="noopener noreferrer" className="gh-btn-primary text-xs py-1.5 px-3.5">
            View on GitHub <ExternalLink className="w-3.5 h-3.5" />
          </a>
          </div>}
        </div>
      </div>
    </div>
  );
};
