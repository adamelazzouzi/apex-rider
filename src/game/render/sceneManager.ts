import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { TrackTheme } from '../../data/seasonTypes';
import type { QualityProfile } from './qualityManager';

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
  applyTrackTheme: (theme: TrackTheme) => void;
  applyQuality: (profile: QualityProfile) => void;
  setStudioLighting: () => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

export function createSceneBundle(
  container: HTMLElement,
  skyTexture: THREE.Texture,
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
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
  scene.background = new THREE.Color(0xc2d2dc);
  scene.fog = new THREE.Fog(0xc6d5de, 180, 680);

  // Studio environment reflections (PBR metallic parts never render black)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Soft sky gradient dome
  const skyGeo = new THREE.SphereGeometry(900, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTexture,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Warm key sun + cool sky/ground hemisphere contrast
  const hemi = new THREE.HemisphereLight(0xaad0ee, 0x6b6f5c, 0.92);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
  sunLight.position.set(120, 140, 90);
  sunLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 280;
    const d = 52;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 1200);

  const handleLost = (e: Event): void => {
    e.preventDefault();
    onContextLost();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const skyMesh = scene.children.find(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.SphereGeometry,
  ) as THREE.Mesh | undefined;

  const paintSkyGradient = (top: string, mid: string, horizon: string): void => {
    const img = skyTexture.image as HTMLCanvasElement | undefined;
    if (!img || typeof img.getContext !== 'function') return;
    const ctx = img.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 0, img.height);
    grad.addColorStop(0.0, top);
    grad.addColorStop(0.45, mid);
    grad.addColorStop(0.76, horizon);
    grad.addColorStop(1.0, horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, img.width, img.height);
    skyTexture.needsUpdate = true;
  };

  let baseFogNear = 180;
  let baseFogFar = 680;
  let activeQuality: QualityProfile = {
    tier: 0,
    reflections: true,
    shadows: true,
    particles: true,
    drawDistanceScale: 1.0,
    pixelRatioScale: 1.0,
  };
  let isStudioMode = true;

  const syncFogAndCameraFar = (): void => {
    const scale = isStudioMode ? 1.0 : activeQuality.drawDistanceScale;
    const near = baseFogNear * (0.65 + 0.35 * scale);
    const far = baseFogFar * scale;
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = near;
      scene.fog.far = far;
    }
    const targetCamFar = isStudioMode ? 220 : Math.max(460, 1200 * scale);
    if (Math.abs(camera.far - targetCamFar) > 1) {
      camera.far = targetCamFar;
      camera.updateProjectionMatrix();
    }
  };

  const applyQuality = (profile: QualityProfile): void => {
    activeQuality = profile;
    // 1. Reflections
    scene.environment = profile.reflections ? envTex : null;
    // 2. Shadows (never enable on software WebGL)
    const allowShadows = !isSoftwareGl && profile.shadows;
    renderer.shadowMap.enabled = allowShadows;
    sunLight.castShadow = allowShadows;
    // 3. Draw distance
    syncFogAndCameraFar();
    // 4. Resolution scaling
    const baseDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const targetDpr = Math.max(0.75, baseDpr * profile.pixelRatioScale);
    if (Math.abs(renderer.getPixelRatio() - targetDpr) > 0.02) {
      renderer.setPixelRatio(targetDpr);
      renderer.setSize(
        Math.max(1, container.clientWidth),
        Math.max(1, container.clientHeight),
        false,
      );
    }
  };

  const applyTrackTheme = (theme: TrackTheme): void => {
    isStudioMode = false;
    if (skyMesh) skyMesh.visible = true;
    paintSkyGradient(theme.skyTop, theme.skyMid, theme.skyHorizon);
    scene.background = new THREE.Color(theme.fogColor);
    baseFogNear = theme.isDuskOrNight ? 130 : 180;
    baseFogFar = theme.isDuskOrNight ? 520 : 680;
    scene.fog = new THREE.Fog(theme.fogColor, baseFogNear, baseFogFar);
    syncFogAndCameraFar();
    hemi.color.set(theme.ambientSky);
    hemi.groundColor.set(theme.ambientGround);
    hemi.intensity = theme.isDuskOrNight ? 0.72 : 0.92;
    sunLight.color.set(theme.sunColor);
    sunLight.intensity = theme.sunIntensity;
    renderer.toneMappingExposure = theme.isDuskOrNight ? 1.18 : 1.08;
  };

  const setStudioLighting = (): void => {
    isStudioMode = true;
    if (skyMesh) skyMesh.visible = false;
    scene.background = new THREE.Color(0x141920);
    baseFogNear = 14;
    baseFogFar = 34;
    scene.fog = new THREE.Fog(0x141920, 14, 34);
    syncFogAndCameraFar();
    hemi.color.set(0xdbe8f5);
    hemi.groundColor.set(0x283038);
    hemi.intensity = 1.05;
    sunLight.color.set(0xfff3e4);
    sunLight.intensity = 2.0;
    sunLight.position.set(6, 11, 8);
    sunLight.target.position.set(0, 0.6, 0);
    sunLight.target.updateMatrixWorld();
    renderer.toneMappingExposure = 1.12;
  };

  const updateSunFollow = (x: number, z: number): void => {
    sunLight.position.set(x + 75, 110, z + 65);
    sunLight.target.position.set(x, 0, z);
    sunLight.target.updateMatrixWorld();
  };

  const resize = (w: number, h: number): void => {
    const safeW = Math.max(1, w);
    const safeH = Math.max(1, h);
    camera.aspect = safeW / safeH;
    camera.updateProjectionMatrix();
    renderer.setSize(safeW, safeH, false);
  };

  const dispose = (): void => {
    renderer.domElement.removeEventListener('webglcontextlost', handleLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
    envTex.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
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
    applyTrackTheme,
    applyQuality,
    setStudioLighting,
    resize,
    dispose,
  };
}
