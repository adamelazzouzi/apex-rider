import { GAME_CONFIG } from '../core/config';
import type { QualityMode } from '../core/types';

export interface QualityProfile {
  tier: number; // 0 (highest) .. 5 (lowest)
  reflections: boolean;
  postProcessing: boolean;
  shadows: boolean;
  shadowMapSize: number;
  particles: boolean;
  drawDistanceScale: number;
  pixelRatioScale: number;
}

const PROFILES: readonly QualityProfile[] = [
  // Order of degradation preserved for Phase 5 compatibility: reflections (+post) -> shadows -> particles -> draw distance -> resolution
  { tier: 0, reflections: true, postProcessing: true, shadows: true, shadowMapSize: 2048, particles: true, drawDistanceScale: 1.0, pixelRatioScale: 1.0 },
  { tier: 1, reflections: false, postProcessing: false, shadows: true, shadowMapSize: 1024, particles: true, drawDistanceScale: 1.0, pixelRatioScale: 1.0 },
  { tier: 2, reflections: false, postProcessing: false, shadows: false, shadowMapSize: 0, particles: true, drawDistanceScale: 1.0, pixelRatioScale: 1.0 },
  { tier: 3, reflections: false, postProcessing: false, shadows: false, shadowMapSize: 0, particles: false, drawDistanceScale: 1.0, pixelRatioScale: 1.0 },
  { tier: 4, reflections: false, postProcessing: false, shadows: false, shadowMapSize: 0, particles: false, drawDistanceScale: 0.65, pixelRatioScale: 1.0 },
  { tier: 5, reflections: false, postProcessing: false, shadows: false, shadowMapSize: 0, particles: false, drawDistanceScale: 0.58, pixelRatioScale: 0.78 },
];

export const MAX_QUALITY_TIER = PROFILES.length - 1;

export function getQualityProfile(tier: number): QualityProfile {
  const safe = Math.max(0, Math.min(MAX_QUALITY_TIER, Math.round(tier)));
  return PROFILES[safe];
}

export function getInitialTierForMode(mode: QualityMode): number {
  if (mode === 'low') return MAX_QUALITY_TIER;
  return 0;
}

/**
 * Pure step controller for adaptive visual quality scaling.
 * Never alters physics or simulation timing; only steps down visual cost when FPS lags.
 */
export class QualityController {
  private mode: QualityMode;
  private tier = 0;
  private sampleAccum = 0;
  private sampleFrames = 0;
  private cooldown = 0;
  private readonly isMobile: boolean;

  constructor(initialMode: QualityMode = 'auto', isMobile = false) {
    this.mode = initialMode;
    this.isMobile = isMobile;
    this.tier = getInitialTierForMode(initialMode);
  }

  public setMode(mode: QualityMode): { changed: boolean; profile: QualityProfile } {
    this.mode = mode;
    this.sampleAccum = 0;
    this.sampleFrames = 0;
    this.cooldown = 0;
    const nextTier = getInitialTierForMode(mode);
    const changed = nextTier !== this.tier;
    this.tier = nextTier;
    return { changed, profile: getQualityProfile(this.tier) };
  }

  public getProfile(): QualityProfile {
    return getQualityProfile(this.tier);
  }

  public getTier(): number {
    return this.tier;
  }

  public observeFrame(rawDt: number, skipAuto: boolean): { changed: boolean; profile: QualityProfile } {
    if (this.mode !== 'auto' || skipAuto || this.tier >= MAX_QUALITY_TIER) {
      return { changed: false, profile: getQualityProfile(this.tier) };
    }
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - rawDt);
      return { changed: false, profile: getQualityProfile(this.tier) };
    }
    this.sampleAccum += rawDt;
    this.sampleFrames++;
    if (this.sampleAccum < GAME_CONFIG.quality.sampleWindowSeconds) {
      return { changed: false, profile: getQualityProfile(this.tier) };
    }
    const fps = this.sampleFrames / Math.max(0.001, this.sampleAccum);
    this.sampleAccum = 0;
    this.sampleFrames = 0;

    const threshold = this.isMobile
      ? GAME_CONFIG.quality.downgradeFpsMobile
      : GAME_CONFIG.quality.downgradeFpsDesktop;

    if (fps < threshold) {
      this.tier = Math.min(MAX_QUALITY_TIER, this.tier + 1);
      this.cooldown = GAME_CONFIG.quality.downgradeCooldownSeconds;
      return { changed: true, profile: getQualityProfile(this.tier) };
    }
    return { changed: false, profile: getQualityProfile(this.tier) };
  }
}
