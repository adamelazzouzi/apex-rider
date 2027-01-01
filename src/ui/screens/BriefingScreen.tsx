import { getSeasonEvent } from '../../data/season';
import type { GameSettings } from '../../game/core/types';
import { TrackMinimap } from '../components/TrackMinimap';
import { STRINGS } from '../strings';

interface BriefingScreenProps {
  eventId: number;
  settings: GameSettings;
  onStart: () => void;
  onBack: () => void;
}

export function BriefingScreen({ eventId, settings, onStart, onBack }: BriefingScreenProps) {
  const ev = getSeasonEvent(eventId);
  const profileName = STRINGS.settings.profiles[settings.assistProfile].name;
  const cameraName = STRINGS.settings.cameras[settings.cameraMode];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.9)' }}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 border flex flex-col gap-5"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: ev.accentColor }}>
              {STRINGS.briefing.title} · #{ev.eventId} / 10
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-wide m-0 mt-0.5">
              {ev.name}
            </h1>
          </div>
          <span className="font-display text-xl font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {ev.laps} {STRINGS.briefing.laps.toLowerCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <TrackMinimap track={ev.track} accentColor={ev.accentColor} />

          <dl className="grid grid-cols-1 gap-2.5 m-0 text-sm">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                {STRINGS.briefing.environment}
              </dt>
              <dd className="m-0 font-medium">{ev.environment}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                {STRINGS.briefing.character}
              </dt>
              <dd className="m-0 font-medium">{ev.character}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                {STRINGS.briefing.objective}
              </dt>
              <dd className="m-0 font-medium" style={{ color: 'var(--state-success)' }}>
                {ev.objective}
              </dd>
            </div>
            <div className="flex gap-6">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  {STRINGS.briefing.profile}
                </dt>
                <dd className="m-0 font-medium" style={{ color: 'var(--accent-tech)' }}>
                  {profileName}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  {STRINGS.briefing.camera}
                </dt>
                <dd className="m-0 font-medium">{cameraName}</dd>
              </div>
            </div>
          </dl>
        </div>

        {ev.theme.wetAsphalt && (
          <div
            data-testid="briefing-wet-warning"
            className="px-3.5 py-2 border text-xs sm:text-sm font-medium"
            style={{
              backgroundColor: 'rgba(242, 184, 75, 0.1)',
              borderColor: 'var(--state-warning)',
              color: 'var(--state-warning)',
              borderRadius: '4px',
            }}
          >
            {STRINGS.briefing.wetGripWarning}
          </div>
        )}

        <div className="pt-3 border-t text-xs" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}>
          <strong className="uppercase tracking-wider mr-2" style={{ color: 'var(--text-primary)' }}>
            {STRINGS.briefing.controls}:
          </strong>
          <span>{STRINGS.briefing.controlsSummary}</span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="apex-btn apex-btn-secondary" onClick={onBack}>
            {STRINGS.briefing.back}
          </button>
          <button
            type="button"
            data-testid="briefing-start"
            className="apex-btn apex-btn-primary px-8"
            onClick={onStart}
          >
            {STRINGS.briefing.start}
          </button>
        </div>
      </div>
    </div>
  );
}
