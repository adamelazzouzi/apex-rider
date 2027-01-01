import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RaceResultsSnapshot } from '../src/game/core/types';
import { computeMedal } from '../src/game/race/raceRules';
import {
  applyRaceResultToCampaign,
  createInitialCampaign,
  getEventStatus,
  getNextPlayableEventId,
  loadCampaign,
  resetCampaignProgress,
  saveCampaign,
} from '../src/storage/campaignStorage';
import { loadSettings, SAVE_KEY, saveSettings } from '../src/storage/settingsStorage';
import { DEFAULT_SETTINGS } from '../src/game/core/types';

function makeResult(
  rank: number,
  completed: boolean,
  time: number | null = 140,
  bestLap: number | null = 45,
): RaceResultsSnapshot {
  return {
    completed,
    abandoned: !completed,
    playerRank: rank,
    playerTime: completed ? time : null,
    gapToWinner: completed ? (rank - 1) * 1.5 : null,
    playerBestLap: completed ? bestLap : null,
    medal: computeMedal(rank, completed),
    standings: [],
    reason: completed ? 'finished' : 'abandoned',
  };
}

describe('Phase 3 campaign progression & records', () => {
  it('starts fresh with only event 1 unlocked and no champion title', () => {
    const c = createInitialCampaign();
    expect(c.started).toBe(false);
    expect(c.unlockedUpTo).toBe(1);
    expect(c.isChampion).toBe(false);
    expect(getEventStatus(c, 1)).toBe('available');
    expect(getEventStatus(c, 2)).toBe('locked');
    expect(getEventStatus(c, 10)).toBe('locked');
    expect(getNextPlayableEventId(c)).toBe(1);
  });

  it('unlocks next event even when finishing 8th (bronze), and never on abandon/timeout', () => {
    const c0 = createInitialCampaign();
    const aborted = applyRaceResultToCampaign(c0, 1, makeResult(8, false));
    expect(aborted.nextCampaign.unlockedUpTo).toBe(1);
    expect(aborted.summary.unlockedEventId).toBeNull();
    expect(getEventStatus(aborted.nextCampaign, 2)).toBe('locked');

    const eighth = applyRaceResultToCampaign(c0, 1, makeResult(8, true, 165, 52));
    expect(eighth.nextCampaign.unlockedUpTo).toBe(2);
    expect(eighth.summary.unlockedEventId).toBe(2);
    expect(eighth.nextCampaign.records['1'].bestMedal).toBe('bronze');
    expect(eighth.nextCampaign.records['1'].bestRank).toBe(8);
    expect(getEventStatus(eighth.nextCampaign, 1)).toBe('completed');
    expect(getEventStatus(eighth.nextCampaign, 2)).toBe('available');
    expect(getNextPlayableEventId(eighth.nextCampaign)).toBe(2);
  });

  it('never overwrites a better mark with a worse result', () => {
    const c0 = createInitialCampaign();
    const first = applyRaceResultToCampaign(c0, 1, makeResult(2, true, 140, 44.5));
    expect(first.nextCampaign.records['1'].bestMedal).toBe('silver');

    const worse = applyRaceResultToCampaign(first.nextCampaign, 1, makeResult(6, true, 160, 49.0));
    expect(worse.summary.improvedRank).toBe(false);
    expect(worse.summary.improvedTime).toBe(false);
    expect(worse.summary.improvedBestLap).toBe(false);
    expect(worse.nextCampaign.records['1'].bestRank).toBe(2);
    expect(worse.nextCampaign.records['1'].bestMedal).toBe('silver');
    expect(worse.nextCampaign.records['1'].bestTime).toBe(140);
    expect(worse.nextCampaign.records['1'].bestLapTime).toBe(44.5);

    const better = applyRaceResultToCampaign(worse.nextCampaign, 1, makeResult(1, true, 138, 43.2));
    expect(better.summary.improvedRank).toBe(true);
    expect(better.summary.improvedTime).toBe(true);
    expect(better.summary.improvedBestLap).toBe(true);
    expect(better.nextCampaign.records['1'].bestMedal).toBe('gold');
  });

  it('grants Campeón APEX only on winning event 10 and never revokes it', () => {
    let c = createInitialCampaign();
    c.unlockedUpTo = 10;

    // Podium in event 10 is NOT champion
    const second = applyRaceResultToCampaign(c, 10, makeResult(2, true, 240, 46));
    expect(second.nextCampaign.isChampion).toBe(false);
    expect(second.summary.becameChampion).toBe(false);

    // Winning event 10 grants champion
    const win = applyRaceResultToCampaign(second.nextCampaign, 10, makeResult(1, true, 235, 45));
    expect(win.nextCampaign.isChampion).toBe(true);
    expect(win.summary.becameChampion).toBe(true);

    // Worse retry later preserves champion status forever
    const retry = applyRaceResultToCampaign(win.nextCampaign, 10, makeResult(7, true, 260, 50));
    expect(retry.nextCampaign.isChampion).toBe(true);
    expect(retry.summary.becameChampion).toBe(false);
  });

  it('unlocks all events visually in testMode without mutating real campaign', () => {
    const c = createInitialCampaign();
    expect(getEventStatus(c, 10, false)).toBe('locked');
    expect(getEventStatus(c, 10, true)).toBe('available');
    expect(c.unlockedUpTo).toBe(1);
  });
});

describe('Phase 3 campaign storage persistence & reset', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function installMockStorage(initial: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(initial));
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    return store;
  }

  it('preserves user settings when saving or resetting campaign progress', () => {
    const store = installMockStorage();
    saveSettings({
      ...DEFAULT_SETTINGS,
      assistProfile: 'expert',
      cameraMode: 'tank',
      steeringSensitivity: 1.3,
    });
    const progressed = applyRaceResultToCampaign(
      createInitialCampaign(),
      1,
      makeResult(1, true, 130, 42),
    ).nextCampaign;
    expect(saveCampaign(progressed)).toBe(true);

    const loaded = loadCampaign();
    expect(loaded.warning).toBe(false);
    expect(loaded.campaign.unlockedUpTo).toBe(2);
    expect(loaded.campaign.records['1'].bestMedal).toBe('gold');

    const { campaign: reset, saved } = resetCampaignProgress();
    expect(saved).toBe(true);
    expect(reset.unlockedUpTo).toBe(1);
    expect(reset.records).toEqual({});

    const settingsAfterReset = loadSettings();
    expect(settingsAfterReset.settings.assistProfile).toBe('expert');
    expect(settingsAfterReset.settings.cameraMode).toBe('tank');
    expect(settingsAfterReset.settings.steeringSensitivity).toBe(1.3);
    expect(store.has(SAVE_KEY)).toBe(true);
  });

  it('recovers cleanly from corrupted JSON or blocked localStorage', () => {
    installMockStorage({ [SAVE_KEY]: '{bad' });
    const bad = loadCampaign();
    expect(bad.warning).toBe(true);
    expect(bad.reason).toBe('corrupted');
    expect(bad.campaign.unlockedUpTo).toBe(1);

    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('Blocked');
        },
        setItem: () => {
          throw new Error('Blocked');
        },
      },
    });
    const blocked = loadCampaign();
    expect(blocked.warning).toBe(true);
    expect(blocked.reason).toBe('unavailable');
    expect(saveCampaign(createInitialCampaign())).toBe(false);
  });
});
