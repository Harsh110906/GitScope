import React from 'react';
import { GitBranch, Mail, LifeBuoy } from 'lucide-react';

interface FooterProps {
  setActiveTab: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ setActiveTab }) => {
  return (
    <footer className="w-full border-t border-gh-border bg-gh-canvas mt-16">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-10">
          
          <div className="col-span-2 md:col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <img src="/logo.png" alt="GitScope Logo" className="w-7 h-7 rounded-md object-contain" />
              <span className="font-semibold text-sm text-gh-fg">GitScope</span>
            </div>
            <p className="text-xs text-gh-fgMuted leading-relaxed mb-3">
              GitHub project intelligence platform. Discover, analyze, compare, and improve.
            </p>
            <div className="pt-2 border-t border-gh-borderMuted text-xs mb-3">
              <span className="text-gh-fgSubtle font-medium block mb-1">Company Details:</span>
              <p className="text-gh-fgMuted">
                GitScope Inc.<br />
                123 Developer Way, Suite 404<br />
                San Francisco, CA 94107
              </p>
            </div>
            <div className="pt-2 border-t border-gh-borderMuted text-xs">
              <span className="text-gh-fgSubtle font-medium block mb-1">Customer Support & Feedback:</span>
              <a
                href="mailto:gitscopesupport@gmail.com"
                className="text-gh-accent hover:underline flex items-center gap-1.5 font-medium text-[12px] break-all"
                aria-label="Email Customer Support"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>gitscopesupport@gmail.com</span>
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-gh-fg mb-3 uppercase tracking-wider">Platform</h4>
            <ul className="space-y-1.5 text-[13px]">
              <li><button onClick={() => setActiveTab('search')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Explore Projects">Explore Projects</button></li>
              <li><button onClick={() => setActiveTab('suggestions')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Project Ideas">Project Ideas</button></li>
              <li><button onClick={() => setActiveTab('precheck')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Pre-Check">Pre-Check</button></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-gh-fg mb-3 uppercase tracking-wider">Analyze</h4>
            <ul className="space-y-1.5 text-[13px]">
              <li><button onClick={() => setActiveTab('profile')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Profile Analyzer">Profile Analyzer</button></li>
              <li><button onClick={() => setActiveTab('recommender')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Recommendations">Recommendations</button></li>
              <li><button onClick={() => setActiveTab('compare')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Compare Projects">Compare Projects</button></li>
            </ul>
          </div>

          <div className="col-span-2 md:col-span-1">
            <h4 className="text-xs font-semibold text-gh-fg mb-3 uppercase tracking-wider">Legal</h4>
            <ul className="space-y-1.5 text-[13px]">
              <li><button onClick={() => setActiveTab('privacy')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Privacy Policy">Privacy Policy</button></li>
              <li><button onClick={() => setActiveTab('terms')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Terms & Conditions">Terms & Conditions</button></li>
              <li><button onClick={() => setActiveTab('cookie')} className="text-gh-fgMuted hover:text-gh-accent transition-colors" aria-label="Cookie Policy">Cookie Policy</button></li>
            </ul>
          </div>

        </div>

        <div className="pt-6 border-t border-gh-borderMuted flex flex-col sm:flex-row items-center justify-between text-xs text-gh-fgSubtle gap-3 text-center sm:text-left">
          <p>© {new Date().getFullYear()} GitScope. Built for developers.</p>
          <div className="flex items-center gap-4">
            <a href="mailto:gitscopesupport@gmail.com" className="hover:text-gh-fg transition-colors flex items-center gap-1" aria-label="Contact Support">
              <Mail className="w-3 h-3 shrink-0" /> Contact Support
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
