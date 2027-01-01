import * as THREE from 'three';
import {
  computeSunDirection,
  getEnvironmentPreset,
  STUDIO_PRESET,
  type EnvironmentPreset,
} from '../../data/environments';
import type { TrackData } from '../core/types';
import { sampleTrackAtS } from '../track/spline';
import { NightFloodlightPool } from './nightLighting';
import { createPostProcessPipeline, type PostProcessPipeline } from './postProcessing';
import type { QualityProfile } from './qualityManager';
import { bakeEnvironmentTexture, createSkyDome } from './skyDome';

export function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export interface SceneBundle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  isSoftwareGl: boolean;
  updateSunFollow: (x: number, z: number) => void;
  updateAtmosphere: (elapsedSec: number) => void;
  applyTrackEnvironment: (eventId: number, track: TrackData) => void;
  applyQuality: (profile: QualityProfile) => void;
  setStudioLighting: () => void;
  setSpeedBlur: (amount: number) => void;
  getSunDirection: () => readonly [number, number, number];
  getActivePreset: () => EnvironmentPreset;
  renderFrame: () => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

// Reusable scratch vectors (zero allocation in render loop)
const _sunDir = new THREE.Vector3(0.45, 0.55, 0.7).normalize();
const _lightUpRef = new THREE.Vector3(0, 1, 0);
const _lightRight = new THREE.Vector3();
const _lightUp = new THREE.Vector3();
const _snapped = new THREE.Vector3();

function computeLightBasis(dirToSun: THREE.Vector3): void {
  const dotUp = Math.abs(dirToSun.dot(_lightUpRef));
  _lightRight.crossVectors(dotUp > 0.96 ? new THREE.Vector3(1, 0, 0) : _lightUpRef, dirToSun).normalize();
  _lightUp.crossVectors(dirToSun, _lightRight).normalize();
}

export function createSceneBundle(
  container: HTMLElement,
  _unusedLegacySkyTexture: THREE.Texture,
  onContextLost: () => void,
  onContextRestored: () => void,
): SceneBundle {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = STUDIO_PRESET.exposure;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('data-testid', 'race-canvas');

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STUDIO_PRESET.fog.color);
  scene.fog = new THREE.Fog(STUDIO_PRESET.fog.color, STUDIO_PRESET.fog.near, STUDIO_PRESET.fog.far);

  const skyDome = createSkyDome(STUDIO_PRESET);
  scene.add(skyDome.mesh);

  const hemi = new THREE.HemisphereLight(
    STUDIO_PRESET.lighting.hemiSkyColor,
    STUDIO_PRESET.lighting.hemiGroundColor,
    STUDIO_PRESET.lighting.hemiIntensity,
  );
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(
    STUDIO_PRESET.lighting.sunColor,
    STUDIO_PRESET.lighting.sunIntensity,
  );
  sunLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 260;
    const d = 44;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.normalBias = 0.022;
    sunLight.shadow.radius = 2.6;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle unshadowed opposite rim light for hero bike/rider separation at sunset & night
  const rimLight = new THREE.DirectionalLight(
    STUDIO_PRESET.lighting.rimColor,
    STUDIO_PRESET.lighting.rimIntensity,
  );
  rimLight.castShadow = false;
  scene.add(rimLight);
  scene.add(rimLight.target);

  const nightPools = new NightFloodlightPool(scene);
  const camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 1400);

  let activePreset: EnvironmentPreset = STUDIO_PRESET;
  let activeQuality: QualityProfile = {
    tier: 0,
    reflections: true,
    postProcessing: true,
    shadows: true,
    shadowMapSize: 2048,
    particles: true,
    drawDistanceScale: 1.0,
    pixelRatioScale: 1.0,
  };
  let isStudioMode = true;
  let envTarget: THREE.WebGLRenderTarget | null = null;
  let envCacheKey = '';
  let postPipeline: PostProcessPipeline | null = null;
  let activeSunDist = 110;
  let currentShadowFrustum = 44;
  let currentShadowMapSize = 2048;

  const rebuildEnvMap = (preset: EnvironmentPreset, sunDirTuple: readonly [number, number, number]): void => {
    const key = `${preset.id}_${sunDirTuple[0].toFixed(2)}_${sunDirTuple[1].toFixed(2)}_${sunDirTuple[2].toFixed(2)}`;
    if (key === envCacheKey && envTarget) return;
    const prev = envTarget;
    envTarget = bakeEnvironmentTexture(renderer, preset, sunDirTuple);
    envCacheKey = key;
    if (activeQuality.reflections) {
      scene.environment = envTarget.texture;
      scene.environmentIntensity = preset.lighting.envIntensity;
    }
    prev?.dispose();
  };

  const ensurePostPipeline = (): void => {
    const shouldUse = !isSoftwareGl && activeQuality.postProcessing;
    if (shouldUse && !postPipeline) {
      postPipeline = createPostProcessPipeline(
        renderer,
        scene,
        camera,
        activePreset,
        Math.max(1, container.clientWidth),
        Math.max(1, container.clientHeight),
      );
    } else if (!shouldUse && postPipeline) {
      postPipeline.dispose();
      postPipeline = null;
    }
    postPipeline?.applyPreset(activePreset);
  };

  const syncFogAndCameraFar = (): void => {
    const scale = isStudioMode ? 1.0 : activeQuality.drawDistanceScale;
    if (activePreset.fog.useExp2 && !isStudioMode) {
      const scaledDensity = activePreset.fog.density / Math.max(0.55, scale);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(activePreset.fog.color);
        scene.fog.density = scaledDensity;
      } else {
        scene.fog = new THREE.FogExp2(activePreset.fog.color, scaledDensity);
      }
    } else {
      const near = activePreset.fog.near * (0.65 + 0.35 * scale);
      const far = activePreset.fog.far * scale;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.set(activePreset.fog.color);
        scene.fog.near = near;
        scene.fog.far = far;
      } else {
        scene.fog = new THREE.Fog(activePreset.fog.color, near, far);
      }
    }
    const targetCamFar = isStudioMode ? 220 : Math.max(480, 1400 * scale);
    if (Math.abs(camera.far - targetCamFar) > 1) {
      camera.far = targetCamFar;
      camera.updateProjectionMatrix();
    }
  };

  const applyPresetCommon = (preset: EnvironmentPreset, sunDirTuple: readonly [number, number, number]): void => {
    activePreset = preset;
    _sunDir.set(sunDirTuple[0], sunDirTuple[1], sunDirTuple[2]).normalize();
    computeLightBasis(_sunDir);

    renderer.toneMapping =
      preset.toneMapping === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = preset.exposure;

    skyDome.applyPreset(preset, sunDirTuple);
    scene.background = new THREE.Color(preset.fog.color);
    syncFogAndCameraFar();

    hemi.color.set(preset.lighting.hemiSkyColor);
    hemi.groundColor.set(preset.lighting.hemiGroundColor);
    hemi.intensity = preset.lighting.hemiIntensity;

    sunLight.color.set(preset.lighting.sunColor);
    sunLight.intensity = preset.lighting.sunIntensity;
    if (!isSoftwareGl) {
      currentShadowFrustum = preset.shadow.frustumHalfSize;
      sunLight.shadow.camera.left = -currentShadowFrustum;
      sunLight.shadow.camera.right = currentShadowFrustum;
      sunLight.shadow.camera.top = currentShadowFrustum;
      sunLight.shadow.camera.bottom = -currentShadowFrustum;
      sunLight.shadow.bias = preset.shadow.bias;
      sunLight.shadow.normalBias = preset.shadow.normalBias;
      sunLight.shadow.radius = preset.shadow.radius;
      sunLight.shadow.camera.updateProjectionMatrix();
    }

    rimLight.color.set(preset.lighting.rimColor);
    rimLight.intensity = preset.lighting.rimIntensity;

    rebuildEnvMap(preset, sunDirTuple);
    scene.environmentIntensity = preset.lighting.envIntensity;
    postPipeline?.applyPreset(preset);
  };

  const applyQuality = (profile: QualityProfile): void => {
    activeQuality = profile;
    scene.environment = profile.reflections && envTarget ? envTarget.texture : null;
    scene.environmentIntensity = activePreset.lighting.envIntensity;

    const allowShadows = !isSoftwareGl && profile.shadows;
    renderer.shadowMap.enabled = allowShadows;
    sunLight.castShadow = allowShadows;
    if (allowShadows && profile.shadowMapSize > 0 && profile.shadowMapSize !== currentShadowMapSize) {
      currentShadowMapSize = profile.shadowMapSize;
      sunLight.shadow.mapSize.set(currentShadowMapSize, currentShadowMapSize);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    }

    syncFogAndCameraFar();
    const baseDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const targetDpr = Math.max(0.75, baseDpr * profile.pixelRatioScale);
    if (Math.abs(renderer.getPixelRatio() - targetDpr) > 0.02) {
      renderer.setPixelRatio(targetDpr);
      renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
    }
    ensurePostPipeline();
    postPipeline?.resize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight),
      renderer.getPixelRatio(),
    );
  };

  const applyTrackEnvironment = (eventId: number, track: TrackData): void => {
    isStudioMode = false;
    skyDome.mesh.visible = true;
    const preset = getEnvironmentPreset(eventId);
    const s0 = sampleTrackAtS(track, 0);
    const sunDirTuple = computeSunDirection(preset, s0.tx, s0.tz);
    activeSunDist = 115;
    applyPresetCommon(preset, sunDirTuple);
    nightPools.configure(track, preset);
    const startP = s0;
    updateSunFollow(startP.x, startP.z);
    nightPools.updateAround(startP.x, startP.z);
    ensurePostPipeline();
  };

  const setStudioLighting = (): void => {
    isStudioMode = true;
    skyDome.mesh.visible = false;
    nightPools.configure(null, STUDIO_PRESET);
    activeSunDist = 14;
    const studioDir: [number, number, number] = [0.46, 0.72, 0.52];
    applyPresetCommon(STUDIO_PRESET, studioDir);
    sunLight.position.set(studioDir[0] * 14, studioDir[1] * 14, studioDir[2] * 14);
    sunLight.target.position.set(0, 0.6, 0);
    sunLight.target.updateMatrixWorld();
    rimLight.position.set(-8, 5, -9);
    rimLight.target.position.set(0, 0.7, 0);
    rimLight.target.updateMatrixWorld();
    ensurePostPipeline();
  };

  // Light-space texel snapping stops directional shadow edges from shimmering when the bike moves
  const updateSunFollow = (x: number, z: number): void => {
    let tx = x;
    let ty = 0;
    let tz = z;
    if (!isSoftwareGl && activeQuality.shadows && currentShadowMapSize > 0) {
      const worldUnitsPerTexel = (currentShadowFrustum * 2) / currentShadowMapSize;
      _snapped.set(x, 0, z);
      const u = Math.round(_snapped.dot(_lightRight) / worldUnitsPerTexel) * worldUnitsPerTexel;
      const v = Math.round(_snapped.dot(_lightUp) / worldUnitsPerTexel) * worldUnitsPerTexel;
      const w = _snapped.dot(_sunDir);
      tx = _lightRight.x * u + _lightUp.x * v + _sunDir.x * w;
      ty = _lightRight.y * u + _lightUp.y * v + _sunDir.y * w;
      tz = _lightRight.z * u + _lightUp.z * v + _sunDir.z * w;
    }
    sunLight.target.position.set(tx, ty, tz);
    sunLight.position.set(
      tx + _sunDir.x * activeSunDist,
      ty + _sunDir.y * activeSunDist,
      tz + _sunDir.z * activeSunDist,
    );
    sunLight.target.updateMatrixWorld();

    // Rim light sits opposite the sun azimuth relative to the player
    rimLight.target.position.set(x, 0.8, z);
    rimLight.position.set(x - _sunDir.x * 45, 22, z - _sunDir.z * 45);
    rimLight.target.updateMatrixWorld();

    // Keep sky dome centered on camera so horizon never tilts with circuit distance
    skyDome.mesh.position.set(x, 0, z);
    nightPools.updateAround(x, z);
  };

  const handleLost = (e: Event): void => {
    e.preventDefault();
    onContextLost();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const resize = (w: number, h: number): void => {
    const safeW = Math.max(1, w);
    const safeH = Math.max(1, h);
    camera.aspect = safeW / safeH;
    camera.updateProjectionMatrix();
    renderer.setSize(safeW, safeH, false);
    postPipeline?.resize(safeW, safeH, renderer.getPixelRatio());
  };

  const renderFrame = (): void => {
    if (postPipeline && !isSoftwareGl && activeQuality.postProcessing) {
      postPipeline.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  const dispose = (): void => {
    renderer.domElement.removeEventListener('webglcontextlost', handleLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
    postPipeline?.dispose();
    postPipeline = null;
    nightPools.dispose(scene);
    skyDome.dispose();
    envTarget?.dispose();
    envTarget = null;
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    scene,
    camera,
    renderer,
    sunLight,
    isSoftwareGl,
    updateSunFollow,
    updateAtmosphere: (elapsedSec: number) => skyDome.updateTime(elapsedSec),
    applyTrackEnvironment,
    applyQuality,
    setStudioLighting,
    setSpeedBlur: (amount: number) => postPipeline?.setSpeedBlur(amount),
    getSunDirection: () => [_sunDir.x, _sunDir.y, _sunDir.z],
    getActivePreset: () => activePreset,
    renderFrame,
    resize,
    dispose,
  };
}
