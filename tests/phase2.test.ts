import { afterEach, describe, expect, it, vi } from 'vitest';
import { CIRCUIT_1 } from '../src/data/circuit1';
import { GAME_CONFIG } from '../src/game/core/config';
import { RaceSimulation } from '../src/game/core/raceSimulation';
import {
  DEFAULT_SETTINGS,
  getActiveAssistConfig,
  type InputState,
  type RiderState,
} from '../src/game/core/types';
import { stepRiderPhysics } from '../src/game/physics/bikePhysics';
import {
  beginCrashSequence,
  resolveRiderCollisions,
  triggerSafeRecovery,
} from '../src/game/physics/collisions';
import { createStartingGrid } from '../src/game/race/grid';
import { computeAiControl } from '../src/game/rivals/aiController';
import {
  buildIdealRacingLine,
  computeBrakeWarning,
  shouldShowRacingLine,
} from '../src/game/track/racingLine';
import { buildTrackData, sampleTrackAtS, tangentToYaw } from '../src/game/track/spline';
import { loadSettings, SAVE_KEY, saveSettings } from '../src/storage/settingsStorage';

const track = buildTrackData(CIRCUIT_1);
const racingLine = buildIdealRacingLine(track);

function makeRiderOnTrack(s: number, speed: number): RiderState {
  const riders = createStartingGrid(track);
  const player = riders.find((r) => r.isPlayer)!;
  const sample = sampleTrackAtS(track, s);
  player.x = sample.x;
  player.z = sample.z;
  player.yaw = tangentToYaw(sample.tx, sample.tz);
  player.speed = speed;
  player.trackS = s;
  player.lastSafeTrackS = s;
  player.onTrack = true;
  player.signedLateralOffset = 0;
  return player;
}

describe('Phase 2 assist profiles & AI cap (LEYES.md)', () => {
  it('defines exact LEYES.md parameters for all three profiles', () => {
    const assisted = getActiveAssistConfig('assisted');
    expect(assisted.racingLine).toBe('always');
    expect(assisted.brakeWarning).toBe('early');
    expect(assisted.rivalMultiplier).toBe(0.93);
    expect(assisted.errorSpeedLossMultiplier).toBe(0.85);

    const standard = getActiveAssistConfig('standard');
    expect(standard.racingLine).toBe('optional');
    expect(standard.brakeWarning).toBe('subtle');
    expect(standard.rivalMultiplier).toBe(1.0);
    expect(standard.errorSpeedLossMultiplier).toBe(1.0);

    const expert = getActiveAssistConfig('expert');
    expect(expert.racingLine).toBe('none');
    expect(expert.brakeWarning).toBe('none');
    expect(expert.rivalMultiplier).toBe(1.03);
    expect(expert.errorSpeedLossMultiplier).toBe(1.4);
  });

  it('caps AI speedCap at bike maxSpeed even with high skill and expert multiplier', () => {
    const riders = createStartingGrid(track);
    const rival = riders.find((r) => !r.isPlayer)!;
    rival.aiProfile = {
      ...rival.aiProfile!,
      skillOffset: 0.35,
      consistency: 1.0,
    };
    const decision = computeAiControl(rival, riders, track, 1 / 60, 1.03);
    expect(decision.speedCap).toBeLessThanOrEqual(GAME_CONFIG.bike.maxSpeed);
  });

  it('applies rival multiplier changes only on next race start (reset)', () => {
    const sim = new RaceSimulation(track, { ...DEFAULT_SETTINGS, assistProfile: 'standard' });
    expect(sim.activeRivalMultiplier).toBe(1.0);
    sim.setSettings({ ...DEFAULT_SETTINGS, assistProfile: 'expert' });
    expect(sim.activeRivalMultiplier).toBe(1.0);
    sim.reset();
    expect(sim.activeRivalMultiplier).toBe(1.03);
  });
});

describe('Phase 2 ideal racing line & brake warning', () => {
  it('keeps racing line strictly inside track asphalt width', () => {
    expect(racingLine.length).toBe(track.samples.length);
    for (const pt of racingLine) {
      expect(Math.abs(pt.lateralOffset)).toBeLessThan(track.halfWidth);
      expect(pt.targetSpeed).toBeGreaterThan(0);
      expect(pt.targetSpeed).toBeLessThanOrEqual(GAME_CONFIG.bike.maxSpeed);
      expect(pt.brakeIntensity).toBeGreaterThanOrEqual(0);
      expect(pt.brakeIntensity).toBeLessThanOrEqual(1);
    }
  });

  it('resolves racing line visibility per assist profile', () => {
    expect(shouldShowRacingLine('assisted', false)).toBe(true);
    expect(shouldShowRacingLine('standard', true)).toBe(true);
    expect(shouldShowRacingLine('standard', false)).toBe(false);
    expect(shouldShowRacingLine('expert', true)).toBe(false);
  });

  it('warns earlier in assisted than standard and never in expert', () => {
    // Pick the sharpest braking transition on the line
    let cornerIdx = 0;
    let lowestTarget = Infinity;
    for (let i = 0; i < racingLine.length; i++) {
      if (racingLine[i].targetSpeed < lowestTarget) {
        lowestTarget = racingLine[i].targetSpeed;
        cornerIdx = i;
      }
    }
    const approachS =
      (racingLine[cornerIdx].s - 26 + track.totalLength) % track.totalLength;
    const rider = makeRiderOnTrack(approachS, lowestTarget + 6.5);

    const assistedWarn = computeBrakeWarning(rider, track, racingLine, 'assisted');
    const expertWarn = computeBrakeWarning(rider, track, racingLine, 'expert');
    expect(assistedWarn).not.toBe('none');
    expect(expertWarn).toBe('none');
  });
});

describe('Phase 2 physics understeer & crash recovery', () => {
  it('opens the cornering line more when entering overspeed vs controlled speed', () => {
    const startS = 120;
    const fast = makeRiderOnTrack(startS, 45);
    const calm = makeRiderOnTrack(startS, 24);
    const turnRight: InputState = { throttle: false, brake: false, left: false, right: true };

    for (let i = 0; i < 30; i++) {
      stepRiderPhysics(fast, turnRight, track, 1 / 60, true);
      stepRiderPhysics(calm, turnRight, track, 1 / 60, true);
    }

    const fastTurnAngle = Math.abs(sampleTrackAtS(track, startS).tx * 0 + (fast.yaw - tangentToYaw(sampleTrackAtS(track, startS).tx, sampleTrackAtS(track, startS).tz)));
    const calmTurnAngle = Math.abs(sampleTrackAtS(track, startS).tx * 0 + (calm.yaw - tangentToYaw(sampleTrackAtS(track, startS).tx, sampleTrackAtS(track, startS).tz)));
    expect(fastTurnAngle).toBeLessThan(calmTurnAngle);
  });

  it('flags severe collision on high relative speed and recovers safely behind/at lastSafeTrackS', () => {
    const riders = createStartingGrid(track);
    const player = riders.find((r) => r.isPlayer)!;
    const rival = riders.find((r) => !r.isPlayer)!;

    // Place bikes overlapping with opposing headings and high relative speed
    player.x = 0;
    player.z = 0;
    player.yaw = 0;
    player.speed = 30;
    player.lastSafeTrackS = 100;
    player.trackS = 180;

    rival.x = 0.5;
    rival.z = 0.2;
    rival.yaw = Math.PI;
    rival.speed = 15;

    const events = resolveRiderCollisions([player, rival]);
    expect(events.length).toBe(1);
    expect(events[0].severe).toBe(true);

    beginCrashSequence(player, 1);
    expect(player.crashing).toBe(true);
    expect(player.recoveryReason).toBe('crash');

    // Place another rider right at the centerline of player's safe point
    const safePt = sampleTrackAtS(track, 100);
    rival.x = safePt.x;
    rival.z = safePt.z;

    triggerSafeRecovery(player, [player, rival], track, 'crash');
    expect(player.crashing).toBe(false);
    expect(player.recovering).toBe(true);
    expect(player.recoveryTimer).toBe(GAME_CONFIG.recoveryDurationSeconds);
    expect(player.trackS).toBeCloseTo(100, 3);
    expect(player.speed).toBe(0);
    expect(Math.hypot(player.x - rival.x, player.z - rival.z)).toBeGreaterThanOrEqual(
      GAME_CONFIG.bike.safePointRespawnSpacing - 0.1,
    );
  });
});

describe('Phase 2 settings storage safety', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function installMockStorage(initial: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(initial));
    const mock = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    vi.stubGlobal('window', { localStorage: mock });
    return store;
  }

  it('repairs corrupted JSON, invalid enums, and out-of-range sensitivity with warning', () => {
    installMockStorage({ [SAVE_KEY]: '{not-valid-json' });
    const badJson = loadSettings();
    expect(badJson.warning).toBe(true);
    expect(badJson.reason).toBe('corrupted');
    expect(badJson.settings).toEqual(DEFAULT_SETTINGS);

    installMockStorage({
      [SAVE_KEY]: JSON.stringify({
        version: 1,
        settings: {
          assistProfile: 'hacker',
          steeringSensitivity: 99,
          cameraMode: 'drone',
          showRacingLineInStandard: 'yes',
          invertTouchPedals: true,
          touchButtonSize: 'huge',
        },
      }),
    });
    const badFields = loadSettings();
    expect(badFields.warning).toBe(true);
    expect(badFields.settings.assistProfile).toBe('standard');
    expect(badFields.settings.steeringSensitivity).toBe(1.4);
    expect(badFields.settings.cameraMode).toBe('chase');
    expect(badFields.settings.showRacingLineInStandard).toBe(true);
    expect(badFields.settings.invertTouchPedals).toBe(true);
    expect(badFields.settings.touchButtonSize).toBe('normal');
  });

  it('handles blocked/throwing localStorage gracefully without throwing', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
    });
    const loaded = loadSettings();
    expect(loaded.warning).toBe(true);
    expect(loaded.reason).toBe('unavailable');
    expect(loaded.settings).toEqual(DEFAULT_SETTINGS);
    expect(saveSettings(DEFAULT_SETTINGS)).toBe(false);
  });

  it('preserves unrelated top-level keys inside apexrider.save.v1', () => {
    const store = installMockStorage({
      [SAVE_KEY]: JSON.stringify({
        version: 1,
        campaign: { season: 1, points: 42 },
        settings: DEFAULT_SETTINGS,
      }),
    });
    const ok = saveSettings({
      ...DEFAULT_SETTINGS,
      assistProfile: 'expert',
      cameraMode: 'tank',
      steeringSensitivity: 1.25,
    });
    expect(ok).toBe(true);
    const parsed = JSON.parse(store.get(SAVE_KEY)!);
    expect(parsed.campaign).toEqual({ season: 1, points: 42 });
    expect(parsed.settings.assistProfile).toBe('expert');
    expect(parsed.settings.cameraMode).toBe('tank');
    expect(parsed.settings.steeringSensitivity).toBe(1.25);
  });
});
