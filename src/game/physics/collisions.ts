import { GAME_CONFIG } from '../core/config';
import type { RiderState, TrackData } from '../core/types';
import { sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';

export interface CollisionEvent {
  riderA: string;
  riderB: string;
  intensity: number;
  severe: boolean;
}

export function resolveRiderCollisions(riders: RiderState[]): CollisionEvent[] {
  const cfg = GAME_CONFIG.bike;
  const minDist = cfg.collisionRadius * 2;
  const minDistSq = minDist * minDist;
  const events: CollisionEvent[] = [];

  for (let i = 0; i < riders.length; i++) {
    const a = riders[i];
    if (a.recovering || a.crashing) continue;
    for (let j = i + 1; j < riders.length; j++) {
      const b = riders[j];
      if (b.recovering || b.crashing) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDistSq) continue;

      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = minDist - dist;
      const nx = dx / dist;
      const nz = dz / dist;

      const push = overlap * 0.54;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;

      // Relative speed along impact axis determines light scrape vs heavy crash
      const afx = -Math.sin(a.yaw);
      const afz = -Math.cos(a.yaw);
      const bfx = -Math.sin(b.yaw);
      const bfz = -Math.cos(b.yaw);
      const relVx = afx * a.speed - bfx * b.speed;
      const relVz = afz * a.speed - bfz * b.speed;
      const relSpeed = Math.hypot(relVx, relVz);

      const severe = relSpeed >= cfg.heavyCollisionRelSpeed;

      // Mild contact: slight speed drop + slight yaw deflection
      const penalty = Math.min(0.22, cfg.collisionSpeedPenalty * (0.6 + relSpeed / 26));
      a.speed *= 1 - penalty * 0.65;
      b.speed *= 1 - penalty * 0.65;
      const deflect = cfg.mildYawDeflection * (0.5 + relSpeed / 30);
      a.yaw += (a.signedLateralOffset >= b.signedLateralOffset ? -1 : 1) * deflect;
      b.yaw += (b.signedLateralOffset >= a.signedLateralOffset ? -1 : 1) * deflect;
      a.hitFlashTimer = Math.max(a.hitFlashTimer, 0.14);
      b.hitFlashTimer = Math.max(b.hitFlashTimer, 0.14);

      events.push({
        riderA: a.id,
        riderB: b.id,
        intensity: Math.min(1, relSpeed / 24 + 0.2),
        severe,
      });
    }
  }

  return events;
}

export function beginCrashSequence(rider: RiderState, sideHint: number = 1): void {
  if (rider.crashing || rider.recovering) return;
  rider.crashing = true;
  rider.crashTimer = GAME_CONFIG.crashToppleDuration;
  rider.crashDir = sideHint >= 0 ? 1 : -1;
  rider.recoveryReason = 'crash';
  rider.hitFlashTimer = 0.25;
}

/**
 * Places a recovering rider at their last safe track arc length (never ahead)
 * and picks a clear lateral lane so they never respawn inside another bike.
 */
export function triggerSafeRecovery(
  rider: RiderState,
  allRiders: RiderState[],
  track: TrackData,
  reason: 'offtrack' | 'crash' = 'offtrack',
): void {
  const safeS = wrapS(rider.lastSafeTrackS, track.totalLength);
  const sample = sampleTrackAtS(track, safeS);
  const spacing = GAME_CONFIG.bike.safePointRespawnSpacing;

  const candidateOffsets = [0, -2.8, 2.8, -4.6, 4.6];
  let chosenLat = 0;

  for (const lat of candidateOffsets) {
    const cx = sample.x + sample.nx * lat;
    const cz = sample.z + sample.nz * lat;
    let clear = true;
    for (const other of allRiders) {
      if (other.id === rider.id) continue;
      if (Math.hypot(other.x - cx, other.z - cz) < spacing) {
        clear = false;
        break;
      }
    }
    if (clear) {
      chosenLat = lat;
      break;
    }
  }

  rider.x = sample.x + sample.nx * chosenLat;
  rider.z = sample.z + sample.nz * chosenLat;
  rider.yaw = tangentToYaw(sample.tx, sample.tz);
  rider.speed = 0;
  rider.steerInput = 0;
  rider.leanAngle = 0;
  rider.instabilityAmount = 0;
  rider.trackS = safeS;
  rider.signedLateralOffset = chosenLat;
  rider.onTrack = true;
  rider.offTrackWarning = false;
  rider.wrongWay = false;
  rider.stuckTimer = 0;
  rider.crashing = false;
  rider.crashTimer = 0;
  rider.recovering = true;
  rider.recoveryTimer = GAME_CONFIG.recoveryDurationSeconds;
  rider.recoveryReason = reason;
}
