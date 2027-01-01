import { describe, expect, it } from 'vitest';
import { computeSunDirection, getEnvironmentPreset } from '../src/data/environments';
import { getSeasonEvent } from '../src/data/season';
import { getQualityProfile, MAX_QUALITY_TIER } from '../src/game/render/qualityManager';

describe('Graphics 1 · Lighting environments, sky direction & quality wiring', () => {
  it('assigns valid environments to all 10 events with requested star moods', () => {
    for (let id = 1; id <= 10; id++) {
      const p = getEnvironmentPreset(id);
      expect(p.exposure).toBeGreaterThan(0.5);
      expect(p.exposure).toBeLessThan(2.0);
      expect(p.lighting.sunIntensity).toBeGreaterThan(0);
      expect(p.post.bloomThreshold).toBeGreaterThan(0.5);
      expect(p.fog.density).toBeGreaterThan(0);
    }

    expect(getEnvironmentPreset(7).mood).toBe('golden_sunset');
    expect(getEnvironmentPreset(10).mood).toBe('golden_sunset');
    expect(getEnvironmentPreset(8).mood).toBe('night_floodlit');
    expect(getEnvironmentPreset(8).lighting.nightFloodPoolIntensity).toBeGreaterThan(0);
    expect(getEnvironmentPreset(8).sky.starIntensity).toBeGreaterThan(0.5);

    expect(getEnvironmentPreset(6).mood).toBe('overcast_wet');
    expect(getSeasonEvent(6).theme.wetAsphalt).toBe(true);
    expect(getSeasonEvent(6).theme.gripMultiplier).toBe(0.9);
  });

  it('computes unit-length sun direction aligned relative to track start heading', () => {
    const sunset = getEnvironmentPreset(10);
    const dir = computeSunDirection(sunset, 0, -1);
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    expect(len).toBeCloseTo(1, 5);
    expect(dir[1]).toBeGreaterThan(0.05);
    expect(dir[1]).toBeLessThan(0.35);
    // Heading -Z means sun stays ahead of the opening grid camera
    expect(dir[2]).toBeLessThan(0);
  });

  it('enables post-processing and 2048 shadows only on High tier and disables expensive passes on Low', () => {
    const high = getQualityProfile(0);
    const low = getQualityProfile(MAX_QUALITY_TIER);

    expect(high.postProcessing).toBe(true);
    expect(high.reflections).toBe(true);
    expect(high.shadows).toBe(true);
    expect(high.shadowMapSize).toBe(2048);

    expect(low.postProcessing).toBe(false);
    expect(low.reflections).toBe(false);
    expect(low.shadows).toBe(false);
    expect(low.shadowMapSize).toBe(0);
  });
});
