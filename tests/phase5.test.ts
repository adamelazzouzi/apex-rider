import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSeasonEvent } from '../src/data/season';
import { computeVirtualRpm } from '../src/game/audio/engineSynth';
import { RaceSimulation } from '../src/game/core/raceSimulation';
import { DEFAULT_SETTINGS } from '../src/game/core/types';
import {
  getQualityProfile,
  MAX_QUALITY_TIER,
  QualityController,
} from '../src/game/render/qualityManager';
import { buildTrackData } from '../src/game/track/spline';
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

describe('Phase 5 · Audio, Quality, Save Migration & Race Audio Events', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computes progressive 600cc virtual RPM curve across gears and throttle', () => {
    const idleOff = computeVirtualRpm(0, false);
    const idleGas = computeVirtualRpm(0, true);
    const low = computeVirtualRpm(0.15, true);
    const top = computeVirtualRpm(0.99, true);

    expect(idleGas).toBeGreaterThan(idleOff);
    expect(low).toBeGreaterThan(idleGas);
    expect(top).toBeGreaterThan(0.7);
    expect(top).toBeLessThanOrEqual(1);
  });

  it('degrades quality in exact order: reflections -> shadows -> particles -> draw distance -> resolution', () => {
    const t0 = getQualityProfile(0);
    const t1 = getQualityProfile(1);
    const t2 = getQualityProfile(2);
    const t3 = getQualityProfile(3);
    const t4 = getQualityProfile(4);
    const t5 = getQualityProfile(5);

    expect(t0.reflections && t0.shadows && t0.particles).toBe(true);
    expect(t1.reflections).toBe(false);
    expect(t1.shadows && t1.particles).toBe(true);
    expect(t2.shadows).toBe(false);
    expect(t2.particles).toBe(true);
    expect(t3.particles).toBe(false);
    expect(t3.drawDistanceScale).toBe(1.0);
    expect(t4.drawDistanceScale).toBeLessThan(1.0);
    expect(t4.pixelRatioScale).toBe(1.0);
    expect(t5.pixelRatioScale).toBeLessThan(1.0);
  });

  it('steps down quality automatically only when FPS drops and never when skipAuto is true', () => {
    const qc = new QualityController('auto', false);
    expect(qc.getTier()).toBe(0);

    // Software WebGL / skipped auto never downgrades
    for (let i = 0; i < 60; i++) {
      expect(qc.observeFrame(0.08, true).changed).toBe(false);
    }
    expect(qc.getTier()).toBe(0);

    // Hardware low FPS (~25 fps < 46 desktop threshold) triggers downgrade step 1
    let downgraded = false;
    for (let i = 0; i < 70; i++) {
      const res = qc.observeFrame(0.04, false);
      if (res.changed) downgraded = true;
    }
    expect(downgraded).toBe(true);
    expect(qc.getTier()).toBeGreaterThanOrEqual(1);

    // Explicit low/high modes lock cleanly
    expect(qc.setMode('low').profile.tier).toBe(MAX_QUALITY_TIER);
    expect(qc.setMode('high').profile.tier).toBe(0);
  });

  it('migrates Phase 3/4 save cleanly without warnings and preserves campaign progress', () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: ls });

    const phase4Save = {
      version: 1,
      settings: {
        assistProfile: 'expert',
        steeringSensitivity: 1.2,
        cameraMode: 'tank',
        showRacingLineInStandard: false,
        invertTouchPedals: true,
        touchButtonSize: 'large',
        // intentionally omitting Phase 5 audio & quality fields
      },
      campaign: {
        started: true,
        unlockedUpTo: 6,
        isChampion: false,
        lastUnlockedEventId: 6,
        lastResultEventId: 5,
        records: {
          '1': { eventId: 1, completed: true, bestRank: 1, bestMedal: 'gold', bestTime: 142.3, bestLapTime: 46.1 },
        },
      },
    };
    ls.setItem(SAVE_KEY, JSON.stringify(phase4Save));

    const loadedSettings = loadSettings();
    const loadedCampaign = loadCampaign();

    expect(loadedSettings.warning).toBe(false);
    expect(loadedSettings.settings.assistProfile).toBe('expert');
    expect(loadedSettings.settings.masterVolume).toBe(DEFAULT_SETTINGS.masterVolume);
    expect(loadedSettings.settings.musicVolume).toBe(DEFAULT_SETTINGS.musicVolume);
    expect(loadedSettings.settings.sfxVolume).toBe(DEFAULT_SETTINGS.sfxVolume);
    expect(loadedSettings.settings.qualityMode).toBe('auto');

    expect(loadedCampaign.warning).toBe(false);
    expect(loadedCampaign.campaign.unlockedUpTo).toBe(6);
    expect(loadedCampaign.campaign.records['1']?.bestRank).toBe(1);

    // Saving updated audio volumes keeps campaign intact
    const ok = saveSettings({
      ...loadedSettings.settings,
      masterVolume: 0.5,
      musicVolume: 0.2,
      sfxVolume: 0.9,
      qualityMode: 'high',
    });
    expect(ok).toBe(true);
    const afterSettings = loadSettings();
    const afterCampaign = loadCampaign();
    expect(afterSettings.settings.masterVolume).toBe(0.5);
    expect(afterSettings.settings.musicVolume).toBe(0.2);
    expect(afterSettings.settings.sfxVolume).toBe(0.9);
    expect(afterSettings.settings.qualityMode).toBe('high');
    expect(afterCampaign.campaign.unlockedUpTo).toBe(6);
    expect(afterCampaign.campaign.records['1']?.bestMedal).toBe('gold');
  });

  it('emits discrete countdown_tick and go audio events from RaceSimulation', () => {
    const track = buildTrackData(getSeasonEvent(1).track);
    const sim = new RaceSimulation(track, DEFAULT_SETTINGS, 0.8);
    const events: string[] = [];
    const idle = { throttle: false, brake: false, left: false, right: false };

    for (let i = 0; i < 200; i++) {
      const out = sim.step(1 / 60, idle);
      events.push(...out.audioEvents);
      if (out.audioEvents.includes('go')) break;
    }

    expect(events.filter((e) => e === 'countdown_tick').length).toBe(3);
    expect(events).toContain('go');
  });
});
