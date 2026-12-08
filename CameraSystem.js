import * as THREE from 'three';
import { CAMERA_MODES } from '../config/constants.js';

/**
 * Supports all 7 Camera Views:
 * THIRD_PERSON, FIRST_PERSON, COCKPIT, HOOD, TOP, CINEMATIC, REPLAY
 * with configurable FOV, Camera Shake, Camera Distance, Camera Height,
 * Auto Camera Reset, and Rear-View Mirror secondary camera.
 */
export class CameraSystem {
  constructor(aspect = 16 / 9, storage) {
    this.storage = storage;
    this.camera = new THREE.PerspectiveCamera(68, aspect, 0.2, 1400);
    this.mirrorCamera = new THREE.PerspectiveCamera(60, 2.5, 0.5, 350);
    this.modeIndex = 0;
    this.smoothPos = new THREE.Vector3(0, 5, -10);
    this.smoothLook = new THREE.Vector3(0, 1, 10);
    this.shakeAmount = 0;
    this.cinematicAngle = 0;
  }

  getCurrentMode() {
    const configured = this.storage.state.settings.camera.cameraType;
    return configured || CAMERA_MODES[this.modeIndex].id;
  }

  cycleMode() {
    const current = this.getCurrentMode();
    const idx = CAMERA_MODES.findIndex((m) => m.id === current);
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.storage.state.settings.camera.cameraType = next.id;
    this.storage.save();
    return next;
  }

  addShake(amount) {
    if (this.storage.state.settings.camera.cameraShake) {
      this.shakeAmount = Math.min(1.5, this.shakeAmount + amount);
    }
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt, targetPos, heading, speedKmh = 0) {
    const camCfg = this.storage.state.settings.camera;
    const mode = this.getCurrentMode();

    // Dynamic FOV warp with speed & nitro
    const targetFov = Math.min(110, (camCfg.fov || 68) + Math.min(16, speedKmh * 0.045));
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
      this.camera.updateProjectionMatrix();
    }

    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    const dist = camCfg.cameraDistance || 8.5;
    const height = camCfg.cameraHeight || 3.4;

    switch (mode) {
      case 'FIRST_PERSON':
        desiredPos.set(targetPos.x + fwdX * 0.2, targetPos.y + 1.35, targetPos.z + fwdZ * 0.2);
        desiredLook.set(targetPos.x + fwdX * 25, targetPos.y + 1.2, targetPos.z + fwdZ * 25);
        break;
      case 'COCKPIT':
        desiredPos.set(targetPos.x - fwdX * 0.15, targetPos.y + 1.22, targetPos.z - fwdZ * 0.15);
        desiredLook.set(targetPos.x + fwdX * 24, targetPos.y + 1.05, targetPos.z + fwdZ * 24);
        break;
      case 'HOOD':
        desiredPos.set(targetPos.x + fwdX * 1.45, targetPos.y + 1.12, targetPos.z + fwdZ * 1.45);
        desiredLook.set(targetPos.x + fwdX * 28, targetPos.y + 0.9, targetPos.z + fwdZ * 28);
        break;
      case 'TOP':
        desiredPos.set(targetPos.x - fwdX * 2, targetPos.y + 34, targetPos.z - fwdZ * 2);
        desiredLook.set(targetPos.x + fwdX * 4, targetPos.y, targetPos.z + fwdZ * 4);
        break;
      case 'CINEMATIC':
      case 'REPLAY':
        this.cinematicAngle += dt * 0.55;
        desiredPos.set(
          targetPos.x + Math.cos(this.cinematicAngle) * 11,
          targetPos.y + 4.2,
          targetPos.z + Math.sin(this.cinematicAngle) * 11
        );
        desiredLook.set(targetPos.x, targetPos.y + 0.9, targetPos.z);
        break;
      case 'THIRD_PERSON':
      default:
        desiredPos.set(targetPos.x - fwdX * dist, targetPos.y + height, targetPos.z - fwdZ * dist);
        desiredLook.set(targetPos.x + fwdX * 8, targetPos.y + 1.1, targetPos.z + fwdZ * 8);
        break;
    }

    const lerpRate = ['FIRST_PERSON', 'COCKPIT', 'HOOD'].includes(mode) ? 1.0 : Math.min(1, (camCfg.autoCameraReset ? 9.5 : 5.5) * dt);
    this.smoothPos.lerp(desiredPos, lerpRate);
    this.smoothLook.lerp(desiredLook, lerpRate);

    this.camera.position.copy(this.smoothPos);
    if (this.shakeAmount > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount * 0.45;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount * 0.35;
      this.shakeAmount *= Math.max(0, 1 - 6 * dt);
    }
    this.camera.lookAt(this.smoothLook);

    // Update Rear-View Mirror Camera looking backwards
    this.mirrorCamera.position.set(targetPos.x - fwdX * 1.1, targetPos.y + 1.55, targetPos.z - fwdZ * 1.1);
    this.mirrorCamera.lookAt(targetPos.x - fwdX * 35, targetPos.y + 1.1, targetPos.z - fwdZ * 35);
  }
}
