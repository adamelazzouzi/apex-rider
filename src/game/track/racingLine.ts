import { GAME_CONFIG } from '../core/config';
import type {
  AssistProfileId,
  BrakeWarningLevel,
  RacingLinePoint,
  RiderState,
  TrackData,
} from '../core/types';
import { getActiveAssistConfig } from '../core/types';
import { wrapS } from './spline';

/**
 * Computes a smooth apex-hugging ideal racing line from track curvature,
 * then performs forward/backward braking passes to determine safe corner speeds
 * and braking zone intensity at every track sample.
 */
export function buildIdealRacingLine(track: TrackData): RacingLinePoint[] {
  const samples = track.samples;
  const n = samples.length;
  const maxShift = track.halfWidth * GAME_CONFIG.racingLine.maxApexShiftFraction;
  const maxSpeed = GAME_CONFIG.bike.maxSpeed;
  const grip = GAME_CONFIG.racingLine.cornerGripAccel;
  const brakeDecel = GAME_CONFIG.racingLine.planBrakeDecel;
  const ds = track.totalLength / n;

  // 1. Raw target lateral offset: hug inside of curve (+ right curvature -> + right offset)
  const rawLat = samples.map((s) => {
    const k = Math.max(-0.014, Math.min(0.014, s.curvature));
    return (k / 0.014) * maxShift;
  });

  // 2. Smooth lateral offset across neighbors to produce flowing entry -> apex -> exit
  const smoothLat = new Array<number>(n).fill(0);
  const radius = 10;
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let wSum = 0;
    for (let o = -radius; o <= radius; o++) {
      const w = radius + 1 - Math.abs(o);
      sum += rawLat[(i + o + n) % n] * w;
      wSum += w;
    }
    smoothLat[i] = Math.max(-maxShift, Math.min(maxShift, sum / wSum));
  }

  // 3. Curvature-limited corner speed at each sample
  const speeds = samples.map((s) => {
    const c = Math.abs(s.curvature);
    if (c < 0.0022) return maxSpeed;
    return Math.min(maxSpeed, Math.sqrt(grip / c));
  });

  // 4. Backward braking pass (wrap twice for closed loop continuity)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const nextSpeed = speeds[(i + 1) % n];
      const maxApproach = Math.sqrt(nextSpeed * nextSpeed + 2 * brakeDecel * ds);
      if (speeds[i] > maxApproach) {
        speeds[i] = maxApproach;
      }
    }
  }

  // 5. Build final points with brakeIntensity (0 = flat out, 0..0.45 = lift, 0.45..1 = brake)
  const points: RacingLinePoint[] = [];
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const lat = smoothLat[i];
    const aheadSpeed = speeds[(i + 6) % n];
    const drop = Math.max(0, speeds[i] - aheadSpeed);
    const speedDeficit = Math.max(0, (maxSpeed - speeds[i]) / maxSpeed);
    const rawBrake = Math.min(1, drop / 10 + speedDeficit * 0.65);

    points.push({
      x: s.x + s.nx * lat,
      z: s.z + s.nz * lat,
      s: s.s,
      lateralOffset: lat,
      targetSpeed: speeds[i],
      brakeIntensity: rawBrake,
    });
  }

  return points;
}

export function shouldShowRacingLine(
  profileId: AssistProfileId,
  showInStandard: boolean,
): boolean {
  const mode = getActiveAssistConfig(profileId).racingLine;
  if (mode === 'always') return true;
  if (mode === 'none') return false;
  return showInStandard;
}

export function computeBrakeWarning(
  rider: RiderState,
  track: TrackData,
  line: RacingLinePoint[],
  profileId: AssistProfileId,
): BrakeWarningLevel {
  const cfg = getActiveAssistConfig(profileId);
  if (cfg.brakeWarning === 'none' || rider.recovering || rider.crashing || rider.wrongWay) {
    return 'none';
  }
  if (rider.speed < 20) return 'none';

  const leadMeters =
    cfg.brakeWarning === 'early'
      ? GAME_CONFIG.racingLine.earlyBrakeLeadMeters
      : GAME_CONFIG.racingLine.subtleBrakeLeadMeters;
  const count = line.length;
  const stepMeters = track.totalLength / count;
  const currentIdx = Math.floor((wrapS(rider.trackS, track.totalLength) / track.totalLength) * count) % count;
  const stepsAhead = Math.max(4, Math.ceil(leadMeters / stepMeters));

  let maxExcess = -Infinity;
  for (let d = 2; d <= stepsAhead; d++) {
    const pt = line[(currentIdx + d) % count];
    const excess = rider.speed - pt.targetSpeed;
    if (excess > maxExcess) maxExcess = excess;
  }

  if (cfg.brakeWarning === 'early') {
    if (maxExcess > 5.0) return 'hard';
    if (maxExcess > 1.2) return 'subtle';
    return 'none';
  }
  // subtle (Estándar)
  if (maxExcess > 8.5) return 'hard';
  if (maxExcess > 3.8) return 'subtle';
  return 'none';
}
