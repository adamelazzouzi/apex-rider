import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { TrackData } from '../core/types';
import { sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';
import type { ProceduralTextureSet } from './textures';

/**
 * Volumetric 3D beveled rumble kerbs (pianos) along corners so edges catch low sunlight
 * and cast crisp specular highlights instead of looking like flat paper stickers.
 */
export function buildVolumetricKerbs(track: TrackData, kerbTexture: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: kerbTexture,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const samples = track.samples;
  const n = samples.length;
  const kw = GAME_CONFIG.track.kerbWidth;
  const hw = track.halfWidth;
  const curvThresh = 0.0042;
  const baseY = GAME_CONFIG.track.surfaceY + 0.004;
  const apexY = GAME_CONFIG.track.surfaceY + 0.088;

  for (const side of [-1, 1]) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vb = 0;

    for (let i = 0; i < n; i++) {
      const s0 = samples[i];
      const s1 = samples[(i + 1) % n];
      if (Math.abs(s0.curvature) <= curvThresh && Math.abs(s1.curvature) <= curvThresh) continue;

      const d0 = side * (hw - 0.12); // flush inner edge on asphalt
      const d1 = side * (hw + kw * 0.48); // raised beveled crest
      const d2 = side * (hw + kw); // tapered outer shoulder into gravel

      const v0 = s0.s / 3.0;
      const v1 = (i === n - 1 ? track.totalLength : s1.s) / 3.0;

      // Keep consistent outward CCW winding for both sides
      const pts0 = [
        [d0, baseY, 0],
        [d1, apexY, 0.52],
        [d2, baseY - 0.01, 1.0],
      ];
      for (const [d, y, u] of pts0) {
        positions.push(s0.x + s0.nx * d, y, s0.z + s0.nz * d);
        uvs.push(u, v0);
      }
      for (const [d, y, u] of pts0) {
        positions.push(s1.x + s1.nx * d, y, s1.z + s1.nz * d);
        uvs.push(u, v1);
      }
      // Quad 1 (inner ramp) & Quad 2 (outer slope)
      if (side > 0) {
        indices.push(vb, vb + 1, vb + 3, vb + 1, vb + 4, vb + 3);
        indices.push(vb + 1, vb + 2, vb + 4, vb + 2, vb + 5, vb + 4);
      } else {
        indices.push(vb, vb + 3, vb + 1, vb + 1, vb + 3, vb + 4);
        indices.push(vb + 1, vb + 4, vb + 2, vb + 2, vb + 4, vb + 5);
      }
      vb += 6;
    }

    if (indices.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

/**
 * Darkened rubber skid marks laid along heavy braking entries before sharp corners.
 */
export function buildBrakingSkidMarks(track: TrackData, skidTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    map: skidTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const geo = new THREE.PlaneGeometry(track.halfWidth * 0.75, 22);
  geo.rotateX(-Math.PI / 2);

  const items: Array<{ x: number; z: number; yaw: number }> = [];
  for (let i = 0; i < track.samples.length; i += 24) {
    const ahead = track.samples[(i + 14) % track.samples.length];
    if (Math.abs(ahead.curvature) < 0.0085) continue;
    const s = track.samples[i];
    const outerLat = (ahead.curvature > 0 ? -1 : 1) * (track.halfWidth * 0.35);
    items.push({
      x: s.x + s.nx * outerLat,
      z: s.z + s.nz * outerLat,
      yaw: tangentToYaw(s.tx, s.tz),
    });
  }
  if (items.length === 0) return group;

  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((it, i) => {
    dummy.position.set(it.x, GAME_CONFIG.track.surfaceY + 0.016, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.computeBoundingSphere();
  group.add(mesh);
  return group;
}

/**
 * Instanced red/white/dark rubber tire-stack barriers along outer high-speed corner walls.
 */
export function buildTireBarriers(track: TrackData, accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.46, 0.46, 0.44, 10);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.04 });

  const outDist = track.halfWidth + track.runoffWidth - 0.52;
  const stacks: Array<{ x: number; z: number; c: THREE.Color }> = [];
  const accentCol = new THREE.Color(accentHex);
  const whiteCol = new THREE.Color('#dfe6ec');
  const rubberCol = new THREE.Color('#1d2228');

  for (let i = 0; i < track.samples.length; i += 2) {
    const s = track.samples[i];
    if (Math.abs(s.curvature) < 0.0075) continue;
    const outerSide = s.curvature > 0 ? -1 : 1;
    const blockIdx = Math.floor(i / 6) % 3;
    const col = blockIdx === 0 ? accentCol : blockIdx === 1 ? whiteCol : rubberCol;
    stacks.push({
      x: s.x + s.nx * outerSide * outDist,
      z: s.z + s.nz * outerSide * outDist,
      c: col,
    });
  }
  if (stacks.length === 0) return group;

  const mesh = new THREE.InstancedMesh(geo, mat, stacks.length * 2);
  const dummy = new THREE.Object3D();
  let idx = 0;
  stacks.forEach((st) => {
    for (let row = 0; row < 2; row++) {
      dummy.position.set(st.x, 0.22 + row * 0.44, st.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, row === 0 ? rubberCol : st.c);
      idx++;
    }
  });
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  return group;
}

/**
 * Instanced motorsport catch-fence panels & posts behind outer safety barriers on key zones.
 */
export function buildCatchFences(track: TrackData, fenceAlpha: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.14, 3.2, 0.14);
  const meshGeo = new THREE.PlaneGeometry(12.2, 2.2);
  meshGeo.rotateY(Math.PI / 2);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.48, metalness: 0.72 });
  const fenceMat = new THREE.MeshStandardMaterial({
    map: fenceAlpha,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.55,
    metalness: 0.65,
  });

  const wallH = GAME_CONFIG.track.barrierHeight;
  const outDist = track.halfWidth + track.runoffWidth + 0.35;
  const pts: Array<{ x: number; z: number; yaw: number }> = [];

  for (let i = 0; i < track.samples.length; i += 6) {
    const s = track.samples[i];
    // Continuous catch fencing on start/finish straight and fast bends
    const nearStart = s.s < 160 || s.s > track.totalLength - 180;
    const sharp = Math.abs(s.curvature) > 0.0068;
    if (!nearStart && !sharp) continue;
    for (const side of nearStart ? [-1, 1] : [s.curvature > 0 ? -1 : 1]) {
      pts.push({
        x: s.x + s.nx * side * outDist,
        z: s.z + s.nz * side * outDist,
        yaw: tangentToYaw(s.tx, s.tz),
      });
    }
  }
  if (pts.length === 0) return group;

  const posts = new THREE.InstancedMesh(postGeo, postMat, pts.length);
  const panels = new THREE.InstancedMesh(meshGeo, fenceMat, pts.length);
  const dummy = new THREE.Object3D();
  pts.forEach((p, i) => {
    dummy.position.set(p.x, wallH + 1.15, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    panels.setMatrixAt(i, dummy.matrix);
  });
  posts.computeBoundingSphere();
  panels.computeBoundingSphere();
  group.add(posts, panels);
  return group;
}

/**
 * Simulated road light-pool decals under night stadium floodlight towers (zero extra PointLights).
 */
export function buildNightLightPools(track: TrackData, textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const poolGeo = new THREE.PlaneGeometry(34, 34);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  const pts: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < track.samples.length; i += 22) {
    const s = track.samples[i];
    pts.push({ x: s.x, z: s.z });
  }
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, pts.length);
  const dummy = new THREE.Object3D();
  pts.forEach((p, i) => {
    dummy.position.set(p.x, GAME_CONFIG.track.surfaceY + 0.025, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
  });
  pools.computeBoundingSphere();
  group.add(pools);

  // Subtle start/finish overhead light wash
  const s0 = sampleTrackAtS(track, wrapS(track.totalLength - 18, track.totalLength));
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(track.halfWidth * 2.4, 42).rotateX(-Math.PI / 2), poolMat);
  wash.position.set(s0.x, GAME_CONFIG.track.surfaceY + 0.028, s0.z);
  wash.rotation.y = tangentToYaw(s0.tx, s0.tz);
  group.add(wash);
  return group;
}
