import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merges static sibling Mesh children that share the same material instance
 * within a Group into one Mesh per material, preserving dynamic excluded subtrees.
 * Drastically reduces draw calls for articulated rigs (wheels, chassis, rider).
 */
export function mergeStaticMeshes(
  group: THREE.Group,
  exclude: Set<THREE.Object3D> = new Set(),
): void {
  group.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();

  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean; toRemove: THREE.Mesh[] }
  >();

  const collect = (obj: THREE.Object3D): void => {
    if (exclude.has(obj)) return;
    if (obj instanceof THREE.Mesh && !Array.isArray(obj.material)) {
      const mat = obj.material;
      const cloned = obj.geometry.clone();
      // Compute transform strictly relative to `group`
      const rel = new THREE.Matrix4().multiplyMatrices(inverseRoot, obj.matrixWorld);
      cloned.applyMatrix4(rel);
      const nonIndexed = cloned.index ? cloned.toNonIndexed() : cloned;
      if (nonIndexed !== cloned) cloned.dispose();

      // Normalize attributes so mergeGeometries never fails across Box/Cylinder/Extrude/Plane
      if (!nonIndexed.getAttribute('normal')) {
        nonIndexed.computeVertexNormals();
      }
      const posCount = nonIndexed.getAttribute('position').count;
      const uv = nonIndexed.getAttribute('uv');
      if (!uv) {
        nonIndexed.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(posCount * 2), 2));
      }
      for (const attrName of Object.keys(nonIndexed.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          nonIndexed.deleteAttribute(attrName);
        }
      }

      const existing = buckets.get(mat);
      if (existing) {
        existing.geos.push(nonIndexed);
        existing.castShadow = existing.castShadow || obj.castShadow;
        existing.receiveShadow = existing.receiveShadow || obj.receiveShadow;
        existing.toRemove.push(obj);
      } else {
        buckets.set(mat, {
          geos: [nonIndexed],
          castShadow: obj.castShadow,
          receiveShadow: obj.receiveShadow,
          toRemove: [obj],
        });
      }
      return;
    }
    const snapshot = [...obj.children];
    for (const child of snapshot) collect(child);
  };

  for (const child of [...group.children]) {
    collect(child);
  }

  // Only replace buckets with 2+ meshes to avoid unnecessary work
  buckets.forEach((bucket, mat) => {
    if (bucket.geos.length < 2) {
      bucket.geos.forEach((g) => g.dispose());
      return;
    }
    const merged = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((g) => g.dispose());
    if (!merged) return;

    for (const oldMesh of bucket.toRemove) {
      oldMesh.parent?.remove(oldMesh);
      if (!oldMesh.userData.sharedGeo) {
        oldMesh.geometry.dispose();
      }
    }
    const combined = new THREE.Mesh(merged, mat);
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    group.add(combined);
  });

  // Remove empty intermediate wrapper groups left behind after merging
  const pruneEmpty = (parent: THREE.Object3D): void => {
    for (const child of [...parent.children]) {
      if (exclude.has(child)) continue;
      if (child instanceof THREE.Group) {
        pruneEmpty(child);
        if (child.children.length === 0) {
          parent.remove(child);
        }
      }
    }
  };
  pruneEmpty(group);
}
