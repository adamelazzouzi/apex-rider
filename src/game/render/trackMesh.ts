import * as THREE from 'three';
import type { TrackTheme } from '../../data/seasonTypes';
import { GAME_CONFIG } from '../core/config';
import type { TrackData } from '../core/types';
import { projectOntoTrack, sampleTrackAtS } from '../track/spline';
import { buildHorizonBackdrop } from './horizonBuilders';
import type { ProceduralTextureSet } from './textures';
import {
  buildBrakingSkidMarks,
  buildCatchFences,
  buildTireBarriers,
  buildVolumetricKerbs,
} from './trackDetails';
import { buildTrackProps, type StartLightsRef } from './trackProps';

function buildRibbonGeometry(
  track: TrackData,
  leftOffset: number,
  rightOffset: number,
  y: number,
  uvLengthScale: number,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const dist = i === n ? track.totalLength : s.s;
    const lx = s.x + s.nx * leftOffset;
    const lz = s.z + s.nz * leftOffset;
    const rx = s.x + s.nx * rightOffset;
    const rz = s.z + s.nz * rightOffset;

    positions.push(lx, y, lz, rx, y, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    const v = dist / uvLengthScale;
    uvs.push(0, v, 1, v);

    if (i < n) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildWallGeometry(
  track: TrackData,
  offset: number,
  height: number,
  facingSign: number,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const dist = i === n ? track.totalLength : s.s;
    const bx = s.x + s.nx * offset;
    const bz = s.z + s.nz * offset;
    const nx = s.nx * facingSign;
    const nz = s.nz * facingSign;

    positions.push(bx, 0, bz, bx, height, bz);
    normals.push(nx, 0, nz, nx, 0, nz);
    const u = dist / 8;
    uvs.push(u, 0, u, 1);

    if (i < n) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (facingSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export interface TrackBuildResult {
  group: THREE.Group;
  startLights: StartLightsRef;
}

export function buildTrackScene(
  track: TrackData,
  textures: ProceduralTextureSet,
  theme?: TrackTheme,
): TrackBuildResult {
  const group = new THREE.Group();
  const hw = track.halfWidth;
  const ro = track.runoffWidth;
  const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
  const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;

  // 1. Wide sculpted terrain mesh extending well past the 360° horizon ring
  const style = theme?.style;
  const hasHills =
    style === 'valley' ||
    style === 'mountain' ||
    style === 'coast' ||
    style === 'forest' ||
    style === 'championship' ||
    style === 'technical';
  const groundGeo = new THREE.PlaneGeometry(3200, 3200, hasHills ? 48 : 1, hasHills ? 48 : 1);
  groundGeo.rotateX(-Math.PI / 2);
  if (hasHills) {
    const pos = groundGeo.attributes.position as THREE.BufferAttribute;
    const minClear = hw + ro + 72;
    const hillAmp =
      style === 'mountain' ? 48 : style === 'valley' ? 32 : style === 'championship' ? 28 : 22;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const proj = projectOntoTrack(track, wx, wz);
      const distOut = Math.max(0, Math.sqrt(proj.distSq) - minClear);
      if (distOut <= 0) {
        pos.setY(i, -0.04);
        continue;
      }
      if (style === 'coast' && wx > track.bounds.maxX + 68) {
        pos.setY(i, -3.2);
        continue;
      }
      const blend = Math.min(1, distOut / 120);
      const wave =
        Math.sin(wx * 0.0085 + 0.7) * Math.cos(wz * 0.0072) * 0.65 +
        Math.sin(wx * 0.017 - wz * 0.013) * 0.35;
      pos.setY(i, -0.04 + Math.max(0, wave + 0.55) * hillAmp * blend * blend);
    }
    groundGeo.computeVertexNormals();
  }
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.grassColor,
    color: theme ? new THREE.Color(theme.groundColor).lerp(new THREE.Color(0xffffff), 0.35) : 0xffffff,
    roughness: theme?.wetAsphalt ? 0.78 : 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(cx, -0.02, cz);
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Runoff gravel / sand trap ribbon with stone relief bump
  const runoffGeo = buildRibbonGeometry(track, -(hw + ro), hw + ro, 0.0, 14);
  const runoffMat = new THREE.MeshStandardMaterial({
    map: textures.gravelColor,
    bumpMap: textures.gravelBump,
    bumpScale: 0.035,
    color: theme ? new THREE.Color(theme.gravelColor).lerp(new THREE.Color(0xffffff), 0.35) : 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
  });
  const runoff = new THREE.Mesh(runoffGeo, runoffMat);
  runoff.receiveShadow = true;
  group.add(runoff);

  // 3. Main asphalt ribbon with aggregate bump + wet mirror puddles on Event 6
  const isWet = Boolean(theme?.wetAsphalt);
  const asphaltGeo = buildRibbonGeometry(track, -hw, hw, GAME_CONFIG.track.surfaceY, 18);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltColor,
    bumpMap: textures.asphaltBump,
    bumpScale: isWet ? 0.014 : 0.028,
    roughnessMap: isWet ? textures.wetAsphaltRoughness : textures.asphaltRoughness,
    color: isWet ? 0xadb8c4 : 0xffffff,
    roughness: isWet ? 0.42 : 0.86,
    metalness: isWet ? 0.22 : 0.04,
    envMapIntensity: isWet ? 1.85 : 0.8,
  });
  const asphalt = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphalt.receiveShadow = true;
  group.add(asphalt);

  // 4. Braking zone skid decals & volumetric 3D beveled kerbs (pianos)
  group.add(buildBrakingSkidMarks(track, textures.skidMark));
  group.add(buildVolumetricKerbs(track, textures.kerbColor));

  // 5. Textured concrete/steel safety barriers + tire stacks + catch fencing
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.barrierColor,
    color: style === 'night' ? 0x626b75 : 0xffffff,
    roughness: 0.72,
    metalness: 0.16,
  });
  const barrierOffset = hw + ro;
  const wallH = GAME_CONFIG.track.barrierHeight;
  const innerWall = new THREE.Mesh(buildWallGeometry(track, -barrierOffset, wallH, 1), wallMat);
  const outerWall = new THREE.Mesh(buildWallGeometry(track, barrierOffset, wallH, -1), wallMat);
  group.add(innerWall, outerWall);

  const railMat = new THREE.MeshStandardMaterial({
    color: theme?.railAccent ?? '#FF5A36',
    roughness: 0.44,
    metalness: 0.26,
  });
  const leftCap = new THREE.Mesh(
    buildRibbonGeometry(track, -barrierOffset - 0.35, -barrierOffset + 0.35, wallH + 0.01, 20),
    railMat,
  );
  const rightCap = new THREE.Mesh(
    buildRibbonGeometry(track, barrierOffset - 0.35, barrierOffset + 0.35, wallH + 0.01, 20),
    railMat,
  );
  group.add(leftCap, rightCap);

  group.add(buildTireBarriers(track, theme?.railAccent ?? '#FF5A36'));
  group.add(buildCatchFences(track, textures.fenceAlpha));

  // 6. Start/finish checkered line decal
  const s0 = sampleTrackAtS(track, 0);
  const lineGeo = new THREE.PlaneGeometry(hw * 2 - 0.2, 2.8);
  lineGeo.rotateX(-Math.PI / 2);
  const lineMat = new THREE.MeshStandardMaterial({
    map: textures.finishLineColor,
    color: 0xffffff,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const lineMesh = new THREE.Mesh(lineGeo, lineMat);
  lineMesh.position.set(s0.x, GAME_CONFIG.track.surfaceY + 0.015, s0.z);
  lineMesh.rotation.y = Math.atan2(-s0.tx, -s0.tz);
  lineMesh.receiveShadow = true;
  group.add(lineMesh);

  // 7. 360° distant horizon backdrop (mountains, treeline belt, skyline)
  if (theme) {
    group.add(buildHorizonBackdrop(track, theme, textures));
  }

  // 8. Props: grid boxes, start gantry with lights, pit garages, chevrons & themed landmarks
  const { group: propsGroup, startLights } = buildTrackProps(track, textures, theme);
  group.add(propsGroup);

  return { group, startLights };
}
