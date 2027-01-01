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
import type { ProceduralTextureSet } from './textures';
import { buildNightLightPools } from './trackDetails';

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

function buildSectorArches(track: TrackData, accentHex: string, isNight = false): THREE.Group {
  const group = new THREE.Group();
  const span = track.halfWidth * 2 + 12;
  const mat = new THREE.MeshStandardMaterial({ color: 0x1d252e, roughness: 0.45, metalness: 0.65 });
  const stripeMat = isNight
    ? new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex).multiplyScalar(1.8), toneMapped: false })
    : new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35 });

  for (const frac of [0.33, 0.66]) {
    const s = sampleTrackAtS(track, track.totalLength * frac);
    const arch = new THREE.Group();
    arch.position.set(s.x, 0, s.z);
    arch.rotation.y = tangentToYaw(s.tx, s.tz);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 6.6, 1.05), mat);
      p.position.set(side * (span / 2), 3.3, 0);
      arch.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(span + 1.0, 0.95, 1.15), mat);
    bar.position.y = 6.35;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(span + 1.1, 0.24, 1.2), stripeMat);
    stripe.position.y = 6.85;
    arch.add(bar, stripe);
    group.add(arch);
  }
  return group;
}

/**
 * Rippled reflective coastal ocean extending far east to the horizon for Event 7.
 */
function buildCoastOcean(track: TrackData, waterBump: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const b = track.bounds;
  const waterGeo = new THREE.PlaneGeometry(3600, 4200);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x185d82,
    roughness: 0.16,
    metalness: 0.32,
    bumpMap: waterBump,
    bumpScale: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.5,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(b.maxX + 1845, -1.6, (b.minZ + b.maxZ) * 0.5);
  group.add(water);
  return group;
}

/**
 * Detailed tiered grandstand with structural steel trusses, LED fascia band, and varied spectators.
 */
function buildPackedGrandstandRow(
  track: TrackData,
  sDist: number,
  side: number,
  accentHex: string,
  isNight = false,
): THREE.Group {
  const group = new THREE.Group();
  const s = sampleTrackAtS(track, wrapS(sDist, track.totalLength));
  const yaw = tangentToYaw(s.tx, s.tz);
  const stand = new THREE.Group();
  stand.position.set(s.x + s.nx * side * 31, 0, s.z + s.nz * side * 31);
  stand.rotation.y = side > 0 ? yaw : yaw + Math.PI;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x6c7580 : 0xbac3cb,
    roughness: 0.84,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1a222a, roughness: 0.42, metalness: 0.58 });
  const accentMat = isNight
    ? new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex).multiplyScalar(1.6), toneMapped: false })
    : new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.36 });
  const crowdGeo = new THREE.BoxGeometry(0.52, 0.86, 0.44);
  const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.2, 86), concreteMat);
  base.position.y = 1.1;
  stand.add(base);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.6, 86), concreteMat);
  backWall.position.set(5.4, 5.2, 0);
  stand.add(backWall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.58, 88), roofMat);
  roof.position.set(0.4, 9.3, 0);
  roof.rotation.z = -0.05;
  stand.add(roof);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 88.2), accentMat);
  trim.position.set(-5.8, 9.6, 0);
  stand.add(trim);

  // Subtle underside interior strip light at night
  if (isNight) {
    const stripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff0d4).multiplyScalar(1.6),
      toneMapped: false,
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 82).rotateX(Math.PI / 2), stripMat);
    strip.position.set(-1.2, 8.85, 0);
    stand.add(strip);
  }

  const backPillarGeo = new THREE.BoxGeometry(0.46, 8.6, 0.46);
  for (const pz of [-40, -20, 0, 20, 40]) {
    const pillar = new THREE.Mesh(backPillarGeo, roofMat);
    pillar.position.set(4.8, 4.7, pz);
    stand.add(pillar);
    // Overhead truss brace connecting back pillar forward to roof edge
    const truss = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.28, 0.28), roofMat);
    truss.position.set(-0.2, 8.8, pz);
    truss.rotation.z = -0.05;
    stand.add(truss);
  }
  const frontPillarGeo = new THREE.BoxGeometry(0.46, 9.3, 0.46);
  for (const pz of [-42.5, 42.5]) {
    const endPillar = new THREE.Mesh(frontPillarGeo, roofMat);
    endPillar.position.set(-4.8, 4.8, pz);
    stand.add(endPillar);
  }

  const crowdColors = [0xff5a36, 0xf2f4f5, 0x77c7e8, 0xf2b84b, 0x83c99a, 0x3b4855, 0xe5484d, 0x9fa8b4];
  const perTier = 62;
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
      dummy.position.set(-3.2 + tier * 1.8 + ((j % 2) - 0.5) * 0.28, 3.45 + tier * 0.9, z);
      dummy.rotation.set(0, ((j * 13) % 5) * 0.08, 0);
      dummy.scale.set(0.88 + ((j * 3) % 3) * 0.1, 0.85 + ((j * 7 + tier) % 4) * 0.1, 1);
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
  textures: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const s = theme.style;

  if (s === 'meadow') {
    group.add(buildTestCones(track));
    group.add(buildBrakeMarkers(track, theme.railAccent));
    group.add(buildInstancedTrees(track, theme.treePalette, 110, 165));
    group.add(buildFlagsRow(track, theme.railAccent, 40));
  } else if (s === 'valley') {
    group.add(buildInstancedTrees(track, theme.treePalette, 210, 175, [0.95, 1.75]));
    group.add(buildInstancedRocks(track, 42, 0x878374, 155, 22));
    group.add(buildFlagsRow(track, theme.railAccent, 32));
  } else if (s === 'mountain') {
    group.add(buildInstancedRocks(track, 115, 0x767c82, 165, 16, true));
    group.add(buildInstancedTrees(track, theme.treePalette, 130, 155, [0.8, 1.45]));
    group.add(buildBrakeMarkers(track, theme.railAccent));
  } else if (s === 'urban') {
    group.add(buildUrbanBuildings(track, textures.buildingFacade, false));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.45, 1, theme.railAccent));
    group.add(buildFlagsRow(track, theme.railAccent, 26));
  } else if (s === 'speedway') {
    group.add(buildSectorArches(track, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.46, 1, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.14, -1, theme.railAccent));
    group.add(buildInstancedTrees(track, theme.treePalette, 120, 165));
    group.add(buildFlagsRow(track, theme.railAccent, 24));
  } else if (s === 'forest') {
    group.add(buildInstancedTrees(track, theme.treePalette, 280, 155, [1.05, 1.95], 11));
    group.add(buildInstancedRocks(track, 36, 0x565c58, 145, 16));
    group.add(buildBrakeMarkers(track, theme.railAccent));
  } else if (s === 'coast') {
    group.add(buildCoastOcean(track, textures.waterNormal));
    group.add(buildInstancedRocks(track, 78, 0xa2917a, 160, 18, true));
    group.add(buildFlagsRow(track, theme.railAccent, 18));
    group.add(buildInstancedTrees(track, theme.treePalette, 68, 145));
  } else if (s === 'night') {
    group.add(buildNightLightTowers(track, textures.glowSprite));
    group.add(buildNightLightPools(track, textures));
    group.add(buildSectorArches(track, theme.railAccent, true));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.48, 1, theme.railAccent, true));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.16, -1, theme.railAccent, true));
    group.add(buildFlagsRow(track, theme.railAccent, 30));
  } else if (s === 'technical') {
    group.add(buildBrakeMarkers(track, theme.railAccent));
    group.add(buildSectorArches(track, theme.railAccent));
    group.add(buildInstancedTrees(track, theme.treePalette, 140, 155));
    group.add(buildInstancedRocks(track, 38, 0x7d7265, 150, 18));
  } else if (s === 'championship') {
    group.add(buildSectorArches(track, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength - 42, 1, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.28, -1, theme.railAccent));
    group.add(buildPackedGrandstandRow(track, track.totalLength * 0.56, 1, theme.railAccent));
    group.add(buildFlagsRow(track, theme.railAccent, 16));
    group.add(buildInstancedTrees(track, theme.treePalette, 130, 165));
  }

  return group;
}
