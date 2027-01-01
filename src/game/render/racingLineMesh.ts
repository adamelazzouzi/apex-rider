import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { RacingLinePoint, TrackData } from '../core/types';

const COLOR_THROTTLE = new THREE.Color('#77C7E8');
const COLOR_LIFT = new THREE.Color('#F2B84B');
const COLOR_BRAKE = new THREE.Color('#FF5A36');

/**
 * Builds a translucent ribbon hugging the ideal racing line just above the asphalt.
 * Uses upward +Y winding (a, b, c, b, d, c) matching trackMesh.ts.
 */
export function buildRacingLineMesh(
  track: TrackData,
  line: RacingLinePoint[],
): THREE.Mesh {
  const n = line.length;
  const halfWidth = 0.42;
  const y = GAME_CONFIG.track.surfaceY + 0.032;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  for (let i = 0; i < n; i++) {
    const pt = line[i];
    const sample = track.samples[i];
    const lx = pt.x - sample.nx * halfWidth;
    const lz = pt.z - sample.nz * halfWidth;
    const rx = pt.x + sample.nx * halfWidth;
    const rz = pt.z + sample.nz * halfWidth;

    positions.push(lx, y, lz, rx, y, rz);

    const b = Math.max(0, Math.min(1, pt.brakeIntensity));
    if (b < 0.45) {
      tmpColor.copy(COLOR_THROTTLE).lerp(COLOR_LIFT, b / 0.45);
    } else {
      tmpColor.copy(COLOR_LIFT).lerp(COLOR_BRAKE, (b - 0.45) / 0.55);
    }
    colors.push(
      tmpColor.r,
      tmpColor.g,
      tmpColor.b,
      tmpColor.r,
      tmpColor.g,
      tmpColor.b,
    );
  }

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const a = i * 2;
    const b = i * 2 + 1;
    const c = next * 2;
    const d = next * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.name = 'idealRacingLine';
  return mesh;
}
