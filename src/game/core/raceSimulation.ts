import { STRINGS } from '../../ui/strings';
import { shouldTriggerRecovery, stepRiderPhysics } from '../physics/bikePhysics';
import { resolveRiderCollisions, triggerSafeRecovery } from '../physics/collisions';
import { createStartingGrid } from '../race/grid';
import { buildResultsSnapshot, updateCheckpointAndLap, updateStandings } from '../race/raceRules';
import { computeAiControl } from '../rivals/aiController';
import { GAME_CONFIG } from './config';
import type {
  InputState,
  RacePhase,
  RaceResultsSnapshot,
  RiderState,
  TrackData,
} from './types';

export interface RaceTickOutcome {
  finished: boolean;
  reason: 'finished' | 'timeout' | null;
  countdownLit: number;
  showGoLights: boolean;
  brakeByRiderId: Map<string, boolean>;
}

export class RaceSimulation {
  public readonly track: TrackData;
  public riders: RiderState[] = [];
  public phase: RacePhase = 'countdown';
  public countdownTimer: number = GAME_CONFIG.countdownSeconds;
  public goBannerTimer = 0;
  public raceTime = 0;
  public noticeText: string | null = null;
  public noticeTimer = 0;
  public lastLapTime: number | null = null;
  public results: RaceResultsSnapshot | null = null;

  constructor(track: TrackData) {
    this.track = track;
    this.reset();
  }

  public reset(): void {
    this.riders = createStartingGrid(this.track);
    this.phase = 'countdown';
    this.countdownTimer = GAME_CONFIG.countdownSeconds;
    this.goBannerTimer = 0;
    this.raceTime = 0;
    this.noticeText = null;
    this.noticeTimer = 0;
    this.lastLapTime = null;
    this.results = null;
  }

  public getPlayer(): RiderState | undefined {
    return this.riders.find((r) => r.isPlayer);
  }

  public step(dt: number, playerInput: InputState): RaceTickOutcome {
    const brakeByRiderId = new Map<string, boolean>();
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.noticeText = null;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const lit = Math.max(1, Math.ceil(this.countdownTimer));
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.goBannerTimer = GAME_CONFIG.goBannerSeconds;
        return { finished: false, reason: null, countdownLit: 0, showGoLights: true, brakeByRiderId };
      }
      return { finished: false, reason: null, countdownLit: lit, showGoLights: false, brakeByRiderId };
    }

    if (this.phase !== 'racing') {
      return { finished: false, reason: null, countdownLit: 0, showGoLights: false, brakeByRiderId };
    }

    if (this.goBannerTimer > 0) {
      this.goBannerTimer -= dt;
    }

    this.raceTime += dt;
    if (this.raceTime >= GAME_CONFIG.maxRaceSeconds) {
      this.phase = 'dnf';
      this.results = buildResultsSnapshot(this.riders, this.track, this.raceTime, 'timeout');
      return { finished: true, reason: 'timeout', countdownLit: 0, showGoLights: false, brakeByRiderId };
    }

    for (const rider of this.riders) {
      const prevS = rider.trackS;
      if (rider.isPlayer) {
        brakeByRiderId.set(rider.id, playerInput.brake);
        stepRiderPhysics(rider, playerInput, this.track, dt, true);
        if (shouldTriggerRecovery(rider, this.track)) {
          triggerSafeRecovery(rider, this.riders, this.track);
        }
      } else {
        const ai = computeAiControl(rider, this.riders, this.track, dt);
        brakeByRiderId.set(rider.id, ai.input.brake);
        stepRiderPhysics(rider, ai.input, this.track, dt, true, ai.speedCap);
      }

      const lapEvent = updateCheckpointAndLap(rider, prevS, this.track, this.raceTime);
      if (lapEvent && rider.isPlayer) {
        this.lastLapTime = lapEvent.lapTime;
        if (lapEvent.type === 'last_lap') {
          this.noticeText = STRINGS.hud.lastLap;
          this.noticeTimer = 2.4;
        } else if (lapEvent.type === 'lap_completed') {
          this.noticeText = STRINGS.hud.lapCompleted(lapEvent.lapNumber + 1);
          this.noticeTimer = 2.0;
        } else if (lapEvent.type === 'race_finished') {
          this.phase = 'finished';
          this.results = buildResultsSnapshot(this.riders, this.track, this.raceTime, 'finished');
          return { finished: true, reason: 'finished', countdownLit: 0, showGoLights: false, brakeByRiderId };
        }
      }
    }

    resolveRiderCollisions(this.riders);
    updateStandings(this.riders);

    return {
      finished: false,
      reason: null,
      countdownLit: 0,
      showGoLights: this.goBannerTimer > 0,
      brakeByRiderId,
    };
  }
}
