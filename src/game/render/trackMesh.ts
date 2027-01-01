import * as THREE from 'three';
import type { TrackTheme } from '../../data/seasonTypes';
import { GAME_CONFIG } from '../core/config';
import type { TrackData } from '../core/types';
import { projectOntoTrack, sampleTrackAtS } from '../track/spline';
import type { ProceduralTextureSet } from './textures';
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
      // Right-hand cross (b-a) x (c-a) = +right x +forward = +Y (UP)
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
      // (c-a) x (b-a) = +forward x +up = +right (normal +n)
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

function buildKerbs(track: TrackData, kerbTexture: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: kerbTexture,
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const samples = track.samples;
  const n = samples.length;
  const kw = GAME_CONFIG.track.kerbWidth;
  const hw = track.halfWidth;
  const curvThresh = 0.0042;
  const y = GAME_CONFIG.track.surfaceY + 0.018;

  for (const side of [-1, 1]) {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vertBase = 0;

    for (let i = 0; i < n; i++) {
      const s0 = samples[i];
      const s1 = samples[(i + 1) % n];
      const curved = Math.abs(s0.curvature) > curvThresh || Math.abs(s1.curvature) > curvThresh;
      if (!curved) continue;

      const inner = side * (hw - 0.1);
      const outer = side * (hw + kw);
      const lo = side < 0 ? outer : inner;
      const ro = side < 0 ? inner : outer;

      const dist0 = s0.s;
      const dist1 = i === n - 1 ? track.totalLength : s1.s;

      positions.push(
        s0.x + s0.nx * lo, y, s0.z + s0.nz * lo,
        s0.x + s0.nx * ro, y, s0.z + s0.nz * ro,
        s1.x + s1.nx * lo, y, s1.z + s1.nz * lo,
        s1.x + s1.nx * ro, y, s1.z + s1.nz * ro,
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uvs.push(0, dist0 / 3.2, 1, dist0 / 3.2, 0, dist1 / 3.2, 1, dist1 / 3.2);
      indices.push(vertBase, vertBase + 1, vertBase + 2, vertBase + 1, vertBase + 3, vertBase + 2);
      vertBase += 4;
    }

    if (indices.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  return group;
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

  // 1. Wide surrounding ground plane centered on this circuit
  // Events 2 (valley), 3 (mountain), and 7 (coast) get gentle distant visual hills (no physics effect)
  const hasHills =
    theme?.style === 'valley' || theme?.style === 'mountain' || theme?.style === 'coast';
  const groundGeo = new THREE.PlaneGeometry(2400, 2400, hasHills ? 44 : 1, hasHills ? 44 : 1);
  groundGeo.rotateX(-Math.PI / 2);
  if (hasHills) {
    const pos = groundGeo.attributes.position as THREE.BufferAttribute;
    const minClear = hw + ro + 72;
    const hillAmp = theme?.style === 'mountain' ? 44 : theme?.style === 'coast' ? 24 : 28;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const proj = projectOntoTrack(track, wx, wz);
      const distOut = Math.max(0, Math.sqrt(proj.distSq) - minClear);
      if (distOut <= 0) {
        pos.setY(i, -0.04);
        continue;
      }
      // On coast, keep far eastern edge sloping gently toward the sea plane
      if (theme?.style === 'coast' && wx > track.bounds.maxX + 68) {
        pos.setY(i, -2.6);
        continue;
      }
      const blend = Math.min(1, distOut / 110);
      const wave =
        Math.sin(wx * 0.0085 + 0.7) * Math.cos(wz * 0.0072) * 0.65 +
        Math.sin(wx * 0.017 - wz * 0.013) * 0.35;
      const h = Math.max(0, wave + 0.55) * hillAmp * blend * blend;
      pos.setY(i, -0.04 + h);
    }
    groundGeo.computeVertexNormals();
  }
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.grassColor,
    color: theme ? new THREE.Color(theme.groundColor).lerp(new THREE.Color(0xffffff), 0.35) : 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(cx, -0.02, cz);
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Gravel runoff ribbon beneath asphalt edges
  const runoffGeo = buildRibbonGeometry(track, -(hw + ro), hw + ro, 0.0, 14);
  const runoffMat = new THREE.MeshStandardMaterial({
    map: textures.gravelColor,
    color: theme ? new THREE.Color(theme.gravelColor).lerp(new THREE.Color(0xffffff), 0.35) : 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
  });
  const runoff = new THREE.Mesh(runoffGeo, runoffMat);
  runoff.receiveShadow = true;
  group.add(runoff);

  // 3. Main asphalt ribbon (wet glossy sheen on Event 6 Bosque húmedo)
  const isWet = Boolean(theme?.wetAsphalt);
  const asphaltGeo = buildRibbonGeometry(track, -hw, hw, GAME_CONFIG.track.surfaceY, 18);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltColor,
    roughnessMap: isWet ? textures.wetAsphaltRoughness : textures.asphaltRoughness,
    color: isWet ? 0xdbe3e8 : 0xffffff,
    roughness: isWet ? 0.36 : 0.84,
    metalness: isWet ? 0.16 : 0.04,
  });
  const asphalt = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphalt.receiveShadow = true;
  group.add(asphalt);

  // 4. Red/white kerbs at corners
  group.add(buildKerbs(track, textures.kerbColor));

  // 5. Outer concrete/steel safety barriers (both sides of runoff)
  const wallMat = new THREE.MeshStandardMaterial({
    color: theme?.style === 'night' ? 0x626b75 : 0xbec5cc,
    roughness: 0.72,
    metalness: 0.18,
  });
  const barrierOffset = hw + ro;
  const wallH = GAME_CONFIG.track.barrierHeight;
  const innerWall = new THREE.Mesh(buildWallGeometry(track, -barrierOffset, wallH, 1), wallMat);
  const outerWall = new THREE.Mesh(buildWallGeometry(track, barrierOffset, wallH, -1), wallMat);
  group.add(innerWall, outerWall);

  // Barrier top accent rail along both walls for crisp motorsport sightlines
  const railMat = new THREE.MeshStandardMaterial({
    color: theme?.railAccent ?? '#FF5A36',
    roughness: 0.45,
    metalness: 0.25,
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

  // 7. Props: grid boxes, start gantry with lights, pit garages, chevrons & themed scenery
  const { group: propsGroup, startLights } = buildTrackProps(track, textures.buildingFacade, theme);
  group.add(propsGroup);

  return { group, startLights };
}
