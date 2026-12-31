import * as THREE from 'three';
import type { RiderState } from '../core/types';

export function buildRiderFigure(
  rider: RiderState,
  fairingMat: THREE.Material,
  visorMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: rider.suitColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: rider.helmetColor,
    roughness: 0.22,
    metalness: 0.1,
    clearcoat: 0.8,
  });

  // Pelvis / hips seated on saddle
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.34), suitMat);
  pelvis.position.set(0, 0.92, 0.36);
  pelvis.castShadow = true;
  group.add(pelvis);

  // Tucked torso + aero speed hump
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.48), suitMat);
  torso.position.set(0, 1.1, 0.12);
  torso.rotation.x = 0.56;
  torso.castShadow = true;
  group.add(torso);

  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.28), fairingMat);
  hump.position.set(0, 1.24, 0.25);
  hump.rotation.x = 0.56;
  group.add(hump);

  // Arms reaching clip-on handlebars & knees gripping tank
  const armGeo = new THREE.CylinderGeometry(0.05, 0.042, 0.42, 8);
  const legGeo = new THREE.BoxGeometry(0.11, 0.22, 0.38);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, suitMat);
    arm.position.set(side * 0.21, 1.0, -0.14);
    arm.rotation.x = 1.05;
    arm.rotation.z = side * 0.22;
    group.add(arm);

    const leg = new THREE.Mesh(legGeo, suitMat);
    leg.position.set(side * 0.2, 0.68, 0.26);
    leg.rotation.x = 0.38;
    group.add(leg);
  }

  // Helmet + glossy dark visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), helmetMat);
  helmet.scale.set(0.92, 0.96, 1.12);
  helmet.position.set(0, 1.29, -0.16);
  helmet.castShadow = true;
  group.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.1), visorMat);
  visor.position.set(0, 1.29, -0.31);
  group.add(visor);

  return group;
}
