export type AppScreen = 'title' | 'playing' | 'paused' | 'results';

export type RacePhase = 'countdown' | 'racing' | 'finished' | 'dnf';

export type Medal = 'gold' | 'silver' | 'bronze' | 'none';

export type ControlSource = 'keyboard' | 'touch';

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
  preferredLane: number; // -1..1 fraction of usable half-width
  aggression: number; // 0..1 affects passing/avoidance
  cornerSkill: number; // multiplier on cornering speed
  consistency: number; // lower = slightly wider speed wobble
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

  // Pose in world space (meters, radians)
  x: number;
  z: number;
  yaw: number; // 0 = facing -Z (Three.js forward)
  speed: number; // m/s
  steerInput: number; // smoothed -1 (left) .. +1 (right)
  leanAngle: number; // radians, visual roll
  wheelAngle: number; // accumulated radians

  // Surface / off-track / penalty
  onTrack: boolean;
  signedLateralOffset: number; // distance from centerline (+ right)
  trackS: number; // arc length along track [0, totalLength)
  trackSegmentIndex: number;
  lastSafeTrackS: number;
  stuckTimer: number;
  recovering: boolean;
  recoveryTimer: number;
  hitFlashTimer: number;
  wrongWay: boolean;
  offTrackWarning: boolean;

  // Lap & race progression
  lap: number; // 1-indexed during race
  nextCheckpoint: number; // 1..checkpointCount-1 then 0 (finish line)
  checkpointsPassedInLap: number;
  totalProgress: number; // lapIndex * totalLength + s (used for standings)
  lapStartTime: number;
  bestLapTime: number | null;
  finished: boolean;
  finishTime: number | null;
  dnf: boolean;
  rank: number; // 1..8 live position

  // AI parameters (unused for player)
  aiProfile: RiderStyleProfile | null;
  aiLaneTarget: number;
  aiCurrentLane: number;
  aiLaneTimer: number;
  aiMistakeTimer: number;
  aiMistakeCooldown: number;
  aiPaceWobblePhase: number;
}

export interface RaceResultEntry {
  id: string;
  name: string;
  number: number;
  isPlayer: boolean;
  primaryColor: string;
  rank: number;
  totalTime: number | null; // null if DNF
  gapSeconds: number | null; // null if winner or DNF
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
  phase: RacePhase;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  showGo: boolean;
  position: number;
  totalRiders: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  speedKmh: number;
  recovering: boolean;
  recoveryRemaining: number;
  wrongWay: boolean;
  offTrack: boolean;
  noticeText: string | null;
  bestLapTime: number | null;
  lastLapTime: number | null;
  isLastLap: boolean;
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
  tx: number; // unit tangent X
  tz: number; // unit tangent Z
  nx: number; // unit right normal X
  nz: number; // unit right normal Z
  s: number; // cumulative arc length from start line
  curvature: number; // signed rad/m (+ right turn, - left turn)
}

export interface TrackData {
  id: string;
  name: string;
  laps: number;
  halfWidth: number;
  runoffWidth: number;
  samples: TrackSample[];
  totalLength: number;
  checkpointS: number[]; // length == checkpointCount; index 0 is start/finish line
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
