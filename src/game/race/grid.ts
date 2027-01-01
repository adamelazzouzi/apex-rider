import { PLAYER_PROFILE, RIVAL_PROFILES } from '../../data/rivals';
import { GAME_CONFIG } from '../core/config';
import type { RiderState, TrackData } from '../core/types';
import { projectOntoTrack, sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';

/**
 * Creates 8 riders arranged in a 2x4 staggered motorsport grid behind the finish line.
 * Player (#27) starts P6 (row 3, right) with a clear view of rivals ahead.
 */
export function createStartingGrid(track: TrackData): RiderState[] {
  const playerSlotIndex = 5; // 0-indexed -> P6
  const ordered: Array<{ isPlayer: boolean; rivalIdx: number }> = [];
  let rivalCursor = 0;

  for (let slot = 0; slot < GAME_CONFIG.totalRiders; slot++) {
    if (slot === playerSlotIndex) {
      ordered.push({ isPlayer: true, rivalIdx: -1 });
    } else {
      ordered.push({ isPlayer: false, rivalIdx: rivalCursor });
      rivalCursor++;
    }
  }

  return ordered.map((entry, slotIndex) => {
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2 === 0 ? -1 : 1; // left / right
    const sBehind =
      GAME_CONFIG.gridStartOffsetBehindLine +
      row * GAME_CONFIG.gridRowSpacing +
      (col === 1 ? 1.8 : 0);
    const startS = wrapS(track.totalLength - sBehind, track.totalLength);
    const sample = sampleTrackAtS(track, startS);
    const lateral = col * GAME_CONFIG.gridColOffset;
    const x = sample.x + sample.nx * lateral;
    const z = sample.z + sample.nz * lateral;
    const yaw = tangentToYaw(sample.tx, sample.tz);
    const proj = projectOntoTrack(track, x, z);

    const profile = entry.isPlayer ? null : RIVAL_PROFILES[entry.rivalIdx];
    const baseName = entry.isPlayer ? PLAYER_PROFILE.name : profile!.name;
    const number = entry.isPlayer ? PLAYER_PROFILE.number : profile!.number;

    return {
      id: entry.isPlayer ? PLAYER_PROFILE.id : profile!.id,
      name: baseName,
      number,
      isPlayer: entry.isPlayer,
      primaryColor: entry.isPlayer ? PLAYER_PROFILE.primaryColor : profile!.primaryColor,
      accentColor: entry.isPlayer ? PLAYER_PROFILE.accentColor : profile!.accentColor,
      helmetColor: entry.isPlayer ? PLAYER_PROFILE.helmetColor : profile!.helmetColor,
      suitColor: entry.isPlayer ? PLAYER_PROFILE.suitColor : profile!.suitColor,

      x,
      z,
      yaw,
      speed: 0,
      steerInput: 0,
      leanAngle: 0,
      wheelAngle: 0,
      wobblePhase: 0,
      instabilityAmount: 0,

      onTrack: true,
      signedLateralOffset: lateral,
      trackS: startS,
      trackSegmentIndex: proj.segmentIndex,
      lastSafeTrackS: startS,
      stuckTimer: 0,
      crashing: false,
      crashTimer: 0,
      crashDir: 1,
      recovering: false,
      recoveryTimer: 0,
      recoveryReason: null,
      hitFlashTimer: 0,
      wrongWay: false,
      offTrackWarning: false,

      lap: 1,
      nextCheckpoint: 1,
      checkpointsPassedInLap: 0,
      totalProgress: -sBehind, // negative behind start line so P1..P8 start strictly ordered
      lapStartTime: 0,
      bestLapTime: null,
      finished: false,
      finishTime: null,
      dnf: false,
      rank: slotIndex + 1,
      previousRank: slotIndex + 1,

      aiProfile: profile,
      aiLaneTarget: profile ? profile.preferredLane : 0,
      aiCurrentLane: lateral / (track.halfWidth * 0.72),
      aiLaneTimer: 1.5 + slotIndex * 0.45,
      aiMistakeTimer: 0,
      aiMistakeCooldown:
        GAME_CONFIG.rivals.mistakeCooldownMin +
        (slotIndex * 3.1) % (GAME_CONFIG.rivals.mistakeCooldownMax - GAME_CONFIG.rivals.mistakeCooldownMin),
      aiPaceWobblePhase: slotIndex * 1.13,
    };
  });
}
