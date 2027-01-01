import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChaseCameraController } from '../src/game/camera/chaseCamera';
import { GAME_CONFIG } from '../src/game/core/config';
import { DEFAULT_SETTINGS, type RiderState } from '../src/game/core/types';
import {
  FxParticles,
  SOFT_PARTICLE_POOL_SIZE,
  SPARK_PARTICLE_POOL_SIZE,
} from '../src/game/render/fxParticles';
import { computeRadialBlurAmount } from '../src/game/render/postProcessing';
import { TIRE_MARK_POOL_SIZE, TireMarksPool } from '../src/game/render/tireMarks';
import { loadCampaign } from '../src/storage/campaignStorage';
import { loadSettings, SAVE_KEY, saveSettings } from '../src/storage/settingsStorage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function makeRider(overrides: Partial<RiderState> = {}): RiderState {
  return {
    id: 'player',
    name: 'Piloto',
    number: 27,
    isPlayer: true,
    primaryColor: '#FF5A36',
    accentColor: '#F2F4F5',
    helmetColor: '#F2F4F5',
    suitColor: '#1B232B',
    x: 0,
    z: 0,
    yaw: 0,
    speed: GAME_CONFIG.bike.maxSpeed,
    steerInput: 0,
    leanAngle: 0.68,
    wheelAngle: 0,
    wobblePhase: 0,
    instabilityAmount: 0.5,
    onTrack: true,
    signedLateralOffset: 0,
    trackS: 0,
    trackSegmentIndex: 0,
    lastSafeTrackS: 0,
    stuckTimer: 0,
    crashing: false,
    crashTimer: 0,
    crashDir: 0,
    recovering: false,
    recoveryTimer: 0,
    recoveryReason: null,
    hitFlashTimer: 0,
    wrongWay: false,
    offTrackWarning: false,
    lap: 1,
    nextCheckpoint: 1,
    checkpointsPassedInLap: 0,
    totalProgress: 0,
    lapStartTime: 0,
    bestLapTime: null,
    finished: false,
    finishTime: null,
    dnf: false,
    rank: 1,
    previousRank: 1,
    aiProfile: null,
    aiLaneTarget: 0,
    aiCurrentLane: 0,
    aiLaneTimer: 0,
    aiMistakeTimer: 0,
    aiMistakeCooldown: 0,
    aiPaceWobblePhase: 0,
    ...overrides,
  };
}

describe('Graphics 4 · Speed blur, particles, tire marks, camera FX & save migration', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computes progressive radial speed blur that stays 0 at low speed and in reduced mode', () => {
    expect(computeRadialBlurAmount(0.2, 0, 'full')).toBe(0);
    expect(computeRadialBlurAmount(0.55, 0, 'full')).toBe(0);

    const mid = computeRadialBlurAmount(0.8, 0, 'full');
    const top = computeRadialBlurAmount(1.0, 0, 'full');
    const slip = computeRadialBlurAmount(1.0, 1.0, 'full');

    expect(mid).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(mid);
    expect(slip).toBeGreaterThan(top);
    expect(slip).toBeLessThanOrEqual(GAME_CONFIG.camera.maxSpeedBlur * 1.15);

    expect(computeRadialBlurAmount(1.0, 1.0, 'reduced')).toBe(0);
  });

  it('migrates saves without cameraEffects silently to full and preserves campaign data', () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: ls });

    const preG4Save = {
      version: 1,
      settings: {
        assistProfile: 'standard',
        steeringSensitivity: 1.0,
        cameraMode: 'chase',
        showRacingLineInStandard: true,
        invertTouchPedals: false,
        touchButtonSize: 'normal',
        masterVolume: 0.7,
        musicVolume: 0.3,
        sfxVolume: 0.9,
        qualityMode: 'auto',
      },
      campaign: {
        started: true,
        unlockedUpTo: 9,
        isChampion: false,
        lastUnlockedEventId: 9,
        lastResultEventId: 8,
        records: {
          '8': { eventId: 8, completed: true, bestRank: 2, bestMedal: 'silver', bestTime: 185.4, bestLapTime: 45.9 },
        },
      },
    };
    ls.setItem(SAVE_KEY, JSON.stringify(preG4Save));

    const loaded = loadSettings();
    const camp = loadCampaign();
    expect(loaded.warning).toBe(false);
    expect(loaded.settings.cameraEffects).toBe('full');
    expect(camp.campaign.unlockedUpTo).toBe(9);
    expect(camp.campaign.records['8']?.bestMedal).toBe('silver');

    expect(saveSettings({ ...loaded.settings, cameraEffects: 'reduced' })).toBe(true);
    expect(loadSettings().settings.cameraEffects).toBe('reduced');
    expect(loadCampaign().campaign.unlockedUpTo).toBe(9);

    // Invalid value gets repaired to default 'full' with warning
    const bad = { ...preG4Save, settings: { ...preG4Save.settings, cameraEffects: 'turbo' } };
    ls.setItem(SAVE_KEY, JSON.stringify(bad));
    const repaired = loadSettings();
    expect(repaired.warning).toBe(true);
    expect(repaired.settings.cameraEffects).toBe(DEFAULT_SETTINGS.cameraEffects);
  });

  it('disables roll, vibration, shake trauma, and FOV warp in reduced camera effects mode', () => {
    const camFull = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 1000);
    const camRed = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 1000);
    const ctrlFull = new ChaseCameraController();
    const ctrlRed = new ChaseCameraController();
    const rider = makeRider({ leanAngle: 0.72, speed: GAME_CONFIG.bike.maxSpeed, instabilityAmount: 0.8 });

    ctrlFull.resetToRider(camFull, rider, 'chase');
    ctrlRed.resetToRider(camRed, rider, 'chase');
    ctrlFull.addShake(0.8);
    ctrlRed.addShake(0.8);

    for (let i = 0; i < 30; i++) {
      ctrlFull.updateRaceChase(camFull, rider, 1 / 60, 'chase', 'full', false);
      ctrlRed.updateRaceChase(camRed, rider, 1 / 60, 'chase', 'reduced', false);
    }

    expect(camFull.fov).toBeGreaterThan(GAME_CONFIG.camera.baseFov + 2);
    expect(camRed.fov).toBeCloseTo(GAME_CONFIG.camera.baseFov, 4);
    expect(Math.abs(camFull.rotation.z)).toBeGreaterThan(0.02);
    expect(camRed.rotation.z).toBeCloseTo(0, 5);
    expect(ctrlRed.getShakeTrauma()).toBe(0);
  });

  it('keeps FxParticles pools strictly bounded across 5 simulated laps and supports reset', () => {
    const fx = new FxParticles();
    for (let i = 0; i < 600; i++) {
      fx.emitBrakeSmoke(i * 0.5, 0, 0, 0.9);
      fx.emitDustGravel(i * 0.5, 2, 0, 0.8);
      fx.emitWetFoam(i * 0.5, -2, 0, 0.7);
      fx.emitSparks(i * 0.5, 0.2, 0, 0, 4);
      fx.update(1 / 60);
    }
    const stats = fx.getPoolStats();
    expect(stats.softCapacity).toBe(SOFT_PARTICLE_POOL_SIZE);
    expect(stats.sparkCapacity).toBe(SPARK_PARTICLE_POOL_SIZE);
    expect(stats.softActive).toBeLessThanOrEqual(SOFT_PARTICLE_POOL_SIZE);
    expect(stats.sparkActive).toBeLessThanOrEqual(SPARK_PARTICLE_POOL_SIZE);

    fx.reset();
    const after = fx.getPoolStats();
    expect(after.softActive).toBe(0);
    expect(after.sparkActive).toBe(0);
    fx.dispose();
  });

  it('keeps TireMarksPool bounded and fades/clears expired marks cleanly', () => {
    const marks = new TireMarksPool();
    for (let i = 0; i < 240; i++) {
      marks.stampRear(i * 1.2, 0, 0, i % 3 === 0, 0.85);
    }
    expect(marks.getActiveCount()).toBeLessThanOrEqual(TIRE_MARK_POOL_SIZE);
    expect(marks.getActiveCount()).toBe(TIRE_MARK_POOL_SIZE);

    // Advance past lifetime -> all marks expire cleanly
    marks.update(16.0);
    expect(marks.getActiveCount()).toBe(0);

    marks.stampRear(0, 0, 0, false, 0.9);
    expect(marks.getActiveCount()).toBe(1);
    marks.reset();
    expect(marks.getActiveCount()).toBe(0);
    marks.dispose();
  });
});
