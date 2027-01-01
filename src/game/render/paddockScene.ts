import * as THREE from 'three';

/**
 * Simple sober 3D pit-box / paddock environment for Title, Paddock, and Garage views.
 * Reuses the single active WebGL renderer and leaves zero background loops.
 */
export function buildPaddockScene(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'paddockBox';

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    roughness: 0.48,
    metalness: 0.12,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1b232b,
    roughness: 0.72,
    metalness: 0.18,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x303a43,
    roughness: 0.45,
    metalness: 0.65,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xff5a36,
    roughness: 0.38,
    metalness: 0.2,
  });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xedf4ff });

  // Garage floor slab + surrounding apron
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle circular turntable pad under the bike
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.55, 0.06, 40),
    new THREE.MeshStandardMaterial({ color: 0x1f262e, roughness: 0.32, metalness: 0.45 }),
  );
  pad.position.set(0, 0.03, 0);
  pad.receiveShadow = true;
  group.add(pad);

  const ring = new THREE.Mesh(new THREE.RingGeometry(2.36, 2.44, 48), accentMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.062;
  group.add(ring);

  // Back pit wall & side columns
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 0.6), wallMat);
  backWall.position.set(0, 3.1, -6.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(22, 0.28, 0.66), accentMat);
  backStripe.position.set(0, 4.4, -6.5);
  group.add(backStripe);

  for (const x of [-10.5, -5.2, 5.2, 10.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.75), pillarMat);
    col.position.set(x, 3.1, -6.1);
    col.castShadow = true;
    group.add(col);
  }

  // Side walls framing the bay softly
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 13), wallMat);
    sideWall.position.set(side * 10.8, 3.1, 0);
    group.add(sideWall);

    // Subtle tire stacks on back corners
    const tireGeo = new THREE.TorusGeometry(0.32, 0.14, 10, 18);
    tireGeo.rotateX(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(side * 4.4, 0.14 + i * 0.26, -4.6);
      group.add(tire);
    }
  }

  // Overhead bay light bars
  for (const z of [-2.5, 1.8]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 0.45), pillarMat);
    housing.position.set(0, 5.4, z);
    group.add(housing);

    const bar = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 0.26), stripMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, 5.31, z);
    group.add(bar);
  }

  // Low rear wheel paddock stand behind the tire
  const standBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.05), accentMat);
  standBar.position.set(0, 0.24, 1.24);
  group.add(standBar);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.44), accentMat);
    arm.position.set(side * 0.31, 0.24, 1.02);
    group.add(arm);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), pillarMat);
    leg.position.set(side * 0.31, 0.14, 1.22);
    group.add(leg);
  }

  return group;
}
