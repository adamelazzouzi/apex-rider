import * as THREE from 'three';
import type { RiderState } from '../core/types';

export interface RiderRig {
  group: THREE.Group;
  upperBody: THREE.Group;
}

export function buildRiderFigure(
  rider: RiderState,
  fairingMat: THREE.Material,
  visorMat: THREE.Material,
): RiderRig {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: rider.suitColor,
    roughness: 0.68,
    metalness: 0.08,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: rider.helmetColor,
    roughness: 0.2,
    metalness: 0.12,
    clearcoat: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: rider.accentColor,
    roughness: 0.45,
    metalness: 0.1,
  });

  // Pelvis / hips seated on saddle
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.34), suitMat);
  pelvis.position.set(0, 0.9, 0.36);
  pelvis.castShadow = true;
  group.add(pelvis);

  // Knees & boots gripping tank/footpegs
  const thighGeo = new THREE.BoxGeometry(0.11, 0.18, 0.36);
  const kneePadGeo = new THREE.BoxGeometry(0.05, 0.09, 0.1);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(thighGeo, suitMat);
    leg.position.set(side * 0.2, 0.68, 0.26);
    leg.rotation.x = 0.4;
    group.add(leg);

    const slider = new THREE.Mesh(kneePadGeo, accentMat);
    slider.position.set(side * 0.26, 0.65, 0.14);
    group.add(slider);
  }

  // Pivoted upper body group so rider tucks flat into fairing on straights
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.96, 0.26);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.5), suitMat);
  torso.position.set(0, 0.14, -0.14);
  torso.rotation.x = 0.56;
  torso.castShadow = true;
  upperBody.add(torso);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.16), suitMat);
  shoulders.position.set(0, 0.22, -0.34);
  shoulders.rotation.x = 0.4;
  upperBody.add(shoulders);

  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.3), fairingMat);
  hump.position.set(0, 0.28, -0.02);
  hump.rotation.x = 0.54;
  upperBody.add(hump);

  const armGeo = new THREE.CylinderGeometry(0.048, 0.038, 0.42, 8);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, suitMat);
    arm.position.set(side * 0.22, 0.06, -0.4);
    arm.rotation.x = 1.1;
    arm.rotation.z = side * 0.24;
    upperBody.add(arm);
  }

  // Sculpted aero helmet + glossy curved visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), helmetMat);
  helmet.scale.set(0.92, 0.94, 1.18);
  helmet.position.set(0, 0.33, -0.42);
  helmet.castShadow = true;
  upperBody.add(helmet);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.12), fairingMat);
  spoiler.position.set(0, 0.36, -0.26);
  spoiler.rotation.x = -0.32;
  upperBody.add(spoiler);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, 0.1), visorMat);
  visor.position.set(0, 0.32, -0.57);
  upperBody.add(visor);

  group.add(upperBody);
  return { group, upperBody };
}

export function syncRiderTuck(riderRig: RiderRig, tuckAmount: number): void {
  const t = Math.max(0, Math.min(1, tuckAmount));
  // Lower torso & helmet behind the windscreen on fast straights
  riderRig.upperBody.rotation.x = t * 0.34;
  riderRig.upperBody.position.y = 0.96 - t * 0.075;
  riderRig.upperBody.position.z = 0.26 - t * 0.04;
}
