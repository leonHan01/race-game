import type { TrackPoint } from '../simulation/track';
import type { VehicleDefinition } from '../content/vehicles';

type WheelPose = { position: TrackPoint; speed: number; airborne: boolean; suspension?: { travel: readonly number[] } };
const gripTime = .055;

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

  private dt = 0;
  private speed = NaN;
  private localSpeed = 0;
  private free = 0;
  private drag = 1;
  private coastTime = 0;
  private frontSlip = 0;
  private rearSlip = 0;
  // Tread speed in m/s. Slots 0 and 2 are also the two single-track wheels.
  private readonly tread = new Float64Array(6).fill(NaN);
  private readonly recovery = new Float64Array(6);

  reset() {
    this.heading = this.speed = NaN;
    this.dt = this.frontSlip = this.rearSlip = 0;
    this.tread.fill(NaN);
    this.recovery.fill(0);
  }

  sample(position: TrackPoint, heading: number, airborne: boolean) {
    const dx = position.x - this.x, dy = position.y - this.y, dz = position.z - this.z;
    const turn = heading - this.heading;
    this.x = position.x;
    this.y = position.y;
    this.z = position.z;
    this.heading = airborne ? NaN : heading;
    this.dt = 0;
    // Without consecutive ground contacts, keep the free-spinning estimate.
    if (airborne || !Number.isFinite(turn)) return undefined;

    this.yaw = Math.atan2(Math.sin(turn), Math.cos(turn));
    const horizontal = Math.hypot(dx, dz);
    if (!horizontal) {
      this.forward = this.right = 0;
      return this;
    }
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

  // A raked fork turns about an axis in the YZ plane. Project its forward
  // vector onto the road before applying the wheel's own rotation.
  frontWheel(z: number, fork: { y: number; w: number }) {
    return this.roll(0, 0, z, Math.atan2(2 * fork.w * fork.y, 1 - 2 * fork.y * fork.y));
  }

  /** Sample once per displayed pose. Only the small, load-dependent slip is
   * filtered. Smoothing the entire path would make tyres skate at low speed. */
  step(pose: WheelPose, heading: number, dt: number, vehicle: VehicleDefinition,
    braking: boolean, powered: boolean, airborne = pose.airborne, scale = 1) {
    const measured = this.sample(pose.position, heading, airborne);
    if (dt <= 0) return undefined;
    if (!measured) {
      this.forward = pose.speed * dt;
      this.right = this.yaw = 0;
    }
    // Hubs and tyre radii are in vehicle-local units. Yaw is scale independent.
    this.forward /= scale;
    this.right /= scale;
    this.dt = dt;
    this.free = airborne ? -1 : 0;
    if (!airborne && pose.suspension && vehicle.suspension) {
      const { travel } = pose.suspension;
      for (let i = 0; i < travel.length; i++) {
        if (travel[i] <= -vehicle.suspension.droop) this.free |= 1 << i;
      }
    }
    if (this.free) {
      const resistance = braking ? 7 : .18;
      this.drag = Math.exp(-resistance * dt);
      this.coastTime = (1 - this.drag) / resistance;
    }
    const speed = Math.abs(pose.speed);
    const accel = measured && Number.isFinite(this.speed) ? (speed - Math.abs(this.speed)) / dt : 0;
    this.speed = pose.speed;
    this.localSpeed = pose.speed / scale;
    const { drive } = vehicle;
    const launch = powered && !braking && drive !== 'GRAVITY'
      ? Math.min(.105, Math.max(0, accel - 2) * .006) * (drive === 'AWD' ? .6 : 1) / (1 + speed / 16) : 0;
    const brake = braking ? Math.min(.09, Math.max(0, -accel) * .003) : 0;
    const ease = 1 - Math.exp(-dt / .065);
    this.frontSlip += ((drive === 'RWD' ? 0 : launch) - brake - this.frontSlip) * ease;
    this.rearSlip += ((drive === 'FWD' ? 0 : launch) - brake * .75 - this.rearSlip) * ease;
    return this;
  }

  /** A locked axle shares one speed even if just one tyre clears the ground. */
  lockAxle(left: number) {
    const pair = 3 << left;
    if ((this.free & pair) !== pair) this.free &= ~pair;
    const right = left + 1;
    const mean = (this.tread[left] + this.tread[right]) / 2;
    this.tread[left] = this.tread[right] = mean;
    this.recovery[left] = this.recovery[right] = Math.min(this.recovery[left], this.recovery[right]);
  }

  /** Return signed tread travel. Preserve momentum in flight and integrate
   * the return to rolling contact after landing or releasing a locked wheel. */
  roll(i: number, x: number, z: number, steer: number, held = false, extra = 0) {
    if (held) {
      this.tread[i] = 0;
      this.recovery[i] = 5 * gripTime;
      return 0;
    }
    const distance = this.distance(x, z, steer);
    if (!this.dt) return distance + extra;
    const previous = this.tread[i];
    if (this.free & (1 << i)) {
      const start = Number.isFinite(previous) ? previous : this.localSpeed;
      this.tread[i] = start * this.drag;
      this.recovery[i] = 5 * gripTime;
      return start * this.coastTime;
    }
    const travel = distance * (1 + (i < 2 ? this.frontSlip : this.rearSlip)) + extra;
    const target = travel / this.dt;
    if (this.recovery[i] > 0 && target && previous * target >= 0) {
      const decay = Math.exp(-this.dt / gripTime);
      const delta = previous - target;
      this.tread[i] = target + delta * decay;
      this.recovery[i] -= this.dt;
      return travel + delta * gripTime * (1 - decay);
    }
    this.recovery[i] = 0;
    this.tread[i] = target;
    return travel;
  }
}
