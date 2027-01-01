import * as THREE from 'three';
import type { EnvironmentPreset } from '../../data/environments';
import type { TrackData } from '../core/types';

export interface TowerAnchor {
  x: number;
  y: number;
  z: number;
}

/**
 * Manages a compact pool of 4 unshadowed PointLights that leapfrog to the closest
 * stadium floodlight towers around the player during Event 8 (night_floodlit).
 */
export class NightFloodlightPool {
  private readonly lights: THREE.PointLight[] = [];
  private readonly anchors: TowerAnchor[] = [];
  private enabled = false;
  private lastAnchorKey = '';

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xeef5ff, 0, 56, 1.55);
      light.castShadow = false;
      light.visible = false;
      scene.add(light);
      this.lights.push(light);
    }
  }

  public configure(track: TrackData | null, preset: EnvironmentPreset): void {
    this.anchors.length = 0;
    this.lastAnchorKey = '';
    const intensity = preset.lighting.nightFloodPoolIntensity;
    if (!track || intensity <= 0) {
      this.enabled = false;
      for (const l of this.lights) {
        l.visible = false;
        l.intensity = 0;
      }
      return;
    }

    this.enabled = true;
    const out = track.halfWidth + track.runoffWidth + 5.0;
    for (let i = 0; i < track.samples.length; i += 22) {
      const s = track.samples[i];
      const side = (i / 22) % 2 === 0 ? 1 : -1;
      this.anchors.push({
        x: s.x + s.nx * side * out * 0.72,
        y: 12.2,
        z: s.z + s.nz * side * out * 0.72,
      });
    }
    for (const l of this.lights) {
      l.color.set(preset.lighting.nightFloodPoolColor);
      l.intensity = intensity;
      l.visible = true;
    }
  }

  public updateAround(px: number, pz: number): void {
    if (!this.enabled || this.anchors.length === 0) return;

    // Pick 4 closest anchors without allocating arrays every frame
    const bestIdx = [-1, -1, -1, -1];
    const bestDist = [Infinity, Infinity, Infinity, Infinity];
    for (let i = 0; i < this.anchors.length; i++) {
      const a = this.anchors[i];
      const dx = a.x - px;
      const dz = a.z - pz;
      const d2 = dx * dx + dz * dz;
      for (let k = 0; k < 4; k++) {
        if (d2 < bestDist[k]) {
          for (let j = 3; j > k; j--) {
            bestDist[j] = bestDist[j - 1];
            bestIdx[j] = bestIdx[j - 1];
          }
          bestDist[k] = d2;
          bestIdx[k] = i;
          break;
        }
      }
    }

    const key = `${bestIdx[0]}_${bestIdx[1]}_${bestIdx[2]}_${bestIdx[3]}`;
    if (key === this.lastAnchorKey) return;
    this.lastAnchorKey = key;

    for (let k = 0; k < 4; k++) {
      const idx = bestIdx[k];
      if (idx >= 0) {
        const a = this.anchors[idx];
        this.lights[k].position.set(a.x, a.y, a.z);
        this.lights[k].visible = true;
      } else {
        this.lights[k].visible = false;
      }
    }
  }

  public setMuted(muted: boolean): void {
    for (const l of this.lights) {
      l.visible = !muted && this.enabled;
    }
  }

  public dispose(scene: THREE.Scene): void {
    for (const l of this.lights) {
      scene.remove(l);
      l.dispose();
    }
    this.lights.length = 0;
  }
}
