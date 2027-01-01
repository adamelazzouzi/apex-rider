import { AlertTriangle, Flag, Pause, RotateCcw } from 'lucide-react';
import type { HudSnapshot } from '../../game/core/types';
import { formatRaceTime } from '../../game/race/raceRules';
import { STRINGS } from '../strings';

interface RaceHudProps {
  hud: HudSnapshot;
  isTouch: boolean;
  onPause: () => void;
}

export function RaceHud({ hud, isTouch, onPause }: RaceHudProps) {
  const showCountdown = hud.phase === 'countdown' && hud.countdownValue > 0;
  const showBrakeCue =
    !showCountdown &&
    !hud.showGo &&
    !hud.recovering &&
    !hud.crashing &&
    !hud.wrongWay &&
    !hud.checkeredActive &&
    hud.brakeWarning !== 'none';

  const recoveryMessage =
    hud.recoveryReason === 'crash'
      ? STRINGS.hud.recoveringCrash(hud.recoveryRemaining.toFixed(1))
      : STRINGS.hud.recoveringOffTrack(hud.recoveryRemaining.toFixed(1));

  return (
    <>
      {/* Brief dark screen transition fade on severe crash */}
      {hud.crashFade > 0.01 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{ backgroundColor: `rgba(10, 12, 16, ${Math.min(0.92, hud.crashFade)})` }}
          aria-hidden="true"
        />
      )}

      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-pad sm:p-6">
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
              <span
                className="text-[11px] font-semibold tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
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
              <span
                className="text-[11px] font-semibold tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                {STRINGS.hud.lapLabel}
              </span>
              <span
                className="font-display font-bold tabular-nums text-3xl sm:text-4xl mt-0.5 flex items-baseline gap-1.5"
                data-testid="hud-lap"
                style={{ color: hud.isLastLap ? 'var(--state-warning)' : 'var(--text-primary)' }}
              >
                <span>
                  {hud.lap}
                  <span className="text-xl" style={{ color: 'var(--text-secondary)' }}>
                    /{hud.totalLaps}
                  </span>
                </span>
                {hud.isLastLap && (
                  <span
                    data-testid="hud-last-lap-badge"
                    className="inline-flex items-center gap-0.5 text-[10px] font-sans font-bold uppercase tracking-wider px-1.5 py-0.5 border"
                    style={{
                      color: 'var(--state-warning)',
                      borderColor: 'var(--state-warning)',
                      borderRadius: '3px',
                    }}
                  >
                    <Flag size={9} aria-hidden="true" />
                    {STRINGS.hud.lastLapBadge}
                  </span>
                )}
              </span>
            </div>

            <div className="w-px self-stretch" style={{ backgroundColor: 'var(--border-hairline)' }} />

            <div className="flex flex-col leading-none min-w-[82px]">
              <span
                className="text-[11px] font-semibold tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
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
                <div
                  className="hidden sm:block w-px self-stretch"
                  style={{ backgroundColor: 'var(--border-hairline)' }}
                />
                <div className="hidden sm:flex flex-col leading-none min-w-[74px]">
                  <span
                    className="text-[11px] font-semibold tracking-wider"
                    style={{ color: 'var(--text-secondary)' }}
                  >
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

          {hud.checkeredActive && (
            <div
              data-testid="hud-checkered"
              className="flex items-center gap-3 px-5 py-2 border font-display text-4xl sm:text-5xl font-bold uppercase tracking-wider hud-text-shadow"
              style={{
                backgroundColor: 'rgba(16, 20, 24, 0.85)',
                borderColor: 'var(--text-primary)',
                color: 'var(--text-primary)',
                borderRadius: '4px',
              }}
            >
              <Flag size={28} aria-hidden="true" />
              <span>{STRINGS.hud.checkeredFlag}</span>
            </div>
          )}

          {hud.crashing && (
            <div
              className="px-4 py-1.5 font-display text-3xl font-bold uppercase tracking-wider hud-text-shadow"
              style={{ color: 'var(--accent-racing)' }}
            >
              {STRINGS.hud.crashing}
            </div>
          )}

          {!hud.crashing && hud.recovering && (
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
              <span>{recoveryMessage}</span>
            </div>
          )}

          {!hud.crashing && !hud.recovering && hud.wrongWay && (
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

          {!hud.crashing && !hud.recovering && !hud.wrongWay && hud.offTrack && (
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

          {showBrakeCue && (
            <div
              data-testid="hud-brake-cue"
              className="px-4 py-1 font-display text-2xl sm:text-3xl font-bold uppercase tracking-widest hud-text-shadow"
              style={{
                color:
                  hud.brakeWarning === 'hard' ? 'var(--accent-racing)' : 'var(--state-warning)',
              }}
            >
              {STRINGS.hud.brakeCue}
            </div>
          )}

          {!showCountdown &&
            !hud.showGo &&
            !hud.checkeredActive &&
            !hud.crashing &&
            !hud.recovering &&
            !hud.wrongWay &&
            hud.noticeText && (
              <div
                className="px-5 py-1.5 font-display text-3xl font-bold uppercase tracking-wider hud-text-shadow"
                style={{ color: 'var(--text-primary)' }}
              >
                {hud.noticeText}
              </div>
            )}
        </div>

        {/* Bottom row: Camera label (desktop) + Speed readout */}
        <div
          className={`flex items-end ${isTouch ? 'justify-center pb-1' : 'justify-between'}`}
        >
          {!isTouch && (
            <div
              data-testid="hud-camera-label"
              className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider"
              style={{
                backgroundColor: 'rgba(16, 20, 24, 0.62)',
                borderRadius: '4px',
                color: 'var(--text-primary)',
              }}
            >
              {STRINGS.hud.cameraShort[hud.cameraMode]} · C
            </div>
          )}

          <div className="flex flex-col items-end gap-2">
            {hud.slipstreaming && (
              <div
                data-testid="hud-slipstream"
                className="flex items-center gap-1.5 px-3 py-1 border text-xs font-display font-bold uppercase tracking-widest"
                style={{
                  backgroundColor: 'rgba(16, 20, 24, 0.82)',
                  borderColor: 'var(--accent-tech)',
                  color: 'var(--accent-tech)',
                  borderRadius: '4px',
                }}
              >
                <span aria-hidden="true">»</span>
                <span>{STRINGS.hud.slipstream}</span>
              </div>
            )}
            <div
              className="flex items-baseline gap-2 px-4 py-2 border"
              style={{
                backgroundColor: 'var(--surface-hud)',
                borderColor: hud.slipstreaming ? 'var(--accent-tech)' : 'var(--border-hairline)',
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
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                {STRINGS.hud.speedUnit}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
