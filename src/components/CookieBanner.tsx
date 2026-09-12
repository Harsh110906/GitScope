import React, { useState, useEffect } from 'react';
import { Cookie, X } from 'lucide-react';

export const CookieBanner: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('gitscope_cookie_consent');
    if (!consent) {
      setIsVisible(true);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('gitscope_cookie_consent', 'accepted');
    setIsVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem('gitscope_cookie_consent', 'declined');
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 animate-in slide-in-from-bottom-5">
      <div className="max-w-4xl mx-auto bg-gh-canvas border border-gh-border rounded-lg shadow-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-gh-accent/10 text-gh-accent rounded-full shrink-0">
            <Cookie className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm text-gh-fg font-medium">We use cookies</p>
            <p className="text-xs text-gh-fgMuted mt-1">
              We use strictly necessary cookies to ensure our platform works securely. 
              We do not track you across the web.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
          <button 
            onClick={handleDecline} 
            className="flex-1 sm:flex-none px-4 py-2 text-xs font-medium text-gh-fgMuted hover:text-gh-fg bg-gh-bg border border-gh-border rounded-md hover:bg-gh-border transition-colors"
          >
            Decline
          </button>
          <button 
            onClick={handleAccept} 
            className="flex-1 sm:flex-none px-4 py-2 text-xs font-medium text-white bg-gh-accent hover:bg-gh-accentHover border border-transparent rounded-md transition-colors"
          >
            Accept Necessary
          </button>
          <button 
            onClick={handleDecline} 
            className="p-2 text-gh-fgSubtle hover:text-gh-fg transition-colors"
            aria-label="Close cookie banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
