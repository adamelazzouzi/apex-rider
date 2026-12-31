import { GAME_CONFIG } from '../core/config';
import type {
  Medal,
  RaceResultEntry,
  RaceResultsSnapshot,
  RiderState,
  TrackData,
} from '../core/types';
import { wrapS } from '../track/spline';

export interface LapEvent {
  type: 'lap_completed' | 'last_lap' | 'race_finished';
  riderId: string;
  lapNumber: number;
  lapTime: number;
}

/**
 * Updates ordered checkpoint progression, validates laps (prevents shortcuts & reverse laps),
 * and computes monotonic totalProgress for accurate live standings.
 */
export function updateCheckpointAndLap(
  rider: RiderState,
  prevS: number,
  track: TrackData,
  raceTime: number,
): LapEvent | null {
  if (rider.finished || rider.dnf) return null;

  const totalLen = track.totalLength;
  const cpCount = track.checkpointS.length;
  const currS = wrapS(rider.trackS, totalLen);

  // Detect signed shortest delta along track loop
  let delta = currS - prevS;
  if (delta < -totalLen / 2) delta += totalLen;
  if (delta > totalLen / 2) delta -= totalLen;

  const movingForward = delta > 0 && !rider.wrongWay;
  let event: LapEvent | null = null;

  if (movingForward && Math.abs(rider.signedLateralOffset) <= track.halfWidth * GAME_CONFIG.track.checkpointToleranceFactor) {
    if (rider.nextCheckpoint > 0) {
      const targetS = track.checkpointS[rider.nextCheckpoint];
      // Passed targetS between prevS and currS (without crossing start/finish wrap)
      const crossed =
        (prevS < targetS && currS >= targetS) ||
        (prevS > currS && (targetS > prevS || targetS <= currS));
      if (crossed && currS - targetS < totalLen * 0.25) {
        rider.checkpointsPassedInLap++;
        rider.nextCheckpoint = (rider.nextCheckpoint + 1) % cpCount;
      }
    } else {
      // Waiting to cross finish line (checkpoint 0) after passing all checkpoints in order
      const crossedFinish = prevS > totalLen * 0.75 && currS < totalLen * 0.25;
      const requiredCheckpoints = cpCount - 1;
      if (crossedFinish && rider.checkpointsPassedInLap >= requiredCheckpoints) {
        const lapTime = Math.max(0.1, raceTime - rider.lapStartTime);
        if (rider.bestLapTime === null || lapTime < rider.bestLapTime) {
          rider.bestLapTime = lapTime;
        }
        rider.lapStartTime = raceTime;
        rider.checkpointsPassedInLap = 0;
        rider.nextCheckpoint = 1;

        if (rider.lap >= track.laps) {
          rider.finished = true;
          rider.finishTime = raceTime;
          event = {
            type: 'race_finished',
            riderId: rider.id,
            lapNumber: rider.lap,
            lapTime,
          };
        } else {
          const completedLap = rider.lap;
          rider.lap += 1;
          event = {
            type: rider.lap === track.laps ? 'last_lap' : 'lap_completed',
            riderId: rider.id,
            lapNumber: completedLap,
            lapTime,
          };
        }
      }
    }
  }

  // Compute progress distance strictly from completed laps + validated arc position
  if (rider.finished) {
    rider.totalProgress = track.laps * totalLen + (100000 - (rider.finishTime ?? raceTime));
  } else {
    const startZoneBehindLine =
      rider.lap === 1 && rider.checkpointsPassedInLap === 0 && currS > totalLen * 0.75;
    const progressInLap = startZoneBehindLine ? currS - totalLen : currS;
    // Clamp progress so jumping ahead illegally doesn't grant fake first place
    const maxAllowedByCp =
      rider.checkpointsPassedInLap === cpCount - 1
        ? totalLen + 1
        : (rider.checkpointsPassedInLap + 1.5) * (totalLen / cpCount);
    const boundedInLap = startZoneBehindLine
      ? progressInLap
      : Math.min(progressInLap, maxAllowedByCp);
    rider.totalProgress = (rider.lap - 1) * totalLen + boundedInLap;
  }

  return event;
}

export function updateStandings(riders: RiderState[]): RiderState[] {
  const sorted = [...riders].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    }
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
    if (Math.abs(b.totalProgress - a.totalProgress) > 0.001) {
      return b.totalProgress - a.totalProgress;
    }
    return a.rank - b.rank;
  });

  sorted.forEach((rider, index) => {
    rider.rank = index + 1;
  });
  return sorted;
}

export function computeMedal(rank: number, completed: boolean): Medal {
  if (!completed) return 'none';
  if (rank === 1) return 'gold';
  if (rank <= 3) return 'silver';
  return 'bronze';
}

export function buildResultsSnapshot(
  riders: RiderState[],
  track: TrackData,
  raceTime: number,
  reason: 'finished' | 'timeout' | 'abandoned',
): RaceResultsSnapshot {
  const totalRaceDist = track.laps * track.totalLength;
  const completed = reason === 'finished';

  // Estimate remaining finish times for riders still on track
  const estimatedMap = new Map<string, { time: number; estimated: boolean }>();
  for (const r of riders) {
    if (r.finished && r.finishTime !== null) {
      estimatedMap.set(r.id, { time: r.finishTime, estimated: false });
    } else if (reason === 'finished') {
      const covered = Math.max(10, Math.min(totalRaceDist, r.totalProgress));
      const remaining = Math.max(0, totalRaceDist - covered);
      const avgSpeed = Math.max(24, covered / Math.max(1, raceTime));
      estimatedMap.set(r.id, { time: raceTime + remaining / avgSpeed, estimated: true });
    }
  }

  const ordered = updateStandings(riders);
  // Ensure finishers and estimated riders stay sorted by time when race finished
  const finalSorted =
    reason === 'finished'
      ? [...ordered].sort((a, b) => {
          const ta = estimatedMap.get(a.id)?.time ?? Infinity;
          const tb = estimatedMap.get(b.id)?.time ?? Infinity;
          return ta - tb;
        })
      : ordered;

  const leaderTime =
    reason === 'finished' ? (estimatedMap.get(finalSorted[0].id)?.time ?? raceTime) : null;

  const standings: RaceResultEntry[] = finalSorted.map((r, idx) => {
    const est = estimatedMap.get(r.id);
    const totalTime = est ? est.time : null;
    const gapSeconds =
      totalTime !== null && leaderTime !== null ? Math.max(0, totalTime - leaderTime) : null;
    return {
      id: r.id,
      name: r.name,
      number: r.number,
      isPlayer: r.isPlayer,
      primaryColor: r.primaryColor,
      rank: idx + 1,
      totalTime,
      gapSeconds,
      bestLapTime: r.bestLapTime,
      estimated: est ? est.estimated : false,
    };
  });

  const playerEntry = standings.find((e) => e.isPlayer) ?? standings[standings.length - 1];

  return {
    completed,
    abandoned: reason === 'abandoned',
    playerRank: playerEntry.rank,
    playerTime: playerEntry.totalTime,
    gapToWinner: playerEntry.gapSeconds,
    playerBestLap: playerEntry.bestLapTime,
    medal: computeMedal(playerEntry.rank, completed),
    standings,
    reason,
  };
}

export function formatRaceTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatGap(gapSeconds: number | null, isLeader: boolean): string {
  if (isLeader) return '—';
  if (gapSeconds === null || !Number.isFinite(gapSeconds)) return '—';
  return `+${gapSeconds.toFixed(1)} s`;
}
