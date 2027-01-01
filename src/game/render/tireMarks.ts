import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';

export const TIRE_MARK_POOL_SIZE = 180;
const MARK_LIFETIME_SEC = 15.0;
const MIN_SPACING_SQ = 0.85 * 0.85;

interface MarkSlot {
  age: number;
  active: boolean;
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
}

function makeTireMarkTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 32, 0);
    g.addColorStop(0, 'rgba(18,18,20,0)');
    g.addColorStop(0.2, 'rgba(18,18,20,0.85)');
    g.addColorStop(0.5, 'rgba(10,10,12,0.95)');
    g.addColorStop(0.8, 'rgba(18,18,20,0.85)');
    g.addColorStop(1, 'rgba(18,18,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Fixed ring-buffer instanced pool for temporary rear-tire skid & braking marks (1 draw call total).
 * Oldest marks shrink and clear cleanly over MARK_LIFETIME_SEC with zero runtime allocations.
 */
export class TireMarksPool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly slots: MarkSlot[];
  private readonly dummy = new THREE.Object3D();
  private readonly material: THREE.MeshBasicMaterial;
  private readonly texture: THREE.CanvasTexture | null;
  private cursor = 0;
  private enabled = true;
  private lastX = -99999;
  private lastZ = -99999;
  private readonly hiddenColor = new THREE.Color(0x111113);
  private readonly darkRubber = new THREE.Color(0x111214);
  private readonly dustyMark = new THREE.Color(0x3a3228);

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    this.texture = makeTireMarkTexture();
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      ...(this.texture ? { map: this.texture } : {}),
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, TIRE_MARK_POOL_SIZE);
    this.mesh.name = 'dynamicTireMarks';
    this.mesh.frustumCulled = false;

    this.slots = Array.from({ length: TIRE_MARK_POOL_SIZE }, () => ({
      age: 0,
      active: false,
      x: 0,
      z: 0,
      yaw: 0,
      width: 0.22,
      length: 1.0,
    }));

    for (let i = 0; i < TIRE_MARK_POOL_SIZE; i++) {
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.set(0.001, 1, 0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.hiddenColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.mesh.visible = enabled;
  }

  public reset(): void {
    for (let i = 0; i < TIRE_MARK_POOL_SIZE; i++) {
      this.slots[i].active = false;
      this.slots[i].age = 0;
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.set(0.001, 1, 0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.cursor = 0;
    this.lastX = -99999;
    this.lastZ = -99999;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public stampRear(x: number, z: number, yaw: number, offTrack: boolean, intensity: number): void {
    if (!this.enabled || intensity <= 0.1) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const wx = x - fx * 0.72;
    const wz = z - fz * 0.72;
    const dx = wx - this.lastX;
    const dz = wz - this.lastZ;
    if (dx * dx + dz * dz < MIN_SPACING_SQ) return;
    this.lastX = wx;
    this.lastZ = wz;

    const i = this.cursor;
    this.cursor = (this.cursor + 1) % TIRE_MARK_POOL_SIZE;
    const slot = this.slots[i];
    slot.active = true;
    slot.age = 0;
    slot.x = wx;
    slot.z = wz;
    slot.yaw = yaw;
    slot.width = offTrack ? 0.28 : 0.19 + Math.min(0.1, intensity * 0.08);
    slot.length = offTrack ? 1.35 : 1.15;

    this.dummy.position.set(wx, GAME_CONFIG.track.surfaceY + 0.022, wz);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(slot.width, 1, slot.length);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(i, this.dummy.matrix);
    this.mesh.setColorAt(i, offTrack ? this.dustyMark : this.darkRubber);
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    if (!this.enabled || dt <= 0) return;
    let dirty = false;
    for (let i = 0; i < TIRE_MARK_POOL_SIZE; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= MARK_LIFETIME_SEC) {
        slot.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0.001, 1, 0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        dirty = true;
      } else if (slot.age > MARK_LIFETIME_SEC * 0.65) {
        // Taper width down cleanly in final 35% of lifetime to simulate rubber wear/fade
        const fade = 1 - (slot.age - MARK_LIFETIME_SEC * 0.65) / (MARK_LIFETIME_SEC * 0.35);
        this.dummy.position.set(slot.x, GAME_CONFIG.track.surfaceY + 0.022, slot.z);
        this.dummy.rotation.set(0, slot.yaw, 0);
        this.dummy.scale.set(Math.max(0.01, slot.width * fade), 1, slot.length);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        dirty = true;
      }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }

  public getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < TIRE_MARK_POOL_SIZE; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture?.dispose();
  }
}
