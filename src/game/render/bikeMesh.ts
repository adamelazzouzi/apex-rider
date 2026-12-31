import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { RiderState } from '../core/types';
import { buildRiderFigure } from './riderFigure';
import { createNumberPlateTexture } from './textures';

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
  plateTexture: THREE.CanvasTexture;
  fairingMat: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
}

const _white = new THREE.Color(0xffffff);

function buildWheel(radius: number, tireWidth: number, rimMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const tubeR = tireWidth * 0.5;
  const tireGeo = new THREE.TorusGeometry(radius - tubeR * 0.72, tubeR * 0.72, 12, 24);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(
    tireGeo,
    new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.88, metalness: 0.05 }),
  );
  tire.castShadow = true;
  group.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, tireWidth * 0.55, 16);
  rimGeo.rotateZ(Math.PI / 2);
  group.add(new THREE.Mesh(rimGeo, rimMat));

  const spokeGeo = new THREE.BoxGeometry(0.035, radius * 1.15, 0.045);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    group.add(spoke);
  }

  const discGeo = new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.015, 16);
  discGeo.rotateZ(Math.PI / 2);
  const discMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.28, metalness: 0.88 });
  for (const side of [-1, 1]) {
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.x = side * tireWidth * 0.48;
    group.add(disc);
  }
  return group;
}

export function createBikeRig(rider: RiderState, shadowTexture: THREE.Texture): BikeRig {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const shadowGeo = new THREE.PlaneGeometry(1.45, 2.75);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowDisc = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const wheelR = GAME_CONFIG.bike.wheelRadius;
  const frontZ = -0.72;
  const rearZ = 0.72;

  const baseColor = new THREE.Color(rider.primaryColor);
  const fairingMat = new THREE.MeshPhysicalMaterial({
    color: baseColor.clone(),
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.35, metalness: 0.82 });
  const accentMat = new THREE.MeshStandardMaterial({ color: rider.accentColor, roughness: 0.38, metalness: 0.15 });
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x8f98a2, roughness: 0.26, metalness: 0.9 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x101822,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rider.isPlayer ? 0xff5a36 : 0x3b444d,
    roughness: 0.3,
    metalness: 0.72,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x8a1111,
    emissive: 0xff2211,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  const frontWheel = buildWheel(wheelR, 0.14, rimMat);
  frontWheel.position.set(0, wheelR, frontZ);
  const rearWheel = buildWheel(wheelR, 0.2, rimMat);
  rearWheel.position.set(0, wheelR, rearZ);
  leanGroup.add(frontWheel, rearWheel);

  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.65), frameMat);
  swingarm.position.set(0, wheelR + 0.04, rearZ - 0.28);
  swingarm.rotation.x = 0.08;
  swingarm.castShadow = true;
  leanGroup.add(swingarm);

  const forkGeo = new THREE.CylinderGeometry(0.028, 0.026, 0.62, 10);
  for (const side of [-1, 1]) {
    const fork = new THREE.Mesh(forkGeo, exhaustMat);
    fork.position.set(side * 0.11, wheelR + 0.24, frontZ + 0.14);
    fork.rotation.x = -0.38;
    leanGroup.add(fork);
  }

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.62), frameMat);
  engine.position.set(0, 0.45, 0.05);
  engine.castShadow = true;
  leanGroup.add(engine);

  const lowerFairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.92), fairingMat);
  lowerFairing.position.set(0, 0.56, -0.14);
  lowerFairing.rotation.x = 0.08;
  lowerFairing.castShadow = true;
  leanGroup.add(lowerFairing);

  const noseGeo = new THREE.CylinderGeometry(0.11, 0.22, 0.52, 8);
  noseGeo.rotateX(Math.PI / 2 - 0.22);
  const nose = new THREE.Mesh(noseGeo, fairingMat);
  nose.position.set(0, 0.84, -0.58);
  nose.castShadow = true;
  leanGroup.add(nose);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.62), accentMat);
  strip.position.set(0, 0.64, -0.16);
  strip.rotation.x = -0.12;
  leanGroup.add(strip);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.52), fairingMat);
  tank.position.set(0, 0.86, 0.02);
  tank.rotation.x = 0.14;
  tank.castShadow = true;
  leanGroup.add(tank);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.58), fairingMat);
  tail.position.set(0, 0.86, 0.64);
  tail.rotation.x = -0.26;
  tail.castShadow = true;
  leanGroup.add(tail);

  const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.04), brakeLightMat);
  brakeLight.position.set(0, 0.91, 0.93);
  leanGroup.add(brakeLight);

  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.38), visorMat);
  windscreen.position.set(0, 1.02, -0.45);
  windscreen.rotation.x = 0.72;
  leanGroup.add(windscreen);

  const exhaustGeo = new THREE.CylinderGeometry(0.05, 0.042, 0.52, 10);
  exhaustGeo.rotateX(Math.PI / 2 + 0.22);
  const exhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
  exhaust.position.set(0.23, 0.54, 0.56);
  leanGroup.add(exhaust);

  const plateTexture = createNumberPlateTexture(
    rider.number,
    rider.isPlayer ? '#F2F4F5' : '#1B232B',
    rider.isPlayer ? '#101418' : '#F2F4F5',
  );
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTexture,
    roughness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.17), plateMat);
  rearPlate.position.set(0, 0.81, 0.945);
  rearPlate.rotation.x = -0.22;
  leanGroup.add(rearPlate);

  for (const side of [-1, 1]) {
    const sPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.18), plateMat);
    sPlate.position.set(side * 0.236, 0.62, -0.18);
    sPlate.rotation.y = side * (Math.PI / 2);
    leanGroup.add(sPlate);
  }

  // Twin subtle headlights on nose front
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf2f4f5,
    emissive: 0xe6f1ff,
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.03), headlightMat);
    lamp.position.set(side * 0.085, 0.84, -0.82);
    leanGroup.add(lamp);
  }

  leanGroup.add(buildRiderFigure(rider, fairingMat, visorMat));

  return { root, leanGroup, frontWheel, rearWheel, brakeLightMat, plateTexture, fairingMat, baseColor };
}

export function syncBikeRig(rig: BikeRig, rider: RiderState, isBraking: boolean): void {
  rig.root.position.set(rider.x, 0, rider.z);
  rig.root.rotation.y = rider.yaw;
  rig.leanGroup.rotation.z = -rider.leanAngle;
  rig.frontWheel.rotation.x = -rider.wheelAngle;
  rig.rearWheel.rotation.x = -rider.wheelAngle;
  rig.brakeLightMat.emissiveIntensity = isBraking ? 2.4 : 0.28;
  rig.fairingMat.color.copy(rig.baseColor);
  if (rider.hitFlashTimer > 0) rig.fairingMat.color.lerp(_white, 0.65);
  rig.leanGroup.visible = rider.recovering ? Math.floor(rider.recoveryTimer * 10) % 2 === 0 : true;
}
