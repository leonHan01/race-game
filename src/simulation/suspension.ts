import type { WheelDamage } from './wheel-damage';
import { hasKerbs, Kerbs } from './kerbs';
import type { LooseStone } from './loose-stone';
import { marshMud } from './mud-flats';
import { RockBreaks } from './rock-breaks';
import { treadHeight } from './pass-obstacles';
import type { OffroadSpec } from '../content/vehicles';
import { clamp, Track, type TrackPoint } from './track';
import { GRAVITY } from './vertical-motion';

// Counter-phase steering closes the turning circle on the long-wheelbase
// monster truck. Fade out the rear rack at speed for directional stability.
export type SteeringMode = 'front' | 'counter' | 'crab';
export const rearSteering = (spec: OffroadSpec, speed: number, mode: SteeringMode = 'counter') =>
  (mode === 'front' ? 0 : mode === 'crab' ? -1 : spec.rearSteer) * (1 - clamp((Math.abs(speed) - 4) / 12, 0, 1));

// The inside tyre turns further than the centre of the steering rack.
// Use the same rack for the visual wheels and the crab velocity vector.
export const OFFROAD_INNER_LOCK = .55;
export function frontRack(spec: OffroadSpec, steering: number, speed: number, rearRatio: number,
  input: number, driftAngle: number) {
  const v = Math.abs(speed);
  const rack = Math.atan(2 * spec.halfBase * .95 * steering / (Math.max(8, v) * (1 + v * .026)));
  const limit = Math.atan(1 / (1 / Math.tan(OFFROAD_INNER_LOCK) + spec.halfTrack * (1 + rearRatio) / (2 * spec.halfBase)));
  return clamp(-input * rack - driftAngle * .91, -limit, limit);
}

export const corners = [0, 1, 2, 3] as const; // FL, FR, RL, RR
export const side = (i: number) => i % 2 ? 1 : -1;
// Keep the original front and rear pairs in slots 0–3 for the tyre effects.
const sixWheels = [...corners, 4, 5] as const;
export const wheelIndices = (spec: OffroadSpec) => spec.axles === 3 ? sixWheels : corners;
export const axle = (i: number) => i < 2 ? -1 : i < 4 ? 1 : 0;

// Positive Z points towards the tail. The utility truck has a rear tandem.
export const axleZ = (spec: OffroadSpec, i: number) => i < 4 ? axle(i) * spec.halfBase : spec.middleAxleZ ?? 0;

/** Rigid sprung body, vertical wheel travel. Height is hub datum minus tyre radius.
 * Positive pitch raises the nose, positive roll raises the right side (YXZ).
 * The spring constants are divided by corner mass, so tuning is in Hz and ζ. */
export class Suspension {
  private damage?: WheelDamage;
  height = 0;
  pitch = 0;
  roll = 0;
  velocity = 0;
  contacts: number;
  clearance = 0;
  readonly wheels: readonly number[];
  readonly travel: number[];
  // Depth below the visible mud surface in metres, independent of spring travel.
  readonly sink: number[];
  private readonly spin: number[];
  private readonly marsh: boolean;
  readonly rocks: RockBreaks;
  private readonly hits: { x: number; z: number; block?: LooseStone }[];
  private readonly ground: number[];
  private readonly previous: number[];
  readonly kerbs?: Kerbs;
  readonly #circuit?: Track;
  private pitchRate = 0;
  private rollRate = 0;

  constructor(readonly spec: OffroadSpec, private readonly surface: Pick<Track, 'surfaceHeight'> & Partial<Pick<Track, 'definition' | 'wheelRelief'>>) {
    if (surface instanceof Track && hasKerbs(surface)) {
      this.#circuit = surface;
      this.kerbs = new Kerbs(surface);
    }
    this.wheels = wheelIndices(spec);
    this.contacts = this.wheels.length;
    this.travel = this.wheels.map(() => 0);
    this.marsh = surface.definition?.offroad === 'mud';
    this.hits = this.wheels.map(() => ({x:0,z:0}));
    this.rocks = new RockBreaks(this.marsh);
    this.sink = this.travel.slice();
    this.spin = this.travel.slice();
    this.ground = this.travel.slice();
    this.previous = this.travel.slice();
  }

  get contactRatio() { return this.contacts / this.wheels.length; }

  // With an open differential the unloaded wheel limits both half shafts.
  // In low range the locker routes torque to the tyre that is still loaded.
  traction(front: boolean, rear: boolean, mud: number) {
    let grip = 0;
    const load = (i: number) => this.damage?.wheels[i]?.lost ? 0 : clamp(1 + this.travel[i] / this.spec.droop, 0, 1);
    for (let i = 0; i < this.wheels.length; i += 2) {
      const l = load(i), r = load(i+1);
      const locked = i === 0 ? front : rear;
      grip += locked ? Math.max(l,r) * (1 - .22* mud) : Math.min(l,r) * (1 - .55 * mud);
    }
    return grip * 2 / this.wheels.length;
  }

  // Resolve the mean contact plane along the direction of travel. The body
  // can pitch under braking without changing the hill's gravitational pull.
  slope(courseOffset = 0) {
    const [fl, fr, rl, rr] = this.ground;
    const forward = (fl + fr - rl - rr) / (4 * this.spec.halfBase * Math.cos(this.pitch));
    const right = (fr + rr - fl - rl) / (4 * this.spec.halfTrack * Math.cos(this.roll))
      + Math.tan(this.roll) * Math.sin(this.pitch) * forward;
    return Math.atan(forward * Math.cos(courseOffset) - right * Math.sin(courseOffset));
  }

  // A rolling tyre spends less time on each patch. At low speeds the tread
  // digs in, especially under power. Unloaded wheels cannot excavate mud.
  private settle(i: number, mud: number, contact: number, dt: number, speed: number, effort: number) {
    const { radius, droop } = this.spec;
    const supported = contact - this.sink[i] >= this.height + this.rise(i) - droop;
    const slow = clamp(1 - Math.abs(speed) / 7, 0, 1);
    const softness = supported ? mud ** 1.7 : 0;
    const limit = Math.min(.86 * radius, .45);
    const target = limit * softness * (.23 + .77 * slow);
    const rate = target < this.sink[i] ? 9 : .68 + softness * (.36 + 1.8 * Math.abs(effort));
    this.sink[i] += (target - this.sink[i]) * (1 - Math.exp(-rate * dt));
    if (this.sink[i] < .0001 && !softness) this.sink[i] = 0;
    this.spin[i] = supported ? effort * slow * mud * this.sink[i] / radius * 10 : 0;
  }

  // Extra tread speed in m/s. A locked axle shares the same speed on both sides.
  wheelSpin(i: number, locked: boolean) {
    return locked ? (this.spin[i] + this.spin[i ^ 1]) * .5 : this.spin[i];
  }

  get burial() {
    let squared = 0;
    for (const i of this.wheels) squared += this.sink[i] ** 2;
    return Math.sqrt(squared / this.wheels.length) / this.spec.radius;
  }

  // Extra engine torque also has to reach the ground through the tyres.
  get boostGrip() { return clamp(1 - (this.burial - .2) / .45, 0, 1) ** 2; }

  // Pushing through the bank ahead of a buried tyre takes force even from
  // rest. Consume only available momentum so drag can stop but never reverse.
  resistMud(speed: number, dt: number, lowRange: boolean, frontLock: boolean, rearLock: boolean) {
    const locks = Number(frontLock) + Number(rearLock);
    const resistance = 23 * this.burial ** 2 * (1 - locks * (lowRange ? .41 : .21));
    return speed - clamp(speed, -resistance * dt, resistance * dt);
  }

  private sample(p: TrackPoint, yaw: number, dt = 0, speed = 0, effort = 0) {
    const { halfTrack, radius } = this.spec;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    const sr = Math.sin(this.roll), cr = Math.cos(this.roll);
    const road = this.#circuit?.project(p.x, p.z);
    const rc = road ? Math.cos(yaw - road.heading) : 0, rs = road ? Math.sin(yaw - road.heading) : 0;
    for (const i of this.wheels) {
      // Project the rotated hard point, including the pitch/roll cross term.
      const x = side(i) * halfTrack * cr;
      const z = axleZ(this.spec, i) * cp + side(i) * halfTrack * sr * sp;
      const wx = p.x + x * c + z * s, wz = p.z - x * s + z * c;
      const y = this.surface.surfaceHeight(wx, wz);
      // A round tyre contacts an incline away from its lowest point.
      const dx = s * radius, dz = c * radius;
      const slope = (this.surface.surfaceHeight(wx - dx, wz - dz) - this.surface.surfaceHeight(wx + dx, wz + dz)) / (2 * radius);
      let contact = y;
      if (this.spec.width > .6) {
        // The high shoulder of a wide tyre can straddle a ridge. Remove
        // lateral rise due to the current axle inclination before comparing.
        const arm = this.spec.width * .34;
        const rise = arm * sr * cp;
        const sx = arm * (cr * c + sr * sp * s), sz = arm * (sr * sp * c - cr * s);
        contact = Math.max(y, this.surface.surfaceHeight(wx + sx, wz + sz) - rise,
          this.surface.surfaceHeight(wx - sx, wz - sz) + rise);
      }
      contact += radius * (Math.hypot(1, slope) - 1);
      if (road) contact += this.kerbs!.sample(i, x, road.lane + x * rc + z * rs,
        road.distance + x * rs - z * rc, dt ? (this.contacts ? speed : 0) : undefined);
      if (this.marsh) {
        contact += this.surface.wheelRelief?.(wx, wz) ?? 0;
        // Only the first sample advances time. The post-integration sample
        // and the renderer reuse the same support height for each hub.
        if (dt) this.settle(i, marshMud(wx, wz), contact, dt, speed, effort);
        contact -= this.sink[i];
      }
      const hit = dt ? this.hits[i] : undefined;
      if (hit) { hit.x = wx; hit.z = wz; }
      this.ground[i] = this.surface.definition?.offroad
        ? treadHeight(wx, wz, s, c, radius, this.spec.width, sr * cp, contact, this.rocks, hit) : contact;
      this.ground[i] -= this.damage?.wheels[i]?.drop ?? 0;
    }
  }

  private rise(i: number) {
    return -axleZ(this.spec, i) * Math.sin(this.pitch)
      + side(i) * this.spec.halfTrack * Math.sin(this.roll) * Math.cos(this.pitch);
  }

  reset(p: TrackPoint, yaw: number) {
    this.damage = undefined;
    this.kerbs?.reset();
    this.sink.fill(0);
    this.spin.fill(0);
    this.pitch = this.roll = this.pitchRate = this.rollRate = this.velocity = 0;
    for (let pass = 0; pass < 4; pass++) {
      this.sample(p, yaw);
      const [fl, fr, rl, rr] = this.ground;
      this.pitch = Math.asin(clamp((fl + fr - rl - rr) / (4 * this.spec.halfBase), -.8, .8));
      this.height = (this.ground.reduce((sum,h) => sum+h, 0)
        + 2 * (this.spec.middleAxleZ ?? 0) * Math.sin(this.pitch)) / this.wheels.length;
      this.roll = Math.asin(clamp((fr + rr - fl - rl) / (4 * this.spec.halfTrack * Math.cos(this.pitch)), -.8, .8));
    }
    this.constrain();
  }

  update(dt: number, p: TrackPoint, yaw: number, forwardAcceleration: number, rightAcceleration: number, speed = 0, effort = 0, course = yaw, damage?: WheelDamage) {
    if (dt <= 0) return;
    this.damage = damage;
    this.kerbs?.decay(dt);
    for (const i of this.wheels) this.previous[i] = this.ground[i];
    this.sample(p, yaw, dt, speed, effort);
    const { halfBase, halfTrack, frequency, damping, cg, droop, bump } = this.spec;
    const omega = 2 * Math.PI * frequency;
    let lift = 0, pitchTorque = 0, rollTorque = 0;
    for (const i of this.wheels) {
      const x = side(i) * halfTrack, forward = -axleZ(this.spec, i);
      const compression = this.ground[i] - this.height - this.rise(i);
      if (compression < -droop) continue;
      const relativeSpeed = (this.ground[i] - this.previous[i]) / dt - this.velocity - forward * this.pitchRate - x * this.rollRate;
      // Rebound damping is stronger than compression. Regulate sharp impacts
      // at mesh seams. The road may push, never pull a tyre down.
      const damper = 2 * damping * omega * clamp(relativeSpeed, -3, 2.3) * (relativeSpeed > 0 ? .54 : 1);
      const stop = Math.max(0, compression - .78 * bump);
      // Balance the tandem about the chassis datum. Scale the entire
      // spring response so a level landing also produces zero pitch torque.
      const share = 1 - axle(i) * (this.spec.middleAxleZ ?? 0) / (2 * halfBase);
      const spring = damage?.wheels[i]?.collapsed ? .48 : 1;
      const support = share * clamp(spring * (GRAVITY + omega ** 2 * compression + damper)
        + 1600 * stop ** 2, 0, 78) / this.wheels.length;
      const hit = this.hits[i];
      if (hit.block) this.rocks.press(hit.block,hit.x,hit.z,course,speed,support*this.wheels.length/GRAVITY,dt);
      lift += support;
      pitchTorque += forward * support;
      rollTorque += x * support;
    }
    this.rocks.advance(dt);
    this.velocity += (lift - GRAVITY) * dt;
    this.height += this.velocity * dt;
    const load = Math.min(1, lift / GRAVITY) * cg;
    this.pitchRate += (pitchTorque + load * clamp(forwardAcceleration, -14, 12)) / (halfBase ** 2 * 4 / this.wheels.length) * dt;
    this.rollRate += (rollTorque + load * clamp(rightAcceleration, -12, 12)) / (halfTrack ** 2) * dt;
    const decay = Math.exp(-dt * (lift ? .65 : 3));
    this.pitchRate = clamp(this.pitchRate * decay, -2, 2);
    this.rollRate = clamp(this.rollRate * decay, -2.6, 2.6);
    this.pitch = clamp(this.pitch + dt * this.pitchRate, -.92, .92);
    this.roll = clamp(this.roll + dt * this.rollRate, -.92, .92);
    this.sample(p, yaw);
    this.constrain();
  }

  private constrain() {
    const { bump, droop } = this.spec;
    // A bottomed shock transmits the remaining displacement to the body.
    let highest = -Infinity;
    for (const i of this.wheels) highest = Math.max(highest, this.ground[i] - this.rise(i));
    if (this.height < highest - bump) {
      this.height = highest - bump;
      this.velocity = Math.max(0, this.velocity);
    }
    this.contacts = 0;
    this.clearance = Math.max(0, this.height - highest - droop);
    for (const i of this.wheels) {
      const offset = this.ground[i] - this.height - this.rise(i);
      this.travel[i] = clamp(offset, -droop, bump);
      if (offset >= -droop) this.contacts++;
    }
  }
}
