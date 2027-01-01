import { useState } from 'react';
import { STRINGS } from '../strings';

interface CreditsScreenProps {
  testMode: boolean;
  onEnableTestMode: () => void;
  onExitTestMode: () => void;
  onBack: () => void;
}

export function CreditsScreen({
  testMode,
  onEnableTestMode,
  onExitTestMode,
  onBack,
}: CreditsScreenProps) {
  const [taps, setTaps] = useState(0);

  const handleVersionTap = (): void => {
    if (testMode) return;
    const next = taps + 1;
    setTaps(next);
    if (next >= 5) {
      setTaps(0);
      onEnableTestMode();
    }
  };

  const remaining = Math.max(0, 5 - taps);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto safe-pad"
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.92)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-title"
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto p-5 sm:p-6 border flex flex-col gap-3.5"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <h1
          id="credits-title"
          className="font-display text-4xl font-bold uppercase tracking-wider m-0"
        >
          {STRINGS.credits.title}
        </h1>

        <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
          <strong>{STRINGS.brand}</strong> — {STRINGS.credits.concept}
        </p>
        <p className="m-0 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {STRINGS.credits.tech}
        </p>

        <div className="pt-3 border-t flex flex-col gap-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.credits.toolsTitle}
          </span>
          <ul className="m-0 p-0 list-none flex flex-col gap-1 text-xs">
            {STRINGS.credits.toolsList.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--text-primary)' }}>{item.name}</span>
                <span className="tabular-nums" style={{ color: 'var(--accent-tech)' }}>{item.license}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="pt-3 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.credits.versionLabel}
          </span>
          <button
            type="button"
            data-testid="credits-version"
            className="font-display text-lg font-bold tabular-nums px-3 py-1 border cursor-pointer"
            style={{
              backgroundColor: 'rgba(16, 20, 24, 0.7)',
              borderColor: testMode ? 'var(--state-warning)' : 'var(--border-hairline)',
              color: testMode ? 'var(--state-warning)' : 'var(--accent-tech)',
              borderRadius: '4px',
            }}
            onClick={handleVersionTap}
          >
            {STRINGS.version}
          </button>
        </div>

        {!testMode && taps > 0 && (
          <p className="m-0 text-xs text-right" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.credits.tapHint(remaining)}
          </p>
        )}

        {testMode && (
          <div
            className="p-3 border flex flex-col gap-2"
            style={{
              backgroundColor: 'rgba(242, 184, 75, 0.12)',
              borderColor: 'var(--state-warning)',
              borderRadius: '4px',
            }}
          >
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--state-warning)' }}>
              {STRINGS.credits.testModeActive}
            </span>
            <button
              type="button"
              data-testid="exit-test-mode"
              className="apex-btn apex-btn-secondary text-xs py-1.5"
              onClick={onExitTestMode}
            >
              {STRINGS.credits.exitTestMode}
            </button>
          </div>
        )}

        <button type="button" className="apex-btn apex-btn-primary w-full mt-2" onClick={onBack}>
          {STRINGS.credits.back}
        </button>
      </div>
    </div>
  );
}
