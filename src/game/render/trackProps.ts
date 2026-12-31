import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { TrackData } from '../core/types';
import { projectOntoTrack, sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';

export interface StartLightsRef {
  bulbs: THREE.MeshStandardMaterial[];
  setCountdownState: (countdownValue: number, showGo: boolean) => void;
}

function buildGridBoxes(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf2f4f5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const barFrontGeo = new THREE.PlaneGeometry(2.1, 0.22);
  barFrontGeo.rotateX(-Math.PI / 2);
  const barSideGeo = new THREE.PlaneGeometry(0.18, 2.2);
  barSideGeo.rotateX(-Math.PI / 2);

  for (let slot = 0; slot < GAME_CONFIG.totalRiders; slot++) {
    const row = Math.floor(slot / 2);
    const col = slot % 2 === 0 ? -1 : 1;
    const sBehind =
      GAME_CONFIG.gridStartOffsetBehindLine +
      row * GAME_CONFIG.gridRowSpacing +
      (col === 1 ? 1.8 : 0);
    const s = sampleTrackAtS(track, wrapS(track.totalLength - sBehind, track.totalLength));
    const lat = col * GAME_CONFIG.gridColOffset;
    const box = new THREE.Group();
    box.position.set(s.x + s.nx * lat, GAME_CONFIG.track.surfaceY + 0.012, s.z + s.nz * lat);
    box.rotation.y = tangentToYaw(s.tx, s.tz);

    const front = new THREE.Mesh(barFrontGeo, mat);
    front.position.z = -1.25;
    const left = new THREE.Mesh(barSideGeo, mat);
    left.position.set(-0.96, 0, -0.2);
    const right = new THREE.Mesh(barSideGeo, mat);
    right.position.set(0.96, 0, -0.2);
    box.add(front, left, right);
    group.add(box);
  }

  return group;
}

function buildStartGantry(track: TrackData): { group: THREE.Group; lights: StartLightsRef } {
  const group = new THREE.Group();
  const s0 = sampleTrackAtS(track, 0);
  const span = track.halfWidth * 2 + 12;

  const anchor = new THREE.Group();
  anchor.position.set(s0.x, 0, s0.z);
  anchor.rotation.y = tangentToYaw(s0.tx, s0.tz);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x20272f,
    roughness: 0.42,
    metalness: 0.72,
  });
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: 0x181f26,
    roughness: 0.5,
    metalness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xff5a36,
    roughness: 0.4,
    metalness: 0.15,
  });

  // Left & right support towers
  const pillarGeo = new THREE.BoxGeometry(1.1, 7.6, 1.4);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(side * (span / 2), 3.8, 0);
    pillar.castShadow = true;
    anchor.add(pillar);
  }

  // Main overhead bridge
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 1.5, 1.9), fasciaMat);
  bridge.position.set(0, 7.1, 0);
  bridge.castShadow = true;
  anchor.add(bridge);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(span + 1.5, 0.24, 1.95), accentMat);
  stripe.position.set(0, 7.9, 0);
  anchor.add(stripe);

  // 3 countdown light housings facing approaching riders (+Z in local gantry space)
  const bulbs: THREE.MeshStandardMaterial[] = [];
  const podGeo = new THREE.BoxGeometry(1.15, 0.9, 0.35);
  const bulbGeo = new THREE.CircleGeometry(0.32, 16);
  for (let i = 0; i < 3; i++) {
    const pod = new THREE.Mesh(podGeo, steelMat);
    pod.position.set((i - 1) * 1.55, 6.2, 0.95);
    anchor.add(pod);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x22262a,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set((i - 1) * 1.55, 6.2, 1.14);
    anchor.add(bulb);
    bulbs.push(bulbMat);
  }

  group.add(anchor);

  const setCountdownState = (countdownValue: number, showGo: boolean): void => {
    for (let i = 0; i < bulbs.length; i++) {
      const m = bulbs[i];
      if (showGo) {
        m.color.setHex(0x83c99a);
        m.emissive.setHex(0x45d178);
        m.emissiveIntensity = 2.6;
      } else if (countdownValue > 0 && countdownValue <= 3) {
        const litCount = 4 - countdownValue; // 3 -> 1 lit, 2 -> 2 lit, 1 -> 3 lit
        if (i < litCount) {
          m.color.setHex(0xff4a36);
          m.emissive.setHex(0xff2a14);
          m.emissiveIntensity = 2.8;
        } else {
          m.color.setHex(0x282d33);
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      } else {
        m.color.setHex(0x282d33);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
  };

  return { group, lights: { bulbs, setCountdownState } };
}

function buildGrandstandAndGarages(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const yaw = tangentToYaw(sLine.tx, sLine.tz);

  // Main Grandstand on outer right of straightaway
  const stand = new THREE.Group();
  stand.position.set(sLine.x + sLine.nx * 31, 0, sLine.z + sLine.nz * 31);
  stand.rotation.y = yaw;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc5ccd3, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x202830, roughness: 0.45, metalness: 0.45 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b4855, roughness: 0.8 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 68), concreteMat);
  base.position.set(0, 1.1, 0);
  base.castShadow = true;
  stand.add(base);

  for (let tier = 0; tier < 4; tier++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 66), seatMat);
    step.position.set(-2.6 + tier * 1.9, 2.6 + tier * 0.9, 0);
    stand.add(step);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.45, 72), roofMat);
  roof.position.set(0.8, 9.5, 0);
  roof.rotation.z = 0.08;
  roof.castShadow = true;
  stand.add(roof);

  for (let z = -30; z <= 30; z += 15) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), roofMat);
    post.position.set(4.5, 5.7, z);
    stand.add(post);
  }
  group.add(stand);

  // Low pit garages on opposite (left) side of main straight
  const pit = new THREE.Group();
  pit.position.set(sLine.x - sLine.nx * 23, 0, sLine.z - sLine.nz * 23);
  pit.rotation.y = yaw;
  const pitBody = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.6, 56), concreteMat);
  pitBody.position.set(0, 2.3, 0);
  pitBody.castShadow = true;
  pit.add(pitBody);

  const pitFascia = new THREE.Mesh(
    new THREE.BoxGeometry(8.9, 0.9, 57),
    new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.42 }),
  );
  pitFascia.position.set(0, 4.9, 0);
  pit.add(pitFascia);
  group.add(pit);

  return group;
}

function buildCornerChevrons(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const boardGeo = new THREE.BoxGeometry(2.1, 0.85, 0.16);
  const postGeo = new THREE.BoxGeometry(0.12, 1.35, 0.12);
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xf2b84b, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x181f26, roughness: 0.6 });
  const outDist = track.halfWidth + track.runoffWidth + 0.9;

  for (let i = 0; i < track.samples.length; i += 9) {
    const s = track.samples[i];
    if (Math.abs(s.curvature) < 0.006) continue;
    // Place on outer edge of turn
    const outerSide = s.curvature > 0 ? -1 : 1;
    const sign = new THREE.Group();
    sign.position.set(s.x + s.nx * outerSide * outDist, 0, s.z + s.nz * outerSide * outDist);
    sign.rotation.y = tangentToYaw(s.tx, s.tz);

    const post = new THREE.Mesh(postGeo, darkMat);
    post.position.y = 0.68;
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.y = 1.65;
    sign.add(post, board);
    group.add(sign);
  }

  return group;
}

function buildInstancedTrees(track: TrackData): THREE.Group {
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.52, 3.2, 6);
  const canopyGeo = new THREE.ConeGeometry(2.6, 7.6, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const treeCoords: Array<{ x: number; z: number; scale: number; tint: THREE.Color }> = [];
  const palette = [0x3d5c38, 0x4b6b3f, 0x355031, 0x567346];
  let seed = 1093;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const minClear = track.halfWidth + track.runoffWidth + 14;
  for (let attempt = 0; attempt < 340 && treeCoords.length < 150; attempt++) {
    const x = -140 + rand() * 640;
    const z = -500 + rand() * 920;
    const proj = projectOntoTrack(track, x, z);
    if (Math.abs(proj.signedLateralOffset) < minClear) continue;
    // Keep straightaway grandstand/pit area clear
    if (x > -55 && x < 55 && z > -140 && z < 80) continue;

    treeCoords.push({
      x,
      z,
      scale: 0.85 + rand() * 0.65,
      tint: new THREE.Color(palette[Math.floor(rand() * palette.length)]),
    });
  }

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  const dummy = new THREE.Object3D();

  treeCoords.forEach((t, i) => {
    dummy.position.set(t.x, 1.6 * t.scale, t.z);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, 6.2 * t.scale, t.z);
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

export function buildTrackProps(track: TrackData): { group: THREE.Group; startLights: StartLightsRef } {
  const group = new THREE.Group();
  group.add(buildGridBoxes(track));
  const { group: gantry, lights } = buildStartGantry(track);
  group.add(gantry);
  group.add(buildGrandstandAndGarages(track));
  group.add(buildCornerChevrons(track));
  group.add(buildInstancedTrees(track));
  return { group, startLights: lights };
}
