import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

/**
 * Elevated 3D pit-box / garage bay environment for Title, Paddock, and Garage views.
 * Uses textured epoxy concrete floor, framed APEX R600 wall signage, overhead truss lighting,
 * rolling tool chest, and spare tire rack while keeping zero UI changes.
 */
export function buildPaddockScene(textures?: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'paddockBox';

  const floorMat = new THREE.MeshStandardMaterial({
    color: textures ? 0xffffff : 0x262c34,
    map: textures?.garageFloorColor,
    roughnessMap: textures?.garageFloorRoughness,
    roughness: textures ? 0.56 : 0.48,
    metalness: 0.2,
    envMapIntensity: 1.15,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1b232b,
    roughness: 0.72,
    metalness: 0.16,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x26303a,
    roughness: 0.52,
    metalness: 0.48,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x303a43,
    roughness: 0.42,
    metalness: 0.68,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xff5a36,
    roughness: 0.34,
    metalness: 0.22,
  });
  const stripMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xedf5ff).multiplyScalar(1.55),
    toneMapped: false,
  });

  // Epoxy concrete bay floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Sleek circular showroom turntable pad with beveled rim
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.42, 2.58, 0.06, 48),
    new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.28, metalness: 0.52 }),
  );
  pad.position.set(0, 0.03, 0);
  pad.receiveShadow = true;
  group.add(pad);

  const ring = new THREE.Mesh(new THREE.RingGeometry(2.36, 2.44, 56), accentMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.062;
  group.add(ring);

  // Back pit wall with acoustic/metal paneling, framed APEX R600 banner & structural columns
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 6.4, 0.6), wallMat);
  backWall.position.set(0, 3.2, -6.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  const dado = new THREE.Mesh(new THREE.BoxGeometry(21.4, 1.35, 0.2), panelMat);
  dado.position.set(0, 0.68, -6.12);
  group.add(dado);

  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(22, 0.22, 0.68), accentMat);
  backStripe.position.set(0, 4.75, -6.5);
  group.add(backStripe);

  if (textures?.garageBanner) {
    const bannerMat = new THREE.MeshStandardMaterial({
      map: textures.garageBanner,
      roughness: 0.36,
      metalness: 0.14,
      emissive: 0x1a1e24,
      emissiveMap: textures.garageBanner,
      emissiveIntensity: 0.25,
    });
    const bannerFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.85, 0.14), pillarMat);
    bannerFrame.position.set(0, 2.48, -6.16);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(5.25, 1.64), bannerMat);
    banner.position.set(0, 2.48, -6.08);
    group.add(bannerFrame, banner);
  }

  for (const x of [-10.5, -5.2, 5.2, 10.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.4, 0.78), pillarMat);
    col.position.set(x, 3.2, -6.1);
    col.castShadow = true;
    group.add(col);
  }

  // Rolling motorsport tool chest on back-left bay wall
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.05, 0.65), accentMat);
  chestBody.position.set(-3.4, 0.56, -5.45);
  const chestTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.7), pillarMat);
  chestTop.position.set(-3.4, 1.12, -5.45);
  group.add(chestBody, chestTop);
  for (let d = 0; d < 4; d++) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.04), pillarMat);
    handle.position.set(-3.4, 0.28 + d * 0.22, -5.11);
    group.add(handle);
  }

  // Side walls framing the bay & subtle spare tire stacks + vertical LED accent strips
  const sideTireGeo = new THREE.TorusGeometry(0.32, 0.14, 12, 22);
  sideTireGeo.rotateX(Math.PI / 2);
  const sideTireMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.88 });
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.4, 14), wallMat);
    sideWall.position.set(side * 10.8, 3.2, 0);
    group.add(sideWall);

    const wallLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.6, 0.14), stripMat);
    wallLed.position.set(side * 5.2, 2.5, -5.68);
    group.add(wallLed);

    for (let i = 0; i < 3; i++) {
      const tire = new THREE.Mesh(sideTireGeo, sideTireMat);
      tire.position.set(side * 4.1, 0.14 + i * 0.26, -4.9);
      group.add(tire);
    }
  }

  // Overhead bay light bars with structural suspension truss
  for (const z of [-2.4, 1.8]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.18, 0.48), pillarMat);
    housing.position.set(0, 5.4, z);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.28), stripMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, 5.3, z);
    group.add(housing, bar);
    for (const sx of [-2.8, 2.8]) {
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), pillarMat);
      drop.position.set(sx, 5.9, z);
      group.add(drop);
    }
  }

  // Rear wheel paddock stand aligned cleanly behind tire on turntable pad
  const standBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.05), accentMat);
  standBar.position.set(0, 0.24, 1.24);
  group.add(standBar);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.46), accentMat);
    arm.position.set(side * 0.31, 0.24, 1.01);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.05), pillarMat);
    leg.position.set(side * 0.31, 0.15, 1.22);
    group.add(arm, leg);
  }

  return group;
}
