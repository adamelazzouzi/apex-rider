import { GAME_CONFIG } from './config';

export type AppScreen =
  | 'title'
  | 'paddock'
  | 'calendar'
  | 'briefing'
  | 'garage'
  | 'credits'
  | 'circuit-error'
  | 'playing'
  | 'paused'
  | 'results';

export type RacePhase = 'countdown' | 'racing' | 'finished' | 'dnf';

export type Medal = 'gold' | 'silver' | 'bronze' | 'none';

export type AssistProfileId = 'assisted' | 'standard' | 'expert';

export type CameraMode = 'chase' | 'tank';

export type TouchButtonSize = 'normal' | 'large';

export type QualityMode = 'auto' | 'high' | 'low';

export type CameraEffectsMode = 'full' | 'reduced';

export type RaceAudioEvent =
  | 'countdown_tick'
  | 'go'
  | 'lap'
  | 'last_lap'
  | 'overtake'
  | 'penalty'
  | 'crash'
  | 'bump'
  | 'finish';

export type BrakeWarningLevel = 'none' | 'subtle' | 'hard';

export type RacingLineVisibility = 'always' | 'optional' | 'none';

export interface GameSettings {
  assistProfile: AssistProfileId;
  steeringSensitivity: number; // 0.6..1.4
  cameraMode: CameraMode;
  showRacingLineInStandard: boolean;
  invertTouchPedals: boolean;
  touchButtonSize: TouchButtonSize;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  qualityMode: QualityMode;
  cameraEffects: CameraEffectsMode;
}

export interface AssistProfileConfig {
  id: AssistProfileId;
  racingLine: RacingLineVisibility;
  brakeWarning: 'early' | 'subtle' | 'none';
  rivalMultiplier: number;
  errorSpeedLossMultiplier: number;
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
}

export interface RiderStyleProfile {
  id: string;
  name: string;
  number: number;
  primaryColor: string;
  accentColor: string;
  helmetColor: string;
  suitColor: string;
  skillOffset: number;
  preferredLane: number;
  aggression: number;
  cornerSkill: number;
  consistency: number;
}

export interface RiderState {
  id: string;
  name: string;
  number: number;
  isPlayer: boolean;
  primaryColor: string;
  accentColor: string;
  helmetColor: string;
  suitColor: string;

  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerInput: number;
  leanAngle: number;
  wheelAngle: number;
  wobblePhase: number;
  instabilityAmount: number;

  onTrack: boolean;
  signedLateralOffset: number;
  trackS: number;
  trackSegmentIndex: number;
  lastSafeTrackS: number;
  stuckTimer: number;
  crashing: boolean;
  crashTimer: number;
  crashDir: number;
  recovering: boolean;
  recoveryTimer: number;
  recoveryReason: 'offtrack' | 'crash' | null;
  hitFlashTimer: number;
  wrongWay: boolean;
  offTrackWarning: boolean;

  lap: number;
  nextCheckpoint: number;
  checkpointsPassedInLap: number;
  totalProgress: number;
  lapStartTime: number;
  bestLapTime: number | null;
  finished: boolean;
  finishTime: number | null;
  dnf: boolean;
  rank: number;
  previousRank: number;

  aiProfile: RiderStyleProfile | null;
  aiLaneTarget: number;
  aiCurrentLane: number;
  aiLaneTimer: number;
  aiMistakeTimer: number;
  aiMistakeCooldown: number;
  aiPaceWobblePhase: number;
  aiWideErrorSign?: number;
  slipstreamAmount?: number;
  slipstreaming?: boolean;
  tuckAmount?: number;
}

export interface RaceResultEntry {
  id: string;
  name: string;
  number: number;
  isPlayer: boolean;
  primaryColor: string;
  rank: number;
  totalTime: number | null;
  gapSeconds: number | null;
  bestLapTime: number | null;
  estimated: boolean;
}

export interface RaceResultsSnapshot {
  completed: boolean;
  abandoned: boolean;
  playerRank: number;
  playerTime: number | null;
  gapToWinner: number | null;
  playerBestLap: number | null;
  medal: Medal;
  standings: RaceResultEntry[];
  reason: 'finished' | 'timeout' | 'abandoned';
}

export interface HudSnapshot {
  screen: AppScreen;
  eventId: number;
  phase: RacePhase;
  countdownValue: number;
  showGo: boolean;
  checkeredActive: boolean;
  position: number;
  totalRiders: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  speedKmh: number;
  crashing: boolean;
  crashFade: number; // 0..1 dark fade during severe crash transition
  recovering: boolean;
  recoveryRemaining: number;
  recoveryReason: 'offtrack' | 'crash' | null;
  wrongWay: boolean;
  offTrack: boolean;
  brakeWarning: BrakeWarningLevel;
  cameraMode: CameraMode;
  noticeText: string | null;
  bestLapTime: number | null;
  lastLapTime: number | null;
  isLastLap: boolean;
  slipstreaming: boolean;
  slipstreamAmount: number;
  introActive: boolean;
  introProgress: number;
  eventName: string;
  fps: number;
  results: RaceResultsSnapshot | null;
}

export interface TrackPoint2D {
  x: number;
  z: number;
}

export interface TrackDefinition {
  id: string;
  name: string;
  laps: number;
  width: number;
  runoffWidth: number;
  controlPoints: TrackPoint2D[];
}

export interface TrackSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  s: number;
  curvature: number;
}

export interface TrackData {
  id: string;
  name: string;
  laps: number;
  halfWidth: number;
  runoffWidth: number;
  samples: TrackSample[];
  totalLength: number;
  checkpointS: number[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface RacingLinePoint {
  x: number;
  z: number;
  s: number;
  lateralOffset: number;
  targetSpeed: number;
  brakeIntensity: number; // 0 = throttle, 0..0.5 = lift/caution, 0.5..1 = braking zone
}

export const DEFAULT_SETTINGS: GameSettings = {
  assistProfile: 'standard',
  steeringSensitivity: 1.0,
  cameraMode: 'chase',
  showRacingLineInStandard: true,
  invertTouchPedals: false,
  touchButtonSize: 'normal',
  masterVolume: 0.8,
  musicVolume: 0.45,
  sfxVolume: 0.85,
  qualityMode: 'auto',
  cameraEffects: 'full',
};

export function getActiveAssistConfig(profileId: AssistProfileId): AssistProfileConfig {
  return GAME_CONFIG.assistProfiles[profileId];
}
