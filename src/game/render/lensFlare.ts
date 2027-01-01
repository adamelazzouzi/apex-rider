import * as THREE from 'three';
import type { EnvironmentPreset } from '../../data/environments';
import type { CameraEffectsMode, TrackData } from '../core/types';

interface GhostSpec {
  offset: number; // position along light->center axis (1.0 = light source, -1.0 = mirrored)
  scale: number;
  baseAlpha: number;
  tint: number;
}

const GHOST_SPECS: readonly GhostSpec[] = [
  { offset: 1.0, scale: 0.44, baseAlpha: 0.48, tint: 0xfff5e0 },
  { offset: 0.42, scale: 0.16, baseAlpha: 0.18, tint: 0xffd2a0 },
  { offset: -0.25, scale: 0.11, baseAlpha: 0.14, tint: 0x9fd4ff },
  { offset: -0.68, scale: 0.22, baseAlpha: 0.12, tint: 0xffbe88 },
];

function makeFlareTexture(isStreak: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = isStreak ? 256 : 128;
  c.height = isStreak ? 64 : 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    if (isStreak) {
      const g = ctx.createRadialGradient(128, 32, 2, 128, 32, 124);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.28, 'rgba(220,238,255,0.34)');
      g.addColorStop(1, 'rgba(180,220,255,0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(128, 32);
      ctx.scale(1, 0.24);
      ctx.beginPath();
      ctx.arc(0, 0, 124, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.18, 'rgba(255,244,218,0.62)');
      g.addColorStop(0.55, 'rgba(255,224,175,0.16)');
      g.addColorStop(1, 'rgba(255,210,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Discreet occluded lens flare stack for sun (day/sunset) and nearest ahead floodlight (Event 8).
 * Performs throttled raycast occlusion checks against track geometry so hills, buildings, and
 * gantries cleanly block the glare. Zero extra real lights.
 */
export class LensFlareController {
  public readonly group = new THREE.Group();
  private readonly sprites: THREE.Sprite[] = [];
  private readonly materials: THREE.SpriteMaterial[] = [];
  private readonly streakSprite: THREE.Sprite;
  private readonly streakMat: THREE.SpriteMaterial;
  private readonly glowTex: THREE.CanvasTexture | null;
  private readonly streakTex: THREE.CanvasTexture | null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly lightWorldPos = new THREE.Vector3();
  private readonly camForward = new THREE.Vector3();
  private readonly toLight = new THREE.Vector3();
  private readonly ndcPos = new THREE.Vector3();
  private readonly ghostNdc = new THREE.Vector3();
  private readonly floodLights: THREE.Vector3[] = [];
  private readonly occluders: THREE.Object3D[] = [];

  private sunDir = new THREE.Vector3(0.4, 0.3, -0.8).normalize();
  private activeMood: EnvironmentPreset['mood'] = 'studio';
  private baseColor = new THREE.Color(0xfff0d4);
  private currentAlpha = 0;
  private targetAlpha = 0;
  private occluded = false;
  private checkAccum = 0;
  private enabled = true;

  constructor() {
    this.group.name = 'lensFlareOverlay';
    this.group.visible = false;
    this.glowTex = makeFlareTexture(false);
    this.streakTex = makeFlareTexture(true);

    for (const spec of GHOST_SPECS) {
      const mat = new THREE.SpriteMaterial({
        ...(this.glowTex ? { map: this.glowTex } : {}),
        color: spec.tint,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 999;
      sp.frustumCulled = false;
      this.materials.push(mat);
      this.sprites.push(sp);
      this.group.add(sp);
    }

    this.streakMat = new THREE.SpriteMaterial({
      ...(this.streakTex ? { map: this.streakTex } : {}),
      color: 0xdceeff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.streakSprite = new THREE.Sprite(this.streakMat);
    this.streakSprite.renderOrder = 999;
    this.streakSprite.frustumCulled = false;
    this.group.add(this.streakSprite);
  }

  public configure(
    preset: EnvironmentPreset,
    sunDirTuple: readonly [number, number, number],
    track: TrackData | null,
    occluderRoot?: THREE.Object3D | null,
  ): void {
    this.activeMood = preset.mood;
    this.sunDir.set(sunDirTuple[0], sunDirTuple[1], sunDirTuple[2]).normalize();
    this.baseColor.set(preset.mood === 'night_floodlit' ? 0xddeeff : preset.sky.sunColor);
    this.floodLights.length = 0;
    this.occluders.length = 0;
    this.currentAlpha = 0;
    this.targetAlpha = 0;
    this.occluded = false;
    this.checkAccum = 0.08;

    if (occluderRoot) {
      occluderRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !(obj instanceof THREE.Sprite)) {
          const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (mat && !mat.transparent) {
            this.occluders.push(obj);
          }
        }
      });
    }

    if (track && preset.mood === 'night_floodlit') {
      const out = track.halfWidth + track.runoffWidth + 5.0;
      for (let i = 0; i < track.samples.length; i += 22) {
        const s = track.samples[i];
        const side = (i / 22) % 2 === 0 ? 1 : -1;
        this.floodLights.push(new THREE.Vector3(s.x + s.nx * side * out, 14.5, s.z + s.nz * side * out));
      }
    }
    this.group.visible = false;
  }

  public clearOccluders(): void {
    this.occluders.length = 0;
    this.floodLights.length = 0;
    this.currentAlpha = 0;
    this.targetAlpha = 0;
    this.occluded = false;
    this.group.visible = false;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.currentAlpha = 0;
      this.targetAlpha = 0;
      this.group.visible = false;
    }
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    cameraEffects: CameraEffectsMode,
  ): void {
    const allowed =
      this.enabled &&
      cameraEffects === 'full' &&
      this.activeMood !== 'studio' &&
      this.activeMood !== 'overcast_wet';

    if (!allowed) {
      this.currentAlpha = 0;
      this.group.visible = false;
      return;
    }

    camera.getWorldDirection(this.camForward);
    let maxDist = 750;
    let foundSource = false;

    if (this.activeMood === 'night_floodlit') {
      let bestScore = Infinity;
      let bestIdx = -1;
      for (let i = 0; i < this.floodLights.length; i++) {
        const fl = this.floodLights[i];
        this.toLight.subVectors(fl, camera.position);
        const dist = this.toLight.length();
        if (dist < 10 || dist > 110) continue;
        this.toLight.multiplyScalar(1 / dist);
        const dot = this.toLight.dot(this.camForward);
        if (dot < 0.78) continue;
        const score = dist / (dot * dot);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        this.lightWorldPos.copy(this.floodLights[bestIdx]);
        maxDist = camera.position.distanceTo(this.lightWorldPos) - 1.5;
        foundSource = true;
      }
    } else {
      this.lightWorldPos.copy(camera.position).addScaledVector(this.sunDir, 680);
      this.toLight.copy(this.sunDir);
      foundSource = this.toLight.dot(this.camForward) > 0.35 && this.sunDir.y > 0.02;
    }

    if (!foundSource) {
      this.targetAlpha = 0;
    } else {
      this.ndcPos.copy(this.lightWorldPos).project(camera);
      const inView =
        this.ndcPos.z >= -1 &&
        this.ndcPos.z <= 1 &&
        Math.abs(this.ndcPos.x) < 1.05 &&
        Math.abs(this.ndcPos.y) < 1.05;

      if (!inView) {
        this.targetAlpha = 0;
      } else {
        // Throttled raycast occlusion check (every 0.08 s) against solid opaque meshes only
        this.checkAccum += dt;
        if (this.checkAccum >= 0.08 && this.occluders.length > 0) {
          this.checkAccum = 0;
          this.toLight.subVectors(this.lightWorldPos, camera.position).normalize();
          this.raycaster.camera = camera;
          this.raycaster.set(camera.position, this.toLight);
          this.raycaster.near = 2.0;
          this.raycaster.far = Math.max(4, maxDist);
          const hits = this.raycaster.intersectObjects(this.occluders, false);
          this.occluded = hits.length > 0;
        }

        const edgeFade = Math.max(0, 1 - Math.max(Math.abs(this.ndcPos.x), Math.abs(this.ndcPos.y)) * 0.85);
        const moodGain =
          this.activeMood === 'golden_sunset' ? 0.95 : this.activeMood === 'night_floodlit' ? 0.62 : 0.45;
        this.targetAlpha = this.occluded ? 0 : edgeFade * moodGain;
      }
    }

    const fadeRate = this.targetAlpha > this.currentAlpha ? 6.5 : 10.0;
    this.currentAlpha += (this.targetAlpha - this.currentAlpha) * (1 - Math.exp(-fadeRate * Math.max(0.001, dt)));

    if (this.currentAlpha < 0.01) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const planeDist = 2.2;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * planeDist;

    for (let i = 0; i < GHOST_SPECS.length; i++) {
      const spec = GHOST_SPECS[i];
      this.ghostNdc.set(this.ndcPos.x * spec.offset, this.ndcPos.y * spec.offset, 0.5);
      this.ghostNdc.unproject(camera);
      this.toLight.subVectors(this.ghostNdc, camera.position).normalize();
      this.sprites[i].position.copy(camera.position).addScaledVector(this.toLight, planeDist);
      const s = spec.scale * halfH * 1.45;
      this.sprites[i].scale.set(s, s, 1);
      this.materials[i].opacity = spec.baseAlpha * this.currentAlpha;
      if (i === 0) this.materials[i].color.copy(this.baseColor);
    }

    // Subtle horizontal anamorphic streak centered on the light source
    this.streakSprite.position.copy(this.sprites[0].position);
    const streakScale = halfH * (this.activeMood === 'night_floodlit' ? 1.55 : 1.15);
    this.streakSprite.scale.set(streakScale, streakScale * 0.24, 1);
    this.streakMat.color.copy(this.baseColor);
    this.streakMat.opacity = this.currentAlpha * (this.activeMood === 'night_floodlit' ? 0.34 : 0.24);
  }

  public dispose(): void {
    this.materials.forEach((m) => m.dispose());
    this.streakMat.dispose();
    this.glowTex?.dispose();
    this.streakTex?.dispose();
  }
}
