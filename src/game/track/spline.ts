import { GAME_CONFIG } from '../core/config';
import type { TrackData, TrackDefinition, TrackPoint2D, TrackSample } from '../core/types';

function catmullRomPoint(
  p0: TrackPoint2D,
  p1: TrackPoint2D,
  p2: TrackPoint2D,
  p3: TrackPoint2D,
  t: number,
): TrackPoint2D {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    z:
      0.5 *
      (2 * p1.z +
        (-p0.z + p2.z) * t +
        (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
        (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
  };
}

export function wrapS(s: number, totalLength: number): number {
  const m = s % totalLength;
  return m < 0 ? m + totalLength : m;
}

export function forwardDeltaS(fromS: number, toS: number, totalLength: number): number {
  return wrapS(toS - fromS, totalLength);
}

export function buildTrackData(
  def: TrackDefinition,
  sampleCount: number = GAME_CONFIG.track.samples,
  checkpointCount: number = GAME_CONFIG.checkpointCount,
): TrackData {
  const pts = def.controlPoints;
  const n = pts.length;
  const densePerSeg = 40;
  const dense: TrackPoint2D[] = [];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < densePerSeg; j++) {
      dense.push(catmullRomPoint(p0, p1, p2, p3, j / densePerSeg));
    }
  }

  // Cumulative arc length on dense curve
  const cumLen: number[] = [0];
  let totalLength = 0;
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    totalLength += Math.hypot(b.x - a.x, b.z - a.z);
    cumLen.push(totalLength);
  }

  // Uniform arc-length resampling
  const uniform: TrackPoint2D[] = [];
  let cursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetS = (i / sampleCount) * totalLength;
    while (cursor < dense.length - 1 && cumLen[cursor + 1] < targetS) {
      cursor++;
    }
    const s0 = cumLen[cursor];
    const s1 = cumLen[cursor + 1];
    const frac = s1 > s0 ? (targetS - s0) / (s1 - s0) : 0;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % dense.length];
    uniform.push({
      x: a.x + (b.x - a.x) * frac,
      z: a.z + (b.z - a.z) * frac,
    });
  }

  const samples: TrackSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const ds = totalLength / sampleCount;

  for (let i = 0; i < sampleCount; i++) {
    const prev = uniform[(i - 1 + sampleCount) % sampleCount];
    const curr = uniform[i];
    const next = uniform[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    // Right-hand normal on XZ plane for forward (tx, tz)
    const nx = -tz;
    const nz = tx;

    // Signed curvature via angle difference across +/-2 samples
    const pBack = uniform[(i - 3 + sampleCount) % sampleCount];
    const pFwd = uniform[(i + 3) % sampleCount];
    const v1x = curr.x - pBack.x;
    const v1z = curr.z - pBack.z;
    const v2x = pFwd.x - curr.x;
    const v2z = pFwd.z - curr.z;
    const l1 = Math.hypot(v1x, v1z) || 1;
    const l2 = Math.hypot(v2x, v2z) || 1;
    const cross = (v1x * v2z - v1z * v2x) / (l1 * l2);
    const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1z * v2z) / (l1 * l2)));
    const angle = Math.atan2(cross, dot);
    const curvature = angle / (3 * ds);

    minX = Math.min(minX, curr.x);
    maxX = Math.max(maxX, curr.x);
    minZ = Math.min(minZ, curr.z);
    maxZ = Math.max(maxZ, curr.z);

    samples.push({ x: curr.x, z: curr.z, tx, tz, nx, nz, s: i * ds, curvature });
  }

  const checkpointS: number[] = [];
  for (let i = 0; i < checkpointCount; i++) {
    checkpointS.push((i / checkpointCount) * totalLength);
  }

  return {
    id: def.id,
    name: def.name,
    laps: def.laps,
    halfWidth: def.width / 2,
    runoffWidth: def.runoffWidth,
    samples,
    totalLength,
    checkpointS,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

export function sampleTrackAtS(track: TrackData, s: number): TrackSample {
  const wrapped = wrapS(s, track.totalLength);
  const count = track.samples.length;
  const f = (wrapped / track.totalLength) * count;
  const i0 = Math.floor(f) % count;
  const i1 = (i0 + 1) % count;
  const t = f - Math.floor(f);
  const a = track.samples[i0];
  const b = track.samples[i1];

  const tx = a.tx + (b.tx - a.tx) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.hypot(tx, tz) || 1;
  const utx = tx / tLen;
  const utz = tz / tLen;

  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    tx: utx,
    tz: utz,
    nx: -utz,
    nz: utx,
    s: wrapped,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
  };
}

export interface TrackProjection {
  s: number;
  segmentIndex: number;
  signedLateralOffset: number;
  distSq: number;
  sample: TrackSample;
}

export function projectOntoTrack(
  track: TrackData,
  x: number,
  z: number,
  hintIndex?: number,
): TrackProjection {
  const samples = track.samples;
  const count = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < count) {
    const window = 22;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (hintIndex + offset + count) % count;
      const dx = x - samples[idx].x;
      const dz = z - samples[idx].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    // Fallback to global search if unexpectedly far from hint
    if (bestDistSq > 45 * 45) {
      return projectOntoTrack(track, x, z);
    }
  } else {
    for (let i = 0; i < count; i++) {
      const dx = x - samples[i].x;
      const dz = z - samples[i].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
  }

  const sSample = samples[bestIdx];
  const dx = x - sSample.x;
  const dz = z - sSample.z;
  const along = dx * sSample.tx + dz * sSample.tz;
  const projS = wrapS(sSample.s + along, track.totalLength);
  const refined = sampleTrackAtS(track, projS);
  const rdx = x - refined.x;
  const rdz = z - refined.z;
  const lateral = rdx * refined.nx + rdz * refined.nz;

  return {
    s: projS,
    segmentIndex: bestIdx,
    signedLateralOffset: lateral,
    distSq: rdx * rdx + rdz * rdz,
    sample: refined,
  };
}

export function tangentToYaw(tx: number, tz: number): number {
  return Math.atan2(-tx, -tz);
}

export function hasSelfIntersection(track: TrackData): boolean {
  const s = track.samples;
  const n = s.length;
  const skip = 12;

  const segCross = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
    dx: number,
    dz: number,
  ): boolean => {
    const orient = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) =>
      (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
    const o1 = orient(ax, az, bx, bz, cx, cz);
    const o2 = orient(ax, az, bx, bz, dx, dz);
    const o3 = orient(cx, cz, dx, dz, ax, az);
    const o4 = orient(cx, cz, dx, dz, bx, bz);
    return o1 * o2 < 0 && o3 * o4 < 0;
  };

  for (let i = 0; i < n; i++) {
    const a = s[i];
    const b = s[(i + 1) % n];
    for (let j = i + skip; j < n; j++) {
      if (i === 0 && j >= n - skip) continue;
      const c = s[j];
      const d = s[(j + 1) % n];
      if (segCross(a.x, a.z, b.x, b.z, c.x, c.z, d.x, d.z)) {
        return true;
      }
    }
  }
  return false;
}
