import * as THREE from 'three';

/**
 * Recursively disposes geometries and materials under an Object3D without
 * disposing shared procedural textures (owned separately by GameEngine).
 */
export function disposeObject3D(
  root: THREE.Object3D,
  sharedTextures?: Set<THREE.Texture>,
): void {
  const disposedMats = new Set<THREE.Material>();
  const disposeMat = (mat: THREE.Material): void => {
    if (disposedMats.has(mat)) return;
    disposedMats.add(mat);
    const rec = mat as unknown as Record<string, unknown>;
    for (const val of Object.values(rec)) {
      if (val instanceof THREE.Texture && (!sharedTextures || !sharedTextures.has(val))) {
        val.dispose();
      }
    }
    mat.dispose();
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      if (!obj.userData.sharedGeo) {
        obj.geometry.dispose();
      }
      if (Array.isArray(obj.material)) {
        obj.material.forEach(disposeMat);
      } else if (obj.material) {
        disposeMat(obj.material);
      }
    } else if (obj instanceof THREE.Sprite) {
      disposeMat(obj.material);
    }
  });
}
