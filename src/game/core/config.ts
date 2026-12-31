export const GAME_CONFIG = {
  // Simulation timing
  fixedDt: 1 / 60,
  maxFrameDt: 0.05,
  hudUpdateIntervalMs: 80, // ~12.5 Hz (within 10-15 Hz rule)

  // Race rules (Phase 1: Circuit 1, 3 laps, 8 riders)
  totalRiders: 8,
  playerNumber: 27,
  laps: 3,
  countdownSeconds: 3,
  goBannerSeconds: 0.9,
  maxRaceSeconds: 15 * 60, // 15 min timeout -> DNF ("Sin resultado")
  recoveryDurationSeconds: 3.0,
  checkpointCount: 16,

  // Grid layout (meters)
  gridRowSpacing: 6.5,
  gridColOffset: 3.0,
  gridStartOffsetBehindLine: 8.0,

  // Bike physics (APEX R600 - simcade, meters & seconds)
  bike: {
    maxSpeed: 47.5, // ~171 km/h - crisp readability, 45-55s laps on 1,763 m circuit
    minSpeed: 0,
    accelBase: 16.5, // strong pull off the line
    accelHighSpeedFactor: 0.56, // tapers toward top speed
    brakeDecel: 30.0,
    coastDecel: 5.5,
    offTrackDrag: 12.0,
    offTrackMaxSpeed: 23.0, // ~83 km/h max on runoff

    // Steering: progressive build, reduced authority at high speed
    steerBuildRate: 4.8,
    steerReturnRate: 7.5,
    lowSpeedTurnRate: 1.55, // rad/s around low-medium cornering
    highSpeedTurnRate: 0.64, // rad/s at top speed
    steerMinSpeed: 1.8, // almost zero yaw when stopped
    steerRefSpeed: 20.0,

    // Lean visual angle (radians)
    maxLeanAngle: 0.82, // ~47 deg
    leanResponse: 8.5,

    // Collisions & geometry
    collisionRadius: 0.95,
    collisionSpeedPenalty: 0.16, // fraction lost on glancing rival hit
    heavyHitSpeedThreshold: 12.0,
    barrierBounceSpeedFactor: 0.42,
    offTrackMarginForRecovery: 11.5, // beyond track edge (near barrier)
    stuckSpeedThreshold: 2.0,
    stuckDurationForRecovery: 2.6,
    safePointRespawnSpacing: 4.2,

    // Dimensions for wheel rotation & contact
    wheelRadius: 0.31,
  },

  // AI rivals (Phase 1 = Event 1 baseline 0.80, gentle rubber band not used)
  rivals: {
    baseSkill: 0.8,
    maxAllowedSkill: 1.0,
    cornerLookaheadMeters: 28,
    hardCornerLookaheadMeters: 52,
    lateralGripAccel: 11.0, // dictates realistic corner speed (~48-55s laps)
    avoidanceDistance: 7.0,
    avoidanceSideForce: 3.4,
    laneChangeSpeed: 1.8,
    minSpawnGapMeters: 5.0,
    mistakeCooldownMin: 18,
    mistakeCooldownMax: 34,
    mistakeDuration: 1.4,
    mistakeSpeedFactor: 0.86,
  },

  // Chase camera
  camera: {
    baseDistance: 5.8,
    speedExtraDistance: 2.1,
    baseHeight: 2.35,
    speedExtraHeight: 0.4,
    lookAheadDistance: 8.5,
    lookAtHeight: 1.15,
    baseFov: 58,
    maxFov: 69,
    followDamping: 9.0,
    lookDamping: 12.0,
    leanRollFactor: 0.12,
  },

  // Track geometry defaults
  track: {
    samples: 440,
    halfWidth: 7.0, // 14 m wide asphalt
    kerbWidth: 1.15,
    runoffWidth: 8.0, // gravel/grass escape before barriers
    barrierHeight: 1.25,
    checkpointToleranceFactor: 1.5,
    surfaceY: 0.02, // offset above base terrain to prevent z-fighting
  },
} as const;
