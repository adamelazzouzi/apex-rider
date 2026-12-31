import { GAME_CONFIG } from '../core/config';
import type { InputState, RiderState, TrackData } from '../core/types';
import { projectOntoTrack, tangentToYaw } from '../track/spline';

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepRiderPhysics(
  rider: RiderState,
  input: InputState,
  track: TrackData,
  dt: number,
  canMove: boolean,
  speedCap: number = GAME_CONFIG.bike.maxSpeed,
): void {
  const cfg = GAME_CONFIG.bike;
  if (rider.hitFlashTimer > 0) {
    rider.hitFlashTimer = Math.max(0, rider.hitFlashTimer - dt);
  }

  // Handle recovery pause (3s stationary at last safe point, no extra time added)
  if (rider.recovering) {
    rider.speed = 0;
    rider.steerInput *= Math.exp(-8 * dt);
    rider.leanAngle *= Math.exp(-8 * dt);
    rider.recoveryTimer -= dt;
    if (rider.recoveryTimer <= 0) {
      rider.recovering = false;
      rider.recoveryTimer = 0;
      rider.stuckTimer = 0;
    }
    return;
  }

  if (!canMove) {
    rider.speed = 0;
    rider.leanAngle *= Math.exp(-10 * dt);
    return;
  }

  // Brake always takes priority over throttle (LEYES.md)
  const wantsBrake = input.brake;
  const wantsThrottle = input.throttle && !wantsBrake;

  // Longitudinal speed integration
  const speedRatio = Math.min(1, rider.speed / cfg.maxSpeed);
  if (wantsBrake) {
    rider.speed -= cfg.brakeDecel * dt;
  } else if (wantsThrottle) {
    const accel = cfg.accelBase * (1 - cfg.accelHighSpeedFactor * speedRatio * speedRatio);
    rider.speed += accel * dt;
  } else {
    rider.speed -= cfg.coastDecel * dt;
  }

  // Off-track drag & speed limit
  if (!rider.onTrack) {
    rider.speed -= cfg.offTrackDrag * dt;
    if (rider.speed > cfg.offTrackMaxSpeed) {
      rider.speed = Math.max(cfg.offTrackMaxSpeed, rider.speed - cfg.offTrackDrag * 1.4 * dt);
    }
  }

  rider.speed = Math.max(cfg.minSpeed, Math.min(speedCap, rider.speed));

  // Progressive steering (not binary snap)
  const targetSteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const rate = targetSteer !== 0 ? cfg.steerBuildRate : cfg.steerReturnRate;
  const alpha = 1 - Math.exp(-rate * dt);
  rider.steerInput += (targetSteer - rider.steerInput) * alpha;
  if (Math.abs(targetSteer) === 0 && Math.abs(rider.steerInput) < 0.005) {
    rider.steerInput = 0;
  }

  // Speed-sensitive turn rate (harder to flick at top speed)
  const speedFactor = Math.min(1, rider.speed / cfg.steerRefSpeed);
  const lowToHigh =
    cfg.lowSpeedTurnRate + (cfg.highSpeedTurnRate - cfg.lowSpeedTurnRate) * speedRatio;
  const effectiveTurn = rider.speed > cfg.steerMinSpeed ? lowToHigh * speedFactor : 0;

  // Slightly less crisp turning off-track
  const gripFactor = rider.onTrack ? 1.0 : 0.72;
  // Positive steer = turn right = decrease yaw in right-handed XZ
  rider.yaw = normalizeAngle(rider.yaw - rider.steerInput * effectiveTurn * gripFactor * dt);

  // Move along forward vector (-sin(yaw), -cos(yaw))
  const fx = -Math.sin(rider.yaw);
  const fz = -Math.cos(rider.yaw);
  rider.x += fx * rider.speed * dt;
  rider.z += fz * rider.speed * dt;

  // Wheel rotation
  rider.wheelAngle += (rider.speed / cfg.wheelRadius) * dt;

  // Lean animation synchronized with turning & speed
  const desiredLean =
    rider.steerInput *
    cfg.maxLeanAngle *
    Math.min(1, rider.speed / 16.0) *
    (rider.onTrack ? 1 : 0.72);
  const leanAlpha = 1 - Math.exp(-cfg.leanResponse * dt);
  rider.leanAngle += (desiredLean - rider.leanAngle) * leanAlpha;

  // Project back onto track to update surface state, barriers, and wrong-way check
  const proj = projectOntoTrack(track, rider.x, rider.z, rider.trackSegmentIndex);
  rider.trackS = proj.s;
  rider.trackSegmentIndex = proj.segmentIndex;
  rider.signedLateralOffset = proj.signedLateralOffset;

  const absLat = Math.abs(proj.signedLateralOffset);
  rider.onTrack = absLat <= track.halfWidth + 0.35;
  rider.offTrackWarning = !rider.onTrack;

  if (rider.onTrack) {
    // Update last safe point only when reasonably aligned with forward direction
    const dotForward = fx * proj.sample.tx + fz * proj.sample.tz;
    rider.wrongWay = dotForward < -0.35;
    if (!rider.wrongWay) {
      rider.lastSafeTrackS = proj.s;
    }
    rider.stuckTimer = 0;
  } else {
    const dotForward = fx * proj.sample.tx + fz * proj.sample.tz;
    rider.wrongWay = dotForward < -0.35;
  }

  // Soft outer barrier clamp (right at end of runoff)
  const maxAllowedLat = track.halfWidth + track.runoffWidth - 0.6;
  if (absLat > maxAllowedLat) {
    const sign = proj.signedLateralOffset >= 0 ? 1 : -1;
    rider.x = proj.sample.x + proj.sample.nx * sign * maxAllowedLat;
    rider.z = proj.sample.z + proj.sample.nz * sign * maxAllowedLat;
    rider.signedLateralOffset = sign * maxAllowedLat;

    // Glance along barrier direction instead of stopping dead
    const wallYaw = tangentToYaw(proj.sample.tx, proj.sample.tz);
    const angleDiff = normalizeAngle(wallYaw - rider.yaw);
    rider.yaw = normalizeAngle(rider.yaw + angleDiff * 0.35);

    if (rider.speed > cfg.heavyHitSpeedThreshold) {
      rider.hitFlashTimer = 0.2;
    }
    rider.speed *= cfg.barrierBounceSpeedFactor;
  }

  // Stuck detection (for player only during active race)
  if (rider.isPlayer && !rider.onTrack && rider.speed < cfg.stuckSpeedThreshold && wantsThrottle) {
    rider.stuckTimer += dt;
  } else if (rider.isPlayer && rider.speed >= cfg.stuckSpeedThreshold) {
    rider.stuckTimer = Math.max(0, rider.stuckTimer - dt * 2);
  }
}

export function shouldTriggerRecovery(rider: RiderState, track: TrackData): boolean {
  if (rider.recovering || !rider.isPlayer || rider.finished) return false;
  const cfg = GAME_CONFIG.bike;
  const absLat = Math.abs(rider.signedLateralOffset);
  if (absLat > track.halfWidth + cfg.offTrackMarginForRecovery) return true;
  if (rider.stuckTimer >= cfg.stuckDurationForRecovery) return true;
  return false;
}
