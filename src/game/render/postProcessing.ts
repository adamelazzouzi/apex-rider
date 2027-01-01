import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { EnvironmentPreset } from '../../data/environments';

import { GAME_CONFIG } from '../core/config';
import type { CameraEffectsMode } from '../core/types';

/**
 * Pure radial speed-blur intensity curve.
 * Stays 0 below blurStartSpeedRatio, scales smoothly up to maxSpeedBlur (plus subtle slipstream push),
 * and stays strictly 0 in reduced camera-effects mode.
 */
export function computeRadialBlurAmount(
  speedRatio: number,
  slipstreamAmount: number,
  cameraEffects: CameraEffectsMode,
): number {
  if (cameraEffects === 'reduced') return 0;
  const start = GAME_CONFIG.camera.blurStartSpeedRatio;
  const maxBlur = GAME_CONFIG.camera.maxSpeedBlur;
  const clamped = Math.max(0, Math.min(1.15, speedRatio));
  if (clamped <= start) return 0;
  const t = Math.min(1, (clamped - start) / (1 - start));
  const eased = t * t * (3 - 2 * t);
  const slipBoost = Math.max(0, Math.min(1, slipstreamAmount)) * 0.22;
  return Math.min(maxBlur * 1.15, eased * maxBlur * (1 + slipBoost));
}

/**
 * Single combined radial speed blur + vignette + color balance + saturation + contrast pass
 * to keep GPU frame cost minimal (one fullscreen draw instead of separate passes).
 */
const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uSpeedBlur: { value: 0.0 },
    uVignetteStrength: { value: 0.24 },
    uVignetteSoftness: { value: 0.72 },
    uSaturation: { value: 1.06 },
    uContrast: { value: 1.06 },
    uTintShadows: { value: new THREE.Vector3(0.97, 0.99, 1.03) },
    uTintHighlights: { value: new THREE.Vector3(1.03, 1.01, 0.98) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uSpeedBlur;
    uniform float uVignetteStrength;
    uniform float uVignetteSoftness;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uTintShadows;
    uniform vec3 uTintHighlights;
    varying vec2 vUv;

    void main() {
      vec3 col;
      float alpha;

      // Progressive peripheral radial zoom blur preserving razor-sharp bike & track vanishing point
      vec2 focusCenter = vec2(0.5, 0.47);
      vec2 toEdge = vUv - focusCenter;
      vec2 safeEllipse = toEdge * vec2(0.95, 1.18);
      float radialDist = length(safeEllipse);
      float edgeMask = smoothstep(0.28, 0.68, radialDist);
      float blurAmt = uSpeedBlur * edgeMask;

      if (blurAmt > 0.002) {
        vec2 stepUv = toEdge * blurAmt * 0.085;
        vec4 c0 = texture2D(tDiffuse, vUv);
        vec3 acc = c0.rgb * 0.30;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 0.45, 0.0, 1.0)).rgb * 0.22;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 0.95, 0.0, 1.0)).rgb * 0.17;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 1.45, 0.0, 1.0)).rgb * 0.13;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 2.00, 0.0, 1.0)).rgb * 0.10;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 2.55, 0.0, 1.0)).rgb * 0.08;
        col = max(acc, vec3(0.0));
        alpha = c0.a;
      } else {
        vec4 texel = texture2D(tDiffuse, vUv);
        col = max(texel.rgb, vec3(0.0));
        alpha = texel.a;
      }

      // Gentle luminance-weighted shadow/highlight color grading in linear HDR
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float hiW = smoothstep(0.18, 0.95, luma);
      vec3 grade = mix(uTintShadows, uTintHighlights, hiW);
      col *= grade;

      // Subtle saturation & S-curve contrast around mid-grey
      float gLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(gLuma), col, uSaturation);
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);

      // Soft cinematic lens vignette
      vec2 centered = (vUv - 0.5) * vec2(1.08, 1.0);
      float dist = length(centered);
      float vig = smoothstep(0.86, 0.86 - uVignetteSoftness * 0.65, dist);
      col *= mix(1.0 - uVignetteStrength, 1.0, vig);

      gl_FragColor = vec4(col, alpha);
    }
  `,
};

export interface PostProcessPipeline {
  render: () => void;
  applyPreset: (preset: EnvironmentPreset) => void;
  setSpeedBlur: (amount: number) => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  dispose: () => void;
}

export function createPostProcessPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  initialPreset: EnvironmentPreset,
  width: number,
  height: number,
): PostProcessPipeline {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const pr = renderer.getPixelRatio();
  const isWebGL2 = renderer.capabilities.isWebGL2;

  const target = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(safeW * pr)),
    Math.max(1, Math.floor(safeH * pr)),
    {
      type: THREE.HalfFloatType,
      samples: isWebGL2 ? 4 : 0,
    },
  );

  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(pr);
  composer.setSize(safeW, safeH);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Half-resolution HDR bloom: only emissive lights & intense specular glints glow
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(safeW * 0.5)), Math.max(1, Math.floor(safeH * 0.5))),
    initialPreset.post.bloomStrength,
    initialPreset.post.bloomRadius,
    initialPreset.post.bloomThreshold,
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(CinemaGradeShader);
  composer.addPass(gradePass);

  // OutputPass applies renderer.toneMapping (AgX / ACES) + exposure + linear-to-sRGB
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const applyPreset = (preset: EnvironmentPreset): void => {
    bloomPass.strength = preset.post.bloomStrength;
    bloomPass.radius = preset.post.bloomRadius;
    bloomPass.threshold = preset.post.bloomThreshold;

    const u = gradePass.uniforms;
    u.uVignetteStrength.value = preset.post.vignetteStrength;
    u.uVignetteSoftness.value = preset.post.vignetteSoftness;
    u.uSaturation.value = preset.post.saturation;
    u.uContrast.value = preset.post.contrast;
    u.uTintShadows.value.set(...preset.post.tintShadows);
    u.uTintHighlights.value.set(...preset.post.tintHighlights);
  };

  applyPreset(initialPreset);

  return {
    render: () => {
      composer.render();
    },
    applyPreset,
    setSpeedBlur: (amount: number) => {
      gradePass.uniforms.uSpeedBlur.value = Math.max(0, Math.min(0.45, amount));
    },
    resize: (w: number, h: number, pixelRatio: number) => {
      const rw = Math.max(1, w);
      const rh = Math.max(1, h);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(rw, rh);
      bloomPass.resolution.set(Math.max(1, Math.floor(rw * 0.5)), Math.max(1, Math.floor(rh * 0.5)));
    },
    dispose: () => {
      bloomPass.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
