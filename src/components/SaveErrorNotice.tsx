import React from 'react';
import { AlertCircle, X } from 'lucide-react';

interface SaveErrorNoticeProps {
  message: string;
  onRetry?: () => void;
  onDismiss: () => void;
}

export const SaveErrorNotice: React.FC<SaveErrorNoticeProps> = ({ message, onRetry, onDismiss }) => {
  if (!message) return null;
  return (
    <div role="alert" className="fixed top-16 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 bg-gh-canvas border border-red-500/40 rounded-lg shadow-2xl p-3 flex items-start gap-2.5">
      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
      <p className="flex-1 text-xs text-gh-fg leading-relaxed">
        {message}{' '}
        {onRetry && <button onClick={onRetry} className="text-gh-accent font-semibold hover:underline">Reload saved items</button>}
      </p>
      <button onClick={onDismiss} aria-label="Dismiss" className="text-gh-fgMuted hover:text-gh-fg">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
