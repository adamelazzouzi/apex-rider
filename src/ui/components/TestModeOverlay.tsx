import { STRINGS } from '../strings';

interface TestModeOverlayProps {
  fps: number;
  isRacing: boolean;
  onFinishAtRank: (rank: number) => void;
}

const RANKS = [1, 2, 3, 4, 5, 6, 7, 8];

export function TestModeOverlay({ fps, isRacing, onFinishAtRank }: TestModeOverlayProps) {
  return (
    <div
      data-testid="test-mode-banner"
      className="fixed top-2 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 px-3 py-1 border text-[11px] font-semibold uppercase tracking-wider pointer-events-auto"
      style={{
        backgroundColor: 'rgba(16, 20, 24, 0.9)',
        borderColor: 'var(--state-warning)',
        color: 'var(--state-warning)',
        borderRadius: '4px',
      }}
    >
      <span>{STRINGS.testMode.banner}</span>
      <span aria-hidden="true">·</span>
      <span className="tabular-nums" style={{ color: 'var(--accent-tech)' }}>
        {STRINGS.testMode.fpsLabel(fps)}
      </span>

      {isRacing && (
        <div className="flex items-center gap-1 ml-1 pl-2 border-l" style={{ borderColor: 'rgba(242, 184, 75, 0.35)' }}>
          <span>{STRINGS.testMode.finishAtLabel}</span>
          {RANKS.map((r) => (
            <button
              key={r}
              type="button"
              data-testid={`test-finish-${r}`}
              className="px-1.5 py-0.5 border text-[11px] font-bold tabular-nums cursor-pointer"
              style={{
                backgroundColor: 'rgba(27, 35, 43, 0.95)',
                borderColor: 'var(--state-warning)',
                color: 'var(--text-primary)',
                borderRadius: '3px',
              }}
              onClick={() => onFinishAtRank(r)}
            >
              {r}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
