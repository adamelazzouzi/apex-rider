import * as THREE from 'three';
import type { RiderState } from '../core/types';
import { buildLoftedShell } from './bikeGeometryCache';
import { createHelmetStripeTexture, type SharedBikeTextures } from './bikeTextures';
import { mergeStaticMeshes } from './mergeStaticMeshes';

export interface RiderRig {
  group: THREE.Group;
  hipOffset: THREE.Group;
  upperBody: THREE.Group;
  leftThighPivot: THREE.Group;
  rightThighPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  helmetTexture: THREE.CanvasTexture;
}

export interface RiderPoseInput {
  tuck: number;
  /** Signed lean ratio in [-1, 1], matching rider.leanAngle / maxLeanAngle. */
  leanRatio: number;
  /** Brake intensity [0, 1] for upright braking body shift. */
  brakeAmount: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

function makeLimbSegment(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rTop: number,
  rBot: number,
  mat: THREE.Material,
  radialSegs = 10,
): THREE.Mesh {
  const len = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSegs);
  const mesh = new THREE.Mesh(geo, mat);
  _mid.addVectors(a, b).multiplyScalar(0.5);
  _dir.subVectors(b, a).normalize();
  mesh.position.copy(_mid);
  mesh.quaternion.setFromUnitVectors(_up, _dir);
  mesh.castShadow = true;
  return mesh;
}

function makeJointSphere(
  pos: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), mat);
  mesh.position.copy(pos);
  mesh.scale.set(scaleX, scaleY, scaleZ);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Builds a sleek, tailored, human-proportioned sportbike rider with cohesive leather panels,
 * exact zero-gap joint connections (hands -> grips, boots -> footpegs), flush helmet spoiler,
 * and eye-level wrap-around iridium visor.
 */
export function buildRiderFigure(
  rider: RiderState,
  fairingMat: THREE.Material,
  visorMat: THREE.Material,
  sharedTex?: SharedBikeTextures,
): RiderRig {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: rider.suitColor,
    roughness: 0.58,
    metalness: 0.08,
    bumpMap: sharedTex?.suitBump,
    bumpScale: sharedTex ? 0.003 : 0,
  });
  const suitPanelMat = new THREE.MeshStandardMaterial({
    color: rider.primaryColor,
    roughness: 0.42,
    metalness: 0.14,
    bumpMap: sharedTex?.suitBump,
    bumpScale: sharedTex ? 0.0025 : 0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: rider.accentColor,
    roughness: 0.4,
    metalness: 0.16,
  });
  const gloveBootMat = new THREE.MeshStandardMaterial({
    color: 0x15191f,
    roughness: 0.54,
    metalness: 0.12,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x252c35,
    roughness: 0.34,
    metalness: 0.35,
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: sharedTex?.carbonColor,
    bumpMap: sharedTex?.carbonBump,
    bumpScale: sharedTex ? 0.003 : 0,
    roughnessMap: sharedTex?.carbonRough,
    roughness: 0.38,
    metalness: 0.18,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });

  const helmetTexture = createHelmetStripeTexture(
    rider.helmetColor,
    rider.accentColor,
    rider.primaryColor,
  );
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: helmetTexture,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.96,
    clearcoatRoughness: 0.06,
  });

  const hipOffset = new THREE.Group();
  group.add(hipOffset);

  // Tailored dark leather pelvis/seat blending seamlessly into waist and upper thighs
  const pelvisGeo = buildLoftedShell(
    [
      { z: 0.09, cy: 0.835, rx: 0.135, ryTop: 0.072, ryBot: 0.062 },
      { z: 0.24, cy: 0.845, rx: 0.155, ryTop: 0.088, ryBot: 0.072 },
      { z: 0.37, cy: 0.865, rx: 0.132, ryTop: 0.078, ryBot: 0.064 },
    ],
    14,
  );
  const pelvis = new THREE.Mesh(pelvisGeo, suitMat);
  pelvis.castShadow = true;
  hipOffset.add(pelvis);

  // Subtle belt trim joining pelvis cleanly into torso
  hipOffset.add(makeJointSphere(new THREE.Vector3(0, 0.885, 0.2), 0.132, suitMat, 1.05, 0.62, 0.88));

  // Legs: articulated at hip sockets, ankles resting cleanly atop footpegs (±0.215, 0.43, +0.34)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const hipWorld = new THREE.Vector3(side * 0.115, 0.835, 0.21);
    const pivot = new THREE.Group();
    pivot.position.copy(hipWorld);

    const knee = new THREE.Vector3(side * 0.095, -0.175, -0.23); // hugs tank side cleanly
    const ankle = new THREE.Vector3(side * 0.092, -0.355, 0.12); // sits just above rearset peg

    pivot.add(makeJointSphere(new THREE.Vector3(0, 0, 0), 0.074, suitMat));
    pivot.add(makeLimbSegment(new THREE.Vector3(0, 0, 0), knee, 0.072, 0.084, suitMat));

    // Tailored team color outer thigh panel
    const stripeA = new THREE.Vector3(side * 0.036, -0.025, -0.02);
    const stripeB = knee.clone().add(new THREE.Vector3(side * 0.03, 0.02, 0.02));
    pivot.add(makeLimbSegment(stripeA, stripeB, 0.022, 0.028, suitPanelMat, 8));

    // Anatomical knee cap + compact replaceable slider puck
    pivot.add(makeJointSphere(knee, 0.058, suitMat));
    const slider = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.04, 0.02, 12).rotateZ(Math.PI / 2),
      accentMat,
    );
    slider.position.copy(knee).add(new THREE.Vector3(side * 0.058, -0.012, -0.02));
    slider.rotation.y = side * 0.35;
    pivot.add(slider);

    // Lower leg / shin tucked inside racing boot
    pivot.add(makeLimbSegment(knee, ankle, 0.05, 0.062, suitMat));
    const shinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.145, 0.042), armorMat);
    shinGuard.position.copy(knee).lerp(ankle, 0.5).add(new THREE.Vector3(side * 0.015, 0, -0.026));
    shinGuard.rotation.x = -0.66;
    pivot.add(shinGuard);

    // Sleek racing boot resting on footpeg (bottom clear of rear exhaust)
    pivot.add(makeJointSphere(ankle, 0.048, gloveBootMat, 0.9, 0.95, 1.1));
    const bootFoot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.036, 0.11, 6, 10).rotateX(Math.PI / 2 - 0.14),
      gloveBootMat,
    );
    bootFoot.position.copy(ankle).add(new THREE.Vector3(0, -0.025, -0.04));
    bootFoot.castShadow = true;
    pivot.add(bootFoot);

    const toeSlider = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.038), accentMat);
    toeSlider.position.copy(ankle).add(new THREE.Vector3(side * 0.032, -0.034, -0.088));
    pivot.add(toeSlider);

    return pivot;
  };

  const leftThighPivot = buildLeg(-1);
  const rightThighPivot = buildLeg(1);
  hipOffset.add(leftThighPivot, rightThighPivot);

  // Articulated upper body pivoted cleanly at lower back (0, 0.85, 0.22)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.85, 0.22);
  hipOffset.add(upperBody);

  // Sculpted tailored torso leaning forward over fuel tank
  const torsoGeo = buildLoftedShell(
    [
      { z: -0.34, cy: 0.285, rx: 0.158, ryTop: 0.11, ryBot: 0.09, pinchSide: 0.92 },
      { z: -0.2, cy: 0.225, rx: 0.172, ryTop: 0.118, ryBot: 0.105, pinchSide: 0.92 },
      { z: -0.06, cy: 0.135, rx: 0.148, ryTop: 0.098, ryBot: 0.09 },
      { z: 0.06, cy: 0.045, rx: 0.132, ryTop: 0.084, ryBot: 0.072 },
    ],
    16,
  );
  const torso = new THREE.Mesh(torsoGeo, suitMat);
  torso.castShadow = true;
  upperBody.add(torso);

  // Crisp upper back & chest team-color racing yoke
  const yoke = new THREE.Mesh(
    buildLoftedShell(
      [
        { z: -0.32, cy: 0.3, rx: 0.148, ryTop: 0.098, ryBot: 0.02 },
        { z: -0.19, cy: 0.248, rx: 0.16, ryTop: 0.108, ryBot: 0.02 },
        { z: -0.08, cy: 0.17, rx: 0.118, ryTop: 0.078, ryBot: 0.02 },
      ],
      12,
    ),
    suitPanelMat,
  );
  upperBody.add(yoke);

  // Sleek aerodynamic back hump matching bike fairing paint
  const humpGeo = buildLoftedShell(
    [
      { z: -0.3, cy: 0.355, rx: 0.088, ryTop: 0.062, ryBot: 0.02, pinchTop: 0.86 },
      { z: -0.17, cy: 0.315, rx: 0.096, ryTop: 0.066, ryBot: 0.025, pinchTop: 0.86 },
      { z: -0.02, cy: 0.19, rx: 0.058, ryTop: 0.038, ryBot: 0.02 },
    ],
    12,
  );
  const hump = new THREE.Mesh(humpGeo, fairingMat);
  hump.castShadow = true;
  upperBody.add(hump);

  // Arms connecting shoulder -> elbow -> armored gauntlet gripping exact clip-ons (±0.265, 0.89, -0.37)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const shoulder = new THREE.Vector3(side * 0.18, 0.27, -0.3);
    const pivot = new THREE.Group();
    pivot.position.copy(shoulder);

    const elbow = new THREE.Vector3(side * 0.085, -0.14, -0.135);
    const wrist = new THREE.Vector3(side * 0.085, -0.23, -0.29); // exact world (±0.265, 0.89, -0.37)!

    pivot.add(makeJointSphere(new THREE.Vector3(0, 0, 0), 0.068, suitPanelMat, 1.0, 0.94, 1.02));
    pivot.add(makeJointSphere(new THREE.Vector3(side * 0.016, 0.016, -0.008), 0.046, armorMat));
    pivot.add(makeLimbSegment(new THREE.Vector3(0, 0, 0), elbow, 0.052, 0.062, suitMat));

    pivot.add(makeJointSphere(elbow, 0.05, suitMat));
    pivot.add(
      makeJointSphere(
        elbow.clone().add(new THREE.Vector3(side * 0.038, -0.014, 0.008)),
        0.024,
        accentMat,
        0.72,
        0.88,
        1.1,
      ),
    );
    pivot.add(makeLimbSegment(elbow, wrist, 0.04, 0.049, gloveBootMat));

    const hand = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.032, 0.045, 6, 8).rotateZ(Math.PI / 2),
      gloveBootMat,
    );
    hand.position.copy(wrist);
    hand.rotation.y = side * -0.24;
    hand.castShadow = true;
    pivot.add(hand);

    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.02, 0.032), armorMat);
    knuckle.position.copy(wrist).add(new THREE.Vector3(0, 0.022, -0.008));
    knuckle.rotation.y = side * -0.24;
    pivot.add(knuckle);

    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  upperBody.add(leftArmPivot, rightArmPivot);

  // Continuous dark leather neck collar bridging shoulders cleanly into helmet base
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.13, 12), gloveBootMat);
  neck.position.set(0, 0.355, -0.345);
  neck.rotation.x = -0.38;
  upperBody.add(neck);

  // Sculpted full-face aerodynamic helmet
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.43, -0.39);
  helmetGroup.rotation.x = 0.06;

  const shellGeo = new THREE.SphereGeometry(0.142, 22, 16);
  shellGeo.scale(0.9, 0.94, 1.18);
  const shell = new THREE.Mesh(shellGeo, helmetMat);
  shell.castShadow = true;
  helmetGroup.add(shell);

  // Dark matte base ring wrapping underside/chin smoothly (no white flat gap under visor)
  const baseRing = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 18, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.35),
    gloveBootMat,
  );
  baseRing.scale.set(0.9, 0.92, 1.16);
  helmetGroup.add(baseRing);

  // Sleek wrap-around eye-level reflective iridium visor facing forward (-Z)
  const visorGeo = new THREE.SphereGeometry(
    0.145,
    20,
    10,
    -Math.PI * 0.42,
    Math.PI * 0.84,
    Math.PI * 0.37,
    Math.PI * 0.26,
  );
  visorGeo.scale(0.905, 0.94, 1.185);
  // In Three.js SphereGeometry, phi=0 faces -X; rotating -PI/2 around Y aims it strictly forward (-Z).
  visorGeo.rotateY(-Math.PI * 0.5);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.006, 0);
  helmetGroup.add(visor);

  // Flush sculpted carbon rear aero fin hugging the crown curvature (not a flat board!)
  const finGeo = buildLoftedShell(
    [
      { z: 0.05, cy: 0.092, rx: 0.06, ryTop: 0.016, ryBot: 0.012 },
      { z: 0.135, cy: 0.068, rx: 0.058, ryTop: 0.016, ryBot: 0.01 },
      { z: 0.185, cy: 0.048, rx: 0.036, ryTop: 0.009, ryBot: 0.007 },
    ],
    10,
  );
  const spoiler = new THREE.Mesh(finGeo, carbonMat);
  spoiler.castShadow = true;
  helmetGroup.add(spoiler);

  // Subtle dark chin vent intake at front tip
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.024), armorMat);
  vent.position.set(0, -0.048, -0.165);
  helmetGroup.add(vent);

  upperBody.add(helmetGroup);

  // Batch static sub-meshes per material inside each articulated limb & torso group
  mergeStaticMeshes(leftThighPivot);
  mergeStaticMeshes(rightThighPivot);
  mergeStaticMeshes(leftArmPivot);
  mergeStaticMeshes(rightArmPivot);
  mergeStaticMeshes(upperBody, new Set([leftArmPivot, rightArmPivot]));
  mergeStaticMeshes(hipOffset, new Set([upperBody, leftThighPivot, rightThighPivot]));

  return {
    group,
    hipOffset,
    upperBody,
    leftThighPivot,
    rightThighPivot,
    leftArmPivot,
    rightArmPivot,
    helmetTexture,
  };
}

/** Smoothly updates aero tuck, braking sit-up, corner hang-off, and inside knee-out pose. */
export function syncRiderPose(riderRig: RiderRig, pose: RiderPoseInput): void {
  const tuck = Math.max(0, Math.min(1, pose.tuck));
  const brake = Math.max(0, Math.min(1, pose.brakeAmount));
  const lean = Math.max(-1, Math.min(1, pose.leanRatio));
  const absLean = Math.abs(lean);

  const crouchX = -tuck * 0.22 + brake * 0.16;
  const hangShiftX = lean * 0.055;

  riderRig.hipOffset.position.set(hangShiftX, -absLean * 0.015, -brake * 0.015);
  riderRig.upperBody.rotation.x = crouchX;
  riderRig.upperBody.rotation.z = -lean * 0.16;
  riderRig.upperBody.rotation.y = -lean * 0.09;
  riderRig.upperBody.position.set(
    hangShiftX * 0.35,
    0.85 - tuck * 0.045 + brake * 0.028,
    0.22 - tuck * 0.02 + brake * 0.02,
  );

  riderRig.leftArmPivot.rotation.x = -crouchX * 0.72;
  riderRig.rightArmPivot.rotation.x = -crouchX * 0.72;

  const rightKneeOut = Math.max(0, lean);
  const leftKneeOut = Math.max(0, -lean);
  riderRig.rightThighPivot.rotation.y = -rightKneeOut * 0.34;
  riderRig.rightThighPivot.rotation.z = rightKneeOut * 0.08;
  riderRig.leftThighPivot.rotation.y = leftKneeOut * 0.34;
  riderRig.leftThighPivot.rotation.z = -leftKneeOut * 0.08;
}

export function syncRiderTuck(riderRig: RiderRig, tuckAmount: number): void {
  syncRiderPose(riderRig, { tuck: tuckAmount, leanRatio: 0, brakeAmount: 0 });
}
