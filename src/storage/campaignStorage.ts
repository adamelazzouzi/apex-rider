import type {
  CampaignState,
  EventRecord,
  EventStatus,
  RaceOutcomeSummary,
} from '../data/seasonTypes';
import type { Medal, RaceResultsSnapshot } from '../game/core/types';
import { SAVE_KEY, SAVE_VERSION } from './settingsStorage';

const MEDAL_SCORE: Record<Medal, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

const VALID_MEDALS = new Set<Medal>(['none', 'bronze', 'silver', 'gold']);

export function createInitialCampaign(): CampaignState {
  return {
    started: false,
    unlockedUpTo: 1,
    isChampion: false,
    lastUnlockedEventId: null,
    lastResultEventId: null,
    records: {},
  };
}

export function getEventStatus(
  campaign: CampaignState,
  eventId: number,
  testMode: boolean = false,
): EventStatus {
  const rec = campaign.records[String(eventId)];
  if (rec?.completed) return 'completed';
  if (testMode || eventId <= campaign.unlockedUpTo) return 'available';
  return 'locked';
}

export function getCompletedCount(campaign: CampaignState): number {
  let count = 0;
  for (let id = 1; id <= 10; id++) {
    if (campaign.records[String(id)]?.completed) count++;
  }
  return count;
}

export function getNextPlayableEventId(campaign: CampaignState): number {
  for (let id = 1; id <= Math.min(10, campaign.unlockedUpTo); id++) {
    if (!campaign.records[String(id)]?.completed) return id;
  }
  return Math.min(10, Math.max(1, campaign.unlockedUpTo));
}

export function applyRaceResultToCampaign(
  prev: CampaignState,
  eventId: number,
  results: RaceResultsSnapshot,
): { nextCampaign: CampaignState; summary: RaceOutcomeSummary } {
  const key = String(eventId);
  const existing = prev.records[key] ?? null;
  const isFinalEvent = eventId === 10;

  if (!results.completed) {
    return {
      nextCampaign: { ...prev, started: true },
      summary: {
        previousRecord: existing,
        newRecord: existing,
        improvedRank: false,
        improvedTime: false,
        improvedBestLap: false,
        unlockedEventId: null,
        becameChampion: false,
        isFinalEvent,
      },
    };
  }

  const prevRank = existing?.bestRank ?? null;
  const prevTime = existing?.bestTime ?? null;
  const prevLap = existing?.bestLapTime ?? null;
  const prevMedal = existing?.bestMedal ?? 'none';

  const improvedRank = prevRank === null || results.playerRank < prevRank;
  const improvedTime =
    results.playerTime !== null && (prevTime === null || results.playerTime < prevTime);
  const improvedBestLap =
    results.playerBestLap !== null && (prevLap === null || results.playerBestLap < prevLap);

  const nextMedal: Medal =
    MEDAL_SCORE[results.medal] > MEDAL_SCORE[prevMedal] ? results.medal : prevMedal;

  const newRecord: EventRecord = {
    eventId,
    completed: true,
    bestRank: improvedRank ? results.playerRank : prevRank,
    bestMedal: nextMedal,
    bestTime: improvedTime ? results.playerTime : prevTime,
    bestLapTime: improvedBestLap ? results.playerBestLap : prevLap,
  };

  const maybeUnlock = eventId < 10 ? eventId + 1 : null;
  const unlockedEventId =
    maybeUnlock !== null && maybeUnlock > prev.unlockedUpTo ? maybeUnlock : null;
  const nextUnlocked = Math.max(prev.unlockedUpTo, maybeUnlock ?? prev.unlockedUpTo);

  const wonFinalNow = isFinalEvent && results.playerRank === 1;
  const becameChampion = wonFinalNow && !prev.isChampion;
  const nextChampion = prev.isChampion || wonFinalNow;

  const nextCampaign: CampaignState = {
    started: true,
    unlockedUpTo: Math.min(10, nextUnlocked),
    isChampion: nextChampion,
    lastUnlockedEventId: unlockedEventId,
    lastResultEventId: eventId,
    records: {
      ...prev.records,
      [key]: newRecord,
    },
  };

  return {
    nextCampaign,
    summary: {
      previousRecord: existing,
      newRecord,
      improvedRank,
      improvedTime,
      improvedBestLap,
      unlockedEventId,
      becameChampion,
      isFinalEvent,
    },
  };
}

function sanitizeRecord(key: string, raw: unknown): EventRecord | null {
  const id = Number(key);
  if (!Number.isInteger(id) || id < 1 || id > 10) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const completed = obj.completed === true;
  const bestRank =
    typeof obj.bestRank === 'number' && Number.isInteger(obj.bestRank) && obj.bestRank >= 1 && obj.bestRank <= 8
      ? obj.bestRank
      : null;
  const bestMedal =
    typeof obj.bestMedal === 'string' && VALID_MEDALS.has(obj.bestMedal as Medal)
      ? (obj.bestMedal as Medal)
      : 'none';
  const bestTime =
    typeof obj.bestTime === 'number' && Number.isFinite(obj.bestTime) && obj.bestTime > 0
      ? obj.bestTime
      : null;
  const bestLapTime =
    typeof obj.bestLapTime === 'number' && Number.isFinite(obj.bestLapTime) && obj.bestLapTime > 0
      ? obj.bestLapTime
      : null;

  return { eventId: id, completed, bestRank, bestMedal, bestTime, bestLapTime };
}

function sanitizeCampaign(raw: unknown): { campaign: CampaignState; repaired: boolean } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { campaign: createInitialCampaign(), repaired: raw !== undefined };
  }
  const obj = raw as Record<string, unknown>;
  let repaired = false;

  const unlockedUpTo =
    typeof obj.unlockedUpTo === 'number' && Number.isInteger(obj.unlockedUpTo)
      ? Math.max(1, Math.min(10, obj.unlockedUpTo))
      : (() => {
          repaired = true;
          return 1;
        })();

  const records: Record<string, EventRecord> = {};
  if (obj.records && typeof obj.records === 'object' && !Array.isArray(obj.records)) {
    for (const [k, v] of Object.entries(obj.records as Record<string, unknown>)) {
      const clean = sanitizeRecord(k, v);
      if (clean) records[String(clean.eventId)] = clean;
      else repaired = true;
    }
  } else if (obj.records !== undefined) {
    repaired = true;
  }

  const lastUnlocked =
    typeof obj.lastUnlockedEventId === 'number' &&
    Number.isInteger(obj.lastUnlockedEventId) &&
    obj.lastUnlockedEventId >= 1 &&
    obj.lastUnlockedEventId <= 10
      ? obj.lastUnlockedEventId
      : null;
  const lastResult =
    typeof obj.lastResultEventId === 'number' &&
    Number.isInteger(obj.lastResultEventId) &&
    obj.lastResultEventId >= 1 &&
    obj.lastResultEventId <= 10
      ? obj.lastResultEventId
      : null;

  return {
    campaign: {
      started: obj.started === true || Object.keys(records).length > 0,
      unlockedUpTo,
      isChampion: obj.isChampion === true,
      lastUnlockedEventId: lastUnlocked,
      lastResultEventId: lastResult,
      records,
    },
    repaired,
  };
}

export interface CampaignLoadResult {
  campaign: CampaignState;
  warning: boolean;
  reason: 'ok' | 'unavailable' | 'corrupted';
}

export function loadCampaign(): CampaignLoadResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { campaign: createInitialCampaign(), warning: true, reason: 'unavailable' };
    }
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw === null) {
      return { campaign: createInitialCampaign(), warning: false, reason: 'ok' };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { campaign: createInitialCampaign(), warning: true, reason: 'corrupted' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { campaign: createInitialCampaign(), warning: true, reason: 'corrupted' };
    }
    const env = parsed as Record<string, unknown>;
    const { campaign, repaired } = sanitizeCampaign(env.campaign);
    return { campaign, warning: repaired, reason: repaired ? 'corrupted' : 'ok' };
  } catch {
    return { campaign: createInitialCampaign(), warning: true, reason: 'unavailable' };
  }
}

export function saveCampaign(campaign: CampaignState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    let existing: Record<string, unknown> = {};
    const prevRaw = window.localStorage.getItem(SAVE_KEY);
    if (prevRaw) {
      try {
        const parsed: unknown = JSON.parse(prevRaw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          existing = parsed as Record<string, unknown>;
        }
      } catch {
        existing = {};
      }
    }
    const { campaign: clean } = sanitizeCampaign(campaign);
    const next = {
      ...existing,
      version: SAVE_VERSION,
      campaign: clean,
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function resetCampaignProgress(): { campaign: CampaignState; saved: boolean } {
  const fresh = createInitialCampaign();
  const saved = saveCampaign(fresh);
  return { campaign: fresh, saved };
}
