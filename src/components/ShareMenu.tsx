import React, { useEffect, useRef, useState } from 'react';
import { Check, Code, Link2, Linkedin, Share2, Twitter } from 'lucide-react';
import { ShareTarget } from '../services/shareLinks';

interface ShareMenuProps {
  target: ShareTarget;
  /** Prefilled post text, without the link */
  text: string;
}

const itemClass = 'w-full flex items-center gap-2 px-3 py-2 text-xs text-gh-fg hover:bg-gh-bg transition-colors text-left';

export const ShareMenu: React.FC<ShareMenuProps> = ({ target, text }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState<'link' | 'badge' | null>(null);
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const origin = window.location.origin;
  const link = origin + target.path;
  const badge = `[![GitScope](${origin}/api/share?format=svg&${target.query})](${link})`;

  useEffect(() => {
    if (!isOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const toggle = () => {
    setCopied(null);
    setManualCopy(null);
    setIsOpen(open => !open);
  };

  const copy = async (kind: 'link' | 'badge', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setManualCopy(null);
      setCopied(kind);
    } catch {
      // Clipboard access can be blocked: show the text so it can be copied by hand.
      setCopied(null);
      setManualCopy(value);
    }
  };

  const xUrl = `https://x.com/intent/post?${new URLSearchParams({ text, url: link })}`;
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url: link })}`;

  return (
    <div ref={rootRef} className="relative">
      <button onClick={toggle} aria-expanded={isOpen}
        className="gh-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
        <Share2 className="w-3.5 h-3.5" />
        <span>Share</span>
      </button>

      {isOpen && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-56 z-30 py-1 bg-gh-canvas border border-gh-border rounded-md shadow-2xl">
          <button onClick={() => copy('link', link)} className={itemClass}>
            {copied === 'link' ? <Check className="w-3.5 h-3.5 text-gh-success" /> : <Link2 className="w-3.5 h-3.5" />}
            {copied === 'link' ? 'Link copied' : 'Copy link'}
          </button>
          <a href={xUrl} target="_blank" rel="noopener noreferrer" className={itemClass}>
            <Twitter className="w-3.5 h-3.5" /> Post on X
          </a>
          <a href={linkedInUrl} target="_blank" rel="noopener noreferrer" className={itemClass}>
            <Linkedin className="w-3.5 h-3.5" /> Share on LinkedIn
          </a>
          <button onClick={() => copy('badge', badge)} className={itemClass}>
            {copied === 'badge' ? <Check className="w-3.5 h-3.5 text-gh-success" /> : <Code className="w-3.5 h-3.5" />}
            {copied === 'badge' ? 'Badge copied' : 'Copy README badge'}
          </button>
          {manualCopy && (
            <input readOnly autoFocus value={manualCopy} onFocus={e => e.target.select()} aria-label="Text to copy"
              className="gh-input mx-3 my-2 w-[calc(100%-1.5rem)] text-[11px] font-mono" />
          )}
        </div>
      )}
    </div>
  );
};
