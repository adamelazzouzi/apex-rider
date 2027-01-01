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

export function buildInstancedTrees(
  track: TrackData,
  palette: number[],
  targetCount: number,
  pad = 135,
  scaleRange: [number, number] = [0.85, 1.5],
  minClearExtra = 14,
): THREE.Group {
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 3.4, 6);
  const canopyGeo = new THREE.ConeGeometry(2.6, 7.8, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const rand = makeRng(1093 + Math.round(track.totalLength) + targetCount * 7);
  const b = track.bounds;
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const minClear = track.halfWidth + track.runoffWidth + minClearExtra;
  const coords: Array<{ x: number; z: number; s: number; tint: THREE.Color }> = [];

  const maxAttempts = targetCount * 4;
  for (let i = 0; i < maxAttempts && coords.length < targetCount; i++) {
    const x = b.minX - pad + rand() * (b.maxX - b.minX + pad * 2);
    const z = b.minZ - pad + rand() * (b.maxZ - b.minZ + pad * 2);
    if (!clearOfTrack(track, x, z, minClear, sLine.x, sLine.z, 64)) continue;
    coords.push({
      x,
      z,
      s: scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]),
      tint: new THREE.Color(palette[Math.floor(rand() * palette.length)]),
    });
  }

  if (coords.length === 0) return group;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, coords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, coords.length);
  const dummy = new THREE.Object3D();

  coords.forEach((t, i) => {
    dummy.position.set(t.x, 1.7 * t.s, t.z);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, 6.4 * t.s, t.z);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    canopies.setColorAt(i, t.tint);
  });

  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  group.add(trunks, canopies);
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
  pad = 150,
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
    const baseScale = bigCliff ? 4.5 + rand() * 8.5 : 3.2 + rand() * 7.2;
    rocks.push({
      x,
      z,
      sx: baseScale * (0.9 + rand() * 0.5),
      sy: baseScale * (0.65 + rand() * 0.85),
      sz: baseScale * (0.9 + rand() * 0.5),
      ry: rand() * Math.PI * 2,
      c: baseCol.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.1),
    });
  }

  if (rocks.length === 0) return group;
  const mesh = new THREE.InstancedMesh(geo, mat, rocks.length);
  const dummy = new THREE.Object3D();
  rocks.forEach((r, i) => {
    dummy.position.set(r.x, r.sy * 0.52, r.z);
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

export function buildUrbanBuildings(track: TrackData, facadeTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    color: 0xd0d8df,
    roughness: 0.78,
    metalness: 0.14,
  });
  const rand = makeRng(7013 + Math.round(track.totalLength));
  const b = track.bounds;
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const minClear = track.halfWidth + track.runoffWidth + 20;
  const items: Array<{ x: number; z: number; w: number; h: number; d: number; ry: number }> = [];

  for (let i = 0; i < 320 && items.length < 72; i++) {
    const x = b.minX - 150 + rand() * (b.maxX - b.minX + 300);
    const z = b.minZ - 150 + rand() * (b.maxZ - b.minZ + 300);
    if (!clearOfTrack(track, x, z, minClear, sLine.x, sLine.z, 72)) continue;
    const w = 14 + rand() * 18;
    const d = 14 + rand() * 18;
    const h = 14 + rand() * 34;
    items.push({ x, z, w, h, d, ry: Math.floor(rand() * 4) * (Math.PI / 2) });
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
  });
  mesh.computeBoundingSphere();
  group.add(mesh);
  return group;
}

/**
 * Instanced stadium floodlight towers using emissive heads (ZERO dynamic PointLights/SpotLights).
 */
export function buildNightLightTowers(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.28, 0.42, 14, 6);
  const armGeo = new THREE.BoxGeometry(3.4, 0.35, 0.6);
  const headGeo = new THREE.BoxGeometry(3.2, 0.9, 0.42);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.5, metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xeef6ff });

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

  pts.forEach((p, i) => {
    dummy.position.set(p.x, 7.0, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 14.0, p.z);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 14.2, p.z);
    dummy.rotation.set(0.32, p.yaw, 0);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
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
