import { Pause, AlertTriangle, RotateCcw } from 'lucide-react';
import { formatRaceTime } from '../../game/race/raceRules';
import type { HudSnapshot } from '../../game/core/types';
import { STRINGS } from '../strings';

interface RaceHudProps {
  hud: HudSnapshot;
  isTouch: boolean;
  onPause: () => void;
}

export function RaceHud({ hud, isTouch, onPause }: RaceHudProps) {
  const showCountdown = hud.phase === 'countdown' && hud.countdownValue > 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top row: Telemetry corner + Pause button */}
      <div className="flex items-start justify-between gap-4">
        <div
          className="flex items-stretch gap-4 px-4 py-2.5 border"
          style={{
            backgroundColor: 'var(--surface-hud)',
            borderColor: 'var(--border-hairline)',
            borderRadius: '6px',
          }}
        >
          <div className="flex flex-col leading-none">
            <span className="text-[11px] font-semibold tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.hud.positionLabel}
            </span>
            <span
              className="font-display font-bold tabular-nums text-3xl sm:text-4xl mt-0.5"
              data-testid="hud-position"
              style={{ color: 'var(--accent-racing)' }}
            >
              {hud.position}
              <span className="text-xl" style={{ color: 'var(--text-secondary)' }}>
                /{hud.totalRiders}
              </span>
            </span>
          </div>

          <div className="w-px self-stretch" style={{ backgroundColor: 'var(--border-hairline)' }} />

          <div className="flex flex-col leading-none">
            <span className="text-[11px] font-semibold tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.hud.lapLabel}
            </span>
            <span
              className="font-display font-bold tabular-nums text-3xl sm:text-4xl mt-0.5"
              data-testid="hud-lap"
              style={{ color: 'var(--text-primary)' }}
            >
              {hud.lap}
              <span className="text-xl" style={{ color: 'var(--text-secondary)' }}>
                /{hud.totalLaps}
              </span>
            </span>
          </div>

          <div className="w-px self-stretch" style={{ backgroundColor: 'var(--border-hairline)' }} />

          <div className="flex flex-col leading-none min-w-[82px]">
            <span className="text-[11px] font-semibold tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.hud.timeLabel}
            </span>
            <span
              className="font-display font-bold tabular-nums text-2xl sm:text-3xl mt-1"
              data-testid="hud-time"
              style={{ color: 'var(--text-primary)' }}
            >
              {formatRaceTime(hud.raceTime)}
            </span>
          </div>

          {hud.bestLapTime !== null && (
            <>
              <div className="hidden sm:block w-px self-stretch" style={{ backgroundColor: 'var(--border-hairline)' }} />
              <div className="hidden sm:flex flex-col leading-none min-w-[74px]">
                <span className="text-[11px] font-semibold tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  {STRINGS.hud.bestLapLabel}
                </span>
                <span
                  className="font-display font-semibold tabular-nums text-2xl mt-1"
                  style={{ color: 'var(--accent-tech)' }}
                >
                  {formatRaceTime(hud.bestLapTime)}
                </span>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label={STRINGS.hud.pauseAria}
          className="pointer-events-auto flex items-center justify-center w-11 h-11 border rounded-md cursor-pointer"
          style={{
            backgroundColor: 'var(--surface-hud)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
        >
          <Pause size={20} strokeWidth={2.2} />
        </button>
      </div>

      {/* Center dynamic notices & countdown (lifted above player bike silhouette) */}
      <div className="flex-1 flex flex-col items-center justify-center pb-28 sm:pb-36 gap-3 pointer-events-none">
        {showCountdown && (
          <div
            data-testid="hud-countdown"
            className="font-display font-bold tabular-nums text-8xl sm:text-9xl leading-none hud-text-shadow"
            style={{ color: 'var(--text-primary)' }}
          >
            {hud.countdownValue}
          </div>
        )}

        {hud.showGo && (
          <div
            data-testid="hud-go"
            className="font-display font-bold text-7xl sm:text-8xl leading-none tracking-wider hud-text-shadow"
            style={{ color: 'var(--state-success)' }}
          >
            {STRINGS.hud.goText}
          </div>
        )}

        {hud.recovering && (
          <div
            className="flex items-center gap-2 px-4 py-2 border text-sm font-semibold tabular-nums"
            style={{
              backgroundColor: 'rgba(27, 35, 43, 0.92)',
              borderColor: 'var(--state-warning)',
              color: 'var(--state-warning)',
              borderRadius: '4px',
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>{STRINGS.hud.recovering(hud.recoveryRemaining.toFixed(1))}</span>
          </div>
        )}

        {!hud.recovering && hud.wrongWay && (
          <div
            className="flex items-center gap-2 px-4 py-2 border font-display text-xl font-bold uppercase tracking-wider"
            style={{
              backgroundColor: 'rgba(27, 35, 43, 0.92)',
              borderColor: 'var(--accent-racing)',
              color: 'var(--accent-racing)',
              borderRadius: '4px',
            }}
          >
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{STRINGS.hud.wrongWay}</span>
          </div>
        )}

        {!hud.recovering && !hud.wrongWay && hud.offTrack && (
          <div
            className="flex items-center gap-2 px-3.5 py-1.5 border text-sm font-semibold uppercase tracking-wide"
            style={{
              backgroundColor: 'rgba(27, 35, 43, 0.88)',
              borderColor: 'var(--state-warning)',
              color: 'var(--state-warning)',
              borderRadius: '4px',
            }}
          >
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{STRINGS.hud.offTrack}</span>
          </div>
        )}

        {!showCountdown && !hud.showGo && !hud.recovering && !hud.wrongWay && hud.noticeText && (
          <div
            className="px-5 py-1.5 font-display text-3xl font-bold uppercase tracking-wider hud-text-shadow"
            style={{ color: 'var(--text-primary)' }}
          >
            {hud.noticeText}
          </div>
        )}
      </div>

      {/* Bottom row: Speed readout (centered high enough on touch so thumbs never cover it) */}
      <div className={`flex items-end ${isTouch ? 'justify-center pb-1' : 'justify-end'}`}>
        <div
          className="flex items-baseline gap-2 px-4 py-2 border"
          style={{
            backgroundColor: 'var(--surface-hud)',
            borderColor: 'var(--border-hairline)',
            borderRadius: '6px',
          }}
        >
          <span
            className="font-display font-bold tabular-nums text-4xl sm:text-5xl leading-none"
            data-testid="hud-speed"
            style={{ color: 'var(--text-primary)' }}
          >
            {hud.speedKmh}
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.hud.speedUnit}
          </span>
        </div>
      </div>
    </div>
  );
}
