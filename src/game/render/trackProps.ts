import * as THREE from 'three';
import type { TrackTheme } from '../../data/seasonTypes';
import { GAME_CONFIG } from '../core/config';
import type { TrackData } from '../core/types';
import { sampleTrackAtS, tangentToYaw, wrapS } from '../track/spline';
import { buildThemeScenery } from './sceneryLandmarks';
import type { ProceduralTextureSet } from './textures';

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

function buildStartGantry(
  track: TrackData,
  accentHex: string,
): { group: THREE.Group; lights: StartLightsRef } {
  const group = new THREE.Group();
  const s0 = sampleTrackAtS(track, 0);
  const span = track.halfWidth * 2 + 12;

  const anchor = new THREE.Group();
  anchor.position.set(s0.x, 0, s0.z);
  anchor.rotation.y = tangentToYaw(s0.tx, s0.tz);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x20272f, roughness: 0.42, metalness: 0.72 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x181f26, roughness: 0.5, metalness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4, metalness: 0.15 });

  const pillarGeo = new THREE.BoxGeometry(1.1, 7.6, 1.4);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(side * (span / 2), 3.8, 0);
    pillar.castShadow = true;
    anchor.add(pillar);
  }

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 1.5, 1.9), fasciaMat);
  bridge.position.set(0, 7.1, 0);
  bridge.castShadow = true;
  anchor.add(bridge);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(span + 1.5, 0.24, 1.95), accentMat);
  stripe.position.set(0, 7.9, 0);
  anchor.add(stripe);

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
        const litCount = 4 - countdownValue;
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

function buildPitGarages(
  track: TrackData,
  accentHex: string,
  expanded: boolean,
  pitFacadeTex: THREE.Texture,
  isNight: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const sLine = sampleTrackAtS(track, wrapS(track.totalLength - 42, track.totalLength));
  const yaw = tangentToYaw(sLine.tx, sLine.tz);
  const pit = new THREE.Group();
  pit.position.set(sLine.x - sLine.nx * 24, 0, sLine.z - sLine.nz * 24);
  pit.rotation.y = yaw;

  const facadeMat = new THREE.MeshStandardMaterial({
    map: pitFacadeTex,
    color: isNight ? 0x9aa4b0 : 0xffffff,
    emissive: isNight ? new THREE.Color(0xffdfa8) : new THREE.Color(0x000000),
    ...(isNight ? { emissiveMap: pitFacadeTex } : {}),
    emissiveIntensity: isNight ? 0.42 : 0,
    roughness: 0.72,
    metalness: 0.14,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x5c646e : 0xc5ccd3,
    roughness: 0.85,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x202830,
    emissive: isNight ? new THREE.Color(0x6c8ca8) : new THREE.Color(0x000000),
    emissiveIntensity: isNight ? 0.5 : 0,
    roughness: 0.42,
    metalness: 0.48,
  });
  const len = expanded ? 86 : 56;
  const height = expanded ? 6.6 : 4.9;

  const pitBody = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, height, len),
    [facadeMat, facadeMat, concreteMat, concreteMat, concreteMat, concreteMat],
  );
  pitBody.position.set(0, height / 2, 0);
  pitBody.castShadow = true;
  pit.add(pitBody);

  const pitFascia = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 0.95, len + 1.1),
    isNight
      ? new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex).multiplyScalar(1.35), toneMapped: false })
      : new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 }),
  );
  pitFascia.position.set(0, height + 0.45, 0);
  pit.add(pitFascia);

  // Subtle roof overhang & mechanical HVAC boxes for realistic silhouette
  const roofUnitGeo = new THREE.BoxGeometry(2.8, 1.1, 4.2);
  for (const uz of [-len * 0.24, len * 0.18]) {
    const unit = new THREE.Mesh(roofUnitGeo, concreteMat);
    unit.position.set(0, height + 1.4, uz);
    pit.add(unit);
  }

  // Race control tower for Speedway, Night & Championship events
  if (expanded) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 16.5, 12), concreteMat);
    tower.position.set(-1.5, 8.25, -len * 0.42);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(8.35, 3.2, 12.25), darkMat);
    glass.position.set(-1.5, 14.2, -len * 0.42);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.7, 12.8), concreteMat);
    cap.position.set(-1.5, 16.7, -len * 0.42);
    pit.add(tower, glass, cap);
  }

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

  const pts: Array<{ x: number; z: number; yaw: number }> = [];
  for (let i = 0; i < track.samples.length; i += 9) {
    const s = track.samples[i];
    if (Math.abs(s.curvature) < 0.006) continue;
    const outerSide = s.curvature > 0 ? -1 : 1;
    pts.push({
      x: s.x + s.nx * outerSide * outDist,
      z: s.z + s.nz * outerSide * outDist,
      yaw: tangentToYaw(s.tx, s.tz),
    });
  }
  if (pts.length === 0) return group;

  const posts = new THREE.InstancedMesh(postGeo, darkMat, pts.length);
  const boards = new THREE.InstancedMesh(boardGeo, boardMat, pts.length);
  const dummy = new THREE.Object3D();
  pts.forEach((p, i) => {
    dummy.position.set(p.x, 0.68, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 1.65, p.z);
    dummy.updateMatrix();
    boards.setMatrixAt(i, dummy.matrix);
  });
  posts.computeBoundingSphere();
  boards.computeBoundingSphere();
  group.add(posts, boards);
  return group;
}

export function buildTrackProps(
  track: TrackData,
  textures: ProceduralTextureSet,
  theme?: TrackTheme,
): { group: THREE.Group; startLights: StartLightsRef } {
  const accentHex = theme?.railAccent ?? '#FF5A36';
  const isNight = Boolean(theme?.style === 'night');
  const group = new THREE.Group();
  group.add(buildGridBoxes(track));
  const { group: gantry, lights } = buildStartGantry(track, accentHex);
  group.add(gantry);

  const isExpanded =
    theme?.style === 'speedway' || theme?.style === 'championship' || theme?.style === 'night';
  group.add(buildPitGarages(track, accentHex, isExpanded, textures.pitFacade, isNight));
  group.add(buildCornerChevrons(track));

  if (theme) {
    group.add(buildThemeScenery(track, theme, textures));
  }
  return { group, startLights: lights };
}
