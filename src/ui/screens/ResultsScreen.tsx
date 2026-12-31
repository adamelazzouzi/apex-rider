import { Award, Flag } from 'lucide-react';
import { formatGap, formatRaceTime } from '../../game/race/raceRules';
import type { Medal, RaceResultsSnapshot } from '../../game/core/types';
import { STRINGS } from '../strings';

interface ResultsScreenProps {
  results: RaceResultsSnapshot;
  onRetry: () => void;
  onHome: () => void;
}

const MEDAL_COLOR: Record<Medal, string> = {
  gold: '#F2B84B',
  silver: '#CFD6DC',
  bronze: '#C98A5B',
  none: '#A7B1BA',
};

export function ResultsScreen({ results, onRetry, onHome }: ResultsScreenProps) {
  const headline = !results.completed
    ? STRINGS.results.titleTimeout
    : results.playerRank === 1
      ? STRINGS.results.titleWinner
      : STRINGS.results.titleFinished;

  const summary = !results.completed
    ? STRINGS.results.timeoutMessage
    : results.playerRank === 1
      ? STRINGS.results.winnerMessage
      : results.playerRank <= 3
        ? STRINGS.results.podiumMessage
        : STRINGS.results.finishMessage;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(16, 20, 24, 0.88)' }}
    >
      <div
        className="w-full max-w-3xl p-5 sm:p-7 border my-auto"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              <Flag size={14} aria-hidden="true" />
              <span>{STRINGS.circuitTitle}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-wide m-0 mt-1">
              {headline}
            </h1>
            <p className="text-sm m-0 mt-1" style={{ color: 'var(--text-secondary)' }}>
              {summary}
            </p>
          </div>

          <div
            className="flex items-center gap-2.5 px-4 py-2 border"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: MEDAL_COLOR[results.medal],
              borderRadius: '4px',
              color: MEDAL_COLOR[results.medal],
            }}
          >
            <Award size={22} aria-hidden="true" />
            <span className="font-display text-2xl font-bold uppercase tracking-wide">
              {STRINGS.results.medalLabels[results.medal]}
            </span>
          </div>
        </div>

        {/* Key metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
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

        {/* 8-rider classification table */}
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr
                className="text-left text-xs uppercase tracking-wider border-b"
                style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-hairline)' }}
              >
                <th className="py-2 pr-3 font-semibold">{STRINGS.results.tableHeaders.pos}</th>
                <th className="py-2 pr-3 font-semibold">{STRINGS.results.tableHeaders.rider}</th>
                <th className="py-2 px-2 font-semibold text-right">{STRINGS.results.tableHeaders.time}</th>
                <th className="py-2 px-2 font-semibold text-right">{STRINGS.results.tableHeaders.gap}</th>
                <th className="py-2 pl-2 font-semibold text-right hidden sm:table-cell">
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
                  <td className="py-2 pr-3 font-display text-xl font-bold tabular-nums" style={{ color: row.isPlayer ? 'var(--accent-racing)' : 'var(--text-primary)' }}>
                    {row.rank}
                  </td>
                  <td className="py-2 pr-3 font-medium">
                    <span
                      className="inline-block w-2.5 h-2.5 mr-2 rounded-xs align-middle"
                      style={{ backgroundColor: row.primaryColor }}
                      aria-hidden="true"
                    />
                    <span className="font-display font-bold tabular-nums mr-1.5" style={{ color: 'var(--text-primary)' }}>
                      #{row.number}
                    </span>
                    <span style={{ color: row.isPlayer ? 'var(--text-primary)' : undefined }}>{row.name}</span>
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {formatRaceTime(row.totalTime)}
                    {row.estimated && row.totalTime !== null && (
                      <span className="ml-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {STRINGS.results.estimatedNote}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {formatGap(row.gapSeconds, row.rank === 1 && results.completed)}
                  </td>
                  <td className="py-2 pl-2 text-right tabular-nums hidden sm:table-cell">
                    {formatRaceTime(row.bestLapTime)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="apex-btn apex-btn-secondary" onClick={onHome}>
            {STRINGS.results.home}
          </button>
          <button type="button" data-start="true" className="apex-btn apex-btn-primary" onClick={onRetry}>
            {STRINGS.results.retry}
          </button>
        </div>
      </div>
    </div>
  );
}
