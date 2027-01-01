export const GAME_CONFIG = {
  // Simulation timing
  fixedDt: 1 / 60,
  maxFrameDt: 0.05,
  hudUpdateIntervalMs: 80, // ~12.5 Hz (within 10-15 Hz rule)

  // Race rules (Phase 2: Circuit 1, 3 laps, 8 riders)
  totalRiders: 8,
  playerNumber: 27,
  laps: 3,
  countdownSeconds: 3,
  goBannerSeconds: 0.9,
  checkeredFinishBeatSeconds: 1.15,
  maxRaceSeconds: 15 * 60, // 15 min timeout -> DNF ("Sin resultado")
  recoveryDurationSeconds: 3.0,
  crashToppleDuration: 0.85,
  checkpointCount: 16,

  // Grid layout (meters)
  gridRowSpacing: 6.5,
  gridColOffset: 3.0,
  gridStartOffsetBehindLine: 8.0,

  // Assist profiles matching LEYES.md exactly
  assistProfiles: {
    assisted: {
      id: 'assisted',
      racingLine: 'always',
      brakeWarning: 'early',
      rivalMultiplier: 0.93,
      errorSpeedLossMultiplier: 0.85,
    },
    standard: {
      id: 'standard',
      racingLine: 'optional',
      brakeWarning: 'subtle',
      rivalMultiplier: 1.0,
      errorSpeedLossMultiplier: 1.0,
    },
    expert: {
      id: 'expert',
      racingLine: 'none',
      brakeWarning: 'none',
      rivalMultiplier: 1.03,
      errorSpeedLossMultiplier: 1.4,
    },
  },

  // Bike physics (APEX R600 - simcade, meters & seconds)
  bike: {
    maxSpeed: 47.5, // ~171 km/h - crisp readability, 45-55s laps on 1,763 m circuit
    minSpeed: 0,
    accelBase: 16.5,
    accelHighSpeedFactor: 0.56,
    brakeDecel: 30.0,
    coastDecel: 5.5,
    offTrackDrag: 12.0,
    offTrackMaxSpeed: 23.0,

    // Steering: progressive build, reduced authority at high speed
    steerBuildRate: 4.8,
    steerReturnRate: 7.5,
    lowSpeedTurnRate: 1.55,
    highSpeedTurnRate: 0.64,
    steerMinSpeed: 1.8,
    steerRefSpeed: 20.0,

    // Lateral grip, understeer drift & full-throttle lean instability
    maxLateralGripAccel: 17.5, // above this, bike pushes wide toward corner outside
    understeerDriftStrength: 0.34, // lateral outward slide factor on overspeed entry
    leanThrottleThreshold: 0.58, // rad (~33 deg) above which full gas slightly unsettles bike
    leanInstabilityRate: 1.65,
    leanInstabilityYawWobble: 0.14,
    leanInstabilityDrag: 2.2,

    // Lean visual angle (radians)
    maxLeanAngle: 0.82, // ~47 deg
    leanResponse: 8.5,

    // Collisions & geometry
    collisionRadius: 0.95,
    collisionSpeedPenalty: 0.14, // fraction lost on glancing rival hit
    mildYawDeflection: 0.11,
    heavyCollisionRelSpeed: 17.5, // triggers brief topple + fade + 3s recovery
    heavyBarrierImpactSpeed: 31.0, // violent angled barrier hit
    barrierBounceSpeedFactor: 0.42,
    offTrackMarginForRecovery: 11.5,
    stuckSpeedThreshold: 2.0,
    stuckDurationForRecovery: 2.6,
    safePointRespawnSpacing: 4.2,

    wheelRadius: 0.31,
  },

  // AI rivals (Event 1 baseline 0.80, capped at 1.00 after profile multiplier)
  rivals: {
    baseSkill: 0.8,
    maxAllowedSkill: 1.0,
    cornerLookaheadMeters: 28,
    hardCornerLookaheadMeters: 52,
    lateralGripAccel: 11.2,
    avoidanceDistance: 10.5,
    avoidanceSideForce: 4.2,
    avoidanceBrakeGap: 5.2,
    laneChangeSpeed: 1.9,
    mistakeCooldownMin: 20,
    mistakeCooldownMax: 36,
    mistakeDuration: 1.35,
    mistakeSpeedFactor: 0.87,
  },

  // Camera rigs (Chase + Tank)
  camera: {
    baseDistance: 5.8,
    speedExtraDistance: 2.1,
    baseHeight: 2.35,
    speedExtraHeight: 0.4,
    lookAheadDistance: 8.5,
    lookAtHeight: 1.15,
    baseFov: 58,
    maxFov: 70,
    tankBaseFov: 64,
    tankMaxFov: 76,
    tankForwardOffset: 0.02, // centered over fuel tank behind windscreen
    tankHeight: 1.42,
    tankLookAhead: 18.0,
    tankLookHeight: 0.86,
    followDamping: 9.0,
    lookDamping: 12.0,
    leanRollFactor: 0.12,
    tankLeanRollFactor: 0.34,
    speedShakeAmount: 0.032,
    brakeDiveOffset: 0.32,
    brakePitchDrop: 0.045,
    maxSpeedBlur: 0.34,
    blurStartSpeedRatio: 0.56,
  },

  // Track geometry & ideal racing line defaults
  track: {
    samples: 440,
    halfWidth: 7.0,
    kerbWidth: 1.15,
    runoffWidth: 8.0,
    barrierHeight: 1.25,
    checkpointToleranceFactor: 1.5,
    surfaceY: 0.02,
    safeCenterMargin: 0.6,
  },

  racingLine: {
    maxApexShiftFraction: 0.64,
    cornerGripAccel: 15.8,
    planBrakeDecel: 22.0,
    earlyBrakeLeadMeters: 34,
    subtleBrakeLeadMeters: 16,
  },

  // Phase 4: slipstream, wet grip & Grand Final presentation
  slipstream: {
    minDistance: 3.5,
    maxDistance: 24.0,
    maxLateralOffset: 2.35,
    maxLeanAngle: 0.34,
    minSpeed: 18.0,
    accelBonus: 3.4,
    maxSpeedBonus: 3.8, // m/s extra when tucked in slipstream (~13.7 km/h)
  },
  wetGripMultiplier: 0.9,
  grandFinalIntroSeconds: 6.5,

  // Phase 5: synthesized audio & adaptive quality scaling
  audio: {
    defaultMaster: 0.8,
    defaultMusic: 0.45,
    defaultSfx: 0.85,
    menuMusicScale: 0.82,
    finalIntroMusicScale: 0.9,
    raceMusicScale: 0.34,
    engineBaseGain: 0.2,
    musicBpmMenu: 118,
    musicBpmRace: 136,
  },
  quality: {
    sampleWindowSeconds: 2.0,
    downgradeFpsDesktop: 46,
    downgradeFpsMobile: 27,
    downgradeCooldownSeconds: 3.5,
  },
} as const;
