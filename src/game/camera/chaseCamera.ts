import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { RiderState } from '../core/types';

export class ChaseCameraController {
  private readonly currentPos = new THREE.Vector3(0, 4, 10);
  private readonly currentLook = new THREE.Vector3(0, 1, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private initialized = false;
  private titleAngle = 0.72;

  public resetToRider(camera: THREE.PerspectiveCamera, rider: RiderState): void {
    const cfg = GAME_CONFIG.camera;
    const fx = -Math.sin(rider.yaw);
    const fz = -Math.cos(rider.yaw);

    this.currentPos.set(
      rider.x - fx * cfg.baseDistance,
      cfg.baseHeight,
      rider.z - fz * cfg.baseDistance,
    );
    this.currentLook.set(
      rider.x + fx * cfg.lookAheadDistance,
      cfg.lookAtHeight,
      rider.z + fz * cfg.lookAheadDistance,
    );
    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
    camera.fov = cfg.baseFov;
    camera.updateProjectionMatrix();
    this.initialized = true;
  }

  public updateTitleOrbit(
    camera: THREE.PerspectiveCamera,
    rider: RiderState,
    dt: number,
  ): void {
    this.titleAngle += dt * 0.22;
    const radius = 5.4;
    const offsetX = Math.sin(this.titleAngle) * radius;
    const offsetZ = Math.cos(this.titleAngle) * radius;

    this.desiredPos.set(
      rider.x + offsetX,
      1.85 + Math.sin(this.titleAngle * 0.7) * 0.22,
      rider.z + offsetZ,
    );
    this.desiredLook.set(rider.x - 0.35, 0.9, rider.z - 0.4);

    if (!this.initialized) {
      this.currentPos.copy(this.desiredPos);
      this.currentLook.copy(this.desiredLook);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-3.5 * dt);
      this.currentPos.lerp(this.desiredPos, k);
      this.currentLook.lerp(this.desiredLook, k);
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
    const fovTarget = 48;
    if (Math.abs(camera.fov - fovTarget) > 0.05) {
      camera.fov += (fovTarget - camera.fov) * (1 - Math.exp(-4 * dt));
      camera.updateProjectionMatrix();
    }
  }

  public updateRaceChase(
    camera: THREE.PerspectiveCamera,
    rider: RiderState,
    dt: number,
  ): void {
    const cfg = GAME_CONFIG.camera;
    const speedRatio = Math.min(1, rider.speed / GAME_CONFIG.bike.maxSpeed);
    const fx = -Math.sin(rider.yaw);
    const fz = -Math.cos(rider.yaw);
    const rx = Math.cos(rider.yaw);
    const rz = -Math.sin(rider.yaw);

    const dist = cfg.baseDistance + speedRatio * cfg.speedExtraDistance;
    const height = cfg.baseHeight + speedRatio * cfg.speedExtraHeight;

    // Subtle lateral shift following lean for racing broadcast feel
    const lateralShift = rider.leanAngle * 0.55;

    this.desiredPos.set(
      rider.x - fx * dist + rx * lateralShift,
      height,
      rider.z - fz * dist + rz * lateralShift,
    );
    this.desiredLook.set(
      rider.x + fx * cfg.lookAheadDistance,
      cfg.lookAtHeight,
      rider.z + fz * cfg.lookAheadDistance,
    );

    if (!this.initialized) {
      this.resetToRider(camera, rider);
      return;
    }

    const posAlpha = 1 - Math.exp(-cfg.followDamping * dt);
    const lookAlpha = 1 - Math.exp(-cfg.lookDamping * dt);
    this.currentPos.lerp(this.desiredPos, posAlpha);
    this.currentLook.lerp(this.desiredLook, lookAlpha);

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);

    // Subtle horizon roll on lean
    camera.rotateZ(-rider.leanAngle * cfg.leanRollFactor);

    // Dynamic FOV expansion with speed
    const targetFov = cfg.baseFov + speedRatio * (cfg.maxFov - cfg.baseFov);
    const fovAlpha = 1 - Math.exp(-6.0 * dt);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov += (targetFov - camera.fov) * fovAlpha;
      camera.updateProjectionMatrix();
    }
  }
}
