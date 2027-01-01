import * as THREE from 'three';
import type { TrackTheme } from '../../data/seasonTypes';
import type { TrackData } from '../core/types';
import { sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';
import {
  buildFlagsRow,
  buildInstancedRocks,
  buildInstancedTrees,
  buildNightLightTowers,
  buildTestCones,
  buildUrbanBuildings,
} from './sceneryBuilders';

function makeMarkerTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181f26';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 122, 58);
    ctx.fillStyle = '#f2f4f5';
    ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildBrakeMarkers(track: TrackData, accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const labels = ['150', '100', '50'];
  const boardGeo = new THREE.BoxGeometry(1.8, 0.9, 0.14);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x20272f, roughness: 0.6 });
  const mats = labels.map(
    (l) => new THREE.MeshStandardMaterial({ map: makeMarkerTexture(l, accentHex), roughness: 0.5 }),
  );
  const postGeo = new THREE.BoxGeometry(0.12, 1.3, 0.12);
  const out = track.halfWidth + track.runoffWidth + 1.1;

  for (let i = 0; i < track.samples.length; i += 28) {
    const s = track.samples[i];
    const ahead = track.samples[(i + 18) % track.samples.length];
    if (Math.abs(ahead.curvature) < 0.0085) continue;
    const outer = ahead.curvature > 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) {
      const mS = sampleTrackAtS(track, wrapS(s.s - (2 - k) * 14, track.totalLength));
      const g = new THREE.Group();
      g.position.set(mS.x + mS.nx * outer * out, 0, mS.z + mS.nz * outer * out);
      g.rotation.y = tangentToYaw(mS.tx, mS.tz);
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 0.65;
      const board = new THREE.Mesh(boardGeo, mats[k]);
      board.position.y = 1.55;
      g.add(post, board);
      group.add(g);
    }
  }
  return group;
}

function buildSectorArches(track: TrackData, accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const span = track.halfWidth * 2 + 12;
  const mat = new THREE.MeshStandardMaterial({ color: 0x1d252e, roughness: 0.45, metalness: 0.65 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35 });

  for (const frac of [0.33, 0.66]) {
    const s = sampleTrackAtS(track, track.totalLength * frac);
    const arch = new THREE.Group();
    arch.position.set(s.x, 0, s.z);
    arch.rotation.y = tangentToYaw(s.tx, s.tz);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.4, 1.0), mat);
      p.position.set(side * (span / 2), 3.2, 0);
      arch.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(span + 1.0, 0.9, 1.1), mat);
    bar.position.y = 6.2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(span + 1.1, 0.22, 1.15), stripeMat);
    stripe.position.y = 6.7;
    arch.add(bar, stripe);
    group.add(arch);
  }
  return group;
}

function buildCoastOcean(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const b = track.bounds;
  const waterGeo = new THREE.PlaneGeometry(1800, 1800);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x26749e,
    roughness: 0.22,
    metalness: 0.35,
  });
  // Place ocean plane comfortably to the eastern side past the coastal cliff line
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(b.maxX + 945, -1.6, (b.minZ + b.maxZ) * 0.5);
  group.add(water);
  return group;
}

function buildPackedGrandstandRow(track: TrackData, sDist: number, side: number, accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const s = sampleTrackAtS(track, wrapS(sDist, track.totalLength));
  const yaw = tangentToYaw(s.tx, s.tz);
  const stand = new THREE.Group();
  stand.position.set(s.x + s.nx * side * 31, 0, s.z + s.nz * side * 31);
  stand.rotation.y = side > 0 ? yaw : yaw + Math.PI;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbac3cb, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1a222a, roughness: 0.45, metalness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 });
  const crowdGeo = new THREE.BoxGeometry(0.5, 0.85, 0.42);
  const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.2, 86), concreteMat);
  base.position.y = 1.1;
  stand.add(base);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.6, 86), concreteMat);
  backWall.position.set(5.4, 5.2, 0);
  stand.add(backWall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.55, 88), roofMat);
  roof.position.set(0.4, 9.25, 0);
  roof.rotation.z = -0.05;
  stand.add(roof);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 88.2), accentMat);
  trim.position.set(-5.7, 9.56, 0);
  stand.add(trim);

  // Structural steel roof pillars along the back and ends
  const backPillarGeo = new THREE.BoxGeometry(0.45, 8.6, 0.45);
  for (const pz of [-40, -20, 0, 20, 40]) {
    const pillar = new THREE.Mesh(backPillarGeo, roofMat);
    pillar.position.set(4.8, 4.7, pz);
    stand.add(pillar);
  }
  const frontPillarGeo = new THREE.BoxGeometry(0.45, 9.3, 0.45);
  for (const pz of [-42.5, 42.5]) {
    const endPillar = new THREE.Mesh(frontPillarGeo, roofMat);
    endPillar.position.set(-4.8, 4.8, pz);
    stand.add(endPillar);
  }

  // Instanced spectator dots across 5 packed tiers
  const crowdColors = [0xff5a36, 0xf2f4f5, 0x77c7e8, 0xf2b84b, 0x83c99a, 0x3b4855, 0xe5484d];
  const perTier = 58;
  const total = perTier * 5;
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, total);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let tier = 0; tier < 5; tier++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 84), concreteMat);
    step.position.set(-3.2 + tier * 1.8, 2.6 + tier * 0.9, 0);
    stand.add(step);
    for (let j = 0; j < perTier; j++) {
      const z = -40 + (j / (perTier - 1)) * 80;
      dummy.position.set(-3.2 + tier * 1.8 + ((j % 2) - 0.5) * 0.25, 3.45 + tier * 0.9, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 0.9 + ((j * 7 + tier) % 3) * 0.12, 1);
      dummy.updateMatrix();
      crowd.setMatrixAt(idx, dummy.matrix);
      crowd.setColorAt(idx, new THREE.Color(crowdColors[(idx * 5 + tier) % crowdColors.length]));
      idx++;
    }
  }
  crowd.computeBoundingSphere();
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  stand.add(crowd);
  group.add(stand);
  return group;
}

export function buildThemeScenery(
  track: TrackData,
  theme: TrackTheme,
  buildingFacade: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group();
  const s = theme.style;

  if (s === 'meadow') {
    group.add(buildTestCones(track));
    group.add(buildBrakeMarkers(track, theme.railAccent));
    group.add(buildInstancedTrees(track, theme.treePalette, 80, 140));
  } else if (s === 'valley') {
    group.add(buildInstancedTrees(track, theme.treePalette, 175, 160, [0.95, 1.7]));
    group.add(buildFlagsRow(track, theme.railAccent, 36));
  } else if (s === 'mountain') {
    group.add(buildInstancedRocks(track, 95, 0x7d8287, 155, 16));
    group.add(buildInstancedTrees(track, theme.treePalette, 105, 145, [0.8, 1.35]));
  } else if (s === 'urban') {
    group.add(buildUrbanBuildings(track, buildingFacade));
    group.add(buildFlagsRow(track, theme.railAccent, 30));
  } else if (s === 'speedway') {
    group.add(buildSectorArches(track, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.46, 1, theme.railAccent));
    group.add(buildInstancedTrees(track, theme.treePalette, 95, 145));
  } else if (s === 'forest') {
    group.add(buildInstancedTrees(track, theme.treePalette, 260, 145, [1.0, 1.9], 11));
  } else if (s === 'coast') {
    group.add(buildCoastOcean(track));
    group.add(buildInstancedRocks(track, 65, 0x9e927c, 150, 18, true));
    group.add(buildFlagsRow(track, theme.railAccent, 20));
    group.add(buildInstancedTrees(track, theme.treePalette, 48, 130));
  } else if (s === 'night') {
    group.add(buildNightLightTowers(track));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.48, 1, theme.railAccent));
    group.add(buildFlagsRow(track, theme.railAccent, 34));
  } else if (s === 'technical') {
    group.add(buildBrakeMarkers(track, theme.railAccent));
    group.add(buildSectorArches(track, theme.railAccent));
    group.add(buildInstancedTrees(track, theme.treePalette, 125, 140));
  } else if (s === 'championship') {
    group.add(buildSectorArches(track, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength - 42, 1, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.28, -1, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.56, 1, theme.railAccent));
    group.add(buildFlagsRow(track, theme.railAccent, 18));
    group.add(buildInstancedTrees(track, theme.treePalette, 95, 155));
  }

  return group;
}
