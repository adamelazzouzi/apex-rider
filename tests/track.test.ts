import { describe, expect, it } from 'vitest';
import { CIRCUIT_1 } from '../src/data/circuit1';
import { buildTrackData, hasSelfIntersection, projectOntoTrack, sampleTrackAtS } from '../src/game/track/spline';

describe('Circuit 1 — Vuelta de acceso', () => {
  const track = buildTrackData(CIRCUIT_1);

  it('has lap length between 1,500 and 2,000 meters', () => {
    expect(track.totalLength).toBeGreaterThanOrEqual(1500);
    expect(track.totalLength).toBeLessThanOrEqual(2000);
  });

  it('has wide 14 m track and 3 laps', () => {
    expect(track.halfWidth * 2).toBe(14);
    expect(track.laps).toBe(3);
  });

  it('has no self-intersections', () => {
    expect(hasSelfIntersection(track)).toBe(false);
  });

  it('produces orthogonal unit tangents and right normals', () => {
    for (const s of track.samples) {
      const tLen = Math.hypot(s.tx, s.tz);
      const nLen = Math.hypot(s.nx, s.nz);
      const dot = s.tx * s.nx + s.tz * s.nz;
      expect(tLen).toBeCloseTo(1, 5);
      expect(nLen).toBeCloseTo(1, 5);
      expect(dot).toBeCloseTo(0, 5);
    }
  });

  it('projects an offset point back to the correct signed lateral distance', () => {
    const sample = sampleTrackAtS(track, 250);
    const offsetX = sample.x + sample.nx * 4.5;
    const offsetZ = sample.z + sample.nz * 4.5;
    const proj = projectOntoTrack(track, offsetX, offsetZ);
    expect(proj.signedLateralOffset).toBeCloseTo(4.5, 1);
  });
});
