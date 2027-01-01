import { useEffect, useState } from 'react';
import { STRINGS } from '../strings';

/**
 * Indeterminate startup loading overlay with APEX RIDER branding and control hint.
 * Never displays a fake percentage bar.
 */
export function LoadingOverlay() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center safe-pad"
      style={{ backgroundColor: 'var(--bg-main)' }}
      role="status"
      aria-live="polite"
      data-testid="loading-overlay"
    >
      <div className="flex flex-col items-center gap-5 max-w-md w-full">
        <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-wider m-0 leading-none">
          <span style={{ color: 'var(--text-primary)' }}>APEX</span>{' '}
          <span style={{ color: 'var(--accent-racing)' }}>RIDER</span>
        </h1>

        <div
          className="w-60 h-1.5 overflow-hidden relative"
          style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '2px' }}
          aria-hidden="true"
        >
          <div
            className="absolute inset-y-0 w-24 apex-loading-bar"
            style={{ backgroundColor: 'var(--accent-racing)' }}
          />
        </div>

        <p className="m-0 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
          {STRINGS.loading.label}
        </p>

        <p className="m-0 text-xs tracking-wide" style={{ color: 'var(--accent-tech)' }}>
          {STRINGS.loading.tip}
        </p>

        {slow && (
          <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.loading.slowHint}
          </p>
        )}
      </div>
    </div>
  );
}
