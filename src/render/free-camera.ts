import * as THREE from 'three';
import type { Track } from '../simulation/track';

export interface FreeCameraControls {
  forward: number; right: number; up: number; yaw: number; pitch: number;
  lookX: number; lookY: number; dolly: number; fast: boolean;
}
export const idleCameraControls = (): FreeCameraControls => ({
  forward: 0, right: 0, up: 0, yaw: 0, pitch: 0, lookX: 0, lookY: 0, dolly: 0, fast: false,
});

/** Presentation-only flight; never moves or drives any race participant. */
export class FreeCamera {
  active = false;
  readonly position = new THREE.Vector3();
  readonly direction = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private beforeLook?: { yaw: number; pitch: number };
  private beforeZoom?: THREE.Vector3;

  enter(camera: THREE.PerspectiveCamera) {
    this.beforeLook = undefined; this.beforeZoom = undefined;
    this.position.copy(camera.position);
    camera.getWorldDirection(this.direction);
    this.yaw = Math.atan2(this.direction.x, -this.direction.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(this.direction.y, -1, 1));
    this.active = true;
  }
  reset() { this.active = false; this.beforeLook = undefined; this.beforeZoom = undefined; }
  restoreView(track: Track) {
    if (!this.beforeLook && !this.beforeZoom) return false;
    if (this.beforeLook) {
      this.yaw = this.beforeLook.yaw;
      this.pitch = this.beforeLook.pitch;
      this.beforeLook = undefined;
      this.updateDirection();
    }
    if (this.beforeZoom) {
      this.position.copy(this.beforeZoom);
      this.beforeZoom = undefined;
      this.constrainHeight(track);
    }
    return true;
  }
  private constrainHeight(track: Track) {
    const ground = track.surfaceHeight(this.position.x, this.position.z);
    this.position.y = THREE.MathUtils.clamp(this.position.y, ground + 3, ground + 500);
  }
  private updateDirection() {
    this.direction.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }
  height(track: Track) { return this.position.y - track.surfaceHeight(this.position.x, this.position.z); }

  update(dt: number, controls: FreeCameraControls, track: Track) {
    if (!this.active) return false;
    const changed = controls.forward || controls.right || controls.up || controls.yaw || controls.pitch
      || controls.lookX || controls.lookY || controls.dolly;
    if (!changed) return false;
    const seconds = THREE.MathUtils.clamp(dt, 0, 0.1);
    if (controls.lookX || controls.lookY) this.beforeLook ??= { yaw: this.yaw, pitch: this.pitch };
    this.yaw += controls.yaw * seconds * 1.2 + controls.lookX * 0.004;
    this.pitch = THREE.MathUtils.clamp(this.pitch + controls.pitch * seconds * 1.2 - controls.lookY * 0.004, -Math.PI / 2 + 0.04, Math.PI / 2 - 0.04);
    this.updateDirection();
    // Forward/back stays horizontal; height is controlled separately even when looking down.
    const length = Math.max(1, Math.hypot(controls.forward, controls.right, controls.up));
    const step = seconds * (controls.fast ? 300 : 100) / length;
    const dx = (Math.sin(this.yaw) * controls.forward + Math.cos(this.yaw) * controls.right) * step;
    const dz = (-Math.cos(this.yaw) * controls.forward + Math.sin(this.yaw) * controls.right) * step;
    this.position.x += dx; this.position.y += controls.up * step; this.position.z += dz;
    // Undo only wheel travel on Enter, preserving independent keyboard movement.
    if (this.beforeZoom) {
      this.beforeZoom.x += dx; this.beforeZoom.y += controls.up * step; this.beforeZoom.z += dz;
    }
    if (controls.dolly) {
      this.beforeZoom ??= this.position.clone();
      this.position.addScaledVector(this.direction, controls.dolly);
    }
    this.constrainHeight(track);
    return true;
  }

  apply(camera: THREE.PerspectiveCamera) {
    camera.position.copy(this.position);
    camera.lookAt(this.position.x + this.direction.x, this.position.y + this.direction.y, this.position.z + this.direction.z);
  }
}
