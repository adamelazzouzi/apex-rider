import { Award, Flag, Trophy } from 'lucide-react';
import { getSeasonEvent } from '../../data/season';
import type { RaceOutcomeSummary } from '../../data/seasonTypes';
import type { Medal, RaceResultsSnapshot } from '../../game/core/types';
import { formatGap, formatRaceTime } from '../../game/race/raceRules';
import { STRINGS } from '../strings';

interface ResultsScreenProps {
  eventId: number;
  results: RaceResultsSnapshot;
  summary: RaceOutcomeSummary | null;
  testMode: boolean;
  onNextRace: (nextEventId: number) => void;
  onRetry: () => void;
  onPaddock: () => void;
}

const MEDAL_COLOR: Record<Medal, string> = {
  gold: '#F2B84B',
  silver: '#CFD6DC',
  bronze: '#C98A5B',
  none: '#A7B1BA',
};

export function ResultsScreen({
  eventId,
  results,
  summary,
  testMode,
  onNextRace,
  onRetry,
  onPaddock,
}: ResultsScreenProps) {
  const ev = getSeasonEvent(eventId);
  const isFinal = eventId === 10;

  let headline: string = STRINGS.results.titleFinished;
  let message: string = STRINGS.results.finishMessage;

  if (!results.completed) {
    headline = STRINGS.results.titleTimeout;
    message = STRINGS.results.timeoutMessage;
  } else if (isFinal) {
    if (results.playerRank === 1) {
      headline = STRINGS.results.finalChampionTitle;
      message = STRINGS.results.finalChampionMessage;
    } else if (results.playerRank <= 3) {
      headline = STRINGS.results.finalPodiumTitle;
      message = STRINGS.results.finalPodiumMessage;
    } else {
      headline = STRINGS.results.finalParticipantTitle;
      message = STRINGS.results.finalParticipantMessage;
    }
  } else if (results.playerRank === 1) {
    headline = STRINGS.results.titleWinner;
    message = STRINGS.results.winnerMessage;
  } else if (results.playerRank <= 3) {
    message = STRINGS.results.podiumMessage;
  }

  const unlockedEvent =
    summary?.unlockedEventId !== null && summary?.unlockedEventId !== undefined
      ? getSeasonEvent(summary.unlockedEventId)
      : null;
  const canAdvance = results.completed && eventId < 10;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.9)' }}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 border my-auto"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: isFinal && results.playerRank === 1 ? 'var(--state-warning)' : 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        {/* Special Campeón APEX presentation banner for Event 10 victory */}
        {isFinal && results.completed && results.playerRank === 1 && (
          <div
            data-testid="results-champion-banner"
            className="mb-4 px-4 py-3 border flex flex-wrap items-center justify-between gap-3"
            style={{
              background: 'linear-gradient(90deg, rgba(242,184,75,0.2) 0%, rgba(16,20,24,0.85) 100%)',
              borderColor: '#F2B84B',
              borderRadius: '6px',
            }}
          >
            <div className="flex items-center gap-3">
              <Trophy size={26} style={{ color: '#F2B84B' }} aria-hidden="true" />
              <div>
                <div className="font-display text-2xl font-bold uppercase tracking-wider" style={{ color: '#F2B84B' }}>
                  {STRINGS.paddock.championBadge}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-primary)' }}>
                  {STRINGS.results.championBannerSub}
                </div>
              </div>
            </div>
            <span className="font-display text-sm font-bold uppercase tracking-widest px-2.5 py-1 border" style={{ borderColor: '#F2B84B', color: '#F2B84B' }}>
              #27 · 10 / 10
            </span>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: ev.accentColor }}>
              <Flag size={14} aria-hidden="true" />
              <span>#{ev.eventId} {ev.name}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-wide m-0 mt-0.5 flex items-center gap-2.5">
              {isFinal && results.completed && results.playerRank === 1 && (
                <Trophy size={34} style={{ color: 'var(--state-warning)' }} aria-hidden="true" />
              )}
              <span>{headline}</span>
            </h1>
            <p className="text-sm m-0 mt-1" style={{ color: 'var(--text-secondary)' }}>
              {message}
            </p>
          </div>

          <div
            className="flex items-center gap-2 px-4 py-2 border"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: MEDAL_COLOR[results.medal],
              borderRadius: '4px',
              color: MEDAL_COLOR[results.medal],
            }}
          >
            <Award size={20} aria-hidden="true" />
            <span className="font-display text-2xl font-bold uppercase tracking-wide">
              {STRINGS.results.medalLabels[results.medal]}
            </span>
          </div>
        </div>

        {/* Comparison & unlock banners */}
        {(unlockedEvent && !testMode) || summary?.previousRecord?.completed ? (
          <div className="flex flex-wrap items-center gap-3 pt-3 text-xs">
            {unlockedEvent && !testMode && (
              <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--state-success)' }}>
                {STRINGS.results.unlockedBanner(unlockedEvent.eventId, unlockedEvent.name)}
              </span>
            )}
            {summary?.previousRecord?.completed && summary.previousRecord.bestRank !== null && (
              <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {STRINGS.results.prevBest(
                  summary.previousRecord.bestRank,
                  formatRaceTime(summary.previousRecord.bestTime),
                )}
              </span>
            )}
            {summary?.improvedRank && summary.previousRecord?.completed && (
              <span className="font-semibold" style={{ color: 'var(--accent-tech)' }}>
                · {STRINGS.results.newBestRank}
              </span>
            )}
          </div>
        ) : null}

        {/* Key metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3.5 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div>
            <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.results.positionLabel}
            </div>
            <div className="font-display text-3xl font-bold tabular-nums" style={{ color: 'var(--accent-racing)' }}>
              {results.playerRank} / {results.standings.length}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.results.totalTimeLabel}
            </div>
            <div className="font-display text-3xl font-bold tabular-nums">
              {formatRaceTime(results.playerTime)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.results.gapLabel}
            </div>
            <div className="font-display text-3xl font-bold tabular-nums">
              {results.playerRank === 1 && results.completed
                ? STRINGS.results.leaderGap
                : formatGap(results.gapToWinner, false)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.results.bestLapLabel}
            </div>
            <div className="font-display text-3xl font-bold tabular-nums" style={{ color: 'var(--accent-tech)' }}>
              {formatRaceTime(results.playerBestLap)}
            </div>
          </div>
        </div>

        {/* Standings table */}
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr
                className="text-left text-xs uppercase tracking-wider border-b"
                style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-hairline)' }}
              >
                <th className="py-1.5 pl-2 pr-3 font-semibold">{STRINGS.results.tableHeaders.pos}</th>
                <th className="py-1.5 pr-3 font-semibold">{STRINGS.results.tableHeaders.rider}</th>
                <th className="py-1.5 px-2 font-semibold text-right">{STRINGS.results.tableHeaders.time}</th>
                <th className="py-1.5 px-2 font-semibold text-right">{STRINGS.results.tableHeaders.gap}</th>
                <th className="py-1.5 pl-2 pr-2 font-semibold text-right hidden sm:table-cell">
                  {STRINGS.results.tableHeaders.bestLap}
                </th>
              </tr>
            </thead>
            <tbody>
              {results.standings.map((row) => (
                <tr
                  key={row.id}
                  className="border-b"
                  style={{
                    borderColor: 'rgba(242, 244, 245, 0.07)',
                    backgroundColor: row.isPlayer ? 'rgba(255, 90, 54, 0.14)' : 'transparent',
                    color: row.isPlayer ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <td className="py-1.5 pl-2 pr-3 font-display text-lg font-bold tabular-nums" style={{ color: row.isPlayer ? 'var(--accent-racing)' : 'var(--text-primary)' }}>
                    {row.rank}
                  </td>
                  <td className="py-1.5 pr-3 font-medium">
                    <span className="inline-block w-2.5 h-2.5 mr-2 rounded-xs align-middle" style={{ backgroundColor: row.primaryColor }} aria-hidden="true" />
                    <span className="font-display font-bold tabular-nums mr-1.5" style={{ color: 'var(--text-primary)' }}>#{row.number}</span>
                    <span>{row.name}</span>
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums">
                    {formatRaceTime(row.totalTime)}
                    {row.estimated && row.totalTime !== null && (
                      <span className="ml-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{STRINGS.results.estimatedNote}</span>
                    )}
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums">
                    {formatGap(row.gapSeconds, row.rank === 1 && results.completed)}
                  </td>
                  <td className="py-1.5 pl-2 pr-2 text-right tabular-nums hidden sm:table-cell">
                    {formatRaceTime(row.bestLapTime)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <button type="button" data-testid="results-paddock" className="apex-btn apex-btn-secondary" onClick={onPaddock}>
            {STRINGS.results.paddock}
          </button>
          <button type="button" data-testid="results-retry" className="apex-btn apex-btn-secondary" onClick={onRetry}>
            {STRINGS.results.retry}
          </button>
          {canAdvance && (
            <button
              type="button"
              data-testid="results-next-race"
              className="apex-btn apex-btn-primary"
              onClick={() => onNextRace(eventId + 1)}
            >
              {STRINGS.results.nextRace}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
