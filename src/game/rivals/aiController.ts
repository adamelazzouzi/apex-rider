import { GAME_CONFIG } from '../core/config';
import type { InputState, RiderState, TrackData } from '../core/types';
import { sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export interface AiDecision {
  input: InputState;
  speedCap: number;
}

/**
 * Computes steering, throttle, brake, and capped speed for an AI rider.
 * Uses only curvature lookahead, preferred lane, rider avoidance, and occasional mistakes.
 * Never exceeds the player's bike top speed or teleports.
 */
export function computeAiControl(
  rider: RiderState,
  allRiders: RiderState[],
  track: TrackData,
  dt: number,
): AiDecision {
  const ai = rider.aiProfile;
  const rCfg = GAME_CONFIG.rivals;
  const bikeCfg = GAME_CONFIG.bike;

  if (!ai) {
    return { input: { throttle: false, brake: false, left: false, right: false }, speedCap: bikeCfg.maxSpeed };
  }

  // Gentle organic pace wobble & rare understandable mistakes
  rider.aiPaceWobblePhase += dt * (0.45 + (1 - ai.consistency) * 0.9);
  const wobble = Math.sin(rider.aiPaceWobblePhase) * (1 - ai.consistency) * 0.08;

  if (rider.aiMistakeTimer > 0) {
    rider.aiMistakeTimer = Math.max(0, rider.aiMistakeTimer - dt);
  } else {
    rider.aiMistakeCooldown -= dt;
    if (rider.aiMistakeCooldown <= 0) {
      rider.aiMistakeTimer = rCfg.mistakeDuration;
      rider.aiMistakeCooldown =
        rCfg.mistakeCooldownMin +
        (1 - ai.consistency) * 8 +
        Math.abs(Math.sin(rider.trackS * 0.13 + rider.number)) * 12;
    }
  }

  // Smooth lane changes & avoidance of riders directly ahead
  rider.aiLaneTimer -= dt;
  if (rider.aiLaneTimer <= 0) {
    rider.aiLaneTimer = 3.2 + Math.abs(Math.cos(rider.number * 2.1 + rider.trackS * 0.05)) * 2.6;
    const shift = Math.sin(rider.aiPaceWobblePhase * 1.7 + rider.number) * 0.32;
    rider.aiLaneTarget = Math.max(-0.68, Math.min(0.68, ai.preferredLane + shift));
  }

  const usableHalf = track.halfWidth * 0.7;
  let avoidOffset = 0;

  for (const other of allRiders) {
    if (other.id === rider.id || other.recovering) continue;
    const aheadDist = wrapS(other.trackS - rider.trackS, track.totalLength);
    if (aheadDist > 0.5 && aheadDist < rCfg.avoidanceDistance + ai.aggression * 4) {
      const latDiff = rider.signedLateralOffset - other.signedLateralOffset;
      if (Math.abs(latDiff) < 2.2) {
        const pushDir = latDiff === 0 ? (ai.preferredLane >= 0 ? 1 : -1) : Math.sign(latDiff);
        const strength = 1 - aheadDist / (rCfg.avoidanceDistance + ai.aggression * 4);
        avoidOffset += pushDir * rCfg.avoidanceSideForce * strength;
      }
    }
  }

  rider.aiCurrentLane +=
    (rider.aiLaneTarget - rider.aiCurrentLane) * (1 - Math.exp(-rCfg.laneChangeSpeed * dt));
  const targetLat = Math.max(
    -usableHalf,
    Math.min(usableHalf, rider.aiCurrentLane * usableHalf + avoidOffset),
  );

  // Look ahead along track spline
  const lookDist = Math.max(12, Math.min(28, rider.speed * 0.5 + 8));
  const targetSample = sampleTrackAtS(track, rider.trackS + lookDist);
  const tx = targetSample.x + targetSample.nx * targetLat;
  const tz = targetSample.z + targetSample.nz * targetLat;

  const dx = tx - rider.x;
  const dz = tz - rider.z;
  const desiredYaw = tangentToYaw(dx, dz);
  const yawErr = normalizeAngle(desiredYaw - rider.yaw);

  // Positive steer = turn right = negative yaw
  const steerDeadzone = 0.025;
  const left = yawErr > steerDeadzone;
  const right = yawErr < -steerDeadzone;

  // Curvature-based corner speed calculation (lookahead near & far for early braking)
  let maxAbsCurv = 0;
  for (let d = 6; d <= rCfg.hardCornerLookaheadMeters; d += 8) {
    const s = sampleTrackAtS(track, rider.trackS + d);
    const weight = d <= rCfg.cornerLookaheadMeters ? 1.0 : 0.78;
    const c = Math.abs(s.curvature) * weight;
    if (c > maxAbsCurv) maxAbsCurv = c;
  }

  const skill = Math.min(rCfg.maxAllowedSkill, rCfg.baseSkill + ai.skillOffset + wobble);
  const physicsCornerLimit =
    maxAbsCurv > 0.002
      ? Math.sqrt((rCfg.lateralGripAccel * ai.cornerSkill) / maxAbsCurv)
      : bikeCfg.maxSpeed;

  const mistakeMul = rider.aiMistakeTimer > 0 ? rCfg.mistakeSpeedFactor : 1.0;
  const speedCap = Math.min(bikeCfg.maxSpeed * skill, bikeCfg.maxSpeed);
  const targetSpeed = Math.min(speedCap, physicsCornerLimit * skill * 1.15) * mistakeMul;

  const brake = rider.speed > targetSpeed + 2.8;
  const throttle = !brake && rider.speed < targetSpeed + 0.5;

  return {
    input: { throttle, brake, left, right },
    speedCap,
  };
}
