import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { EnvironmentPreset } from '../../data/environments';

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = position;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vWorldDir;

  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSunHaloColor;
  uniform float uSunDiscSize;
  uniform float uSunGlowStrength;
  uniform float uCloudCoverage;
  uniform float uCloudDensity;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShadowColor;
  uniform float uCloudHeight;
  uniform float uStarIntensity;
  uniform float uTime;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // 1. Atmospheric gradient tuned for race camera FOV (horizon y=0 .. top edge y≈0.35)
    vec3 skyCol;
    if (y >= 0.0) {
      float tLow = smoothstep(0.0, 0.16, y);
      float tHigh = smoothstep(0.09, 0.42, y);
      skyCol = mix(uHorizon, uMid, tLow);
      skyCol = mix(skyCol, uZenith, tHigh);
    } else {
      float tDown = smoothstep(0.0, -0.22, y);
      skyCol = mix(uHorizon, uGround, tDown);
    }

    // 2. Solar / lunar disc + warm horizon Mie halo
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float horizonBoost = 1.0 - smoothstep(-0.02, 0.34, y);
    float broadHalo = pow(sunDot, 7.0) * (0.20 + 0.28 * horizonBoost);
    float tightHalo = pow(sunDot, 72.0) * 0.85;
    float disc = smoothstep(cos(uSunDiscSize * 1.18), cos(uSunDiscSize * 0.45), sunDot);
    float aboveH = smoothstep(-0.03, 0.04, y);
    skyCol += uSunHaloColor * (broadHalo + tightHalo) * uSunGlowStrength * aboveH;
    skyCol += uSunColor * disc * (2.4 * uSunGlowStrength + 0.55) * aboveH;

    // 3. Night stars (soft sparse pinpoints fading cleanly near horizon glow)
    if (uStarIntensity > 0.01 && y > 0.04) {
      vec2 starUv = dir.xz / (y + 0.28) * 38.0;
      vec2 cell = floor(starUv);
      vec2 fracUv = fract(starUv) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.972) {
        vec2 jitter = vec2(hash21(cell + 7.1), hash21(cell + 13.7)) - 0.5;
        float d = length(fracUv - jitter * 0.42);
        float twinkle = 0.82 + 0.18 * sin(uTime * 1.2 + rnd * 90.0);
        float star = smoothstep(0.10, 0.02, d) * twinkle;
        float horizonFade = smoothstep(0.05, 0.26, y);
        skyCol += vec3(0.84, 0.91, 1.0) * star * uStarIntensity * horizonFade * 0.92;
      }
    }

    // 4. Layered procedural clouds with backlit silver-lining toward sun
    if (uCloudCoverage > 0.01 && y > 0.015) {
      vec2 cloudUv = dir.xz / (y + uCloudHeight);
      vec2 drift = vec2(uTime * 0.008, uTime * 0.003);
      float n1 = fbm(cloudUv * 1.35 + drift);
      float n2 = fbm(cloudUv * 2.6 - drift * 0.6 + 5.2);
      float cloudShape = n1 * 0.7 + n2 * 0.3;
      float thresh = 1.0 - uCloudCoverage;
      float alpha = smoothstep(thresh - 0.14, thresh + 0.26, cloudShape);
      float edgeFade = smoothstep(0.015, 0.18, y);
      alpha *= edgeFade * uCloudDensity;

      // Subtle directional self-shadow sample offset toward sun
      vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001)) * 0.09;
      float nSun = fbm((cloudUv + sunStep) * 1.35 + drift);
      float lightFactor = smoothstep(0.28, 0.78, 1.0 - (nSun - cloudShape) * 2.8);
      vec3 cCol = mix(uCloudShadowColor, uCloudColor, lightFactor);
      // Warm rim / silver lining around clouds near the sun
      float silver = pow(sunDot, 7.0) * (1.0 - alpha * 0.55) * uSunGlowStrength;
      cCol += uSunHaloColor * silver * 0.85;

      skyCol = mix(skyCol, cCol, clamp(alpha, 0.0, 0.92));
    }

    // Slight aerial horizon blend so distant fog meets sky seamlessly
    float seam = smoothstep(0.14, 0.0, abs(y));
    skyCol = mix(skyCol, mix(uHorizon, uSunHaloColor, pow(sunDot, 4.0) * uSunGlowStrength * 0.45), seam * 0.22);

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  applyPreset: (preset: EnvironmentPreset, sunDir: readonly [number, number, number]) => void;
  updateTime: (elapsedSec: number) => void;
  dispose: () => void;
}

function makeSkyMaterial(preset: EnvironmentPreset, sunDir: readonly [number, number, number]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    uniforms: {
      uZenith: { value: new THREE.Color(preset.sky.zenith) },
      uMid: { value: new THREE.Color(preset.sky.mid) },
      uHorizon: { value: new THREE.Color(preset.sky.horizon) },
      uGround: { value: new THREE.Color(preset.sky.ground) },
      uSunDir: { value: new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize() },
      uSunColor: { value: new THREE.Color(preset.sky.sunColor) },
      uSunHaloColor: { value: new THREE.Color(preset.sky.sunHaloColor) },
      uSunDiscSize: { value: preset.sky.sunDiscSize },
      uSunGlowStrength: { value: preset.sky.sunGlowStrength },
      uCloudCoverage: { value: preset.sky.cloudCoverage },
      uCloudDensity: { value: preset.sky.cloudDensity },
      uCloudColor: { value: new THREE.Color(preset.sky.cloudColor) },
      uCloudShadowColor: { value: new THREE.Color(preset.sky.cloudShadowColor) },
      uCloudHeight: { value: preset.sky.cloudHeight },
      uStarIntensity: { value: preset.sky.starIntensity },
      uTime: { value: 0 },
    },
  });
}

export function createSkyDome(preset: EnvironmentPreset): SkyDomeRig {
  const geo = new THREE.SphereGeometry(960, 40, 24);
  const material = makeSkyMaterial(preset, [0.4, 0.5, 0.7]);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'proceduralSkyDome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  const applyPreset = (next: EnvironmentPreset, sunDir: readonly [number, number, number]): void => {
    const u = material.uniforms;
    u.uZenith.value.set(next.sky.zenith);
    u.uMid.value.set(next.sky.mid);
    u.uHorizon.value.set(next.sky.horizon);
    u.uGround.value.set(next.sky.ground);
    u.uSunDir.value.set(sunDir[0], sunDir[1], sunDir[2]).normalize();
    u.uSunColor.value.set(next.sky.sunColor);
    u.uSunHaloColor.value.set(next.sky.sunHaloColor);
    u.uSunDiscSize.value = next.sky.sunDiscSize;
    u.uSunGlowStrength.value = next.sky.sunGlowStrength;
    u.uCloudCoverage.value = next.sky.cloudCoverage;
    u.uCloudDensity.value = next.sky.cloudDensity;
    u.uCloudColor.value.set(next.sky.cloudColor);
    u.uCloudShadowColor.value.set(next.sky.cloudShadowColor);
    u.uCloudHeight.value = next.sky.cloudHeight;
    u.uStarIntensity.value = next.sky.starIntensity;
  };

  return {
    mesh,
    material,
    applyPreset,
    updateTime: (elapsedSec: number) => {
      material.uniforms.uTime.value = elapsedSec;
    },
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * Generates an HDR PMREM environment map directly from the active sky dome (or studio room)
 * so fairings, chrome forks, windscreens, and wet asphalt reflect the exact sky mood.
 */
export function bakeEnvironmentTexture(
  renderer: THREE.WebGLRenderer,
  preset: EnvironmentPreset,
  sunDir: readonly [number, number, number],
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  let target: THREE.WebGLRenderTarget;
  if (preset.mood === 'studio') {
    const room = new RoomEnvironment();
    target = pmrem.fromScene(room, 0.04);
    room.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  } else {
    const envScene = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(50, 24, 14);
    const domeMat = makeSkyMaterial(preset, sunDir);
    // Avoid blinding white hotspots inside diffuse IBL while keeping glossy highlights crisp
    domeMat.uniforms.uCloudDensity.value *= 0.7;
    domeMat.toneMapped = false;
    const dome = new THREE.Mesh(domeGeo, domeMat);
    envScene.add(dome);

    const disposables: Array<{ dispose: () => void }> = [domeGeo, domeMat];

    if (preset.mood === 'night_floodlit') {
      // Soft overhead stadium light panels so night bikes & wet curbs catch crisp reflections
      const stripGeo = new THREE.PlaneGeometry(14, 3.2);
      const stripMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xcce2ff).multiplyScalar(2.2),
        side: THREE.DoubleSide,
      });
      disposables.push(stripGeo, stripMat);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const card = new THREE.Mesh(stripGeo, stripMat);
        card.position.set(Math.cos(ang) * 26, 18, Math.sin(ang) * 26);
        card.lookAt(0, 0, 0);
        envScene.add(card);
      }
    } else {
      // Bright sun softbox disc aligned with key light for crisp clearcoat streaks
      const sunCardGeo = new THREE.CircleGeometry(preset.mood === 'overcast_wet' ? 14 : 6.5, 16);
      const sunMult = preset.mood === 'overcast_wet' ? 1.5 : preset.mood === 'golden_sunset' ? 4.2 : 3.2;
      const sunCardMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(preset.sky.sunColor).multiplyScalar(sunMult),
        side: THREE.DoubleSide,
      });
      const sunCard = new THREE.Mesh(sunCardGeo, sunCardMat);
      sunCard.position.set(sunDir[0] * 38, sunDir[1] * 38, sunDir[2] * 38);
      sunCard.lookAt(0, 0, 0);
      envScene.add(sunCard);
      disposables.push(sunCardGeo, sunCardMat);
    }

    target = pmrem.fromScene(envScene, preset.mood === 'overcast_wet' ? 0.06 : 0.025);
    disposables.forEach((d) => d.dispose());
  }

  pmrem.dispose();
  return target;
}
