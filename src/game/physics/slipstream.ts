import { GAME_CONFIG } from '../core/config';
import type { RiderState, TrackData } from '../core/types';
import { wrapS } from '../track/spline';

/**
 * Computes slipstream intensity (0..1) for every rider.
 * Applies symmetrically to player and rivals when close behind another bike on a straight.
 */
export function updateSlipstream(riders: RiderState[], track: TrackData, dt: number): void {
  const cfg = GAME_CONFIG.slipstream;
  const blend = 1 - Math.exp(-8.0 * dt);

  for (const rider of riders) {
    let target = 0;

    if (
      !rider.recovering &&
      !rider.crashing &&
      !rider.wrongWay &&
      rider.onTrack &&
      rider.speed >= cfg.minSpeed &&
      Math.abs(rider.leanAngle) <= cfg.maxLeanAngle
    ) {
      for (const other of riders) {
        if (other.id === rider.id || other.recovering || other.crashing || other.wrongWay) continue;
        const ahead = wrapS(other.trackS - rider.trackS, track.totalLength);
        if (ahead < cfg.minDistance || ahead > cfg.maxDistance) continue;
        const latDiff = Math.abs(other.signedLateralOffset - rider.signedLateralOffset);
        if (latDiff > cfg.maxLateralOffset) continue;
        if (other.speed < cfg.minSpeed * 0.8) continue;

        const distFactor = 1 - (ahead - cfg.minDistance) / (cfg.maxDistance - cfg.minDistance);
        const latFactor = 1 - latDiff / cfg.maxLateralOffset;
        const leanFactor = 1 - Math.abs(rider.leanAngle) / cfg.maxLeanAngle;
        const candidate = Math.max(0, Math.min(1, distFactor * 0.65 + latFactor * 0.35)) * Math.max(0.4, leanFactor);
        if (candidate > target) target = candidate;
      }
    }

    const prev = rider.slipstreamAmount ?? 0;
    const next = prev + (target - prev) * blend;
    rider.slipstreamAmount = next < 0.02 && target === 0 ? 0 : next;
    rider.slipstreaming = rider.slipstreamAmount > 0.16;
  }
}

export function getSlipstreamSpeedBonus(rider: RiderState): number {
  return (rider.slipstreamAmount ?? 0) * GAME_CONFIG.slipstream.maxSpeedBonus;
}

export function getSlipstreamAccelBonus(rider: RiderState): number {
  return (rider.slipstreamAmount ?? 0) * GAME_CONFIG.slipstream.accelBonus;
}
