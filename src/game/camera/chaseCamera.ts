import * as THREE from 'three';
import { GAME_CONFIG } from '../core/config';
import type { CameraMode, RiderState } from '../core/types';

export class ChaseCameraController {
  private readonly currentPos = new THREE.Vector3(0, 4, 10);
  private readonly currentLook = new THREE.Vector3(0, 1, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private initialized = false;
  private titleAngle = 0.72;
  private shakeTrauma = 0;
  private shakePhase = 0;

  public addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  public resetToRider(
    camera: THREE.PerspectiveCamera,
    rider: RiderState,
    mode: CameraMode = 'chase',
  ): void {
    const cfg = GAME_CONFIG.camera;
    const fx = -Math.sin(rider.yaw);
    const fz = -Math.cos(rider.yaw);

    if (mode === 'tank') {
      this.currentPos.set(
        rider.x + fx * cfg.tankForwardOffset,
        cfg.tankHeight,
        rider.z + fz * cfg.tankForwardOffset,
      );
      this.currentLook.set(
        rider.x + fx * cfg.tankLookAhead,
        cfg.tankLookHeight,
        rider.z + fz * cfg.tankLookAhead,
      );
      camera.fov = cfg.tankBaseFov;
    } else {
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
      camera.fov = cfg.baseFov;
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
    camera.updateProjectionMatrix();
    this.shakeTrauma = 0;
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

  public updateGridIntro(
    camera: THREE.PerspectiveCamera,
    rider: RiderState,
    progress: number,
  ): void {
    const t = Math.max(0, Math.min(1, progress));
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const fx = -Math.sin(rider.yaw);
    const fz = -Math.cos(rider.yaw);
    const rx = Math.cos(rider.yaw);
    const rz = -Math.sin(rider.yaw);

    // Sweep from elevated pit-side front view across the grid toward the packed grandstands
    const ahead = 20 * (1 - eased) - 5.8 * eased;
    const side = -12.5 * (1 - eased);
    const height = 5.6 * (1 - eased) + 2.35 * eased;

    camera.position.set(
      rider.x + fx * ahead + rx * side,
      height,
      rider.z + fz * ahead + rz * side,
    );
    camera.lookAt(
      rider.x + fx * (8 * eased + 2 * (1 - eased)) + rx * (3.2 * (1 - eased)),
      1.6 * (1 - eased) + 1.1 * eased,
      rider.z + fz * (8 * eased + 2 * (1 - eased)) + rz * (3.2 * (1 - eased)),
    );
    camera.fov = 50 + 8 * eased;
    camera.updateProjectionMatrix();
    this.initialized = false;
  }

  public updateRaceChase(
    camera: THREE.PerspectiveCamera,
    rider: RiderState,
    dt: number,
    mode: CameraMode = 'chase',
  ): void {
    const cfg = GAME_CONFIG.camera;
    const speedRatio = Math.min(1, rider.speed / GAME_CONFIG.bike.maxSpeed);
    const fx = -Math.sin(rider.yaw);
    const fz = -Math.cos(rider.yaw);
    const rx = Math.cos(rider.yaw);
    const rz = -Math.sin(rider.yaw);

    if (!this.initialized) {
      this.resetToRider(camera, rider, mode);
      return;
    }

    this.shakePhase += dt * (18 + speedRatio * 24);
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.2);

    const isTank = mode === 'tank';
    let rollFactor: number;
    let targetFov: number;

    if (isTank) {
      const leanLat = rider.leanAngle * 0.24;
      const leanDrop = Math.abs(rider.leanAngle) * 0.1;
      this.desiredPos.set(
        rider.x + fx * cfg.tankForwardOffset + rx * leanLat,
        cfg.tankHeight - leanDrop,
        rider.z + fz * cfg.tankForwardOffset + rz * leanLat,
      );
      this.desiredLook.set(
        rider.x + fx * cfg.tankLookAhead + rx * (rider.leanAngle * 0.65),
        cfg.tankLookHeight,
        rider.z + fz * cfg.tankLookAhead + rz * (rider.leanAngle * 0.65),
      );
      this.currentPos.copy(this.desiredPos);
      this.currentLook.copy(this.desiredLook);
      rollFactor = cfg.tankLeanRollFactor;
      targetFov = cfg.tankBaseFov + speedRatio * (cfg.tankMaxFov - cfg.tankBaseFov);
    } else {
      const dist = cfg.baseDistance + speedRatio * cfg.speedExtraDistance;
      const height = cfg.baseHeight + speedRatio * cfg.speedExtraHeight;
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

      const posAlpha = 1 - Math.exp(-cfg.followDamping * dt);
      const lookAlpha = 1 - Math.exp(-cfg.lookDamping * dt);
      this.currentPos.lerp(this.desiredPos, posAlpha);
      this.currentLook.lerp(this.desiredLook, lookAlpha);
      rollFactor = cfg.leanRollFactor;
      targetFov = cfg.baseFov + speedRatio * (cfg.maxFov - cfg.baseFov);
    }

    // Subtle high-speed vibration + lean-instability wobble + impact trauma shake
    const speedVib = speedRatio * speedRatio * cfg.speedShakeAmount * (isTank ? 0.65 : 1);
    const instabilityVib = rider.instabilityAmount * 0.045;
    const traumaAmp = this.shakeTrauma * this.shakeTrauma * 0.24;
    const totalAmp = speedVib + instabilityVib + traumaAmp;

    const shakeX = Math.sin(this.shakePhase * 1.7) * totalAmp;
    const shakeY = Math.cos(this.shakePhase * 2.3) * totalAmp * 0.85;

    camera.position.set(
      this.currentPos.x + rx * shakeX,
      this.currentPos.y + shakeY,
      this.currentPos.z + rz * shakeX,
    );
    camera.lookAt(
      this.currentLook.x + rx * shakeX * 0.4,
      this.currentLook.y + shakeY * 0.4,
      this.currentLook.z + rz * shakeX * 0.4,
    );

    camera.rotateZ(-rider.leanAngle * rollFactor);

    const fovAlpha = 1 - Math.exp(-6.0 * dt);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov += (targetFov - camera.fov) * fovAlpha;
      camera.updateProjectionMatrix();
    }
  }
}
