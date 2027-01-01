import * as THREE from 'three';

const COUNT = 44;

interface ParticleSlot {
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

/**
 * Lightweight single-Points dust/water-spray emitter (1 draw call total).
 * Controlled by QualityController so low-spec devices disable it cleanly.
 */
export class SprayParticles {
  public readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly material: THREE.PointsMaterial;
  private readonly slots: ParticleSlot[];
  private cursor = 0;
  private enabled = true;

  constructor() {
    this.positions = new Float32Array(COUNT * 3);
    this.slots = Array.from({ length: COUNT }, () => ({ life: 0, maxLife: 0.4, vx: 0, vy: 0, vz: 0 }));
    for (let i = 0; i < COUNT; i++) {
      this.positions[i * 3 + 1] = -999;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.material = new THREE.PointsMaterial({
      color: 0xd4ccb8,
      size: 0.42,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
  }

  public setThemeColor(isWet: boolean): void {
    this.material.color.setHex(isWet ? 0xd9e8f2 : 0xcfc2a8);
    this.material.opacity = isWet ? 0.48 : 0.56;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.points.visible = enabled;
  }

  public emitRear(x: number, z: number, yaw: number, intensity: number): void {
    if (!this.enabled || intensity <= 0.05) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const count = intensity > 0.65 ? 2 : 1;

    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % COUNT;
      const spread = (Math.random() - 0.5) * 0.65;
      this.positions[i * 3] = x - fx * 0.95 + rx * spread;
      this.positions[i * 3 + 1] = 0.14;
      this.positions[i * 3 + 2] = z - fz * 0.95 + rz * spread;
      const slot = this.slots[i];
      slot.life = 0.35 + Math.random() * 0.25;
      slot.maxLife = slot.life;
      slot.vx = -fx * (1.8 + intensity * 2.8) + rx * spread * 1.4;
      slot.vy = 0.9 + Math.random() * 1.4;
      slot.vz = -fz * (1.8 + intensity * 2.8) + rz * spread * 1.4;
    }
  }

  public update(dt: number): void {
    if (!this.enabled) return;
    let dirty = false;
    for (let i = 0; i < COUNT; i++) {
      const slot = this.slots[i];
      if (slot.life <= 0) continue;
      slot.life -= dt;
      dirty = true;
      if (slot.life <= 0) {
        this.positions[i * 3 + 1] = -999;
      } else {
        this.positions[i * 3] += slot.vx * dt;
        this.positions[i * 3 + 1] += slot.vy * dt;
        this.positions[i * 3 + 2] += slot.vz * dt;
        slot.vy -= 2.6 * dt;
      }
    }
    if (dirty) {
      (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
