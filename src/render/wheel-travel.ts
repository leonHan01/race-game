import type { TrackPoint } from '../simulation/track';

/** Measure the motion between displayed poses, before origin rebasing, ride
 * heave or suspension travel. Coordinates are metres, with -Z forward. */
export class WheelTravel {
  private x = 0;
  private y = 0;
  private z = 0;
  private heading = NaN;
  private forward = 0;
  private right = 0;
  private yaw = 0;

  reset() { this.heading = NaN; }

  sample(position: TrackPoint, heading: number, airborne: boolean) {
    const dx = position.x - this.x, dy = position.y - this.y, dz = position.z - this.z;
    const turn = heading - this.heading;
    this.x = position.x;
    this.y = position.y;
    this.z = position.z;
    this.heading = airborne ? NaN : heading;
    // Without consecutive ground contacts, keep the free-spinning estimate.
    if (airborne || !Number.isFinite(turn)) return undefined;

    const horizontal = Math.hypot(dx, dz);
    if (!horizontal) {
      this.forward = this.right = this.yaw = 0;
      return this;
    }
    this.yaw = Math.atan2(Math.sin(turn), Math.cos(turn));
    const mid = heading - this.yaw / 2;
    const sin = Math.sin(mid), cos = Math.cos(mid);
    // Count the slope along the path, never a vertical bounce at rest.
    const grade = Math.hypot(horizontal, dy) / horizontal;
    this.forward = -(dx * sin + dz * cos) * grade;
    this.right = (dx * cos - dz * sin) * grade;
    return this;
  }

  /** Project this hub's path onto its own rolling direction. Lateral scrub
   * does not turn the tyre. A locked differential uses the axle midpoint. */
  distance(x: number, z: number, steer: number) {
    const along = this.forward + x * this.yaw;
    if (!steer) return along;
    return along * Math.cos(steer)
      - (this.right + z * this.yaw) * Math.sin(steer);
  }
}
