import { STRINGS } from '../../ui/strings';
import { shouldTriggerRecovery, stepRiderPhysics } from '../physics/bikePhysics';
import {
  beginCrashSequence,
  resolveRiderCollisions,
  triggerSafeRecovery,
} from '../physics/collisions';
import { updateSlipstream } from '../physics/slipstream';
import { createStartingGrid } from '../race/grid';
import { buildResultsSnapshot, updateCheckpointAndLap, updateStandings } from '../race/raceRules';
import { computeAiControl } from '../rivals/aiController';
import { buildIdealRacingLine, computeBrakeWarning } from '../track/racingLine';
import { GAME_CONFIG } from './config';
import {
  DEFAULT_SETTINGS,
  getActiveAssistConfig,
  type BrakeWarningLevel,
  type GameSettings,
  type InputState,
  type RaceAudioEvent,
  type RacePhase,
  type RaceResultsSnapshot,
  type RacingLinePoint,
  type RiderState,
  type TrackData,
} from './types';

export interface SparkEvent {
  x: number;
  z: number;
  yaw: number;
  count: number;
  burstSpeed: number;
}

export interface RaceTickOutcome {
  finished: boolean;
  reason: 'finished' | 'timeout' | null;
  countdownLit: number;
  showGoLights: boolean;
  impactShake: number;
  brakeByRiderId: Map<string, boolean>;
  audioEvents: RaceAudioEvent[];
  playerOnKerb: boolean;
  sparkEvents: SparkEvent[];
}

export class RaceSimulation {
  public readonly track: TrackData;
  public readonly racingLine: RacingLinePoint[];
  public readonly aiBaseSkill: number;
  public readonly surfaceGripMultiplier: number;
  public riders: RiderState[] = [];
  public settings: GameSettings;
  public activeRivalMultiplier: number;
  public phase: RacePhase = 'countdown';
  public countdownTimer: number = GAME_CONFIG.countdownSeconds;
  public goBannerTimer = 0;
  public checkeredTimer = 0;
  public crashFade = 0;
  public brakeWarning: BrakeWarningLevel = 'none';
  public raceTime = 0;
  public noticeText: string | null = null;
  public noticeTimer = 0;
  public overtakeNoticeCooldown = 0;
  public lastLapTime: number | null = null;
  public results: RaceResultsSnapshot | null = null;
  private lastCountdownLit = 0;

  constructor(
    track: TrackData,
    initialSettings: GameSettings = DEFAULT_SETTINGS,
    aiBaseSkill: number = GAME_CONFIG.rivals.baseSkill,
    surfaceGripMultiplier = 1.0,
  ) {
    this.track = track;
    this.racingLine = buildIdealRacingLine(track);
    this.aiBaseSkill = aiBaseSkill;
    this.surfaceGripMultiplier = surfaceGripMultiplier;
    this.settings = { ...initialSettings };
    this.activeRivalMultiplier = getActiveAssistConfig(this.settings.assistProfile).rivalMultiplier;
    this.reset();
  }

  public setSettings(next: GameSettings): void {
    // Profile rival multiplier stays latched until the next race start (reset)
    this.settings = { ...next };
  }

  public reset(): void {
    this.riders = createStartingGrid(this.track);
    this.activeRivalMultiplier = getActiveAssistConfig(this.settings.assistProfile).rivalMultiplier;
    this.phase = 'countdown';
    this.countdownTimer = GAME_CONFIG.countdownSeconds;
    this.goBannerTimer = 0;
    this.checkeredTimer = 0;
    this.crashFade = 0;
    this.brakeWarning = 'none';
    this.raceTime = 0;
    this.noticeText = null;
    this.noticeTimer = 0;
    this.overtakeNoticeCooldown = 0;
    this.lastLapTime = null;
    this.results = null;
    this.lastCountdownLit = 0;
  }

  public getPlayer(): RiderState | undefined {
    return this.riders.find((r) => r.isPlayer);
  }

  public forceFinishAtRank(targetRank: number): RaceResultsSnapshot {
    const safeRank = Math.max(1, Math.min(this.riders.length, Math.round(targetRank)));
    const baseTime = Math.max(120, this.track.laps * 47.5);
    const player = this.getPlayer();
    const others = this.riders.filter((r) => !r.isPlayer);

    const ordered: RiderState[] = [];
    let otherIdx = 0;
    for (let pos = 1; pos <= this.riders.length; pos++) {
      if (pos === safeRank && player) ordered.push(player);
      else if (otherIdx < others.length) ordered.push(others[otherIdx++]);
    }

    ordered.forEach((rider, idx) => {
      rider.finished = true;
      rider.finishTime = baseTime + idx * 1.15;
      rider.bestLapTime = Number((rider.finishTime / this.track.laps - 0.6).toFixed(2));
      rider.rank = idx + 1;
    });

    this.phase = 'finished';
    this.checkeredTimer = 0;
    this.brakeWarning = 'none';
    this.raceTime = ordered.find((r) => r.isPlayer)?.finishTime ?? baseTime;
    this.results = buildResultsSnapshot(this.riders, this.track, this.raceTime, 'finished');
    return this.results;
  }

  private showNotice(text: string, duration: number): void {
    this.noticeText = text;
    this.noticeTimer = duration;
  }

  public step(dt: number, playerInput: InputState): RaceTickOutcome {
    const brakeByRiderId = new Map<string, boolean>();
    const audioEvents: RaceAudioEvent[] = [];
    const sparkEvents: SparkEvent[] = [];
    let impactShake = 0;

    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.noticeText = null;
    }
    if (this.overtakeNoticeCooldown > 0) {
      this.overtakeNoticeCooldown = Math.max(0, this.overtakeNoticeCooldown - dt);
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const lit = Math.max(1, Math.ceil(this.countdownTimer));
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.goBannerTimer = GAME_CONFIG.goBannerSeconds;
        this.lastCountdownLit = 0;
        audioEvents.push('go');
        return {
          finished: false,
          reason: null,
          countdownLit: 0,
          showGoLights: true,
          impactShake: 0,
          brakeByRiderId,
          audioEvents,
          playerOnKerb: false,
          sparkEvents,
        };
      }
      if (lit !== this.lastCountdownLit) {
        this.lastCountdownLit = lit;
        audioEvents.push('countdown_tick');
      }
      return {
        finished: false,
        reason: null,
        countdownLit: lit,
        showGoLights: false,
        impactShake: 0,
        brakeByRiderId,
        audioEvents,
        playerOnKerb: false,
        sparkEvents,
      };
    }

    // Brief checkered flag beat after crossing finish line before showing ResultsScreen
    if (this.phase === 'finished') {
      if (this.checkeredTimer > 0) {
        this.checkeredTimer -= dt;
        for (const rider of this.riders) {
          if (rider.isPlayer) {
            const coast: InputState = { throttle: false, brake: false, left: false, right: false };
            stepRiderPhysics(rider, coast, this.track, dt, true);
          } else {
            const ai = computeAiControl(
              rider,
              this.riders,
              this.track,
              dt,
              this.activeRivalMultiplier,
              this.aiBaseSkill,
            );
            stepRiderPhysics(rider, ai.input, this.track, dt, true, ai.speedCap);
          }
        }
        if (this.checkeredTimer <= 0) {
            return {
              finished: true,
              reason: 'finished',
              countdownLit: 0,
              showGoLights: false,
              impactShake: 0,
              brakeByRiderId,
              audioEvents,
              playerOnKerb: false,
              sparkEvents,
            };
          }
      }
      return {
        finished: false,
        reason: null,
        countdownLit: 0,
        showGoLights: false,
        impactShake: 0,
        brakeByRiderId,
        audioEvents,
        playerOnKerb: false,
        sparkEvents,
      };
    }

    if (this.phase !== 'racing') {
      return {
        finished: false,
        reason: null,
        countdownLit: 0,
        showGoLights: false,
        impactShake: 0,
        brakeByRiderId,
        audioEvents,
        playerOnKerb: false,
        sparkEvents,
      };
    }

    if (this.goBannerTimer > 0) {
      this.goBannerTimer -= dt;
    }

    this.raceTime += dt;
    if (this.raceTime >= GAME_CONFIG.maxRaceSeconds) {
      this.phase = 'dnf';
      this.brakeWarning = 'none';
      this.crashFade = 0;
      this.results = buildResultsSnapshot(this.riders, this.track, this.raceTime, 'timeout');
      return {
        finished: true,
        reason: 'timeout',
        countdownLit: 0,
        showGoLights: false,
        impactShake: 0,
        brakeByRiderId,
        audioEvents,
        playerOnKerb: false,
        sparkEvents,
      };
    }

    const assistCfg = getActiveAssistConfig(this.settings.assistProfile);
    const playerPhysicsOpts = {
      steeringSensitivity: this.settings.steeringSensitivity,
      errorLossMultiplier: assistCfg.errorSpeedLossMultiplier,
      surfaceGripMultiplier: this.surfaceGripMultiplier,
    };
    const aiPhysicsOpts = { surfaceGripMultiplier: this.surfaceGripMultiplier };

    updateSlipstream(this.riders, this.track, dt);

    for (const rider of this.riders) {
      const prevS = rider.trackS;
      if (rider.isPlayer) {
        if (rider.crashing) {
          rider.crashTimer -= dt;
          this.crashFade = Math.min(1, Math.max(0, (0.45 - rider.crashTimer) / 0.45));
          stepRiderPhysics(rider, playerInput, this.track, dt, true, GAME_CONFIG.bike.maxSpeed, playerPhysicsOpts);
          if (rider.crashTimer <= 0) {
            triggerSafeRecovery(rider, this.riders, this.track, 'crash');
          }
        } else {
          this.crashFade = Math.max(0, this.crashFade - dt * 2.8);
          brakeByRiderId.set(rider.id, playerInput.brake);
          const physRes = stepRiderPhysics(
            rider,
            playerInput,
            this.track,
            dt,
            true,
            GAME_CONFIG.bike.maxSpeed,
            playerPhysicsOpts,
          );
          if (physRes.heavyBarrierImpact) {
            beginCrashSequence(rider, -rider.signedLateralOffset);
            impactShake = Math.max(impactShake, 0.9);
            audioEvents.push('crash');
            sparkEvents.push({ x: rider.x, z: rider.z, yaw: rider.yaw, count: 20, burstSpeed: 6.5 });
          } else if (shouldTriggerRecovery(rider, this.track)) {
            triggerSafeRecovery(rider, this.riders, this.track, 'offtrack');
            audioEvents.push('penalty');
          }
        }
      } else {
        const ai = computeAiControl(
          rider,
          this.riders,
          this.track,
          dt,
          this.activeRivalMultiplier,
          this.aiBaseSkill,
          this.surfaceGripMultiplier,
        );
        brakeByRiderId.set(rider.id, ai.input.brake);
        stepRiderPhysics(rider, ai.input, this.track, dt, true, ai.speedCap, aiPhysicsOpts);
      }

      const lapEvent = updateCheckpointAndLap(rider, prevS, this.track, this.raceTime);
      if (lapEvent && rider.isPlayer) {
        this.lastLapTime = lapEvent.lapTime;
        if (lapEvent.type === 'last_lap') {
          this.showNotice(STRINGS.hud.lastLap, 2.4);
          audioEvents.push('last_lap');
        } else if (lapEvent.type === 'lap_completed') {
          this.showNotice(STRINGS.hud.lapCompleted(lapEvent.lapNumber + 1), 2.0);
          audioEvents.push('lap');
        } else if (lapEvent.type === 'race_finished') {
          updateStandings(this.riders);
          this.phase = 'finished';
          this.brakeWarning = 'none';
          this.checkeredTimer = GAME_CONFIG.checkeredFinishBeatSeconds;
          this.results = buildResultsSnapshot(this.riders, this.track, this.raceTime, 'finished');
          this.showNotice(STRINGS.hud.checkeredFlag, GAME_CONFIG.checkeredFinishBeatSeconds);
          audioEvents.push('finish');
          return {
            finished: false,
            reason: null,
            countdownLit: 0,
            showGoLights: false,
            impactShake: 0,
            brakeByRiderId,
            audioEvents,
            playerOnKerb: false,
            sparkEvents,
          };
        }
      }
    }

    const events = resolveRiderCollisions(this.riders);
    const player = this.getPlayer();
    if (player) {
      for (const ev of events) {
        if (ev.riderA === player.id || ev.riderB === player.id) {
          if (ev.severe) {
            const otherId = ev.riderA === player.id ? ev.riderB : ev.riderA;
            const other = this.riders.find((r) => r.id === otherId);
            const sideHint = other && other.signedLateralOffset > player.signedLateralOffset ? -1 : 1;
            beginCrashSequence(player, sideHint);
            impactShake = Math.max(impactShake, 0.95);
            audioEvents.push('crash');
            sparkEvents.push({ x: player.x, z: player.z, yaw: player.yaw, count: 22, burstSpeed: 6.8 });
          } else {
            impactShake = Math.max(impactShake, Math.min(0.45, ev.intensity * 0.45));
            audioEvents.push('bump');
            sparkEvents.push({ x: player.x, z: player.z, yaw: player.yaw, count: 10, burstSpeed: 4.5 });
          }
        }
      }
    }

    updateStandings(this.riders);

    let playerOnKerb = false;
    if (player) {
      const absLat = Math.abs(player.signedLateralOffset);
      playerOnKerb =
        absLat >= this.track.halfWidth - 0.15 &&
        absLat <= this.track.halfWidth + GAME_CONFIG.track.kerbWidth + 0.1;

      if (
        this.raceTime > 2.5 &&
        !player.recovering &&
        !player.crashing &&
        player.rank < player.previousRank &&
        this.overtakeNoticeCooldown <= 0 &&
        this.noticeTimer <= 0.2
      ) {
        this.showNotice(STRINGS.hud.overtake(player.rank), 1.6);
        this.overtakeNoticeCooldown = 2.0;
        audioEvents.push('overtake');
      }
      this.brakeWarning = computeBrakeWarning(
        player,
        this.track,
        this.racingLine,
        this.settings.assistProfile,
      );
    }

    for (const rider of this.riders) {
      rider.previousRank = rider.rank;
    }

    return {
      finished: false,
      reason: null,
      countdownLit: 0,
      showGoLights: this.goBannerTimer > 0,
      impactShake,
      brakeByRiderId,
      audioEvents,
      playerOnKerb,
      sparkEvents,
    };
  }
}
