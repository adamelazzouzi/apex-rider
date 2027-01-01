import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { RiderState } from '../core/types';
import { mergeStaticMeshes } from './mergeStaticMeshes';
import { buildRiderFigure, syncRiderTuck, type RiderRig } from './riderFigure';
import { createNumberPlateTexture } from './textures';

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  riderRig: RiderRig;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
  plateTexture: THREE.CanvasTexture;
  fairingMat: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
}

const _white = new THREE.Color(0xffffff);

function buildWheel(radius: number, tireWidth: number, rimMat: THREE.Material, isFront: boolean): THREE.Group {
  const group = new THREE.Group();
  const tubeR = tireWidth * 0.5;
  const tireGeo = new THREE.TorusGeometry(radius - tubeR * 0.72, tubeR * 0.72, 12, 24);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(
    tireGeo,
    new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.88, metalness: 0.05 }),
  );
  tire.castShadow = true;
  group.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, tireWidth * 0.52, 16);
  rimGeo.rotateZ(Math.PI / 2);
  group.add(new THREE.Mesh(rimGeo, rimMat));

  const spokeGeo = new THREE.BoxGeometry(0.032, radius * 1.15, 0.04);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    group.add(spoke);
  }

  // Ventilated dual brake discs (larger up front) + carrier ring
  const discR = isFront ? radius * 0.52 : radius * 0.36;
  const discGeo = new THREE.RingGeometry(discR * 0.58, discR, 20);
  discGeo.rotateY(Math.PI / 2);
  const discMat = new THREE.MeshStandardMaterial({
    color: 0xb6c0ca,
    roughness: 0.24,
    metalness: 0.9,
    side: THREE.DoubleSide,
  });
  const carrierMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.4, metalness: 0.8 });
  const carrierGeo = new THREE.CylinderGeometry(discR * 0.58, discR * 0.58, 0.014, 14);
  carrierGeo.rotateZ(Math.PI / 2);
  for (const side of isFront ? [-1, 1] : [1]) {
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.x = side * tireWidth * 0.52;
    const carrier = new THREE.Mesh(carrierGeo, carrierMat);
    carrier.position.x = side * tireWidth * 0.5;
    group.add(disc, carrier);
  }
  return group;
}

function buildSideFairingShape(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.52, 0.14);
  shape.lineTo(0.42, 0.02);
  shape.lineTo(0.66, 0.18);
  shape.lineTo(0.56, 0.44);
  shape.lineTo(0.18, 0.48);
  shape.lineTo(-0.34, 0.38);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function createBikeRig(rider: RiderState, shadowTexture: THREE.Texture): BikeRig {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const shadowGeo = new THREE.PlaneGeometry(1.45, 2.75);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowDisc = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.54, depthWrite: false }),
  );
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const wheelR = GAME_CONFIG.bike.wheelRadius;
  const frontZ = -0.74;
  const rearZ = 0.72;

  const baseColor = new THREE.Color(rider.primaryColor);
  const fairingMat = new THREE.MeshPhysicalMaterial({
    color: baseColor.clone(),
    roughness: 0.25,
    metalness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.34, metalness: 0.85 });
  const forkGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4a64a, roughness: 0.26, metalness: 0.88 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.35, metalness: 0.82 });
  const accentMat = new THREE.MeshStandardMaterial({ color: rider.accentColor, roughness: 0.36, metalness: 0.18 });
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.24, metalness: 0.92 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1620,
    roughness: 0.06,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.8,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rider.isPlayer ? 0xff5a36 : 0x3b444d,
    roughness: 0.28,
    metalness: 0.74,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x8a1111,
    emissive: 0xff2211,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  const frontWheel = buildWheel(wheelR, 0.14, rimMat, true);
  frontWheel.position.set(0, wheelR, frontZ);
  const rearWheel = buildWheel(wheelR, 0.21, rimMat, false);
  rearWheel.position.set(0, wheelR, rearZ);
  leanGroup.add(frontWheel, rearWheel);

  // Sculpted aluminum swingarm
  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.66), frameMat);
  swingarm.position.set(0, wheelR + 0.04, rearZ - 0.29);
  swingarm.rotation.x = 0.08;
  swingarm.castShadow = true;
  leanGroup.add(swingarm);

  // Inverted USD front forks (gold upper tubes + chrome lower sliders + brake calipers + handlebars)
  const upperForkGeo = new THREE.CylinderGeometry(0.029, 0.026, 0.38, 10);
  const lowerForkGeo = new THREE.CylinderGeometry(0.022, 0.021, 0.34, 10);
  const caliperGeo = new THREE.BoxGeometry(0.04, 0.085, 0.065);
  const barGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8);
  for (const side of [-1, 1]) {
    const forkGroup = new THREE.Group();
    forkGroup.position.set(side * 0.115, wheelR + 0.25, frontZ + 0.15);
    forkGroup.rotation.x = -0.38;
    const upper = new THREE.Mesh(upperForkGeo, forkGoldMat);
    upper.position.y = 0.14;
    const lower = new THREE.Mesh(lowerForkGeo, exhaustMat);
    lower.position.y = -0.14;
    forkGroup.add(upper, lower);
    leanGroup.add(forkGroup);

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(side * 0.09, wheelR + 0.06, frontZ + 0.11);
    leanGroup.add(caliper);

    const clipOn = new THREE.Mesh(barGeo, frameMat);
    clipOn.rotation.z = Math.PI / 2 - side * 0.18;
    clipOn.rotation.y = side * 0.28;
    clipOn.position.set(side * 0.22, 0.96, -0.34);
    leanGroup.add(clipOn);
  }

  // Front mudguard hugging tire
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.38), fairingMat);
  fender.position.set(0, wheelR + 0.33, frontZ + 0.02);
  fender.rotation.x = -0.18;
  leanGroup.add(fender);

  // Inner core engine & belly pan
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.34, 0.64), frameMat);
  engine.position.set(0, 0.44, 0.04);
  engine.castShadow = true;
  leanGroup.add(engine);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.86), frameMat);
  bellyPan.position.set(0, 0.32, -0.06);
  leanGroup.add(bellyPan);

  // Sculpted extruded left/right fairing panels
  const sideFairingGeo = buildSideFairingShape();
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(sideFairingGeo, fairingMat);
    panel.position.set(side < 0 ? -0.225 : 0.155, 0.35, 0.16);
    panel.castShadow = true;
    leanGroup.add(panel);
  }

  // Tapered aero nose cowl
  const noseGeo = new THREE.CylinderGeometry(0.085, 0.21, 0.56, 8);
  noseGeo.rotateX(Math.PI / 2 - 0.24);
  const nose = new THREE.Mesh(noseGeo, fairingMat);
  nose.scale.set(1.06, 0.82, 1);
  nose.position.set(0, 0.83, -0.58);
  nose.castShadow = true;
  leanGroup.add(nose);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.055, 0.58), accentMat);
  strip.position.set(0, 0.66, -0.12);
  strip.rotation.x = -0.14;
  leanGroup.add(strip);

  // Sculpted fuel tank & sharp tail section
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.23, 0.52), fairingMat);
  tank.position.set(0, 0.86, 0.02);
  tank.rotation.x = 0.15;
  tank.castShadow = true;
  leanGroup.add(tank);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.64, 4), fairingMat);
  tail.rotation.x = Math.PI / 2 - 0.26;
  tail.rotation.y = Math.PI / 4;
  tail.scale.set(1.1, 0.68, 1);
  tail.position.set(0, 0.9, 0.68);
  tail.castShadow = true;
  leanGroup.add(tail);

  const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.04), brakeLightMat);
  brakeLight.position.set(0, 0.93, 0.92);
  leanGroup.add(brakeLight);

  // Curved tinted racing windscreen
  const screenGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.4, 10, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  screenGeo.rotateX(Math.PI / 2 - 0.78);
  const windscreen = new THREE.Mesh(screenGeo, visorMat);
  windscreen.position.set(0, 0.98, -0.44);
  leanGroup.add(windscreen);

  // Upswept race exhaust canister
  const exhaustGeo = new THREE.CylinderGeometry(0.052, 0.04, 0.54, 10);
  exhaustGeo.rotateX(Math.PI / 2 + 0.26);
  const exhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
  exhaust.position.set(0.24, 0.55, 0.56);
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
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.16), plateMat);
  rearPlate.position.set(0, 0.82, 0.94);
  rearPlate.rotation.x = -0.22;
  leanGroup.add(rearPlate);

  for (const side of [-1, 1]) {
    const sPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.17), plateMat);
    sPlate.position.set(side * 0.246, 0.63, -0.16);
    sPlate.rotation.y = side * (Math.PI / 2);
    leanGroup.add(sPlate);
  }

  // Twin aggressive headlights on nose front
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf2f4f5,
    emissive: 0xe6f1ff,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.04, 0.03), headlightMat);
    lamp.position.set(side * 0.085, 0.83, -0.84);
    lamp.rotation.z = side * -0.15;
    leanGroup.add(lamp);
  }

  const riderRig = buildRiderFigure(rider, fairingMat, visorMat);
  leanGroup.add(riderRig.group);

  // Batch static sub-meshes per material to dramatically reduce draw calls across 8 bikes
  mergeStaticMeshes(frontWheel);
  mergeStaticMeshes(rearWheel);
  mergeStaticMeshes(riderRig.upperBody);
  mergeStaticMeshes(riderRig.group, new Set([riderRig.upperBody]));
  mergeStaticMeshes(leanGroup, new Set([frontWheel, rearWheel, riderRig.group, brakeLight]));

  return {
    root,
    leanGroup,
    riderRig,
    frontWheel,
    rearWheel,
    brakeLightMat,
    plateTexture,
    fairingMat,
    baseColor,
  };
}

export function syncBikeRig(
  rig: BikeRig,
  rider: RiderState,
  isBraking: boolean,
  hideRiderForTank: boolean = false,
): void {
  rig.root.position.set(rider.x, 0, rider.z);
  rig.root.rotation.y = rider.yaw;

  if (rider.crashing) {
    const progress = Math.min(
      1,
      Math.max(0, 1 - rider.crashTimer / GAME_CONFIG.crashToppleDuration),
    );
    const eased = progress * (2 - progress);
    rig.leanGroup.rotation.z = -rider.leanAngle * (1 - eased) + rider.crashDir * 1.15 * eased;
    rig.leanGroup.position.y = -0.22 * eased;
  } else {
    rig.leanGroup.rotation.z = -rider.leanAngle;
    rig.leanGroup.position.y = 0;
  }

  rig.frontWheel.rotation.x = -rider.wheelAngle;
  rig.rearWheel.rotation.x = -rider.wheelAngle;
  rig.brakeLightMat.emissiveIntensity = isBraking ? 2.4 : 0.28;
  rig.fairingMat.color.copy(rig.baseColor);
  if (rider.hitFlashTimer > 0) rig.fairingMat.color.lerp(_white, 0.65);
  rig.riderRig.group.visible = !hideRiderForTank;
  syncRiderTuck(rig.riderRig, rider.tuckAmount ?? 0);
  rig.leanGroup.visible = rider.recovering ? Math.floor(rider.recoveryTimer * 10) % 2 === 0 : true;
}
