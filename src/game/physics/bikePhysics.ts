import { GAME_CONFIG } from '../core/config';
import type { InputState, RiderState, TrackData } from '../core/types';
import { projectOntoTrack, tangentToYaw } from '../track/spline';
import { getSlipstreamAccelBonus, getSlipstreamSpeedBonus } from './slipstream';

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export interface PhysicsOptions {
  steeringSensitivity?: number;
  errorLossMultiplier?: number;
  surfaceGripMultiplier?: number;
}

export interface PhysicsTickResult {
  heavyBarrierImpact: boolean;
}

export function stepRiderPhysics(
  rider: RiderState,
  input: InputState,
  track: TrackData,
  dt: number,
  canMove: boolean,
  speedCap: number = GAME_CONFIG.bike.maxSpeed,
  options: PhysicsOptions = {},
): PhysicsTickResult {
  const cfg = GAME_CONFIG.bike;
  const sens = options.steeringSensitivity ?? 1.0;
  const errMul = options.errorLossMultiplier ?? 1.0;
  const surfaceGrip = options.surfaceGripMultiplier ?? 1.0;

  if (rider.hitFlashTimer > 0) {
    rider.hitFlashTimer = Math.max(0, rider.hitFlashTimer - dt);
  }

  // Crashing topple handled by collisions/recovery timer; slow down bike visibly
  if (rider.crashing) {
    rider.speed = Math.max(0, rider.speed - cfg.brakeDecel * 0.8 * dt);
    rider.instabilityAmount = 0;
    return { heavyBarrierImpact: false };
  }

  // 3-second stationary recovery penalty (no extra time added)
  if (rider.recovering) {
    rider.speed = 0;
    rider.steerInput *= Math.exp(-8 * dt);
    rider.leanAngle *= Math.exp(-8 * dt);
    rider.instabilityAmount = 0;
    rider.recoveryTimer -= dt;
    if (rider.recoveryTimer <= 0) {
      rider.recovering = false;
      rider.recoveryTimer = 0;
      rider.recoveryReason = null;
      rider.stuckTimer = 0;
    }
    return { heavyBarrierImpact: false };
  }

  if (!canMove) {
    rider.speed = 0;
    rider.leanAngle *= Math.exp(-10 * dt);
    rider.instabilityAmount = 0;
    return { heavyBarrierImpact: false };
  }

  // Brake always takes priority over throttle (LEYES.md)
  const wantsBrake = input.brake;
  const wantsThrottle = input.throttle && !wantsBrake;

  const slipAccel = getSlipstreamAccelBonus(rider);
  const slipSpeed = getSlipstreamSpeedBonus(rider);
  const effectiveSpeedCap = speedCap + slipSpeed;

  // Longitudinal speed integration
  const speedRatio = Math.min(1, rider.speed / cfg.maxSpeed);
  if (wantsBrake) {
    rider.speed -= cfg.brakeDecel * Math.min(1, 0.85 + 0.15 * surfaceGrip) * dt;
  } else if (wantsThrottle) {
    const accel =
      cfg.accelBase * (1 - cfg.accelHighSpeedFactor * speedRatio * speedRatio) + slipAccel;
    rider.speed += accel * dt;
  } else {
    rider.speed -= cfg.coastDecel * dt;
  }

  // Off-track drag scaled by profile error penalty (Expert loses more speed)
  if (!rider.onTrack) {
    const offDrag = cfg.offTrackDrag * errMul;
    rider.speed -= offDrag * dt;
    if (rider.speed > cfg.offTrackMaxSpeed) {
      rider.speed = Math.max(cfg.offTrackMaxSpeed, rider.speed - offDrag * 1.4 * dt);
    }
  }

  // Progressive steering scaled by user sensitivity
  const rawSteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetSteer = Math.max(-1, Math.min(1, rawSteer * sens));
  const rate = rawSteer !== 0 ? cfg.steerBuildRate : cfg.steerReturnRate;
  const alpha = 1 - Math.exp(-rate * dt);
  rider.steerInput += (targetSteer - rider.steerInput) * alpha;
  if (rawSteer === 0 && Math.abs(rider.steerInput) < 0.005) {
    rider.steerInput = 0;
  }

  // Full-throttle while heavily leaned induces slight instability (rear wobble + mild speed loss)
  const heavyLean = Math.abs(rider.leanAngle) > cfg.leanThrottleThreshold && rider.speed > 24;
  if (rider.isPlayer && wantsThrottle && heavyLean) {
    const excessLean =
      (Math.abs(rider.leanAngle) - cfg.leanThrottleThreshold) /
      Math.max(0.05, cfg.maxLeanAngle - cfg.leanThrottleThreshold);
    rider.instabilityAmount = Math.min(
      1,
      rider.instabilityAmount + excessLean * cfg.leanInstabilityRate * errMul * dt,
    );
    rider.wobblePhase += dt * 16;
    rider.speed -= cfg.leanInstabilityDrag * rider.instabilityAmount * errMul * dt;
  } else {
    rider.instabilityAmount = Math.max(0, rider.instabilityAmount - dt * 2.8);
  }

  rider.speed = Math.max(cfg.minSpeed, Math.min(effectiveSpeedCap, rider.speed));

  // Speed-sensitive turn rate
  const speedFactor = Math.min(1, rider.speed / cfg.steerRefSpeed);
  const lowToHigh =
    cfg.lowSpeedTurnRate + (cfg.highSpeedTurnRate - cfg.lowSpeedTurnRate) * speedRatio;
  const requestedTurn = rider.speed > cfg.steerMinSpeed ? lowToHigh * speedFactor * rider.steerInput : 0;

  // Lateral grip check: entering a corner too fast causes understeer (bike runs wide!)
  // Event 6 wet asphalt lowers grip by 10% (surfaceGrip = 0.9)
  const gripFactor = (rider.onTrack ? 1.0 : 0.72) * surfaceGrip;
  const demandedLatAccel = Math.abs(requestedTurn) * rider.speed;
  const maxGrip = cfg.maxLateralGripAccel * gripFactor;
  const overspeedRatio = demandedLatAccel > maxGrip ? maxGrip / demandedLatAccel : 1.0;

  // Subtle wobble steering disturbance when accelerating hard while leaned
  const wobbleYaw =
    rider.instabilityAmount > 0.08
      ? Math.sin(rider.wobblePhase) * cfg.leanInstabilityYawWobble * rider.instabilityAmount
      : 0;

  const actualTurn = requestedTurn * overspeedRatio * gripFactor;
  rider.yaw = normalizeAngle(rider.yaw - (actualTurn + wobbleYaw) * dt);

  // Move forward along heading + outward understeer slide when over grip limit
  const fx = -Math.sin(rider.yaw);
  const fz = -Math.cos(rider.yaw);
  const rx = Math.cos(rider.yaw);
  const rz = -Math.sin(rider.yaw);

  let driftX = 0;
  let driftZ = 0;
  if (overspeedRatio < 1.0) {
    // Push toward OUTSIDE of turn (-sign of steerInput)
    const excessAccel = demandedLatAccel - maxGrip;
    const outSign = -Math.sign(rider.steerInput || 1);
    const driftSpeed = excessAccel * cfg.understeerDriftStrength;
    driftX = rx * outSign * driftSpeed;
    driftZ = rz * outSign * driftSpeed;
  }

  rider.x += (fx * rider.speed + driftX) * dt;
  rider.z += (fz * rider.speed + driftZ) * dt;

  // Wheel rotation & smooth lean animation
  rider.wheelAngle += (rider.speed / cfg.wheelRadius) * dt;
  const leanTarget =
    Math.max(-1, Math.min(1, rider.steerInput)) *
    cfg.maxLeanAngle *
    Math.min(1, rider.speed / 16.0) *
    gripFactor;
  const wobbleLean =
    rider.instabilityAmount > 0.08
      ? Math.sin(rider.wobblePhase * 1.3) * 0.08 * rider.instabilityAmount
      : 0;
  rider.leanAngle += (leanTarget + wobbleLean - rider.leanAngle) * (1 - Math.exp(-cfg.leanResponse * dt));

  // Smooth aerodynamic tuck posture on straights at high speed
  const straightFactor = Math.max(0, 1 - Math.abs(rider.leanAngle) / 0.38);
  const tuckTarget =
    wantsThrottle && !rider.crashing && !rider.recovering
      ? Math.max(0, Math.min(1, (speedRatio - 0.35) / 0.55)) * straightFactor
      : 0;
  const prevTuck = rider.tuckAmount ?? 0;
  rider.tuckAmount = prevTuck + (tuckTarget - prevTuck) * (1 - Math.exp(-6.5 * dt));

  // Project back onto track to update surface state, barriers, and wrong-way check
  const proj = projectOntoTrack(track, rider.x, rider.z, rider.trackSegmentIndex);
  rider.trackS = proj.s;
  rider.trackSegmentIndex = proj.segmentIndex;
  rider.signedLateralOffset = proj.signedLateralOffset;

  const absLat = Math.abs(proj.signedLateralOffset);
  rider.onTrack = absLat <= track.halfWidth + 0.35;
  rider.offTrackWarning = !rider.onTrack;

  const dotForward = fx * proj.sample.tx + fz * proj.sample.tz;
  rider.wrongWay = dotForward < -0.35;

  if (rider.onTrack) {
    if (!rider.wrongWay && absLat <= track.halfWidth - GAME_CONFIG.track.safeCenterMargin) {
      rider.lastSafeTrackS = proj.s;
    }
    rider.stuckTimer = 0;
  }

  // Outer safety barrier bounce / severe slam detection
  let heavyBarrierImpact = false;
  const maxAllowedLat = track.halfWidth + track.runoffWidth - 0.6;
  if (absLat > maxAllowedLat) {
    const sign = proj.signedLateralOffset >= 0 ? 1 : -1;
    rider.x = proj.sample.x + proj.sample.nx * sign * maxAllowedLat;
    rider.z = proj.sample.z + proj.sample.nz * sign * maxAllowedLat;
    rider.signedLateralOffset = sign * maxAllowedLat;

    const wallYaw = tangentToYaw(proj.sample.tx, proj.sample.tz);
    const angleDiff = Math.abs(normalizeAngle(wallYaw - rider.yaw));
    const impactNormalSpeed = rider.speed * Math.sin(Math.min(Math.PI / 2, angleDiff));

    rider.yaw = normalizeAngle(rider.yaw + normalizeAngle(wallYaw - rider.yaw) * 0.35);

    if (rider.isPlayer && (impactNormalSpeed > 15 || rider.speed > cfg.heavyBarrierImpactSpeed)) {
      heavyBarrierImpact = true;
    } else if (rider.speed > 12) {
      rider.hitFlashTimer = 0.2;
    }
    rider.speed *= Math.max(0.28, cfg.barrierBounceSpeedFactor / Math.sqrt(errMul));
  }

  // Stuck detection (player only)
  if (rider.isPlayer && !rider.onTrack && rider.speed < cfg.stuckSpeedThreshold && wantsThrottle) {
    rider.stuckTimer += dt;
  } else if (rider.isPlayer && rider.speed >= cfg.stuckSpeedThreshold) {
    rider.stuckTimer = Math.max(0, rider.stuckTimer - dt * 2);
  }

  return { heavyBarrierImpact };
}

export function shouldTriggerRecovery(rider: RiderState, track: TrackData): boolean {
  if (rider.recovering || rider.crashing || !rider.isPlayer || rider.finished) return false;
  const cfg = GAME_CONFIG.bike;
  const absLat = Math.abs(rider.signedLateralOffset);
  if (absLat > track.halfWidth + cfg.offTrackMarginForRecovery) return true;
  if (rider.stuckTimer >= cfg.stuckDurationForRecovery) return true;
  return false;
}
