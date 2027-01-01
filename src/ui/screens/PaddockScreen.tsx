import { Award, Calendar, Settings, Trophy, Wrench } from 'lucide-react';
import { getSeasonEvent } from '../../data/season';
import type { CampaignState } from '../../data/seasonTypes';
import { getCompletedCount, getNextPlayableEventId } from '../../storage/campaignStorage';
import { STRINGS } from '../strings';

interface PaddockScreenProps {
  campaign: CampaignState;
  testMode: boolean;
  storageWarning: boolean;
  onSelectEventBriefing: (eventId: number) => void;
  onOpenCalendar: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onHome: () => void;
}

export function PaddockScreen({
  campaign,
  testMode,
  storageWarning,
  onSelectEventBriefing,
  onOpenCalendar,
  onOpenGarage,
  onOpenSettings,
  onHome,
}: PaddockScreenProps) {
  const completedCount = getCompletedCount(campaign);
  const nextId = getNextPlayableEventId(campaign);
  const nextEvent = getSeasonEvent(nextId);
  const recentRecord =
    campaign.lastResultEventId !== null ? campaign.records[String(campaign.lastResultEventId)] : null;
  const recentEvent = recentRecord ? getSeasonEvent(recentRecord.eventId) : null;
  const unlockedEvent =
    campaign.lastUnlockedEventId !== null ? getSeasonEvent(campaign.lastUnlockedEventId) : null;

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,20,24,0.88) 0%, rgba(16,20,24,0.56) 44%, rgba(16,20,24,0.08) 80%, rgba(16,20,24,0) 100%)',
      }}
    >
      {/* Top header */}
      <div className="flex items-start justify-between gap-4 pointer-events-auto">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-wider m-0">
              {STRINGS.paddock.title}
            </h1>
            {campaign.isChampion && (
              <span
                className="flex items-center gap-1.5 px-2.5 py-1 border text-xs font-bold uppercase tracking-wider"
                style={{
                  borderColor: 'var(--state-warning)',
                  color: 'var(--state-warning)',
                  backgroundColor: 'rgba(16, 20, 24, 0.72)',
                  borderRadius: '4px',
                }}
              >
                <Trophy size={14} aria-hidden="true" />
                {STRINGS.paddock.championBadge}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              {STRINGS.pilotName} #{STRINGS.pilotNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{STRINGS.paddock.raceProgress(completedCount)}</span>
          </div>
        </div>

        <button type="button" className="apex-btn apex-btn-secondary text-sm px-4 py-2" onClick={onHome}>
          {STRINGS.paddock.homeCta}
        </button>
      </div>

      {/* Left action column keeping 3D bike visible on the right */}
      <div className="flex flex-col gap-3 max-w-md pointer-events-auto">
        {unlockedEvent && !testMode && (
          <div
            className="px-3.5 py-2 border text-xs font-semibold uppercase tracking-wider"
            style={{
              backgroundColor: 'rgba(27, 35, 43, 0.92)',
              borderColor: 'var(--state-success)',
              color: 'var(--state-success)',
              borderRadius: '4px',
            }}
          >
            {STRINGS.paddock.unlockNotice(unlockedEvent.eventId, unlockedEvent.name)}
          </div>
        )}

        <section
          className="p-4 border flex flex-col gap-2"
          style={{
            backgroundColor: 'rgba(27, 35, 43, 0.9)',
            borderColor: 'var(--border-hairline)',
            borderRadius: '6px',
          }}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.paddock.nextRaceLabel}
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide m-0">
              #{nextEvent.eventId} {nextEvent.name}
            </h2>
          </div>
          <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {nextEvent.environment} · {STRINGS.paddock.lapsLabel(nextEvent.laps)}
          </p>
          <button
            type="button"
            data-testid="paddock-next-briefing"
            className="apex-btn apex-btn-primary mt-2 w-full"
            onClick={() => onSelectEventBriefing(nextEvent.eventId)}
          >
            {STRINGS.paddock.raceNextCta}
          </button>
        </section>

        <section
          className="p-3.5 border text-sm"
          style={{
            backgroundColor: 'rgba(27, 35, 43, 0.86)',
            borderColor: 'var(--border-hairline)',
            borderRadius: '6px',
          }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.paddock.recentLabel}
          </div>
          {recentRecord && recentEvent && recentRecord.bestRank !== null ? (
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium truncate">
                #{recentEvent.eventId} {recentEvent.name}
              </span>
              <span className="flex items-center gap-1.5 font-display font-bold tabular-nums shrink-0" style={{ color: 'var(--accent-tech)' }}>
                <Award size={15} aria-hidden="true" />
                {recentRecord.bestRank}.º · {STRINGS.results.medalLabels[recentRecord.bestMedal]}
              </span>
            </div>
          ) : (
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.paddock.noRecentYet}
            </span>
          )}
        </section>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            data-testid="paddock-open-calendar"
            className="apex-btn apex-btn-secondary text-sm px-2 py-2.5 flex items-center justify-center gap-1.5"
            onClick={onOpenCalendar}
          >
            <Calendar size={16} aria-hidden="true" />
            <span>{STRINGS.paddock.calendarCta}</span>
          </button>
          <button
            type="button"
            data-testid="paddock-open-garage"
            className="apex-btn apex-btn-secondary text-sm px-2 py-2.5 flex items-center justify-center gap-1.5"
            onClick={onOpenGarage}
          >
            <Wrench size={16} aria-hidden="true" />
            <span>{STRINGS.paddock.garageCta}</span>
          </button>
          <button
            type="button"
            data-testid="paddock-open-settings"
            className="apex-btn apex-btn-secondary text-sm px-2 py-2.5 flex items-center justify-center gap-1.5"
            onClick={onOpenSettings}
          >
            <Settings size={16} aria-hidden="true" />
            <span>{STRINGS.paddock.settingsCta}</span>
          </button>
        </div>

        {storageWarning && (
          <p className="m-0 text-xs" role="status" style={{ color: 'var(--state-warning)' }}>
            {STRINGS.storageWarning}
          </p>
        )}
      </div>

      <div aria-hidden="true" />
    </div>
  );
}
