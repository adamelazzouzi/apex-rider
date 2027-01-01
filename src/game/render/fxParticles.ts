import * as THREE from 'three';

export const SOFT_PARTICLE_POOL_SIZE = 180;
export const SPARK_PARTICLE_POOL_SIZE = 72;

interface ParticleSlot {
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  startSize: number;
  endSize: number;
  peakAlpha: number;
}

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (340.0 / max(1.0, -mvPos.z)), 0.0, 96.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    if (vAlpha <= 0.005) discard;
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a <= 0.005) discard;
    gl_FragColor = vec4(vColor * tex.rgb, a);
  }
`;

function makeSoftPuffTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(248,250,252,0.58)');
    g.addColorStop(0.78, 'rgba(240,244,248,0.18)');
    g.addColorStop(1, 'rgba(240,244,248,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSparkTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.35, 'rgba(255,198,92,0.92)');
    g.addColorStop(0.7, 'rgba(255,112,32,0.4)');
    g.addColorStop(1, 'rgba(255,80,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

class ParticlePool {
  public readonly points: THREE.Points;
  public readonly capacity: number;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly sizes: Float32Array;
  private readonly alphas: Float32Array;
  private readonly slots: ParticleSlot[];
  private readonly material: THREE.ShaderMaterial;
  private readonly texture: THREE.CanvasTexture | null;
  private cursor = 0;

  constructor(capacity: number, texture: THREE.CanvasTexture | null, additive: boolean) {
    this.capacity = capacity;
    this.texture = texture;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    this.alphas = new Float32Array(capacity);
    this.slots = Array.from({ length: capacity }, () => ({
      life: 0,
      maxLife: 0.4,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      drag: 1.0,
      startSize: 0.3,
      endSize: 0.8,
      peakAlpha: 0.5,
    }));
    for (let i = 0; i < capacity; i++) {
      this.positions[i * 3 + 1] = -999;
      this.alphas[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uMap: { value: texture },
      },
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    startSize: number,
    endSize: number,
    peakAlpha: number,
    gravity: number,
    drag: number,
  ): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.colors[i * 3] = r;
    this.colors[i * 3 + 1] = g;
    this.colors[i * 3 + 2] = b;
    this.sizes[i] = startSize;
    this.alphas[i] = peakAlpha;

    const slot = this.slots[i];
    slot.life = life;
    slot.maxLife = life;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startSize = startSize;
    slot.endSize = endSize;
    slot.peakAlpha = peakAlpha;
    slot.gravity = gravity;
    slot.drag = drag;
  }

  public countActive(): number {
    let n = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (this.slots[i].life > 0) n++;
    }
    return n;
  }

  public reset(): void {
    for (let i = 0; i < this.capacity; i++) {
      this.slots[i].life = 0;
      this.positions[i * 3 + 1] = -999;
      this.alphas[i] = 0;
      this.sizes[i] = 0;
    }
    this.cursor = 0;
    this.markDirty();
  }

  public update(dt: number): void {
    if (dt <= 0) return;
    let dirty = false;
    for (let i = 0; i < this.capacity; i++) {
      const slot = this.slots[i];
      if (slot.life <= 0) continue;
      slot.life -= dt;
      dirty = true;
      if (slot.life <= 0) {
        this.positions[i * 3 + 1] = -999;
        this.alphas[i] = 0;
        this.sizes[i] = 0;
        continue;
      }
      const u = 1 - slot.life / slot.maxLife;
      const damp = Math.exp(-slot.drag * dt);
      slot.vx *= damp;
      slot.vz *= damp;
      slot.vy += slot.gravity * dt;

      this.positions[i * 3] += slot.vx * dt;
      this.positions[i * 3 + 1] = Math.max(0.04, this.positions[i * 3 + 1] + slot.vy * dt);
      this.positions[i * 3 + 2] += slot.vz * dt;
      this.sizes[i] = slot.startSize + (slot.endSize - slot.startSize) * u;
      // Soft fade-in then smooth fade-out
      const fadeIn = Math.min(1, u * 5.0);
      const fadeOut = 1 - u * u;
      this.alphas[i] = slot.peakAlpha * fadeIn * fadeOut;
    }
    if (dirty) this.markDirty();
  }

  private markDirty(): void {
    const geo = this.points.geometry;
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('aColor') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
    this.texture?.dispose();
  }
}

/**
 * Fixed zero-allocation particle system (2 draw calls total) for brake smoke,
 * off-track dust & gravel, wet water foam, and metallic scrape/impact sparks.
 */
export class FxParticles {
  public readonly group = new THREE.Group();
  private readonly softPool: ParticlePool;
  private readonly sparkPool: ParticlePool;
  private enabled = true;
  private seed = 1337;

  constructor() {
    this.group.name = 'fxParticles';
    this.softPool = new ParticlePool(SOFT_PARTICLE_POOL_SIZE, makeSoftPuffTexture(), false);
    this.sparkPool = new ParticlePool(SPARK_PARTICLE_POOL_SIZE, makeSparkTexture(), true);
    this.group.add(this.softPool.points, this.sparkPool.points);
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.group.visible = enabled;
  }

  public reset(): void {
    this.softPool.reset();
    this.sparkPool.reset();
  }

  public emitBrakeSmoke(x: number, z: number, yaw: number, intensity: number): void {
    if (!this.enabled || intensity <= 0.1) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const count = intensity > 0.7 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const spread = (this.rand() - 0.5) * 0.28;
      this.softPool.spawn(
        x - fx * 0.92 + rx * spread,
        0.16,
        z - fz * 0.92 + rz * spread,
        -fx * (1.1 + intensity * 1.4) + rx * spread * 1.8,
        0.65 + this.rand() * 0.65,
        -fz * (1.1 + intensity * 1.4) + rz * spread * 1.8,
        0.84,
        0.86,
        0.88,
        0.48 + this.rand() * 0.28,
        0.34,
        1.15 + this.rand() * 0.35,
        0.36 * Math.min(1, intensity),
        0.4,
        2.2,
      );
    }
  }

  public emitDustGravel(x: number, z: number, yaw: number, intensity: number): void {
    if (!this.enabled || intensity <= 0.05) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const spread = (this.rand() - 0.5) * 0.62;
    // Soft dusty plume
    this.softPool.spawn(
      x - fx * 0.96 + rx * spread,
      0.14,
      z - fz * 0.96 + rz * spread,
      -fx * (2.0 + intensity * 3.0) + rx * spread * 1.5,
      1.0 + this.rand() * 1.25,
      -fz * (2.0 + intensity * 3.0) + rz * spread * 1.5,
      0.78,
      0.69,
      0.54,
      0.42 + this.rand() * 0.28,
      0.38,
      1.25,
      0.48 * Math.min(1, intensity + 0.2),
      -2.4,
      1.6,
    );
    // Darker heavy gravel fleck flying off rear tire
    if (this.rand() < 0.72) {
      const gSpread = (this.rand() - 0.5) * 0.75;
      this.softPool.spawn(
        x - fx * 0.95 + rx * gSpread * 0.5,
        0.16,
        z - fz * 0.95 + rz * gSpread * 0.5,
        -fx * (3.0 + intensity * 4.5) + rx * gSpread * 2.8,
        1.9 + this.rand() * 2.0,
        -fz * (3.0 + intensity * 4.5) + rz * gSpread * 2.8,
        0.42,
        0.37,
        0.31,
        0.32 + this.rand() * 0.16,
        0.16,
        0.12,
        0.85,
        -9.5,
        0.6,
      );
    }
  }

  public emitWetFoam(x: number, z: number, yaw: number, intensity: number): void {
    if (!this.enabled || intensity <= 0.08) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const count = intensity > 0.6 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const spread = (this.rand() - 0.5) * 0.52;
      this.softPool.spawn(
        x - fx * 1.0 + rx * spread,
        0.18,
        z - fz * 1.0 + rz * spread,
        -fx * (2.6 + intensity * 4.0) + rx * spread * 1.9,
        1.2 + this.rand() * 1.6,
        -fz * (2.6 + intensity * 4.0) + rz * spread * 1.9,
        0.86,
        0.92,
        0.98,
        0.38 + this.rand() * 0.24,
        0.32,
        1.32,
        0.34 * Math.min(1, intensity),
        -3.2,
        1.4,
      );
    }
  }

  public emitSparks(x: number, y: number, z: number, yaw: number, count: number, burstSpeed = 4.2): void {
    if (!this.enabled || count <= 0) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    for (let k = 0; k < count; k++) {
      const lat = (this.rand() - 0.5) * burstSpeed;
      const back = 1.6 + this.rand() * burstSpeed;
      const warm = this.rand();
      this.sparkPool.spawn(
        x + (this.rand() - 0.5) * 0.24,
        y,
        z + (this.rand() - 0.5) * 0.24,
        -fx * back + rx * lat,
        1.2 + this.rand() * 2.8,
        -fz * back + rz * lat,
        1.0,
        0.62 + warm * 0.32,
        0.18 + warm * 0.28,
        0.18 + this.rand() * 0.2,
        0.18 + this.rand() * 0.14,
        0.04,
        0.96,
        -10.5,
        0.8,
      );
    }
  }

  public update(dt: number): void {
    if (!this.enabled) return;
    this.softPool.update(dt);
    this.sparkPool.update(dt);
  }

  public getPoolStats(): {
    softCapacity: number;
    sparkCapacity: number;
    softActive: number;
    sparkActive: number;
  } {
    return {
      softCapacity: this.softPool.capacity,
      sparkCapacity: this.sparkPool.capacity,
      softActive: this.softPool.countActive(),
      sparkActive: this.sparkPool.countActive(),
    };
  }

  public dispose(): void {
    this.softPool.dispose();
    this.sparkPool.dispose();
  }
}
