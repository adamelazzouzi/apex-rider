import * as THREE from 'three';
import type { TrackData } from '../core/types';
import { projectOntoTrack, sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';

function makeRng(seedStart: number): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function clearOfTrack(
  track: TrackData,
  x: number,
  z: number,
  minClear: number,
  sLineX: number,
  sLineZ: number,
  sLineClear = 62,
): boolean {
  const proj = projectOntoTrack(track, x, z);
  if (Math.abs(proj.signedLateralOffset) < minClear) return false;
  if (Math.hypot(x - sLineX, z - sLineZ) < sLineClear) return false;
  return true;
}

/**
 * Multi-tier realistic instanced trees (tapered trunks + layered conifer crowns with color variation).
 */
export function buildInstancedTrees(
  track: TrackData,
  palette: number[],
  targetCount: number,
  pad = 155,
  scaleRange: [number, number] = [0.85, 1.6],
  minClearExtra = 14,
): THREE.Group {
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 4.0, 6);
  const tierLowGeo = new THREE.ConeGeometry(3.3, 5.4, 7);
  const tierMidGeo = new THREE.ConeGeometry(2.5, 4.8, 7);
  const tierTopGeo = new THREE.ConeGeometry(1.5, 4.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4c3a2b, roughness: 0.96 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const rand = makeRng(1093 + Math.round(track.totalLength) + targetCount * 7);
  const b = track.bounds;
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const minClear = track.halfWidth + track.runoffWidth + minClearExtra;
  const coords: Array<{ x: number; z: number; s: number; rot: number; tint: THREE.Color }> = [];

  for (let i = 0; i < targetCount * 4 && coords.length < targetCount; i++) {
    const x = b.minX - pad + rand() * (b.maxX - b.minX + pad * 2);
    const z = b.minZ - pad + rand() * (b.maxZ - b.minZ + pad * 2);
    if (!clearOfTrack(track, x, z, minClear, sLine.x, sLine.z, 64)) continue;
    const baseCol = new THREE.Color(palette[Math.floor(rand() * palette.length)]);
    baseCol.offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.09);
    coords.push({
      x,
      z,
      s: scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]),
      rot: rand() * Math.PI * 2,
      tint: baseCol,
    });
  }
  if (coords.length === 0) return group;

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, coords.length);
  const low = new THREE.InstancedMesh(tierLowGeo, canopyMat, coords.length);
  const mid = new THREE.InstancedMesh(tierMidGeo, canopyMat, coords.length);
  const top = new THREE.InstancedMesh(tierTopGeo, canopyMat, coords.length);
  const dummy = new THREE.Object3D();
  const cMid = new THREE.Color();
  const cTop = new THREE.Color();

  coords.forEach((t, i) => {
    dummy.position.set(t.x, 1.9 * t.s, t.z);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.rotation.set(0, t.rot, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, 4.9 * t.s, t.z);
    dummy.updateMatrix();
    low.setMatrixAt(i, dummy.matrix);
    low.setColorAt(i, t.tint);

    dummy.position.set(t.x, 7.6 * t.s, t.z);
    dummy.rotation.set(0, t.rot + 0.5, 0);
    dummy.updateMatrix();
    mid.setMatrixAt(i, dummy.matrix);
    cMid.copy(t.tint).offsetHSL(0, 0, 0.04);
    mid.setColorAt(i, cMid);

    dummy.position.set(t.x, 10.1 * t.s, t.z);
    dummy.rotation.set(0, t.rot + 1.1, 0);
    dummy.updateMatrix();
    top.setMatrixAt(i, dummy.matrix);
    cTop.copy(t.tint).offsetHSL(0, 0, 0.08);
    top.setColorAt(i, cTop);
  });

  [trunks, low, mid, top].forEach((m) => {
    m.computeBoundingSphere();
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  group.add(trunks, low, mid, top);
  return group;
}

export function buildTestCones(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(0.32, 0.85, 8);
  const baseGeo = new THREE.BoxGeometry(0.72, 0.1, 0.72);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6238, roughness: 0.48 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.7 });
  const positions: Array<{ x: number; z: number }> = [];
  const off = track.halfWidth + 2.4;

  for (let i = 0; i < track.samples.length; i += 14) {
    const s = track.samples[i];
    positions.push({ x: s.x + s.nx * off, z: s.z + s.nz * off });
    positions.push({ x: s.x - s.nx * off, z: s.z - s.nz * off });
  }

  const cones = new THREE.InstancedMesh(coneGeo, coneMat, positions.length);
  const bases = new THREE.InstancedMesh(baseGeo, baseMat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((p, i) => {
    dummy.position.set(p.x, 0.05, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bases.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 0.48, p.z);
    dummy.updateMatrix();
    cones.setMatrixAt(i, dummy.matrix);
  });
  cones.computeBoundingSphere();
  bases.computeBoundingSphere();
  group.add(bases, cones);
  return group;
}

export function buildInstancedRocks(
  track: TrackData,
  count: number,
  colorHex: number,
  pad = 160,
  minClearExtra = 16,
  bigCliff = false,
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.04 });
  const rand = makeRng(3311 + count * 13);
  const b = track.bounds;
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const minClear = track.halfWidth + track.runoffWidth + minClearExtra;
  const rocks: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number; c: THREE.Color }> = [];
  const baseCol = new THREE.Color(colorHex);

  for (let i = 0; i < count * 4 && rocks.length < count; i++) {
    const x = b.minX - pad + rand() * (b.maxX - b.minX + pad * 2);
    const z = b.minZ - pad + rand() * (b.maxZ - b.minZ + pad * 2);
    if (!clearOfTrack(track, x, z, minClear, sLine.x, sLine.z, 68)) continue;
    const baseScale = bigCliff ? 4.8 + rand() * 9.5 : 3.2 + rand() * 7.5;
    rocks.push({
      x,
      z,
      sx: baseScale * (0.9 + rand() * 0.5),
      sy: baseScale * (0.65 + rand() * 0.85),
      sz: baseScale * (0.9 + rand() * 0.5),
      ry: rand() * Math.PI * 2,
      c: baseCol.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.14),
    });
  }
  if (rocks.length === 0) return group;

  const mesh = new THREE.InstancedMesh(geo, mat, rocks.length);
  const dummy = new THREE.Object3D();
  rocks.forEach((r, i) => {
    dummy.position.set(r.x, r.sy * 0.48, r.z);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.rotation.set(rand() * 0.3, r.ry, rand() * 0.3);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, r.c);
  });
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  return group;
}

export function buildUrbanBuildings(
  track: TrackData,
  facadeTex: THREE.Texture,
  isNight = false,
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    color: isNight ? 0x9ab0c4 : 0xd0d8df,
    emissive: isNight ? new THREE.Color(0xffdba0) : new THREE.Color(0x000000),
    ...(isNight ? { emissiveMap: facadeTex } : {}),
    emissiveIntensity: isNight ? 0.58 : 0,
    roughness: 0.72,
    metalness: 0.18,
  });
  const rand = makeRng(7013 + Math.round(track.totalLength));
  const b = track.bounds;
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const minClear = track.halfWidth + track.runoffWidth + 20;
  const items: Array<{ x: number; z: number; w: number; h: number; d: number; ry: number; tint: THREE.Color }> = [];

  for (let i = 0; i < 360 && items.length < 86; i++) {
    const x = b.minX - 165 + rand() * (b.maxX - b.minX + 330);
    const z = b.minZ - 165 + rand() * (b.maxZ - b.minZ + 330);
    if (!clearOfTrack(track, x, z, minClear, sLine.x, sLine.z, 72)) continue;
    const w = 14 + rand() * 20;
    const d = 14 + rand() * 20;
    const h = 14 + rand() * 38;
    const v = 0.8 + rand() * 0.35;
    items.push({ x, z, w, h, d, ry: Math.floor(rand() * 4) * (Math.PI / 2), tint: new THREE.Color(v, v, v) });
  }
  if (items.length === 0) return group;

  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.h * 0.5, it.z);
    dummy.scale.set(it.w, it.h, it.d);
    dummy.rotation.set(0, it.ry, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, it.tint);
  });
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  return group;
}

/**
 * Instanced stadium floodlight towers with emissive HDR lamp heads & soft billboard halo sprites.
 */
export function buildNightLightTowers(
  track: TrackData,
  glowSpriteTex?: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.28, 0.44, 14.5, 6);
  const armGeo = new THREE.BoxGeometry(3.6, 0.38, 0.65);
  const headGeo = new THREE.BoxGeometry(3.4, 0.92, 0.44);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.48, metalness: 0.72 });
  const headMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xeef6ff).multiplyScalar(2.8),
    toneMapped: false,
  });

  const out = track.halfWidth + track.runoffWidth + 5.0;
  const pts: Array<{ x: number; z: number; yaw: number }> = [];
  for (let i = 0; i < track.samples.length; i += 22) {
    const s = track.samples[i];
    const side = (i / 22) % 2 === 0 ? 1 : -1;
    pts.push({
      x: s.x + s.nx * side * out,
      z: s.z + s.nz * side * out,
      yaw: tangentToYaw(s.tx, s.tz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2),
    });
  }

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, pts.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, pts.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, pts.length);
  const dummy = new THREE.Object3D();

  const spriteMat = glowSpriteTex
    ? new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xdceeff,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    : null;

  pts.forEach((p, i) => {
    dummy.position.set(p.x, 7.25, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 14.3, p.z);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 14.5, p.z);
    dummy.rotation.set(0.32, p.yaw, 0);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);

    if (spriteMat) {
      const sp = new THREE.Sprite(spriteMat);
      sp.position.set(p.x, 14.5, p.z);
      sp.scale.set(13.5, 13.5, 1);
      group.add(sp);
    }
  });
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  heads.computeBoundingSphere();
  group.add(poles, arms, heads);
  return group;
}

export function buildFlagsRow(track: TrackData, accentHex: string, step = 28): THREE.Group {
  const group = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 6.2, 5);
  const flagGeo = new THREE.BoxGeometry(2.1, 0.95, 0.08);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.4, metalness: 0.65 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const c1 = new THREE.Color(accentHex);
  const c2 = new THREE.Color('#f2f4f5');
  const out = track.halfWidth + track.runoffWidth + 3.2;

  const pts: Array<{ x: number; z: number; yaw: number; color: THREE.Color }> = [];
  for (let i = 0; i < track.samples.length; i += step) {
    const s = track.samples[i];
    const side = (i / step) % 2 === 0 ? 1 : -1;
    pts.push({
      x: s.x + s.nx * side * out,
      z: s.z + s.nz * side * out,
      yaw: tangentToYaw(s.tx, s.tz) + Math.PI / 2,
      color: (i / step) % 2 === 0 ? c1 : c2,
    });
  }

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, pts.length);
  const flags = new THREE.InstancedMesh(flagGeo, flagMat, pts.length);
  const dummy = new THREE.Object3D();
  pts.forEach((p, i) => {
    dummy.position.set(p.x, 3.1, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + Math.cos(p.yaw) * 1.0, 5.5, p.z - Math.sin(p.yaw) * 1.0);
    dummy.updateMatrix();
    flags.setMatrixAt(i, dummy.matrix);
    flags.setColorAt(i, p.color);
  });
  poles.computeBoundingSphere();
  flags.computeBoundingSphere();
  if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
  group.add(poles, flags);
  return group;
}
