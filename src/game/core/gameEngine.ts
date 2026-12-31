import { CIRCUIT_1 } from '../../data/circuit1';
import { ChaseCameraController } from '../camera/chaseCamera';
import { InputManager, type TouchControlState } from '../input/inputManager';
import { createBikeRig, syncBikeRig, type BikeRig } from '../render/bikeMesh';
import { createSceneBundle, isWebGLAvailable, type SceneBundle } from '../render/sceneManager';
import { createProceduralTextures, type ProceduralTextureSet } from '../render/textures';
import { buildTrackScene } from '../render/trackMesh';
import type { StartLightsRef } from '../render/trackProps';
import { buildTrackData } from '../track/spline';
import { GAME_CONFIG } from './config';
import { RaceSimulation } from './raceSimulation';
import type { AppScreen, HudSnapshot } from './types';

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWebGLError: () => void;
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly sim: RaceSimulation;
  private readonly input = new InputManager();
  private readonly cameraCtrl = new ChaseCameraController();

  private sceneBundle: SceneBundle | null = null;
  private textures: ProceduralTextureSet | null = null;
  private startLights: StartLightsRef | null = null;
  private bikeRigs = new Map<string, BikeRig>();

  private screen: AppScreen = 'title';
  private portraitBlocked = false;
  private rafId = 0;
  private timeoutId = 0;
  private running = false;
  private lastFrameTime = 0;
  private accumulator = 0;
  private lastHudPushTime = 0;

  private readonly handleResize = (): void => {
    this.sceneBundle?.resize(this.container.clientWidth, this.container.clientHeight);
  };

  private readonly handleVisibilityOrBlur = (): void => {
    this.input.clearAll();
    if (this.screen === 'playing') this.pauseRace();
  };

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.sim = new RaceSimulation(buildTrackData(CIRCUIT_1));
  }

  public init(autostart: boolean): boolean {
    if (!isWebGLAvailable()) {
      this.callbacks.onWebGLError();
      return false;
    }

    try {
      this.textures = createProceduralTextures(8);
      this.sceneBundle = createSceneBundle(
        this.container,
        this.textures.skyTexture,
        () => this.handleVisibilityOrBlur(),
        () => this.handleResize(),
      );
    } catch {
      this.callbacks.onWebGLError();
      return false;
    }

    const { group: trackGroup, startLights } = buildTrackScene(this.sim.track, this.textures);
    this.sceneBundle.scene.add(trackGroup);
    this.startLights = startLights;
    this.rebuildBikeRigs();

    if (!this.sceneBundle.isSoftwareGl) {
      this.sceneBundle.renderer.compile(this.sceneBundle.scene, this.sceneBundle.camera);
    }

    this.input.attach({
      onPause: () => {
        if (this.screen === 'playing') this.pauseRace();
        else if (this.screen === 'paused' && !this.portraitBlocked) this.resumeRace();
      },
      onStart: () => {
        if (this.screen === 'title') this.startRace();
      },
    });

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleVisibilityOrBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityOrBlur);

    this.running = true;
    this.lastFrameTime = performance.now();

    if (autostart) this.startRace();
    else {
      this.screen = 'title';
      this.syncBodyState();
      this.pushHud(true);
    }
    this.scheduleNextFrame();
    return true;
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleVisibilityOrBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityOrBlur);
    this.input.detach();

    this.bikeRigs.forEach((rig) => rig.plateTexture.dispose());
    this.bikeRigs.clear();
    this.textures?.dispose();
    this.sceneBundle?.dispose();
    this.textures = null;
    this.sceneBundle = null;
  }

  public startRace(): void {
    this.input.clearAll();
    this.sim.reset();
    this.rebuildBikeRigs();
    this.screen = 'playing';
    this.accumulator = 0;

    const player = this.sim.getPlayer();
    if (this.sceneBundle && player) this.cameraCtrl.resetToRider(this.sceneBundle.camera, player);
    this.syncBodyState();
    this.pushHud(true);
  }

  public pauseRace(): void {
    if (this.screen !== 'playing') return;
    this.input.clearAll();
    this.screen = 'paused';
    this.syncBodyState();
    this.pushHud(true);
  }

  public resumeRace(): void {
    if (this.screen !== 'paused' || this.portraitBlocked) return;
    this.input.clearAll();
    this.screen = 'playing';
    this.lastFrameTime = performance.now();
    this.syncBodyState();
    this.pushHud(true);
  }

  public exitToTitle(): void {
    this.input.clearAll();
    this.sim.reset();
    this.rebuildBikeRigs();
    this.screen = 'title';
    this.syncBodyState();
    this.pushHud(true);
  }

  public setPortraitBlocked(blocked: boolean): void {
    this.portraitBlocked = blocked;
    if (blocked && this.screen === 'playing') this.pauseRace();
  }

  public setTouchControl(control: keyof TouchControlState, active: boolean): void {
    this.input.setTouchControl(control, active);
  }

  private syncBodyState(): void {
    const map: Record<AppScreen, string> = {
      title: 'title',
      playing: 'playing',
      paused: 'paused',
      results: 'gameover',
    };
    document.body.dataset.state = map[this.screen];
  }

  private rebuildBikeRigs(): void {
    if (!this.sceneBundle || !this.textures) return;
    this.bikeRigs.forEach((rig) => {
      this.sceneBundle?.scene.remove(rig.root);
      rig.plateTexture.dispose();
    });
    this.bikeRigs.clear();

    for (const rider of this.sim.riders) {
      const rig = createBikeRig(rider, this.textures.contactShadow);
      syncBikeRig(rig, rider, false);
      this.sceneBundle.scene.add(rig.root);
      this.bikeRigs.set(rider.id, rig);
    }
    this.startLights?.setCountdownState(0, false);
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushTime < GAME_CONFIG.hudUpdateIntervalMs) return;
    this.lastHudPushTime = now;

    const player = this.sim.getPlayer();
    const countdownValue =
      this.sim.phase === 'countdown' ? Math.max(1, Math.ceil(this.sim.countdownTimer)) : 0;

    this.callbacks.onHudUpdate({
      screen: this.screen,
      phase: this.sim.phase,
      countdownValue,
      showGo: this.sim.phase === 'racing' && this.sim.goBannerTimer > 0,
      position: player ? player.rank : GAME_CONFIG.totalRiders,
      totalRiders: GAME_CONFIG.totalRiders,
      lap: player ? Math.min(this.sim.track.laps, player.lap) : 1,
      totalLaps: this.sim.track.laps,
      raceTime: this.sim.raceTime,
      speedKmh: player ? Math.round(player.speed * 3.6) : 0,
      recovering: player ? player.recovering : false,
      recoveryRemaining: player ? Math.max(0, player.recoveryTimer) : 0,
      wrongWay: player ? player.wrongWay : false,
      offTrack: player ? player.offTrackWarning : false,
      noticeText: this.sim.noticeText,
      bestLapTime: player ? player.bestLapTime : null,
      lastLapTime: this.sim.lastLapTime,
      isLastLap: player ? player.lap === this.sim.track.laps : false,
      results: this.sim.results,
    });
  }

  private readonly tick = (): void => {
    if (!this.running || !this.sceneBundle) return;
    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const clampedDt = Math.min(rawDt, GAME_CONFIG.maxFrameDt);

    if (this.screen === 'playing') {
      const playerInput = this.input.getState();
      this.accumulator += clampedDt;
      while (this.accumulator >= GAME_CONFIG.fixedDt) {
        const outcome = this.sim.step(GAME_CONFIG.fixedDt, playerInput);
        this.startLights?.setCountdownState(outcome.countdownLit, outcome.showGoLights);
        for (const rider of this.sim.riders) {
          const rig = this.bikeRigs.get(rider.id);
          if (rig) syncBikeRig(rig, rider, outcome.brakeByRiderId.get(rider.id) ?? false);
        }
        if (outcome.finished) {
          this.input.clearAll();
          this.screen = 'results';
          this.startLights?.setCountdownState(0, false);
          this.syncBodyState();
          this.pushHud(true);
          break;
        }
        this.accumulator -= GAME_CONFIG.fixedDt;
      }
      this.pushHud(false);
    }

    const player = this.sim.getPlayer();
    if (player) {
      if (this.screen === 'title' || this.screen === 'results') {
        this.cameraCtrl.updateTitleOrbit(this.sceneBundle.camera, player, clampedDt);
      } else if (this.screen === 'playing') {
        this.cameraCtrl.updateRaceChase(this.sceneBundle.camera, player, clampedDt);
      }
      this.sceneBundle.updateSunFollow(player.x, player.z);
    }
    this.sceneBundle.renderer.render(this.sceneBundle.scene, this.sceneBundle.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (!this.running || !this.sceneBundle) return;
    if (this.sceneBundle.isSoftwareGl) {
      const gl = this.sceneBundle.renderer.getContext();
      if ('fenceSync' in gl) {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = (): void => {
          if (!this.running) return;
          const state = sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
          if (state === gl2.UNSIGNALED) this.timeoutId = window.setTimeout(poll, 5);
          else {
            if (sync) gl2.deleteSync(sync);
            this.timeoutId = window.setTimeout(this.tick, 80);
          }
        };
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        this.timeoutId = window.setTimeout(this.tick, 80);
      }
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }
}
