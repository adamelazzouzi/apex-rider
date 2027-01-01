import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SEASON_EVENTS } from '../src/data/season';
import { disposeObject3D } from '../src/game/render/dispose';
import { buildVolumetricKerbs } from '../src/game/render/trackDetails';
import { buildTrackData } from '../src/game/track/spline';

describe('Graphics 3: track details, event identities & safe disposal', () => {
  it('all 10 season events have distinct theme styles', () => {
    const styles = new Set(SEASON_EVENTS.map((e) => e.theme.style));
    expect(SEASON_EVENTS.length).toBe(10);
    expect(styles.size).toBe(10);
  });

  it('volumetric kerbs generate valid raised 3D geometry across corner sections', () => {
    const track = buildTrackData(SEASON_EVENTS[9].track); // Event 10 Grand Final
    const tex = new THREE.Texture();
    const kerbs = buildVolumetricKerbs(track, tex);
    expect(kerbs.children.length).toBeGreaterThan(0);

    let maxY = -Infinity;
    kerbs.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox!;
        maxY = Math.max(maxY, bb.max.y);
        expect(Number.isFinite(bb.min.y)).toBe(true);
        expect(Number.isFinite(bb.max.y)).toBe(true);
      }
    });
    expect(maxY).toBeGreaterThan(0.05);
    disposeObject3D(kerbs, new Set([tex]));
    tex.dispose();
  });

  it('disposeObject3D disposes Sprite materials once while preserving shared textures', () => {
    const sharedTex = new THREE.Texture();
    let texDisposed = false;
    sharedTex.dispose = () => {
      texDisposed = true;
    };
    const mat = new THREE.SpriteMaterial({ map: sharedTex });
    let matDisposeCount = 0;
    mat.dispose = () => {
      matDisposeCount++;
    };

    const g = new THREE.Group();
    g.add(new THREE.Sprite(mat), new THREE.Sprite(mat));
    disposeObject3D(g, new Set([sharedTex]));

    expect(matDisposeCount).toBe(1);
    expect(texDisposed).toBe(false);
  });
});
