import {
  DEFAULT_SETTINGS,
  type AssistProfileId,
  type CameraEffectsMode,
  type CameraMode,
  type GameSettings,
  type QualityMode,
  type TouchButtonSize,
} from '../game/core/types';

export const SAVE_KEY = 'apexrider.save.v1';
export const SAVE_VERSION = 1;

export interface SaveEnvelopeV1 {
  version: number;
  settings: GameSettings;
  // Reserved for Phase 3 campaign data so updates never wipe unrelated keys
  [key: string]: unknown;
}

export interface SettingsLoadResult {
  settings: GameSettings;
  warning: boolean;
  reason: 'ok' | 'unavailable' | 'corrupted';
}

const VALID_PROFILES = new Set<AssistProfileId>(['assisted', 'standard', 'expert']);
const VALID_CAMERAS = new Set<CameraMode>(['chase', 'tank']);
const VALID_TOUCH_SIZES = new Set<TouchButtonSize>(['normal', 'large']);
const VALID_QUALITY = new Set<QualityMode>(['auto', 'high', 'low']);
const VALID_CAMERA_EFFECTS = new Set<CameraEffectsMode>(['full', 'reduced']);

function readVolume(
  rawVal: unknown,
  fallback: number,
  markRepaired: () => void,
): number {
  if (rawVal === undefined) return fallback; // Older Phase 3/4 save: migrate silently
  if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
    return Math.max(0, Math.min(1, rawVal));
  }
  markRepaired();
  return fallback;
}

function sanitizeSettings(raw: unknown): { settings: GameSettings; repaired: boolean } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { settings: { ...DEFAULT_SETTINGS }, repaired: true };
  }
  const obj = raw as Record<string, unknown>;
  let repaired = false;
  const markRepaired = (): void => {
    repaired = true;
  };

  const assistProfile: AssistProfileId =
    typeof obj.assistProfile === 'string' && VALID_PROFILES.has(obj.assistProfile as AssistProfileId)
      ? (obj.assistProfile as AssistProfileId)
      : (() => {
          repaired = true;
          return DEFAULT_SETTINGS.assistProfile;
        })();

  const steeringSensitivity: number =
    typeof obj.steeringSensitivity === 'number' && Number.isFinite(obj.steeringSensitivity)
      ? Math.max(0.6, Math.min(1.4, obj.steeringSensitivity))
      : (() => {
          repaired = true;
          return DEFAULT_SETTINGS.steeringSensitivity;
        })();

  const cameraMode: CameraMode =
    typeof obj.cameraMode === 'string' && VALID_CAMERAS.has(obj.cameraMode as CameraMode)
      ? (obj.cameraMode as CameraMode)
      : (() => {
          repaired = true;
          return DEFAULT_SETTINGS.cameraMode;
        })();

  const showRacingLineInStandard: boolean =
    typeof obj.showRacingLineInStandard === 'boolean'
      ? obj.showRacingLineInStandard
      : (() => {
          repaired = true;
          return DEFAULT_SETTINGS.showRacingLineInStandard;
        })();

  const invertTouchPedals: boolean =
    typeof obj.invertTouchPedals === 'boolean'
      ? obj.invertTouchPedals
      : (() => {
          repaired = true;
          return DEFAULT_SETTINGS.invertTouchPedals;
        })();

  const touchButtonSize: TouchButtonSize =
    typeof obj.touchButtonSize === 'string' && VALID_TOUCH_SIZES.has(obj.touchButtonSize as TouchButtonSize)
      ? (obj.touchButtonSize as TouchButtonSize)
      : (() => {
          repaired = true;
          return DEFAULT_SETTINGS.touchButtonSize;
        })();

  const masterVolume = readVolume(obj.masterVolume, DEFAULT_SETTINGS.masterVolume, markRepaired);
  const musicVolume = readVolume(obj.musicVolume, DEFAULT_SETTINGS.musicVolume, markRepaired);
  const sfxVolume = readVolume(obj.sfxVolume, DEFAULT_SETTINGS.sfxVolume, markRepaired);

  const qualityMode: QualityMode =
    obj.qualityMode === undefined
      ? DEFAULT_SETTINGS.qualityMode
      : typeof obj.qualityMode === 'string' && VALID_QUALITY.has(obj.qualityMode as QualityMode)
        ? (obj.qualityMode as QualityMode)
        : (() => {
            repaired = true;
            return DEFAULT_SETTINGS.qualityMode;
          })();

  const cameraEffects: CameraEffectsMode =
    obj.cameraEffects === undefined
      ? DEFAULT_SETTINGS.cameraEffects
      : typeof obj.cameraEffects === 'string' && VALID_CAMERA_EFFECTS.has(obj.cameraEffects as CameraEffectsMode)
        ? (obj.cameraEffects as CameraEffectsMode)
        : (() => {
            repaired = true;
            return DEFAULT_SETTINGS.cameraEffects;
          })();

  return {
    settings: {
      assistProfile,
      steeringSensitivity,
      cameraMode,
      showRacingLineInStandard,
      invertTouchPedals,
      touchButtonSize,
      masterVolume,
      musicVolume,
      sfxVolume,
      qualityMode,
      cameraEffects,
    },
    repaired,
  };
}

export function loadSettings(): SettingsLoadResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { settings: { ...DEFAULT_SETTINGS }, warning: true, reason: 'unavailable' };
    }
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw === null) {
      return { settings: { ...DEFAULT_SETTINGS }, warning: false, reason: 'ok' };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { settings: { ...DEFAULT_SETTINGS }, warning: true, reason: 'corrupted' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { settings: { ...DEFAULT_SETTINGS }, warning: true, reason: 'corrupted' };
    }
    const envelope = parsed as Record<string, unknown>;
    const { settings, repaired } = sanitizeSettings(envelope.settings);
    return {
      settings,
      warning: repaired,
      reason: repaired ? 'corrupted' : 'ok',
    };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, warning: true, reason: 'unavailable' };
  }
}

export function saveSettings(settings: GameSettings): boolean {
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
    const { settings: clean } = sanitizeSettings(settings);
    const next: SaveEnvelopeV1 = {
      ...existing,
      version: SAVE_VERSION,
      settings: clean,
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
