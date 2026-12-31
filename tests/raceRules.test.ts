import { describe, expect, it } from 'vitest';
import { CIRCUIT_1 } from '../src/data/circuit1';
import { stepRiderPhysics } from '../src/game/physics/bikePhysics';
import { triggerSafeRecovery } from '../src/game/physics/collisions';
import { createStartingGrid } from '../src/game/race/grid';
import {
  buildResultsSnapshot,
  computeMedal,
  updateCheckpointAndLap,
  updateStandings,
} from '../src/game/race/raceRules';
import { buildTrackData, sampleTrackAtS } from '../src/game/track/spline';

function simulateFullLap(
  rider: ReturnType<typeof createStartingGrid>[number],
  track: ReturnType<typeof buildTrackData>,
  startTime: number,
  lapDuration: number,
) {
  const steps = 40;
  let lastEvent = null;
  for (let i = 1; i <= steps; i++) {
    const prevS = rider.trackS;
    const targetS = (i / steps) * track.totalLength;
    rider.trackS = targetS % track.totalLength;
    rider.signedLateralOffset = 0;
    rider.wrongWay = false;
    const t = startTime + (i / steps) * lapDuration;
    const ev = updateCheckpointAndLap(rider, prevS, track, t);
    if (ev) lastEvent = ev;
  }
  return lastEvent;
}

describe('Race rules — checkpoints, laps, standings & physics invariants', () => {
  const track = buildTrackData(CIRCUIT_1);

  it('creates 8 riders on starting grid with unique ranks 1..8 and player #27', () => {
    const grid = createStartingGrid(track);
    expect(grid).toHaveLength(8);
    const ranks = grid.map((r) => r.rank).sort((a, b) => a - b);
    expect(ranks).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const player = grid.find((r) => r.isPlayer);
    expect(player?.number).toBe(27);
  });

  it('rejects a shortcut that jumps across the finish line without passing checkpoints', () => {
    const grid = createStartingGrid(track);
    const player = grid.find((r) => r.isPlayer)!;
    const prevS = player.trackS;
    player.trackS = 15; // just past finish line
    player.wrongWay = false;
    player.signedLateralOffset = 0;
    const ev = updateCheckpointAndLap(player, prevS, track, 5);
    expect(ev).toBeNull();
    expect(player.lap).toBe(1);
    expect(player.bestLapTime).toBeNull();
  });

  it('rejects crossing the finish line in the wrong direction', () => {
    const grid = createStartingGrid(track);
    const player = grid.find((r) => r.isPlayer)!;
    // Advance legitimately to just before finish line
    const steps = 38;
    for (let i = 1; i <= steps; i++) {
      const prevS = player.trackS;
      player.trackS = (i / 40) * track.totalLength;
      player.signedLateralOffset = 0;
      player.wrongWay = false;
      updateCheckpointAndLap(player, prevS, track, i);
    }
    const prevS = player.trackS;
    player.trackS = 20;
    player.wrongWay = true;
    const ev = updateCheckpointAndLap(player, prevS, track, 42);
    expect(ev).toBeNull();
    expect(player.lap).toBe(1);
  });

  it('counts 3 ordered laps, records best lap, and finishes the race on lap 3', () => {
    const grid = createStartingGrid(track);
    const player = grid.find((r) => r.isPlayer)!;
    // Move across start line cleanly first
    const startPrev = player.trackS;
    player.trackS = 1;
    updateCheckpointAndLap(player, startPrev, track, 0.2);

    const e1 = simulateFullLap(player, track, 0.2, 52.0);
    expect(e1?.type).toBe('lap_completed');
    expect(player.lap).toBe(2);

    const e2 = simulateFullLap(player, track, 52.2, 48.5);
    expect(e2?.type).toBe('last_lap');
    expect(player.lap).toBe(3);

    const e3 = simulateFullLap(player, track, 100.7, 50.0);
    expect(e3?.type).toBe('race_finished');
    expect(player.finished).toBe(true);
    expect(player.bestLapTime).toBeCloseTo(48.5, 1);
  });

  it('assigns unique ranks 1..8 and computes estimated finish times for remaining rivals', () => {
    const grid = createStartingGrid(track);
    const player = grid.find((r) => r.isPlayer)!;
    player.finished = true;
    player.finishTime = 150.0;
    player.lap = 3;

    grid.forEach((r, idx) => {
      if (!r.isPlayer) {
        r.lap = 3;
        r.totalProgress = track.laps * track.totalLength - (idx + 1) * 40;
      }
    });

    updateStandings(grid);
    const results = buildResultsSnapshot(grid, track, 150.0, 'finished');
    expect(results.standings).toHaveLength(8);
    expect(results.standings.map((s) => s.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(results.playerRank).toBe(1);
    expect(results.medal).toBe('gold');
    const rivals = results.standings.filter((s) => !s.isPlayer);
    expect(rivals.every((r) => r.estimated && (r.totalTime ?? 0) > 150)).toBe(true);
  });

  it('computes medals correctly per LEYES.md', () => {
    expect(computeMedal(1, true)).toBe('gold');
    expect(computeMedal(2, true)).toBe('silver');
    expect(computeMedal(3, true)).toBe('silver');
    expect(computeMedal(4, true)).toBe('bronze');
    expect(computeMedal(8, true)).toBe('bronze');
    expect(computeMedal(1, false)).toBe('none');
  });

  it('gives brake priority over throttle and keeps bikes stationary before GO', () => {
    const grid = createStartingGrid(track);
    const player = grid.find((r) => r.isPlayer)!;
    stepRiderPhysics(player, { throttle: true, brake: false, left: false, right: false }, track, 0.5, false);
    expect(player.speed).toBe(0);

    player.speed = 30;
    stepRiderPhysics(player, { throttle: true, brake: true, left: false, right: false }, track, 0.2, true);
    expect(player.speed).toBeLessThan(30);
  });

  it('recovers rider at last safe point without overlapping another rider', () => {
    const grid = createStartingGrid(track);
    const player = grid.find((r) => r.isPlayer)!;
    const other = grid.find((r) => !r.isPlayer)!;
    const safeSample = sampleTrackAtS(track, 120);
    player.lastSafeTrackS = 120;
    other.x = safeSample.x;
    other.z = safeSample.z;

    triggerSafeRecovery(player, grid, track);
    expect(player.recovering).toBe(true);
    expect(player.recoveryTimer).toBe(3.0);
    expect(player.speed).toBe(0);
    expect(Math.hypot(player.x - other.x, player.z - other.z)).toBeGreaterThanOrEqual(2.5);
  });
});
