import { describe, expect, it } from 'vitest';
import { RIVAL_PROFILES } from '../src/data/rivals';
import { SEASON_EVENTS } from '../src/data/season';
import { GAME_CONFIG } from '../src/game/core/config';
import { stepRiderPhysics } from '../src/game/physics/bikePhysics';
import { updateSlipstream } from '../src/game/physics/slipstream';
import { createStartingGrid } from '../src/game/race/grid';
import { computeAiControl } from '../src/game/rivals/aiController';
import { buildTrackData } from '../src/game/track/spline';

describe('Phase 4 personality, slipstream & wet grip', () => {
  const track = buildTrackData(SEASON_EVENTS[0].track);

  it('strictly increases AI base difficulty from Event 1 (0.80) to Event 10 (0.97)', () => {
    expect(SEASON_EVENTS[0].aiBaseSkill).toBeCloseTo(0.8, 3);
    expect(SEASON_EVENTS[9].aiBaseSkill).toBeCloseTo(0.97, 3);
    for (let i = 1; i < SEASON_EVENTS.length; i++) {
      expect(SEASON_EVENTS[i].aiBaseSkill).toBeGreaterThan(SEASON_EVENTS[i - 1].aiBaseSkill);
    }
  });

  it('keeps LEYES.md rival names and distinct Nora/Iker/Mako traits', () => {
    const names = RIVAL_PROFILES.map((r) => r.name);
    expect(names).toEqual([
      'Nora Vidal',
      'Iker Salas',
      'Mako Ferrer',
      'Lucía Ortega',
      'Teo Marín',
      'Dani Roca',
      'Vera Soler',
    ]);
    const nora = RIVAL_PROFILES.find((r) => r.id === 'nora-vidal')!;
    const iker = RIVAL_PROFILES.find((r) => r.id === 'iker-salas')!;
    const mako = RIVAL_PROFILES.find((r) => r.id === 'mako-ferrer')!;
    expect(nora.consistency).toBeGreaterThan(iker.consistency);
    expect(iker.aggression).toBeGreaterThan(nora.aggression);
    expect(mako.cornerSkill).toBeGreaterThan(nora.cornerSkill);
    expect(mako.cornerSkill).toBeGreaterThan(iker.cornerSkill);
  });

  it('activates slipstream when tucked close behind another bike on a straight and grants speed/accel bonus', () => {
    const riders = createStartingGrid(track);
    const player = riders.find((r) => r.isPlayer)!;
    const rival = riders.find((r) => !r.isPlayer)!;

    // Place player 10m directly behind rival at straight high speed
    rival.trackS = 100;
    rival.signedLateralOffset = 0;
    rival.speed = 42;
    rival.leanAngle = 0;

    player.trackS = 90;
    player.signedLateralOffset = 0.2;
    player.speed = 42;
    player.leanAngle = 0;
    player.onTrack = true;

    for (let i = 0; i < 40; i++) updateSlipstream(riders, track, 1 / 60);
    expect(player.slipstreaming).toBe(true);
    expect(player.slipstreamAmount).toBeGreaterThan(0.5);

    // Move laterally outside draft cone -> turns off
    player.signedLateralOffset = 5.0;
    for (let i = 0; i < 80; i++) updateSlipstream(riders, track, 1 / 60);
    expect(player.slipstreaming).toBe(false);
  });

  it('never allows any rival speedCap without slipstream to exceed player maxSpeed even in Expert Event 10', () => {
    const riders = createStartingGrid(track);
    for (const r of riders) {
      if (r.isPlayer) continue;
      const decision = computeAiControl(
        r,
        riders,
        track,
        1 / 60,
        GAME_CONFIG.assistProfiles.expert.rivalMultiplier,
        SEASON_EVENTS[9].aiBaseSkill,
        1.0,
      );
      expect(decision.speedCap).toBeLessThanOrEqual(GAME_CONFIG.bike.maxSpeed);
    }
  });

  it('applies 10% reduced lateral grip on Event 6 (Bosque húmedo)', () => {
    const ev6 = SEASON_EVENTS[5];
    expect(ev6.theme.wetAsphalt).toBe(true);
    expect(ev6.theme.gripMultiplier).toBe(0.9);

    const t6 = buildTrackData(ev6.track);
    const dryRider = createStartingGrid(t6).find((r) => r.isPlayer)!;
    const wetRider = createStartingGrid(t6).find((r) => r.isPlayer)!;
    dryRider.speed = 38;
    wetRider.speed = 38;
    const startYaw = dryRider.yaw;
    const turnInput = { throttle: true, brake: false, left: false, right: true };

    for (let i = 0; i < 30; i++) {
      stepRiderPhysics(dryRider, turnInput, t6, 1 / 60, true, GAME_CONFIG.bike.maxSpeed, {
        surfaceGripMultiplier: 1.0,
      });
      stepRiderPhysics(wetRider, turnInput, t6, 1 / 60, true, GAME_CONFIG.bike.maxSpeed, {
        surfaceGripMultiplier: 0.9,
      });
    }
    const dryTurn = Math.abs(dryRider.yaw - startYaw);
    const wetTurn = Math.abs(wetRider.yaw - startYaw);
    expect(wetTurn).toBeLessThan(dryTurn);
  });

  it('makes rivals run wide and lose pace during occasional visible mistakes', () => {
    const riders = createStartingGrid(track);
    const rival = riders.find((r) => r.id === 'iker-salas')!;
    rival.aiMistakeCooldown = 0;
    rival.speed = 40;
    const d = computeAiControl(rival, riders, track, 1 / 60, 1.0, 0.9, 1.0);
    expect(rival.aiMistakeTimer).toBeGreaterThan(0);
    expect(Math.abs(rival.aiWideErrorSign ?? 0)).toBe(1);
    expect(d.speedCap).toBeLessThanOrEqual(GAME_CONFIG.bike.maxSpeed);
  });
});
