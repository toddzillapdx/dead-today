'use client';

import { useState } from 'react';

interface ShareButtonProps {
  /** Called at click time so the link reflects the current state. */
  getUrl: () => string;
  /** Title for the phone's share sheet. */
  title: string;
  label?: string;
  className?: string;
}

/**
 * Share a link: phone share sheet where available, otherwise copy to the
 * clipboard, and as a last resort show the link to copy by hand.
 */
export function ShareButton({ getUrl, title, label = 'Share', className = '' }: ShareButtonProps) {
  const [note, setNote] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  const share = async () => {
    const url = getUrl();
    setNote('');
    setManualUrl('');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // user closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote('Link copied');
    } catch {
      setManualUrl(url);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-dt-1">
      <button
        type="button"
        onClick={share}
        className={`inline-flex items-center gap-dt-2 rounded-dt-lg border border-dt px-dt-4 py-dt-2 text-sm hover:bg-dt-raised transition ${className}`}
        style={{ borderColor: 'rgba(255,255,255,0.25)' }}
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13" />
        </svg>
        {label}
      </button>
      <span role="status" aria-live="polite" className="text-dt-text-subtle text-xs min-h-[1rem]">
        {note}
      </span>
      {manualUrl && (
        <input
          readOnly
          value={manualUrl}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Share link"
          className="w-full min-w-[16rem] px-dt-3 py-dt-2 rounded-dt-lg bg-dt-surface text-xs text-dt-bone"
        />
      )}
    </div>
  );
}
