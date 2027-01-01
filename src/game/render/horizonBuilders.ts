import * as THREE from 'three';
import type { TrackTheme } from '../../data/seasonTypes';
import type { TrackData } from '../core/types';
import type { ProceduralTextureSet } from './textures';

function makeRng(seedStart: number): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Builds a 360° sculpted mountain/ridge silhouette ring surrounding the circuit so the
 * horizon never ends in a flat cutoff. Single draw call, zero physics cost.
 */
function buildMountainRing(
  cx: number,
  cz: number,
  radius: number,
  minH: number,
  maxH: number,
  colorHex: number,
  seed: number,
  gapEast = false,
): THREE.Mesh {
  const segs = 96;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const innerR = radius * 0.78;
  const outerR = radius * 1.18;

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    // Optional open eastern arc for coastal ocean horizon (Event 7)
    const eastMask = gapEast ? Math.max(0, 1 - Math.max(0, cosA - 0.1) * 1.65) : 1;
    const ridgeNoise =
      Math.sin(a * 5 + seed) * 0.42 +
      Math.sin(a * 11 + seed * 1.7) * 0.31 +
      Math.sin(a * 19 - seed * 0.6) * 0.18 +
      0.55;
    const peak = (minH + Math.max(0, ridgeNoise) * (maxH - minH)) * eastMask;
    const rPeak = radius + Math.sin(a * 7 + seed) * radius * 0.06;

    // 3 rings: inner skirt (y=-6) -> sharp ridge crest -> outer skirt (y=-12)
    positions.push(
      cx + cosA * innerR, -6, cz + sinA * innerR,
      cx + cosA * rPeak, peak, cz + sinA * rPeak,
      cx + cosA * outerR, -12, cz + sinA * outerR,
    );
    const u = i / segs;
    uvs.push(u, 0, u, 0.5, u, 1);

    if (i < segs) {
      const b = i * 3;
      const n = (i + 1) * 3;
      // Inner slope facing circuit center (normals upward & inward)
      indices.push(b, b + 1, n, b + 1, n + 1, n);
      indices.push(b + 1, b + 2, n + 1, b + 2, n + 2, n + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.96,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Dense 360° distant treeline belt giving lush depth around forest, meadow, valley, and speedway events.
 */
function buildTreelineRing(
  cx: number,
  cz: number,
  radius: number,
  palette: number[],
  count: number,
  seed: number,
  gapEast = false,
): THREE.InstancedMesh {
  const geo = new THREE.DodecahedronGeometry(10.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
  const rand = makeRng(seed);
  const targetCount = Math.min(280, Math.round(count * 1.35));
  const items: Array<{ x: number; z: number; sx: number; sy: number; sz: number; col: THREE.Color }> = [];

  for (let i = 0; i < targetCount * 2 && items.length < targetCount; i++) {
    const a = rand() * Math.PI * 2;
    if (gapEast && Math.cos(a) > 0.28) continue;
    const r = radius * (0.9 + rand() * 0.2);
    const sx = 1.15 + rand() * 1.05;
    const sy = 0.72 + rand() * 0.68;
    const sz = 1.0 + rand() * 0.9;
    items.push({
      x: cx + Math.cos(a) * r,
      z: cz + Math.sin(a) * r,
      sx,
      sy,
      sz,
      col: new THREE.Color(palette[Math.floor(rand() * palette.length)])
        .offsetHSL((rand() - 0.5) * 0.03, -0.05, (rand() - 0.5) * 0.08)
        .multiplyScalar(0.82),
    });
  }

  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((it, i) => {
    dummy.position.set(it.x, 4.8 * it.sy, it.z);
    dummy.scale.set(it.sx, it.sy, it.sz);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, it.col);
  });
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/**
 * Distant 360° skyline silhouette with emissive night window glow for urban, night, and grand-final events.
 */
function buildDistantSkyline(
  cx: number,
  cz: number,
  radius: number,
  facadeTex: THREE.Texture,
  isNight: boolean,
  count: number,
  seed: number,
  arcStart = 0,
  arcSpan = Math.PI * 2,
): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    color: isNight ? 0x62738a : 0x9aa6b2,
    emissive: isNight ? new THREE.Color(0xffdfa8) : new THREE.Color(0x000000),
    ...(isNight ? { emissiveMap: facadeTex } : {}),
    emissiveIntensity: isNight ? 0.65 : 0,
    roughness: 0.72,
    metalness: 0.25,
  });
  const rand = makeRng(seed);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const a = arcStart + (i / count) * arcSpan + (rand() - 0.5) * 0.04;
    const r = radius + (rand() - 0.5) * 90;
    const w = 24 + rand() * 32;
    const d = 24 + rand() * 32;
    const h = 42 + Math.pow(rand(), 1.3) * 115;
    dummy.position.set(cx + Math.cos(a) * r, h * 0.5 - 4, cz + Math.sin(a) * r);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Generates a cohesive 360° horizon backdrop customized to each of the 10 event identities
 * so the player never sees an abrupt terrain border or empty void.
 */
export function buildHorizonBackdrop(
  track: TrackData,
  theme: TrackTheme,
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
  const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
  const span = Math.max(
    track.bounds.maxX - track.bounds.minX,
    track.bounds.maxZ - track.bounds.minZ,
  );
  const baseR = Math.max(540, span * 0.92);
  const s = theme.style;

  if (s === 'meadow') {
    group.add(buildTreelineRing(cx, cz, baseR * 0.72, theme.treePalette, 120, 101));
    group.add(buildMountainRing(cx, cz, baseR * 1.15, 22, 95, 0x5c6e78, 1.1));
  } else if (s === 'valley') {
    group.add(buildTreelineRing(cx, cz, baseR * 0.68, theme.treePalette, 150, 202));
    group.add(buildMountainRing(cx, cz, baseR * 1.05, 58, 175, 0x5e7068, 2.4));
    group.add(buildMountainRing(cx, cz, baseR * 1.38, 105, 250, 0x7a8d96, 5.1));
  } else if (s === 'mountain') {
    group.add(buildMountainRing(cx, cz, baseR * 0.92, 95, 260, 0x626b73, 3.2));
    group.add(buildMountainRing(cx, cz, baseR * 1.32, 165, 340, 0x8694a3, 7.8));
    group.add(buildTreelineRing(cx, cz, baseR * 0.64, theme.treePalette, 110, 303));
  } else if (s === 'urban') {
    group.add(buildDistantSkyline(cx, cz, baseR * 0.85, textures.buildingFacade, false, 64, 404));
    group.add(buildMountainRing(cx, cz, baseR * 1.32, 40, 120, 0x7a8490, 4.4));
  } else if (s === 'speedway') {
    group.add(buildTreelineRing(cx, cz, baseR * 0.78, theme.treePalette, 120, 505));
    group.add(buildMountainRing(cx, cz, baseR * 1.24, 34, 115, 0x687a8c, 5.5));
  } else if (s === 'forest') {
    group.add(buildTreelineRing(cx, cz, baseR * 0.62, theme.treePalette, 200, 606));
    group.add(buildMountainRing(cx, cz, baseR * 1.08, 52, 145, 0x455a56, 6.2));
  } else if (s === 'coast') {
    // Open ocean toward the east, sculpted sandstone coastal cliffs & hills to west/north/south
    group.add(buildMountainRing(cx, cz, baseR * 0.98, 38, 128, 0x9c8b76, 7.1, true));
    group.add(buildTreelineRing(cx, cz, baseR * 0.7, theme.treePalette, 90, 707, true));
  } else if (s === 'night') {
    // Dramatic stadium city ring lit with warm/cool tower windows
    group.add(buildDistantSkyline(cx, cz, baseR * 0.84, textures.nightBuildingFacade, true, 68, 808));
    group.add(buildMountainRing(cx, cz, baseR * 1.25, 36, 108, 0x16202e, 8.3));
  } else if (s === 'technical') {
    group.add(buildTreelineRing(cx, cz, baseR * 0.72, theme.treePalette, 120, 909));
    group.add(buildMountainRing(cx, cz, baseR * 1.12, 48, 155, 0x695a63, 9.2));
  } else if (s === 'championship') {
    // Grand Final golden sunset vista: lush trees, layered mountain range, distant city arc
    group.add(buildTreelineRing(cx, cz, baseR * 0.72, theme.treePalette, 140, 1010));
    group.add(buildMountainRing(cx, cz, baseR * 1.1, 62, 188, 0x4e4a63, 10.4));
    group.add(
      buildDistantSkyline(cx, cz, baseR * 0.96, textures.buildingFacade, false, 30, 1011, 0.8, 1.8),
    );
  }

  return group;
}
