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
 * Multiplies base skill by the active assist profile multiplier (capped at 1.00).
 * Keeps generous lateral/longitudinal spacing so rivals avoid chain-collisions.
 */
export function computeAiControl(
  rider: RiderState,
  allRiders: RiderState[],
  track: TrackData,
  dt: number,
  rivalMultiplier: number = 1.0,
  baseSkillOverride: number = GAME_CONFIG.rivals.baseSkill,
  surfaceGripMultiplier: number = 1.0,
): AiDecision {
  const ai = rider.aiProfile;
  const rCfg = GAME_CONFIG.rivals;
  const bikeCfg = GAME_CONFIG.bike;

  if (!ai) {
    return {
      input: { throttle: false, brake: false, left: false, right: false },
      speedCap: bikeCfg.maxSpeed,
    };
  }

  rider.aiPaceWobblePhase += dt * (0.42 + (1 - ai.consistency) * 0.9);
  const wobble = Math.sin(rider.aiPaceWobblePhase) * (1 - ai.consistency) * 0.068;

  // Occasional visible mistakes: runs wide toward outside & briefly loses pace
  if (rider.aiMistakeTimer > 0) {
    rider.aiMistakeTimer = Math.max(0, rider.aiMistakeTimer - dt);
    if (rider.aiMistakeTimer === 0) rider.aiWideErrorSign = 0;
  } else {
    rider.aiMistakeCooldown -= dt;
    if (rider.aiMistakeCooldown <= 0) {
      rider.aiMistakeTimer = rCfg.mistakeDuration * (1.15 - ai.consistency * 0.35);
      const upcoming = sampleTrackAtS(track, rider.trackS + 20);
      rider.aiWideErrorSign = upcoming.curvature >= 0 ? -1 : 1;
      rider.aiMistakeCooldown =
        rCfg.mistakeCooldownMin +
        ai.consistency * 14 +
        (1 - ai.aggression) * 4 +
        Math.abs(Math.sin(rider.trackS * 0.13 + rider.number)) * 12;
    }
  }

  rider.aiLaneTimer -= dt;
  if (rider.aiLaneTimer <= 0) {
    rider.aiLaneTimer = 3.0 + Math.abs(Math.cos(rider.number * 2.1 + rider.trackS * 0.05)) * 2.4;
    const shift = Math.sin(rider.aiPaceWobblePhase * 1.7 + rider.number) * (0.2 + (1 - ai.consistency) * 0.45);
    rider.aiLaneTarget = Math.max(-0.66, Math.min(0.66, ai.preferredLane + shift));
  }

  const usableHalf = track.halfWidth * 0.74;
  let avoidOffset = 0;
  let mustLiftForTraffic = false;
  let overtakingPush = false;

  for (const other of allRiders) {
    if (other.id === rider.id || other.recovering || other.crashing) continue;
    const aheadDist = wrapS(other.trackS - rider.trackS, track.totalLength);
    const senseDist = rCfg.avoidanceDistance + ai.aggression * 6.5;
    if (aheadDist > 0.4 && aheadDist < senseDist) {
      const latDiff = rider.signedLateralOffset - other.signedLateralOffset;
      if (Math.abs(latDiff) < 3.1) {
        const pushDir = latDiff === 0 ? (ai.preferredLane >= 0 ? 1 : -1) : Math.sign(latDiff);
        const strength = 1 - aheadDist / senseDist;
        // Aggressive riders (Iker) commit sooner and tighter to passing lines
        avoidOffset += pushDir * (rCfg.avoidanceSideForce + ai.aggression * 1.3) * strength;
        if (aheadDist < 12 && ai.aggression > 0.7) {
          overtakingPush = true;
        }
        const brakeGap = Math.max(2.9, rCfg.avoidanceBrakeGap - ai.aggression * 1.8);
        if (aheadDist < brakeGap && rider.speed > other.speed + 2.2 && Math.abs(latDiff) < 1.7) {
          mustLiftForTraffic = true;
        }
      }
    }
  }

  // Visible wide mistake drift toward outer side of track
  const wideOffset = rider.aiMistakeTimer > 0 ? (rider.aiWideErrorSign ?? 1) * track.halfWidth * 0.56 : 0;

  rider.aiCurrentLane +=
    (rider.aiLaneTarget - rider.aiCurrentLane) * (1 - Math.exp(-rCfg.laneChangeSpeed * dt));
  const targetLat = Math.max(
    -track.halfWidth * 0.88,
    Math.min(track.halfWidth * 0.88, rider.aiCurrentLane * usableHalf + avoidOffset + wideOffset),
  );

  const lookDist = Math.max(12, Math.min(28, rider.speed * 0.5 + 8));
  const targetSample = sampleTrackAtS(track, rider.trackS + lookDist);
  const tx = targetSample.x + targetSample.nx * targetLat;
  const tz = targetSample.z + targetSample.nz * targetLat;

  const desiredYaw = tangentToYaw(tx - rider.x, tz - rider.z);
  const yawErr = normalizeAngle(desiredYaw - rider.yaw);

  const steerDeadzone = 0.024;
  const left = yawErr > steerDeadzone;
  const right = yawErr < -steerDeadzone;

  let maxAbsCurv = 0;
  const brakeHorizon = rCfg.hardCornerLookaheadMeters - ai.aggression * 5.0;
  for (let d = 6; d <= brakeHorizon; d += 8) {
    const s = sampleTrackAtS(track, rider.trackS + d);
    const weight = d <= rCfg.cornerLookaheadMeters ? 1.0 : 0.78;
    const c = Math.abs(s.curvature) * weight;
    if (c > maxAbsCurv) maxAbsCurv = c;
  }

  // Strictly obey LEYES.md: (base + offset) * profileMultiplier never exceeds 1.00
  const skill = Math.min(
    rCfg.maxAllowedSkill,
    Math.max(0.65, (baseSkillOverride + ai.skillOffset + wobble) * rivalMultiplier),
  );
  const physicsCornerLimit =
    maxAbsCurv > 0.002
      ? Math.sqrt((rCfg.lateralGripAccel * surfaceGripMultiplier * ai.cornerSkill) / maxAbsCurv)
      : bikeCfg.maxSpeed;

  const mistakeMul = rider.aiMistakeTimer > 0 ? rCfg.mistakeSpeedFactor : 1.0;
  const speedCap = Math.min(bikeCfg.maxSpeed * skill, bikeCfg.maxSpeed);
  const overtakeBonus = overtakingPush ? 1.04 : 1.0;
  const targetSpeed = Math.min(speedCap, physicsCornerLimit * skill * 1.15 * overtakeBonus) * mistakeMul;

  const brakeThreshold = overtakingPush ? 3.8 : 2.8;
  const brake = mustLiftForTraffic || rider.speed > targetSpeed + brakeThreshold;
  const throttle = !brake && rider.speed < targetSpeed + 0.5;

  return {
    input: { throttle, brake, left, right },
    speedCap,
  };
}
