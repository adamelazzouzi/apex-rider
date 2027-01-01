import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { RiderState } from '../core/types';
import {
  createSharedBikeGeometries,
  type SharedBikeGeometrySet,
} from './bikeGeometryCache';
import {
  createSharedBikeTextures,
  createSideLiveryTexture,
  type SharedBikeTextures,
} from './bikeTextures';
import { mergeStaticMeshes } from './mergeStaticMeshes';
import { buildRiderFigure, syncRiderPose, type RiderRig } from './riderFigure';

export interface BikeAssetBank {
  geometries: SharedBikeGeometrySet;
  textures: SharedBikeTextures;
  dispose: () => void;
}

export function createBikeAssetBank(wheelR = GAME_CONFIG.bike.wheelRadius): BikeAssetBank {
  const geometries = createSharedBikeGeometries(wheelR);
  const textures = createSharedBikeTextures();
  return {
    geometries,
    textures,
    dispose: () => {
      geometries.dispose();
      textures.dispose();
    },
  };
}

export interface BikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  chassisGroup: THREE.Group;
  steeringGroup: THREE.Group;
  lod0Group: THREE.Group;
  lod1Group: THREE.Group;
  riderRig: RiderRig;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  frontWheelLo: THREE.Group;
  rearWheelLo: THREE.Group;
  headlightPool: THREE.Mesh;
  headlightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  liveryTexture: THREE.CanvasTexture;
  fairingMat: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
  isPlayer: boolean;
  /** Internal smooth suspension / animation state */
  animBrake: number;
  animPitch: number;
  animSteer: number;
  animTuck: number;
  animLean: number;
}

export interface BikeSyncOptions {
  isBraking: boolean;
  isAccelerating?: boolean;
  isNight?: boolean;
  cameraDistance?: number;
  dt?: number;
  hideRiderForTank?: boolean;
  /** Always keep LOD0 (player, garage, title studio). */
  forceHighDetail?: boolean;
}

const _white = new THREE.Color(0xffffff);
const FRONT_AXLE_Z = -0.74;
const REAR_AXLE_Z = 0.72;
const STEERING_HEAD_Y = 0.876;
const STEERING_HEAD_Z = -0.488;
const FORK_RAKE_RAD = 0.419; // 24° rake (positive X rotation sends -Y forward to -Z)
const LOD_SWITCH_DIST = 28;

function sharedMesh(geo: THREE.BufferGeometry, mat: THREE.Material, castShadow = false): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.userData.sharedGeo = true;
  m.castShadow = castShadow;
  return m;
}

function buildWheel(
  geos: SharedBikeGeometrySet,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  discMat: THREE.Material,
  carrierMat: THREE.Material,
  isFront: boolean,
  highDetail: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const tireGeo = highDetail
    ? isFront
      ? geos.frontTireHi
      : geos.rearTireHi
    : isFront
      ? geos.frontTireLo
      : geos.rearTireLo;
  const tire = sharedMesh(tireGeo, tireMat, highDetail);
  group.add(tire);

  group.add(sharedMesh(isFront ? geos.rimBarrelFront : geos.rimBarrelRear, rimMat));
  group.add(sharedMesh(isFront ? geos.hubFront : geos.hubRear, rimMat));

  if (highDetail) {
    // 10 Y-split sportbike spokes (5 paired angles)
    const wheelR = GAME_CONFIG.bike.wheelRadius;
    const spokeRadius = wheelR * 0.305;
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i * Math.PI * 2) / 5;
      for (const splay of [-0.14, 0.14]) {
        const a = baseAngle + splay;
        const spoke = sharedMesh(geos.spoke, rimMat);
        spoke.position.set(0, Math.cos(a) * spokeRadius, Math.sin(a) * spokeRadius);
        spoke.rotation.x = a;
        group.add(spoke);
      }
    }

    // Dual ventilated front discs (single rear disc) + inner carrier + rear chain sprocket
    const sides: number[] = isFront ? [-1, 1] : [1];
    const discX = isFront ? 0.068 : 0.098;
    for (const side of sides) {
      const disc = sharedMesh(isFront ? geos.discFront : geos.discRear, discMat);
      disc.position.x = side * discX;
      const carrier = sharedMesh(isFront ? geos.carrierFront : geos.carrierRear, carrierMat);
      carrier.position.x = side * (discX - 0.004);
      group.add(disc, carrier);
    }
    if (!isFront) {
      const sprocket = sharedMesh(geos.sprocket, discMat);
      sprocket.position.x = -0.102;
      group.add(sprocket);
    }
  } else {
    // Minimal 3-spoke cross for distant LOD1
    for (let i = 0; i < 3; i++) {
      const spoke = sharedMesh(geos.spoke, rimMat);
      spoke.scale.y = 1.95;
      spoke.rotation.x = (i * Math.PI) / 3;
      group.add(spoke);
    }
  }

  return group;
}

export function createBikeRig(
  rider: RiderState,
  shadowTexture: THREE.Texture,
  assetBank?: BikeAssetBank,
): BikeRig {
  const bank = assetBank ?? createBikeAssetBank();
  const geos = bank.geometries;
  const tex = bank.textures;
  const wheelR = GAME_CONFIG.bike.wheelRadius;

  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  // Ground contact shadow disc + tight dark tire contact patches at y = 0
  const shadowGeo = new THREE.PlaneGeometry(1.42, 2.72);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowDisc = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  shadowDisc.position.y = 0.014;
  root.add(shadowDisc);

  const patchGeo = new THREE.PlaneGeometry(0.44, 0.72);
  patchGeo.rotateX(-Math.PI / 2);
  const patchMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const frontPatch = new THREE.Mesh(patchGeo, patchMat);
  frontPatch.position.set(0, 0.018, FRONT_AXLE_Z);
  const rearPatch = new THREE.Mesh(patchGeo.clone(), patchMat);
  rearPatch.position.set(0, 0.018, REAR_AXLE_Z);
  root.add(frontPatch, rearPatch);

  // Player-only forward ground headlight pool decal (active during night racing)
  const poolGeo = new THREE.PlaneGeometry(3.8, 12.5);
  poolGeo.rotateX(-Math.PI / 2);
  const headlightPool = new THREE.Mesh(
    poolGeo,
    new THREE.MeshBasicMaterial({
      map: tex.lightPool,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
  );
  headlightPool.position.set(0, 0.025, -7.05);
  headlightPool.visible = false;
  root.add(headlightPool);

  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const chassisGroup = new THREE.Group();
  leanGroup.add(chassisGroup);

  const lod0Group = new THREE.Group();
  const lod1Group = new THREE.Group();
  lod1Group.visible = false;
  chassisGroup.add(lod0Group, lod1Group);

  // Physically based materials
  const baseColor = new THREE.Color(rider.primaryColor);
  const fairingMat = new THREE.MeshPhysicalMaterial({
    color: baseColor.clone(),
    roughness: 0.22,
    metalness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const liveryTexture = createSideLiveryTexture(
    rider.primaryColor,
    rider.accentColor,
    rider.number,
    rider.isPlayer,
  );
  const liveryMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: liveryTexture,
    roughness: 0.22,
    metalness: 0.18,
    clearcoat: 0.96,
    clearcoatRoughness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.carbonColor,
    bumpMap: tex.carbonBump,
    bumpScale: 0.004,
    roughnessMap: tex.carbonRough,
    roughness: 0.36,
    metalness: 0.16,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.tireColor,
    bumpMap: tex.tireBump,
    bumpScale: 0.008,
    roughness: 0.88,
    metalness: 0.04,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x2a313a,
    roughness: 0.32,
    metalness: 0.86,
    bumpMap: tex.metalBump,
    bumpScale: 0.002,
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0xaab4be,
    roughness: 0.22,
    metalness: 0.92,
    bumpMap: tex.metalBump,
    bumpScale: 0.002,
  });

  const forkGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a442,
    roughness: 0.24,
    metalness: 0.9,
  });

  const discMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.22,
    metalness: 0.92,
    side: THREE.DoubleSide,
  });

  const carrierMat = new THREE.MeshStandardMaterial({
    color: 0x232830,
    roughness: 0.4,
    metalness: 0.82,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: rider.isPlayer ? 0xc23c2a : 0x3a424c,
    roughness: 0.32,
    metalness: 0.78,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: rider.isPlayer ? 0xff5a36 : 0x2c333b,
    roughness: 0.26,
    metalness: 0.76,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: rider.accentColor,
    roughness: 0.34,
    metalness: 0.2,
  });

  const saddleMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.92,
    metalness: 0.02,
    bumpMap: tex.suitBump,
    bumpScale: 0.003,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1522,
    roughness: 0.05,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf6f9ff,
    emissive: 0xe6f2ff,
    emissiveIntensity: 1.5,
    roughness: 0.12,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x7c1010,
    emissive: 0xff2211,
    emissiveIntensity: 0.32,
    roughness: 0.2,
  });

  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.dashColor,
    emissive: 0x305870,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });

  // ---- LOD0: HIGH-DETAIL HERO BIKE ----
  const rearWheel = buildWheel(geos, tireMat, rimMat, discMat, carrierMat, false, true);
  rearWheel.position.set(0, wheelR, REAR_AXLE_Z);
  lod0Group.add(rearWheel);

  // Sculpted bodywork: nose, fuel tank, saddle, tail cowl, dark subframe undertray, carbon belly pan
  lod0Group.add(sharedMesh(geos.noseCowl, fairingMat, true));
  lod0Group.add(sharedMesh(geos.tank, fairingMat, true));
  lod0Group.add(sharedMesh(geos.saddle, saddleMat, false));
  lod0Group.add(sharedMesh(geos.tailCowl, fairingMat, true));
  lod0Group.add(sharedMesh(geos.subframe, carrierMat, true));
  lod0Group.add(sharedMesh(geos.bellyPan, carbonMat, true));
  lod0Group.add(sharedMesh(geos.engineBlock, carrierMat, true));

  // Beveled left/right side fairings + aero winglets + aluminum twin-spar frame + swingarm
  for (const side of [-1, 1]) {
    const panel = sharedMesh(geos.sideFairing, fairingMat, true);
    panel.position.set(side < 0 ? -0.22 : 0.174, 0.0, 0.0);
    lod0Group.add(panel);

    // Non-mirrored APEX R600 livery panel positioned squarely behind the front wheel cutout!
    const liveryPlane = new THREE.PlaneGeometry(0.5, 0.24);
    const decal = new THREE.Mesh(liveryPlane, liveryMat);
    decal.position.set(side * 0.238, 0.41, -0.04);
    decal.rotation.y = side * (Math.PI / 2);
    lod0Group.add(decal);

    const wing = sharedMesh(geos.winglet, carbonMat, true);
    wing.position.set(side * 0.18, 0.62, -0.68);
    wing.scale.x = side;
    wing.rotation.y = side * -0.18;
    lod0Group.add(wing);

    const spar = sharedMesh(geos.frameSpar, frameMat, true);
    spar.position.set(side < 0 ? -0.185 : 0.149, 0.0, 0.0);
    lod0Group.add(spar);

    const arm = sharedMesh(geos.swingarmArm, frameMat, true);
    arm.position.set(side < 0 ? -0.155 : 0.111, 0.0, 0.0);
    lod0Group.add(arm);

    // Rearset footpegs aligned EXACTLY with rider boot soles (±0.215, 0.43, +0.34)
    const peg = sharedMesh(geos.rearset, exhaustMat);
    peg.position.set(side * 0.215, 0.43, 0.34);
    lod0Group.add(peg);

    // Aggressive nose-mounted twin LED headlights
    const lamp = sharedMesh(geos.headlight, headlightMat);
    lamp.position.set(side * 0.088, 0.755, -0.82);
    lamp.rotation.y = side * -0.24;
    lamp.rotation.z = side * -0.14;
    lod0Group.add(lamp);

    // Subtle sport mirrors on upper nose
    const mArm = sharedMesh(geos.mirrorArm, carrierMat);
    mArm.position.set(side * 0.21, 0.89, -0.62);
    mArm.rotation.z = side * -0.58;
    const mHead = sharedMesh(geos.mirrorHead, carbonMat);
    mHead.position.set(side * 0.265, 0.94, -0.62);
    mHead.rotation.y = side * -0.28;
    lod0Group.add(mArm, mHead);
  }

  // Double-bubble curved tinted windscreen + TFT dashboard tucked behind it
  lod0Group.add(sharedMesh(geos.windscreen, visorMat));
  const dash = sharedMesh(geos.dashPlate, dashMat);
  dash.position.set(0, 0.865, -0.58);
  dash.rotation.x = -0.78;
  lod0Group.add(dash);

  // Rear carbon hugger hugging rear tire + mono-shock coil spring
  const hugger = sharedMesh(geos.rearHugger, carbonMat);
  hugger.position.set(0, wheelR, REAR_AXLE_Z);
  hugger.rotation.x = -0.85;
  lod0Group.add(hugger);

  const spring = sharedMesh(geos.rearSpring, accentMat);
  spring.position.set(0, 0.5, 0.24);
  spring.rotation.x = -0.45;
  lod0Group.add(spring);

  // Swept titanium exhaust pipe + sleek hexagonal canister tucked cleanly alongside tail
  lod0Group.add(sharedMesh(geos.exhaustPipe, exhaustMat, true));
  const muffler = sharedMesh(geos.muffler, exhaustMat, true);
  muffler.position.set(0.215, 0.515, 0.62);
  muffler.rotation.x = -0.3;
  const mufflerCap = sharedMesh(geos.mufflerCap, carbonMat);
  mufflerCap.position.set(0.215, 0.578, 0.82);
  mufflerCap.rotation.x = -0.3;
  lod0Group.add(muffler, mufflerCap);

  // U-shaped LED taillight / brake light bar
  const tailLight = sharedMesh(geos.taillightBar, brakeLightMat);
  tailLight.position.set(0, 0.895, 0.885);
  lod0Group.add(tailLight);

  // Articulated steering fork assembly pivoted at steering head (exact rake hitting axle!)
  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(0, STEERING_HEAD_Y, STEERING_HEAD_Z);
  steeringGroup.rotation.x = FORK_RAKE_RAD;
  lod0Group.add(steeringGroup);

  const upperClamp = sharedMesh(geos.tripleClamp, frameMat);
  upperClamp.position.set(0, 0.0, 0);
  const lowerClamp = sharedMesh(geos.tripleClamp, frameMat);
  lowerClamp.position.set(0, -0.18, 0);
  steeringGroup.add(upperClamp, lowerClamp);

  for (const side of [-1, 1]) {
    const upper = sharedMesh(geos.upperFork, forkGoldMat, true);
    upper.position.set(side * 0.112, -0.16, 0);
    const lower = sharedMesh(geos.lowerFork, exhaustMat, true);
    lower.position.set(side * 0.112, -0.45, 0);
    steeringGroup.add(upper, lower);

    const caliper = sharedMesh(geos.caliper, caliperMat);
    caliper.position.set(side * 0.09, -0.58, 0.115);
    steeringGroup.add(caliper);

    // Clip-on bars & grips aligned EXACTLY with rider gauntlets at world (±0.265, 0.89, -0.37)
    const clipOn = sharedMesh(geos.clipOnBar, frameMat);
    clipOn.position.set(side * 0.185, 0.04, 0.068);
    clipOn.rotation.z = Math.PI / 2 - side * 0.14;
    clipOn.rotation.y = side * -0.26;
    steeringGroup.add(clipOn);

    const grip = sharedMesh(geos.grip, saddleMat);
    grip.position.set(side * 0.265, 0.061, 0.102);
    grip.rotation.z = Math.PI / 2 - side * 0.14;
    grip.rotation.y = side * -0.26;
    steeringGroup.add(grip);

    const lever = sharedMesh(geos.lever, exhaustMat);
    lever.position.set(side * 0.265, 0.056, 0.058);
    lever.rotation.y = side * -0.28;
    steeringGroup.add(lever);
  }

  // Front wheel & fender mounted inside steering group at exact local offset from head to axle
  const frontWheel = buildWheel(geos, tireMat, rimMat, discMat, carrierMat, true, true);
  frontWheel.position.set(0, -0.62, 0);
  frontWheel.rotation.x = -FORK_RAKE_RAD; // keep axle horizontal
  steeringGroup.add(frontWheel);

  const fender = sharedMesh(geos.frontFender, fairingMat, true);
  fender.position.set(0, -0.62, 0);
  fender.rotation.x = -FORK_RAKE_RAD;
  steeringGroup.add(fender);

  // ---- LOD1: SIMPLIFIED DISTANT RIVAL SILHOUETTE ----
  const lodBody = sharedMesh(geos.lodBody, fairingMat, true);
  const frontWheelLo = buildWheel(geos, tireMat, rimMat, discMat, carrierMat, true, false);
  frontWheelLo.position.set(0, wheelR, FRONT_AXLE_Z);
  const rearWheelLo = buildWheel(geos, tireMat, rimMat, discMat, carrierMat, false, false);
  rearWheelLo.position.set(0, wheelR, REAR_AXLE_Z);
  const lodTailLight = sharedMesh(geos.taillightBar, brakeLightMat);
  lodTailLight.position.set(0, 0.92, 0.94);
  lod1Group.add(lodBody, frontWheelLo, rearWheelLo, lodTailLight);

  // Human-proportioned articulated rider attached to chassisGroup so he follows suspension + lean
  const riderRig = buildRiderFigure(rider, fairingMat, visorMat, tex);
  chassisGroup.add(riderRig.group);

  // Batch static sub-meshes per material inside every moving/static sub-tree to cut draw calls ~4x
  mergeStaticMeshes(frontWheel);
  mergeStaticMeshes(rearWheel);
  mergeStaticMeshes(frontWheelLo);
  mergeStaticMeshes(rearWheelLo);
  mergeStaticMeshes(steeringGroup, new Set([frontWheel]));
  mergeStaticMeshes(lod0Group, new Set([rearWheel, steeringGroup]));
  mergeStaticMeshes(lod1Group, new Set([frontWheelLo, rearWheelLo]));

  return {
    root,
    leanGroup,
    chassisGroup,
    steeringGroup,
    lod0Group,
    lod1Group,
    riderRig,
    frontWheel,
    rearWheel,
    frontWheelLo,
    rearWheelLo,
    headlightPool,
    headlightMat,
    brakeLightMat,
    liveryTexture,
    fairingMat,
    baseColor,
    isPlayer: rider.isPlayer,
    animBrake: 0,
    animPitch: 0,
    animSteer: 0,
    animTuck: 0,
    animLean: 0,
  };
}

export function syncBikeRig(
  rig: BikeRig,
  rider: RiderState,
  isBrakingOrOpts: boolean | BikeSyncOptions,
  hideRiderForTank: boolean = false,
): void {
  const opts: BikeSyncOptions =
    typeof isBrakingOrOpts === 'boolean'
      ? { isBraking: isBrakingOrOpts, hideRiderForTank }
      : isBrakingOrOpts;

  const dt = Math.min(0.1, opts.dt ?? 0.016);
  const smooth = 1 - Math.exp(-10 * dt);

  rig.root.position.set(rider.x, 0, rider.z);
  rig.root.rotation.y = rider.yaw;

  // LOD switch: player and studio bikes ALWAYS stay at LOD0
  const useLo =
    !opts.forceHighDetail &&
    !rig.isPlayer &&
    opts.cameraDistance !== undefined &&
    opts.cameraDistance > LOD_SWITCH_DIST;
  rig.lod0Group.visible = !useLo;
  rig.lod1Group.visible = useLo;

  // Smooth suspension dive (nose drops on brake, rear squats on hard throttle) & steering yaw
  const targetBrake = opts.isBraking ? 1 : 0;
  const targetPitch = opts.isBraking ? -0.042 : opts.isAccelerating ? 0.022 : 0;
  const leanNorm = Math.max(-1, Math.min(1, rider.leanAngle / GAME_CONFIG.bike.maxLeanAngle));
  const targetSteer = -leanNorm * 0.085;
  const targetTuck = rider.tuckAmount ?? 0;

  rig.animBrake += (targetBrake - rig.animBrake) * smooth;
  rig.animPitch += (targetPitch - rig.animPitch) * smooth;
  rig.animSteer += (targetSteer - rig.animSteer) * smooth;
  rig.animTuck += (targetTuck - rig.animTuck) * smooth;
  rig.animLean += (leanNorm - rig.animLean) * smooth;

  if (rider.crashing) {
    const progress = Math.min(
      1,
      Math.max(0, 1 - rider.crashTimer / GAME_CONFIG.crashToppleDuration),
    );
    const eased = progress * (2 - progress);
    rig.leanGroup.rotation.z = -rider.leanAngle * (1 - eased) + rider.crashDir * 1.15 * eased;
    rig.leanGroup.position.y = -0.22 * eased;
    rig.chassisGroup.rotation.x = 0;
    rig.chassisGroup.position.y = 0;
  } else {
    rig.leanGroup.rotation.z = -rider.leanAngle;
    rig.leanGroup.position.y = 0;
    rig.chassisGroup.rotation.x = rig.animPitch;
    rig.chassisGroup.position.y = -Math.abs(rig.animBrake) * 0.022;
  }

  rig.steeringGroup.rotation.y = rig.animSteer;

  rig.frontWheel.rotation.x = -rider.wheelAngle - FORK_RAKE_RAD;
  rig.rearWheel.rotation.x = -rider.wheelAngle;
  rig.frontWheelLo.rotation.x = -rider.wheelAngle;
  rig.rearWheelLo.rotation.x = -rider.wheelAngle;

  // Lighting: strong brake light when braking, bright twin headlights + road pool at night
  const isNight = Boolean(opts.isNight);
  rig.brakeLightMat.emissiveIntensity = opts.isBraking ? 2.6 : isNight ? 0.95 : 0.3;
  rig.headlightMat.emissiveIntensity = isNight ? 3.2 : 1.15;
  rig.headlightPool.visible = isNight && rig.isPlayer && !opts.hideRiderForTank && !rider.crashing;

  rig.fairingMat.color.copy(rig.baseColor);
  if (rider.hitFlashTimer > 0) rig.fairingMat.color.lerp(_white, 0.65);

  rig.riderRig.group.visible = !opts.hideRiderForTank;
  syncRiderPose(rig.riderRig, {
    tuck: rig.animTuck,
    leanRatio: rig.animLean,
    brakeAmount: rig.animBrake,
  });

  rig.leanGroup.visible = rider.recovering ? Math.floor(rider.recoveryTimer * 10) % 2 === 0 : true;
}
