import * as THREE from 'three';
import { getEnvironmentPreset } from '../../data/environments';
import { getSeasonEvent } from '../../data/season';
import { AudioEngine } from '../audio/audioEngine';
import { ChaseCameraController } from '../camera/chaseCamera';
import { InputManager, type TouchControlState } from '../input/inputManager';
import {
  createBikeAssetBank,
  createBikeRig,
  syncBikeRig,
  type BikeAssetBank,
  type BikeRig,
} from '../render/bikeMesh';
import { disposeObject3D } from '../render/dispose';
import { FxParticles } from '../render/fxParticles';
import { LensFlareController } from '../render/lensFlare';
import { buildPaddockScene } from '../render/paddockScene';
import { computeRadialBlurAmount } from '../render/postProcessing';
import { QualityController } from '../render/qualityManager';
import { buildRacingLineMesh } from '../render/racingLineMesh';
import { createSceneBundle, isWebGLAvailable, type SceneBundle } from '../render/sceneManager';
import { createProceduralTextures, type ProceduralTextureSet } from '../render/textures';
import { TireMarksPool } from '../render/tireMarks';
import { buildTrackScene } from '../render/trackMesh';
import type { StartLightsRef } from '../render/trackProps';
import { shouldShowRacingLine } from '../track/racingLine';
import { buildTrackData } from '../track/spline';
import { GAME_CONFIG } from './config';
import { RaceSimulation } from './raceSimulation';
import {
  DEFAULT_SETTINGS,
  type AppScreen,
  type CameraMode,
  type GameSettings,
  type HudSnapshot,
  type RaceResultsSnapshot,
} from './types';

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWebGLError: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onReady?: () => void;
  onCameraToggle?: (next: CameraMode) => void;
  onRaceFinished?: (eventId: number, results: RaceResultsSnapshot) => void;
  onCircuitError?: (eventId: number) => void;
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly input = new InputManager();
  private readonly cameraCtrl = new ChaseCameraController();
  private readonly audio = new AudioEngine();
  private readonly quality: QualityController;
  private fx: FxParticles | null = null;
  private tireMarks: TireMarksPool | null = null;
  private lensFlare: LensFlareController | null = null;
  private sparkCooldown = 0;
  private lastPlayerOnKerb = false;
  private readyReported = false;
  private contextLost = false;

  private sceneBundle: SceneBundle | null = null;
  private textures: ProceduralTextureSet | null = null;
  private bikeAssets: BikeAssetBank | null = null;
  private sharedTextures = new Set<THREE.Texture>();
  private trackGroup: THREE.Group | null = null;
  private paddockGroup: THREE.Group | null = null;
  private garageBike: BikeRig | null = null;
  private startLights: StartLightsRef | null = null;
  private racingLineMesh: THREE.Mesh | null = null;
  private bikeRigs = new Map<string, BikeRig>();
  private sim: RaceSimulation | null = null;
  private currentEventId = 1;
  private visualMode: 'studio' | 'track' = 'studio';
  private studioAngle = 0.65;
  private settings: GameSettings;
  private screen: AppScreen = 'title';
  private portraitBlocked = false;
  private settingsBlocked = false;
  private rafId = 0;
  private timeoutId = 0;
  private running = false;
  private lastFrameTime = 0;
  private accumulator = 0;
  private lastHudPushTime = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 0;
  private introTimer = 0;
  private introActive = false;

  private readonly handleResize = (): void => {
    this.sceneBundle?.resize(this.container.clientWidth, this.container.clientHeight);
  };

  private readonly handleFirstGesture = (): void => {
    this.audio.unlock();
  };

  private readonly handleVisibilityOrBlur = (): void => {
    this.input.clearAll();
    if (document.hidden || !document.hasFocus()) {
      this.audio.setPausedOrHidden(true);
    }
    if (this.screen === 'playing') this.pauseRace();
  };

  private readonly handleFocus = (): void => {
    if (!document.hidden && this.screen !== 'paused' && !this.portraitBlocked) {
      this.audio.setPausedOrHidden(false);
    }
  };

  constructor(
    container: HTMLElement,
    callbacks: GameEngineCallbacks,
    initialSettings: GameSettings = DEFAULT_SETTINGS,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = { ...initialSettings };
    const isMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    this.quality = new QualityController(this.settings.qualityMode, isMobile);
    this.audio.setVolumes({
      master: this.settings.masterVolume,
      music: this.settings.musicVolume,
      sfx: this.settings.sfxVolume,
    });
  }

  public init(autostart: boolean, initialEventId = 1): boolean {
    if (!isWebGLAvailable()) {
      this.callbacks.onWebGLError();
      return false;
    }
    try {
      this.textures = createProceduralTextures(8);
      this.bikeAssets = createBikeAssetBank(GAME_CONFIG.bike.wheelRadius);
      const bt = this.bikeAssets.textures;
      this.sharedTextures = new Set([
        this.textures.asphaltColor,
        this.textures.asphaltBump,
        this.textures.asphaltRoughness,
        this.textures.wetAsphaltRoughness,
        this.textures.kerbColor,
        this.textures.gravelColor,
        this.textures.gravelBump,
        this.textures.grassColor,
        this.textures.barrierColor,
        this.textures.fenceAlpha,
        this.textures.pitFacade,
        this.textures.nightBuildingFacade,
        this.textures.finishLineColor,
        this.textures.contactShadow,
        this.textures.glowSprite,
        this.textures.lightPool,
        this.textures.skidMark,
        this.textures.waterNormal,
        this.textures.garageFloorColor,
        this.textures.garageFloorRoughness,
        this.textures.garageBanner,
        this.textures.skyTexture,
        this.textures.buildingFacade,
        bt.tireColor,
        bt.tireBump,
        bt.carbonColor,
        bt.carbonBump,
        bt.carbonRough,
        bt.metalBump,
        bt.suitBump,
        bt.dashColor,
        bt.lightPool,
      ]);
      this.sceneBundle = createSceneBundle(
        this.container,
        this.textures.skyTexture,
        () => {
          this.contextLost = true;
          this.audio.setPausedOrHidden(true);
          this.callbacks.onContextLost?.();
          if (this.screen === 'playing') this.pauseRace();
        },
        () => {
          this.contextLost = false;
          this.callbacks.onContextRestored?.();
          this.handleResize();
          if (this.screen !== 'paused' && !document.hidden) {
            this.audio.setPausedOrHidden(false);
          }
        },
      );
      const qProfile = this.quality.getProfile();
      this.sceneBundle.applyQuality(qProfile);
      this.fx = new FxParticles();
      this.fx.setEnabled(qProfile.particles);
      this.sceneBundle.scene.add(this.fx.group);
      this.tireMarks = new TireMarksPool();
      this.tireMarks.setEnabled(qProfile.particles);
      this.sceneBundle.scene.add(this.tireMarks.mesh);
      this.lensFlare = new LensFlareController();
      this.lensFlare.setEnabled(qProfile.reflections && this.settings.cameraEffects === 'full');
      this.sceneBundle.scene.add(this.lensFlare.group);
    } catch {
      this.callbacks.onWebGLError();
      return false;
    }

    this.input.attach({
      onPause: () => {
        if (this.settingsBlocked) return;
        if (this.introActive) {
          this.skipIntro();
          return;
        }
        if (this.screen === 'playing') this.pauseRace();
        else if (this.screen === 'paused' && !this.portraitBlocked) this.resumeRace();
      },
      onStart: () => {
        if (this.settingsBlocked) return;
        if (this.introActive) {
          this.skipIntro();
          return;
        }
        if (this.screen === 'title') this.callbacks.onHudUpdate(this.buildHudSnapshot());
      },
      onCameraToggle: () => {
        if (this.screen === 'playing' || this.screen === 'paused') this.toggleCamera();
      },
    });

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleVisibilityOrBlur);
    window.addEventListener('focus', this.handleFocus);
    window.addEventListener('pointerdown', this.handleFirstGesture, { passive: true });
    window.addEventListener('keydown', this.handleFirstGesture, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityOrBlur);

    this.running = true;
    this.lastFrameTime = performance.now();
    this.currentEventId = initialEventId;

    if (autostart) this.startEvent(initialEventId);
    else {
      this.enterStudio('title');
    }
    this.tick();
    return true;
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleVisibilityOrBlur);
    window.removeEventListener('focus', this.handleFocus);
    window.removeEventListener('pointerdown', this.handleFirstGesture);
    window.removeEventListener('keydown', this.handleFirstGesture);
    document.removeEventListener('visibilitychange', this.handleVisibilityOrBlur);
    this.input.detach();
    this.audio.dispose();
    if (this.fx) {
      this.sceneBundle?.scene.remove(this.fx.group);
      this.fx.dispose();
      this.fx = null;
    }
    if (this.tireMarks) {
      this.sceneBundle?.scene.remove(this.tireMarks.mesh);
      this.tireMarks.dispose();
      this.tireMarks = null;
    }
    if (this.lensFlare) {
      this.sceneBundle?.scene.remove(this.lensFlare.group);
      this.lensFlare.dispose();
      this.lensFlare = null;
    }
    this.clearTrackScene();
    this.clearStudioScene();
    this.bikeAssets?.dispose();
    this.bikeAssets = null;
    this.textures?.dispose();
    this.sceneBundle?.dispose();
    this.textures = null;
    this.sceneBundle = null;
  }

  private clearTrackScene(): void {
    if (!this.sceneBundle) return;
    this.lensFlare?.clearOccluders();
    if (this.trackGroup) {
      this.sceneBundle.scene.remove(this.trackGroup);
      disposeObject3D(this.trackGroup, this.sharedTextures);
      this.trackGroup = null;
    }
    if (this.racingLineMesh) {
      this.sceneBundle.scene.remove(this.racingLineMesh);
      disposeObject3D(this.racingLineMesh, this.sharedTextures);
      this.racingLineMesh = null;
    }
    this.bikeRigs.forEach((rig) => {
      this.sceneBundle?.scene.remove(rig.root);
      disposeObject3D(rig.root, this.sharedTextures);
    });
    this.bikeRigs.clear();
    this.startLights = null;
  }

  private clearStudioScene(): void {
    if (!this.sceneBundle) return;
    if (this.paddockGroup) {
      this.sceneBundle.scene.remove(this.paddockGroup);
      disposeObject3D(this.paddockGroup, this.sharedTextures);
      this.paddockGroup = null;
    }
    if (this.garageBike) {
      this.sceneBundle.scene.remove(this.garageBike.root);
      disposeObject3D(this.garageBike.root, this.sharedTextures);
      this.garageBike = null;
    }
  }

  public enterStudio(targetScreen: AppScreen): void {
    if (!this.sceneBundle || !this.textures) return;
    this.input.clearAll();
    this.clearTrackScene();
    this.visualMode = 'studio';
    this.screen = targetScreen;
    this.sceneBundle.setStudioLighting();

    if (!this.paddockGroup) {
      this.paddockGroup = buildPaddockScene(this.textures);
      this.sceneBundle.scene.add(this.paddockGroup);
    }
    if (!this.garageBike) {
      const dummySim = this.sim ?? new RaceSimulation(buildTrackData(getSeasonEvent(1).track), this.settings, 0.8);
      const player = dummySim.getPlayer() ?? dummySim.riders[0];
      const displayPlayer = { ...player, x: 0, z: 0, yaw: 0, leanAngle: 0, recovering: false, crashing: false };
      this.garageBike = createBikeRig(displayPlayer, this.textures.contactShadow, this.bikeAssets ?? undefined);
      syncBikeRig(this.garageBike, displayPlayer, {
        isBraking: false,
        isNight: false,
        hideRiderForTank: false,
        forceHighDetail: true,
        dt: 0.016,
      });
      this.garageBike.root.position.set(0, 0.06, 0);
      this.sceneBundle.scene.add(this.garageBike.root);
    }
    this.audio.setMood('menu');
    this.audio.updateEngine({
      active: false,
      speedRatio: 0,
      throttle: false,
      braking: false,
      leanRatio: 0,
      offTrack: false,
      onKerb: false,
      recovering: false,
      crashing: false,
    });
    this.audio.setPausedOrHidden(document.hidden);
    this.fx?.reset();
    this.fx?.setEnabled(false);
    this.tireMarks?.reset();
    this.tireMarks?.setEnabled(false);
    this.lensFlare?.setEnabled(false);
    this.sceneBundle.setSpeedBlur(0);
    this.syncBodyState();
    this.pushHud(true);
  }

  public setUiScreen(next: AppScreen): void {
    if (next === 'playing' || next === 'paused' || next === 'results') {
      this.screen = next;
    } else {
      this.enterStudio(next);
      return;
    }
    this.syncBodyState();
    this.pushHud(true);
  }

  public startEvent(eventId: number): boolean {
    if (!this.sceneBundle || !this.textures) return false;
    this.input.clearAll();
    this.currentEventId = eventId;
    this.clearStudioScene();
    this.clearTrackScene();

    try {
      const ev = getSeasonEvent(eventId);
      const trackData = buildTrackData(ev.track);
      this.sim = new RaceSimulation(
        trackData,
        this.settings,
        ev.aiBaseSkill,
        ev.theme.gripMultiplier ?? 1.0,
      );
      this.sceneBundle.applyTrackEnvironment(eventId, trackData);
      const qProfile = this.quality.getProfile();
      this.fx?.reset();
      this.fx?.setEnabled(qProfile.particles);
      this.tireMarks?.reset();
      this.tireMarks?.setEnabled(qProfile.particles);
      this.sparkCooldown = 0;

      const built = buildTrackScene(trackData, this.textures, ev.theme);
      this.trackGroup = built.group;
      this.startLights = built.startLights;
      this.sceneBundle.scene.add(this.trackGroup);
      this.lensFlare?.configure(
        this.sceneBundle.getActivePreset(),
        this.sceneBundle.getSunDirection(),
        trackData,
        this.trackGroup,
      );
      this.lensFlare?.setEnabled(qProfile.reflections && this.settings.cameraEffects === 'full');
      this.sceneBundle.setSpeedBlur(0);

      this.racingLineMesh = buildRacingLineMesh(trackData, this.sim.racingLine);
      this.sceneBundle.scene.add(this.racingLineMesh);
      this.syncRacingLineVisibility();

      this.rebuildBikeRigs();
      this.visualMode = 'track';
      this.screen = 'playing';
      this.accumulator = 0;

      // Grand Final (#10) starts with a brief skippable grid broadcast sweep (<10 s)
      if (eventId === 10) {
        this.introActive = true;
        this.introTimer = GAME_CONFIG.grandFinalIntroSeconds;
        this.audio.setMood('intro');
      } else {
        this.introActive = false;
        this.introTimer = 0;
        this.audio.setMood('race');
      }
      this.audio.setPausedOrHidden(document.hidden);

      const player = this.sim.getPlayer();
      if (player) {
        if (this.introActive) this.cameraCtrl.updateGridIntro(this.sceneBundle.camera, player, 0);
        else this.cameraCtrl.resetToRider(this.sceneBundle.camera, player, this.settings.cameraMode);
      }
      this.syncBodyState();
      this.pushHud(true);
      return true;
    } catch {
      this.clearTrackScene();
      this.screen = 'circuit-error';
      this.callbacks.onCircuitError?.(eventId);
      this.syncBodyState();
      this.pushHud(true);
      return false;
    }
  }

  public skipIntro(): void {
    if (!this.introActive) return;
    this.introActive = false;
    this.introTimer = 0;
    this.audio.setMood('race');
    const player = this.sim?.getPlayer();
    if (player && this.sceneBundle) {
      this.cameraCtrl.resetToRider(this.sceneBundle.camera, player, this.settings.cameraMode);
    }
    this.pushHud(true);
  }

  public forceFinishForTest(rank: number): void {
    if (!this.sim) return;
    this.introActive = false;
    this.introTimer = 0;
    const results = this.sim.forceFinishAtRank(rank);
    this.input.clearAll();
    this.screen = 'results';
    this.startLights?.setCountdownState(0, false);
    this.callbacks.onRaceFinished?.(this.currentEventId, results);
    this.syncBodyState();
    this.pushHud(true);
  }

  public updateSettings(next: GameSettings): void {
    const prevCamera = this.settings.cameraMode;
    const prevQuality = this.settings.qualityMode;
    const prevCameraFx = this.settings.cameraEffects;
    this.settings = { ...next };
    this.sim?.setSettings(this.settings);
    this.audio.setVolumes({
      master: this.settings.masterVolume,
      music: this.settings.musicVolume,
      sfx: this.settings.sfxVolume,
    });
    if (prevQuality !== this.settings.qualityMode && this.sceneBundle) {
      const q = this.quality.setMode(this.settings.qualityMode);
      this.sceneBundle.applyQuality(q.profile);
      this.fx?.setEnabled(q.profile.particles && this.visualMode === 'track');
      this.tireMarks?.setEnabled(q.profile.particles && this.visualMode === 'track');
      this.lensFlare?.setEnabled(
        q.profile.reflections &&
          this.visualMode === 'track' &&
          this.settings.cameraEffects === 'full',
      );
      if (!q.profile.postProcessing) this.sceneBundle.setSpeedBlur(0);
      document.body.dataset.qualityTier = String(q.profile.tier);
    } else if (prevCameraFx !== this.settings.cameraEffects && this.sceneBundle) {
      const qProfile = this.quality.getProfile();
      this.lensFlare?.setEnabled(
        qProfile.reflections &&
          this.visualMode === 'track' &&
          this.settings.cameraEffects === 'full',
      );
      if (this.settings.cameraEffects === 'reduced') {
        this.sceneBundle.setSpeedBlur(0);
      }
    }
    this.syncRacingLineVisibility();
    const player = this.sim?.getPlayer();
    if (player && prevCamera !== this.settings.cameraMode && this.sceneBundle && this.visualMode === 'track') {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.cameraCtrl.resetToRider(this.sceneBundle.camera, player, this.settings.cameraMode);
      }
      this.syncAllBikeRigs(new Map());
    }
    this.pushHud(true);
  }

  public playUiClick(): void {
    this.audio.unlock();
    this.audio.playUiClick();
  }

  public toggleCamera(): void {
    const nextMode: CameraMode = this.settings.cameraMode === 'chase' ? 'tank' : 'chase';
    this.updateSettings({ ...this.settings, cameraMode: nextMode });
    this.callbacks.onCameraToggle?.(nextMode);
  }

  public pauseRace(): void {
    if (this.screen !== 'playing') return;
    this.input.clearAll();
    this.screen = 'paused';
    this.audio.setPausedOrHidden(true);
    this.syncBodyState();
    this.pushHud(true);
  }

  public resumeRace(): void {
    if (this.screen !== 'paused' || this.portraitBlocked || this.contextLost) return;
    this.input.clearAll();
    this.screen = 'playing';
    this.lastFrameTime = performance.now();
    this.audio.setPausedOrHidden(document.hidden);
    this.syncBodyState();
    this.pushHud(true);
  }

  public setPortraitBlocked(blocked: boolean): void {
    this.portraitBlocked = blocked;
    if (blocked && this.screen === 'playing') this.pauseRace();
  }

  public setSettingsOpen(open: boolean): void {
    this.settingsBlocked = open;
  }

  public setTouchControl(control: keyof TouchControlState, active: boolean): void {
    this.input.setTouchControl(control, active);
  }

  private syncRacingLineVisibility(): void {
    if (!this.racingLineMesh) return;
    this.racingLineMesh.visible = shouldShowRacingLine(
      this.settings.assistProfile,
      this.settings.showRacingLineInStandard,
    );
  }

  private syncBodyState(): void {
    document.body.dataset.state =
      this.screen === 'results' ? 'gameover' : this.screen;
  }

  private syncAllBikeRigs(
    brakeByRiderId: Map<string, boolean>,
    dt = GAME_CONFIG.fixedDt,
    isAccelerating = false,
  ): void {
    if (!this.sim) return;
    const hidePlayerInTank =
      this.settings.cameraMode === 'tank' && (this.screen === 'playing' || this.screen === 'paused');
    const isNight = getEnvironmentPreset(this.currentEventId).mood === 'night_floodlit';
    const camPos = this.sceneBundle?.camera.position;
    for (const rider of this.sim.riders) {
      const rig = this.bikeRigs.get(rider.id);
      if (rig) {
        const dx = camPos ? camPos.x - rider.x : 0;
        const dz = camPos ? camPos.z - rider.z : 0;
        const cameraDistance = Math.hypot(dx, dz);
        syncBikeRig(rig, rider, {
          isBraking: brakeByRiderId.get(rider.id) ?? false,
          isAccelerating: rider.isPlayer && isAccelerating,
          isNight,
          cameraDistance,
          dt,
          hideRiderForTank: rider.isPlayer && hidePlayerInTank,
          forceHighDetail: rider.isPlayer,
        });
      }
    }
  }

  private rebuildBikeRigs(): void {
    if (!this.sceneBundle || !this.textures || !this.sim) return;
    this.bikeRigs.forEach((rig) => {
      this.sceneBundle?.scene.remove(rig.root);
      disposeObject3D(rig.root, this.sharedTextures);
    });
    this.bikeRigs.clear();
    const isNight = getEnvironmentPreset(this.currentEventId).mood === 'night_floodlit';
    for (const rider of this.sim.riders) {
      const rig = createBikeRig(rider, this.textures.contactShadow, this.bikeAssets ?? undefined);
      syncBikeRig(rig, rider, {
        isBraking: false,
        isNight,
        hideRiderForTank: false,
        forceHighDetail: rider.isPlayer,
        dt: 0.016,
      });
      this.sceneBundle.scene.add(rig.root);
      this.bikeRigs.set(rider.id, rig);
    }
    this.startLights?.setCountdownState(0, false);
  }

  private buildHudSnapshot(): HudSnapshot {
    const player = this.sim?.getPlayer();
    const s = this.sim;
    return {
      screen: this.screen,
      eventId: this.currentEventId,
      phase: s ? s.phase : 'countdown',
      countdownValue: s && s.phase === 'countdown' ? Math.max(1, Math.ceil(s.countdownTimer)) : 0,
      showGo: Boolean(s && s.phase === 'racing' && s.goBannerTimer > 0),
      checkeredActive: Boolean(s && s.phase === 'finished' && s.checkeredTimer > 0),
      position: player ? player.rank : GAME_CONFIG.totalRiders,
      totalRiders: GAME_CONFIG.totalRiders,
      lap: player && s ? Math.min(s.track.laps, player.lap) : 1,
      totalLaps: s ? s.track.laps : getSeasonEvent(this.currentEventId).laps,
      raceTime: s ? s.raceTime : 0,
      speedKmh: player ? Math.round(player.speed * 3.6) : 0,
      crashing: player ? player.crashing : false,
      crashFade: s ? s.crashFade : 0,
      recovering: player ? player.recovering : false,
      recoveryRemaining: player ? Math.max(0, player.recoveryTimer) : 0,
      recoveryReason: player ? player.recoveryReason : null,
      wrongWay: player ? player.wrongWay : false,
      offTrack: player ? player.offTrackWarning : false,
      brakeWarning: s ? s.brakeWarning : 'none',
      cameraMode: this.settings.cameraMode,
      noticeText: s ? s.noticeText : null,
      bestLapTime: player ? player.bestLapTime : null,
      lastLapTime: s ? s.lastLapTime : null,
      isLastLap: Boolean(player && s && player.lap === s.track.laps),
      slipstreaming: Boolean(player?.slipstreaming),
      slipstreamAmount: player?.slipstreamAmount ?? 0,
      introActive: this.introActive,
      introProgress: this.introActive
        ? 1 - Math.max(0, this.introTimer) / GAME_CONFIG.grandFinalIntroSeconds
        : 1,
      eventName: getSeasonEvent(this.currentEventId).name,
      fps: this.currentFps,
      results: s ? s.results : null,
    };
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushTime < GAME_CONFIG.hudUpdateIntervalMs) return;
    this.lastHudPushTime = now;
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  private readonly tick = (): void => {
    if (!this.running || !this.sceneBundle) return;
    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const clampedDt = Math.min(rawDt, GAME_CONFIG.maxFrameDt);

    this.fpsFrames++;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Adaptive quality scaling only during active track play on hardware GPUs
    if (this.screen === 'playing' && !this.introActive && !this.contextLost) {
      const q = this.quality.observeFrame(rawDt, this.sceneBundle.isSoftwareGl);
      if (q.changed) {
        this.sceneBundle.applyQuality(q.profile);
        this.fx?.setEnabled(q.profile.particles);
        this.tireMarks?.setEnabled(q.profile.particles);
        this.lensFlare?.setEnabled(
          q.profile.reflections && this.settings.cameraEffects === 'full',
        );
        if (!q.profile.postProcessing) this.sceneBundle.setSpeedBlur(0);
      }
    }

    if (this.visualMode === 'studio' && this.garageBike) {
      const spinSpeed = this.screen === 'garage' ? 0.55 : 0.22;
      this.studioAngle += clampedDt * spinSpeed;
      const dist = this.screen === 'garage' ? 4.4 : 4.9;
      const camX = Math.sin(this.studioAngle) * dist;
      const camZ = Math.cos(this.studioAngle) * dist;
      this.sceneBundle.camera.position.set(camX, this.screen === 'garage' ? 1.55 : 1.72, camZ);
      this.sceneBundle.camera.lookAt(this.screen === 'title' ? -0.9 : 0, 0.86, 0);
      this.sceneBundle.camera.fov = 46;
      this.sceneBundle.camera.updateProjectionMatrix();
    } else if (this.visualMode === 'track' && this.sim) {
      if (this.screen === 'playing') {
        if (this.introActive) {
          this.introTimer -= clampedDt;
          this.audio.updateEngine({
            active: false,
            speedRatio: 0,
            throttle: false,
            braking: false,
            leanRatio: 0,
            offTrack: false,
            onKerb: false,
            recovering: false,
            crashing: false,
          });
          if (this.introTimer <= 0) {
            this.skipIntro();
          } else {
            this.pushHud(false);
          }
        } else {
          const playerInput = this.input.getState();
          this.accumulator += clampedDt;
          while (this.accumulator >= GAME_CONFIG.fixedDt) {
            const outcome = this.sim.step(GAME_CONFIG.fixedDt, playerInput);
            this.lastPlayerOnKerb = outcome.playerOnKerb;
            for (const ev of outcome.audioEvents) {
              this.audio.playRaceEvent(ev);
            }
            this.startLights?.setCountdownState(outcome.countdownLit, outcome.showGoLights);
            if (outcome.impactShake > 0) this.cameraCtrl.addShake(outcome.impactShake);
            for (const sp of outcome.sparkEvents) {
              this.fx?.emitSparks(sp.x, 0.42, sp.z, sp.yaw, sp.count, sp.burstSpeed);
            }
            this.syncAllBikeRigs(outcome.brakeByRiderId, GAME_CONFIG.fixedDt, playerInput.throttle);
            if (outcome.finished && this.sim.results) {
              this.input.clearAll();
              this.screen = 'results';
              this.audio.setMood('menu');
              this.audio.updateEngine({
                active: false,
                speedRatio: 0,
                throttle: false,
                braking: false,
                leanRatio: 0,
                offTrack: false,
                onKerb: false,
                recovering: false,
                crashing: false,
              });
              if (this.currentEventId === 10 && this.sim.results.playerRank === 1) {
                this.audio.playChampionFanfare();
              }
              this.startLights?.setCountdownState(0, false);
              this.callbacks.onRaceFinished?.(this.currentEventId, this.sim.results);
              this.syncBodyState();
              this.pushHud(true);
              break;
            }
            this.accumulator -= GAME_CONFIG.fixedDt;
          }

          const p = this.sim.getPlayer();
          if (p && this.screen === 'playing') {
            const speedRatio = p.speed / GAME_CONFIG.bike.maxSpeed;
            this.audio.updateEngine({
              active: true,
              speedRatio,
              throttle: playerInput.throttle,
              braking: playerInput.brake,
              leanRatio: Math.abs(p.leanAngle) / GAME_CONFIG.bike.maxLeanAngle,
              offTrack: !p.onTrack,
              onKerb: this.lastPlayerOnKerb,
              recovering: p.recovering,
              crashing: p.crashing,
            });
            const isWet = Boolean(getSeasonEvent(this.currentEventId).theme.wetAsphalt);
            const activeMove = !p.recovering && !p.crashing;
            const leanAbs = Math.abs(p.leanAngle);
            if (activeMove) {
              if (!p.onTrack && speedRatio > 0.14) {
                this.fx?.emitDustGravel(p.x, p.z, p.yaw, Math.min(1, speedRatio * 1.4));
                this.tireMarks?.stampRear(p.x, p.z, p.yaw, true, speedRatio);
              } else {
                if (isWet && speedRatio > 0.25) {
                  this.fx?.emitWetFoam(p.x, p.z, p.yaw, speedRatio * 0.85);
                }
                if (playerInput.brake && speedRatio > 0.34) {
                  const bInt = Math.min(1, (speedRatio - 0.2) * 1.25);
                  this.fx?.emitBrakeSmoke(p.x, p.z, p.yaw, bInt);
                  this.tireMarks?.stampRear(p.x, p.z, p.yaw, false, bInt);
                } else if (leanAbs > 0.66 && speedRatio > 0.56) {
                  this.tireMarks?.stampRear(p.x, p.z, p.yaw, false, leanAbs);
                }
                this.sparkCooldown = Math.max(0, this.sparkCooldown - clampedDt);
                if (leanAbs > 0.71 && speedRatio > 0.55 && this.sparkCooldown <= 0) {
                  this.sparkCooldown = 0.055;
                  const rx = Math.cos(p.yaw);
                  const rz = -Math.sin(p.yaw);
                  const side = p.leanAngle > 0 ? 1 : -1;
                  this.fx?.emitSparks(p.x + rx * side * 0.42, 0.12, p.z + rz * side * 0.42, p.yaw, 2, 2.8);
                }
              }
            }
            const blurAmount = this.quality.getProfile().postProcessing
              ? computeRadialBlurAmount(speedRatio, p.slipstreamAmount ?? 0, this.settings.cameraEffects)
              : 0;
            this.sceneBundle.setSpeedBlur(blurAmount);
          }
          this.fx?.update(clampedDt);
          this.tireMarks?.update(clampedDt);
          this.pushHud(false);
        }
      }

      const player = this.sim.getPlayer();
      if (player) {
        if (this.screen === 'results') {
          this.cameraCtrl.updateTitleOrbit(this.sceneBundle.camera, player, clampedDt);
          this.sceneBundle.setSpeedBlur(0);
          this.lensFlare?.update(clampedDt, this.sceneBundle.camera, this.settings.cameraEffects);
        } else if (this.screen === 'playing') {
          if (this.introActive) {
            const progress = 1 - Math.max(0, this.introTimer) / GAME_CONFIG.grandFinalIntroSeconds;
            this.cameraCtrl.updateGridIntro(this.sceneBundle.camera, player, progress);
            this.sceneBundle.setSpeedBlur(0);
          } else {
            const playerInput = this.input.getState();
            this.cameraCtrl.updateRaceChase(
              this.sceneBundle.camera,
              player,
              clampedDt,
              this.settings.cameraMode,
              this.settings.cameraEffects,
              playerInput.brake,
            );
          }
          this.lensFlare?.update(clampedDt, this.sceneBundle.camera, this.settings.cameraEffects);
        }
        this.sceneBundle.updateSunFollow(player.x, player.z);
      }
    }

    if (!this.contextLost) {
      this.sceneBundle.updateAtmosphere(now * 0.001);
      this.sceneBundle.renderFrame();
      const info = this.sceneBundle.renderer.info.render;
      document.body.dataset.drawCalls = String(info.calls);
      document.body.dataset.triangles = String(info.triangles);
      document.body.dataset.qualityTier = String(this.quality.getTier());
      if (!this.readyReported) {
        this.readyReported = true;
        this.callbacks.onReady?.();
      }
    }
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
      } else this.timeoutId = window.setTimeout(this.tick, 80);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }
}
