import { describe, expect, it } from 'vitest';
import { PLAYER_PROFILE, RIVAL_PROFILES } from '../src/data/rivals';
import { GAME_CONFIG } from '../src/game/core/config';
import {
  buildLoftedShell,
  createSharedBikeGeometries,
} from '../src/game/render/bikeGeometryCache';

describe('Graphics 2: APEX R600 geometry & livery invariants', () => {
  it('buildLoftedShell produces valid finite positions, normals, uvs, and indices', () => {
    const geo = buildLoftedShell(
      [
        { z: -0.5, cy: 0.5, rx: 0.12, ryTop: 0.1, ryBot: 0.08 },
        { z: 0.0, cy: 0.55, rx: 0.2, ryTop: 0.14, ryBot: 0.12, pinchTop: 0.9 },
        { z: 0.5, cy: 0.6, rx: 0.1, ryTop: 0.08, ryBot: 0.06 },
      ],
      14,
    );
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();

    expect(pos.count).toBeGreaterThan(30);
    expect(norm.count).toBe(pos.count);
    expect(uv.count).toBe(pos.count);
    expect(idx).not.toBeNull();
    expect(idx!.count).toBeGreaterThan(0);

    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
      expect(Number.isFinite(norm.getX(i))).toBe(true);
      expect(Number.isFinite(norm.getY(i))).toBe(true);
      expect(Number.isFinite(norm.getZ(i))).toBe(true);
    }
    geo.dispose();
  });

  it('tires touch ground exactly at y = -wheelRadius in local axle space', () => {
    const r = GAME_CONFIG.bike.wheelRadius;
    const geos = createSharedBikeGeometries(r);
    for (const key of ['frontTireHi', 'rearTireHi', 'frontTireLo', 'rearTireLo'] as const) {
      const tire = geos[key];
      tire.computeBoundingBox();
      expect(tire.boundingBox).not.toBeNull();
      expect(tire.boundingBox!.min.y).toBeCloseTo(-r, 4);
      expect(tire.boundingBox!.max.y).toBeCloseTo(r, 4);
    }
    geos.dispose();
  });

  it('all 8 bikes (player + 7 rivals) have distinct primary colors and race numbers', () => {
    const colors = new Set<string>([PLAYER_PROFILE.primaryColor.toLowerCase()]);
    const numbers = new Set<number>([PLAYER_PROFILE.number]);
    expect(RIVAL_PROFILES.length).toBe(7);
    for (const rival of RIVAL_PROFILES) {
      colors.add(rival.primaryColor.toLowerCase());
      numbers.add(rival.number);
    }
    expect(colors.size).toBe(8);
    expect(numbers.size).toBe(8);
  });
});
