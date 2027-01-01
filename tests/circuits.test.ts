import { describe, expect, it } from 'vitest';
import { SEASON_EVENTS } from '../src/data/season';
import { buildTrackData, hasSelfIntersection, sampleTrackAtS } from '../src/game/track/spline';

const EXPECTED_LAPS = [3, 3, 3, 3, 4, 3, 4, 4, 4, 5];

describe('Season 10 circuits validation (LEYES.md)', () => {
  it('has 10 unique events with exact lap counts and AI progression 0.80 -> 0.97', () => {
    expect(SEASON_EVENTS.length).toBe(10);
    const ids = new Set(SEASON_EVENTS.map((e) => e.track.id));
    expect(ids.size).toBe(10);
    expect(SEASON_EVENTS.map((e) => e.laps)).toEqual(EXPECTED_LAPS);
    expect(SEASON_EVENTS.map((e) => e.track.laps)).toEqual(EXPECTED_LAPS);
    expect(SEASON_EVENTS[0].aiBaseSkill).toBeCloseTo(0.8, 3);
    expect(SEASON_EVENTS[9].aiBaseSkill).toBeCloseTo(0.97, 3);
    for (let i = 1; i < SEASON_EVENTS.length; i++) {
      expect(SEASON_EVENTS[i].aiBaseSkill).toBeGreaterThan(SEASON_EVENTS[i - 1].aiBaseSkill);
    }
  });

  for (const ev of SEASON_EVENTS) {
    it(`Event ${ev.eventId} (${ev.name}) satisfies length, no-crossing, curvature, clearance, and grid rules`, () => {
      const track = buildTrackData(ev.track);

      // Length 1,500 - 2,000 m
      expect(track.totalLength).toBeGreaterThanOrEqual(1500);
      expect(track.totalLength).toBeLessThanOrEqual(2000);

      // Zero self-intersections
      expect(hasSelfIntersection(track)).toBe(false);

      // Smooth curvature (no impossible kinks)
      let maxCurv = 0;
      for (const s of track.samples) {
        const a = Math.abs(s.curvature);
        if (a > maxCurv) maxCurv = a;
      }
      expect(maxCurv).toBeLessThanOrEqual(0.032);

      // Starting grid straightness behind s = 0 (35m zone)
      for (let d = 0; d <= 35; d += 5) {
        const s = sampleTrackAtS(track, track.totalLength - d);
        expect(Math.abs(s.curvature)).toBeLessThan(0.0045);
        expect(s.tz).toBeLessThan(-0.92); // facing -Z cleanly
      }

      // Non-adjacent track clearance >= width + runoff so ribbons never collide visually
      const minClearance = ev.track.width + ev.track.runoffWidth * 1.1;
      const samples = track.samples;
      const n = samples.length;
      const skip = 28;
      let worstDist = Infinity;
      for (let i = 0; i < n; i += 2) {
        for (let j = i + 2; j < n; j += 2) {
          const idxDiff = Math.min(j - i, n - (j - i));
          if (idxDiff < skip) continue;
          const dx = samples[i].x - samples[j].x;
          const dz = samples[i].z - samples[j].z;
          const dist = Math.hypot(dx, dz);
          if (dist < worstDist) worstDist = dist;
        }
      }
      expect(worstDist).toBeGreaterThanOrEqual(minClearance);
    });
  }
});
