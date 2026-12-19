import { Euler, MathUtils, Quaternion, Vector3, type PerspectiveCamera } from 'three';

export function returnProgress(seconds: number, reduced: boolean) {
  return MathUtils.smoothstep(seconds, 0, reduced ? .16 : .45);
}

/** Blend the last displayed view into the live camera, even while the subject moves. */
export class CameraReturn {
  private elapsed = 0;
  private readonly start: Vector3;
  private readonly angles = new Euler();
  private readonly target = new Euler();
  private readonly inverse = new Quaternion();
  private yaw: number;
  readonly fov: number;
  readonly zoom: number;
  readonly horizontalScale: number;

  constructor(camera: PerspectiveCamera, anchor?: Vector3) {
    this.start = camera.position.clone();
    if (anchor) this.start.sub(anchor).applyQuaternion(this.inverse.copy(camera.quaternion).invert());
    this.angles.setFromQuaternion(camera.quaternion, 'YXZ');
    this.yaw = this.angles.y;
    this.fov = camera.fov;
    this.zoom = camera.zoom;
    const projection = camera.projectionMatrix.elements;
    this.horizontalScale = projection[0] * camera.aspect / projection[5];
  }

  apply(camera: PerspectiveCamera, anchor: Vector3 | undefined, dt: number, reduced: boolean) {
    // The last spectator frame may have been painted long before Enter.
    this.elapsed += this.elapsed === 0 ? Math.min(dt, 1 / 30) : dt;
    const t = returnProgress(this.elapsed, reduced);
    if (t === 1) return t;

    // Unwrap the target heading every frame so crossing ±π cannot reverse the arc.
    this.target.setFromQuaternion(camera.quaternion, 'YXZ');
    const delta = this.target.y - this.yaw;
    this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta));
    const eye = camera.position;
    if (anchor) {
      // A straight world-space lerp from front to rear would cut through the vehicle.
      eye.sub(anchor).applyQuaternion(this.inverse.copy(camera.quaternion).invert());
    }
    camera.quaternion.setFromEuler(this.target.set(
      MathUtils.lerp(this.angles.x, this.target.x, t),
      MathUtils.lerp(this.angles.y, this.yaw, t),
      MathUtils.lerp(this.angles.z, this.target.z, t), 'YXZ',
    ));
    const crossingCab = anchor && this.start.z > 0 && eye.z < 0;
    eye.lerp(this.start, 1 - t);
    if (anchor) {
      eye.applyQuaternion(camera.quaternion).add(anchor);
      if (crossingCab) eye.y += 1.6 * Math.sin(Math.PI * t);
    }
    return t;
  }
}
