import { Award, CheckCircle2, Lock, PlayCircle } from 'lucide-react';
import { SEASON_EVENTS } from '../../data/season';
import type { CampaignState, EventStatus } from '../../data/seasonTypes';
import { getEventStatus } from '../../storage/campaignStorage';
import { STRINGS } from '../strings';

interface CalendarScreenProps {
  campaign: CampaignState;
  testMode: boolean;
  onSelectEvent: (eventId: number) => void;
  onBack: () => void;
}

const STATUS_STYLE: Record<EventStatus, { color: string; label: string }> = {
  completed: { color: 'var(--state-success)', label: STRINGS.calendar.statusCompleted },
  available: { color: 'var(--accent-tech)', label: STRINGS.calendar.statusAvailable },
  locked: { color: 'var(--text-secondary)', label: STRINGS.calendar.statusLocked },
};

export function CalendarScreen({
  campaign,
  testMode,
  onSelectEvent,
  onBack,
}: CalendarScreenProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.9)' }}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 border flex flex-col gap-4"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-wider m-0">
            {STRINGS.calendar.title}
          </h1>
          <button type="button" className="apex-btn apex-btn-secondary text-sm px-4 py-2" onClick={onBack}>
            {STRINGS.calendar.back}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SEASON_EVENTS.map((ev) => {
            const status = getEventStatus(campaign, ev.eventId, testMode);
            const rec = campaign.records[String(ev.eventId)];
            const st = STATUS_STYLE[status];
            const disabled = status === 'locked';

            return (
              <button
                key={ev.eventId}
                type="button"
                data-testid={`calendar-event-${ev.eventId}`}
                disabled={disabled}
                onClick={() => onSelectEvent(ev.eventId)}
                className="text-left p-3.5 border flex flex-col gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                style={{
                  backgroundColor: disabled ? 'rgba(16, 20, 24, 0.45)' : 'rgba(16, 20, 24, 0.72)',
                  borderColor: status === 'available' ? ev.accentColor : 'var(--border-hairline)',
                  borderRadius: '6px',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide leading-tight" style={{ color: 'var(--text-primary)' }}>
                    #{ev.eventId} {ev.name}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider shrink-0" style={{ color: st.color }}>
                    {status === 'completed' && <CheckCircle2 size={14} aria-hidden="true" />}
                    {status === 'available' && <PlayCircle size={14} aria-hidden="true" />}
                    {status === 'locked' && <Lock size={14} aria-hidden="true" />}
                    <span>{st.label}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span>
                    {ev.environment} · {STRINGS.calendar.laps(ev.laps)}
                  </span>
                  {rec?.completed && rec.bestRank !== null ? (
                    <span className="flex items-center gap-1 tabular-nums font-semibold" style={{ color: 'var(--text-primary)' }}>
                      <Award size={13} aria-hidden="true" />
                      {STRINGS.calendar.bestRank(rec.bestRank)} · {STRINGS.results.medalLabels[rec.bestMedal]}
                    </span>
                  ) : status === 'locked' ? (
                    <span>{STRINGS.calendar.lockedHint(ev.eventId - 1)}</span>
                  ) : (
                    <span>{STRINGS.calendar.noMark}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
