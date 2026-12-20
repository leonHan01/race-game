import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { AXLES, BIKE_AXLES, halfTrack } from '../content/wheel-layout';
import { roadProfile, type RoadProfile } from './road-profile';
import { clamp, type Track } from './track';
import { GRAVITY } from './vertical-motion';

export interface RidePose {
  height: number;
  pitch: number;
  roll: number;
  travel: number[];
}

// Small displacements relative to the track or ballistic trajectory. A
// separate unsprung mass at each hub lets a tyre briefly lose contact without
// declaring a jump, changing the race datum or making the camera airborne.
export class RoadRide implements RidePose {
  height = 0;
  pitch = 0;
  roll = 0;
  velocity = 0;
  grip = 1;
  readonly travel: number[];
  readonly load: number[];
  private pitchRate = 0;
  private rollRate = 0;
  private readonly x: number[];
  private readonly forward: number[];
  private readonly hub: number[];
  private readonly ground: number[];
  private readonly endHeight: number[];
  private readonly speed: number[];
  private readonly lastX: number[];
  private readonly lastD: number[];
  private readonly dx: number[];
  private readonly dd: number[];
  private readonly pitchInertia: number;
  private readonly rollInertia: number;
  private readonly spring: number;
  private readonly damping: number;
  private readonly bump: number;
  private readonly droop: number;
  // A shared track dependency, never part of a serialized vehicle snapshot.
  readonly #profile: RoadProfile;
  private readonly free: boolean;
  private flying = false;
  private initialized = false;

  constructor(track: Track, vehicle: VehicleDefinition) {
    this.free = !!track.definition.freeRoam;
    this.#profile = roadProfile(track);
    const spec = roadSpec(vehicle), board = vehicle.board, bike = vehicle.mode === 'motorcycle' || vehicle.mode === 'bicycle';
    const wideTravel = ['truck', 'raid', 'suv'].includes(vehicle.body) || vehicle.id === 'trail';
    const axles = bike ? BIKE_AXLES : AXLES;
    const base = vehicle.mode === 'bicycle' ? .62 : spec?.halfBase ?? (board && board.wheelbase / 2);
    const left = spec?.halfTrack ?? (board ? board.width * .45 : halfTrack(vehicle) * vehicle.scale[0]);
    const front = base ?? -axles[0] * vehicle.scale[2], rear = base ?? axles[1] * vehicle.scale[2];
    this.x = bike ? [0, 0] : [-left, left, -left, left];
    this.forward = bike ? [front, -rear] : [front, front, -rear, -rear];
    this.pitchInertia = (front * front + rear * rear) * .52;
    this.rollInertia = bike ? 1 : left * left * (board ? 5 : 1.18);
    const omega = 2 * Math.PI * (board ? 4.8 : wideTravel ? 1.65 : bike ? 2.2 : vehicle.racer ? 2.65 : 2);
    this.spring = omega * omega;
    this.damping = 2 * omega * (board ? .67 : .48);
    this.bump = board ? .012 : bike ? .062 : spec ? .045 : .048 * vehicle.scale[1];
    this.droop = board ? .014 : wideTravel ? .11 : .074;
    this.travel = this.x.map(() => 0);
    this.load = this.x.map(() => 1);
    this.hub = this.travel.slice();
    this.ground = this.travel.slice();
    this.endHeight = this.travel.slice();
    this.speed = this.travel.slice();
    this.lastX = this.travel.slice();
    this.lastD = this.travel.slice();
    this.dx = this.travel.slice();
    this.dd = this.travel.slice();
  }

  reset() {
    this.initialized = this.flying = false;
    this.height = this.pitch = this.roll = this.velocity = this.pitchRate = this.rollRate = 0;
    this.grip = 1;
    this.travel.fill(0);
    this.hub.fill(0);
    this.ground.fill(0);
    this.endHeight.fill(0);
    this.lastX.fill(0);
    this.lastD.fill(0);
    this.dx.fill(0);
    this.dd.fill(0);
    this.speed.fill(0);
    this.load.fill(1);
  }

  // Coordinates are lateral/forward metres in the local road frame. In the
  // open range they are world X and -Z. Never project a wheel onto a nearby
  // hairpin or allocate a raycaster, mesh or contact point in the inner loop.
  update(dt: number, x: number, d: number, yaw: number, airborne: boolean, landingSpeed = 0) {
    if (dt <= 0) return;
    const count = this.x.length;
    if (airborne) {
      const fade = Math.exp(-dt * 12);
      this.height *= fade; this.pitch *= fade; this.roll *= fade;
      this.velocity = this.pitchRate = this.rollRate = 0;
      this.load.fill(0);
      this.grip = 0;
      for (let i = 0; i < count; i++) this.travel[i] += (-this.droop - this.travel[i]) * (1 - fade);
      this.flying = true;
      return;
    }
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const elapsed = Math.min(dt, 1 / 30);
    let span = 0;
    for (let i = 0; i < count; i++) {
      const arm = this.x[i], reach = this.forward[i];
      const wx = x + arm * c - reach * s, wd = d + arm * s + reach * c;
      this.dx[i] = wx - this.lastX[i];
      this.dd[i] = wd - this.lastD[i];
      span = Math.max(span, Math.abs(this.dx[i]), Math.abs(this.dd[i]));
    }
    // For motion shorter than a contact patch, interpolate between the
    // previous and new support heights while still integrating at 240 Hz.
    const fresh = !this.initialized || this.flying || span > 6;
    const short = !fresh && span > 1e-8 && span <= .12;
    if (fresh || short) {
      // At spawn or after a teleport, fit the chassis to the two axles.
      // Do not sweep the intervening road or drop the car onto its springs.
      let front = 0, rear = 0, side = 0;
      for (let i = 0; i < count; i++) {
        this.lastX[i] += this.dx[i]; this.lastD[i] += this.dd[i];
        const z = this.free ? -this.lastD[i] : this.lastD[i];
        const y = this.endHeight[i] = this.#profile.height(this.lastX[i], z);
        if (short) continue;
        this.ground[i] = this.hub[i] = y;
        this.speed[i] = 0;
        if (this.forward[i] > 0) front += y * 2 / count;
        else rear += y * 2 / count;
        side += this.x[i] * y;
      }
      if (fresh && !this.flying) {
        this.pitch = (front - rear) / (this.forward[0] - this.forward[count-1]);
        this.height = front - this.forward[0] * this.pitch;
        this.roll = count === 2 ? 0 : side / (count * this.x[0] ** 2);
        this.velocity = this.pitchRate = this.rollRate = 0;
      }
      span = 0;
    }
    // At 60 Hz use four integration steps, up to eight for boosted runs.
    // Avoid skipping a narrow hole while bounding work after a slow frame.
    const steps = Math.min(8, Math.ceil(Math.max(elapsed * 240, span / .24)));
    const h = elapsed / steps;
    const unsprung = .13, staticLoad = GRAVITY * (1 + unsprung);
    let minimumGrip = 1;
    if (this.flying) this.velocity = -clamp(landingSpeed * .22, .5, 2.6);
    for (let step = steps; step > 0; step--) {
      let lift = 0, pitch = 0, roll = 0, supported = 0;
      for (let i = 0; i < count; i++) {
        const arm = this.x[i], reach = this.forward[i];
        if (short) {
          this.ground[i] += (this.endHeight[i] - this.ground[i]) / step;
        } else if (span > 1e-8) {
          this.lastX[i] += this.dx[i] / steps;
          this.lastD[i] += this.dd[i] / steps;
          this.ground[i] = this.#profile.height(this.lastX[i], this.free ? -this.lastD[i] : this.lastD[i]);
        }
        const surface = this.ground[i];
        const body = this.height + reach * this.pitch + arm * this.roll;
        const rate = this.velocity + reach * this.pitchRate + arm * this.rollRate;
        const compression = this.hub[i] - body;
        const relative = this.speed[i] - rate;
        // Divide all forces by sprung corner mass. A tyre can only push.
        // Bump stops harden progressively, with stronger rebound damping.
        const stop = Math.max(0, compression - this.bump * .72);
        const force = this.spring * compression + this.damping * (relative > 0 ? .72 : 1) * relative + 9000 * stop * stop;
        const normal = Math.max(0, staticLoad + 920 * (surface - this.hub[i]) - 5 * this.speed[i]);
        this.load[i] = normal / staticLoad;
        supported += Math.min(1, this.load[i]);
        this.speed[i] += h * (normal - staticLoad - force) / unsprung;
        this.hub[i] += h * this.speed[i];
        lift += force; pitch += force * reach; roll += force * arm;
      }
      this.velocity += h * lift / count;
      this.pitchRate += h * pitch / (count * this.pitchInertia);
      this.rollRate += h * roll / (count * this.rollInertia);
      this.height += h * this.velocity;
      this.pitch += h * this.pitchRate;
      this.roll += h * this.rollRate;
      minimumGrip = Math.min(minimumGrip, supported / count);
      // A bottomed shock transfers load into the chassis. Clamping only the
      // wheel would let a hard landing push the entire axle under the road.
      let floor = -Infinity;
      for (let i = 0; i < count; i++) {
        floor = Math.max(floor, this.hub[i] - this.pitch * this.forward[i] - this.roll * this.x[i] - this.bump);
      }
      if (this.height < floor) {
        this.height = floor;
        this.velocity = Math.max(0, this.velocity);
      }
      for (let i = 0; i < count; i++) {
        const body = this.height + this.pitch * this.forward[i] + this.roll * this.x[i];
        const compression = this.hub[i] - body;
        this.travel[i] = clamp(compression, -this.droop, this.bump);
        if (this.travel[i] !== compression) {
          this.hub[i] = body + this.travel[i];
          this.speed[i] = this.velocity + this.pitchRate * this.forward[i] + this.rollRate * this.x[i];
        }
      }
    }
    this.grip = 1 - .24 * Math.max(0, .87 - minimumGrip);
    this.flying = false;
    this.initialized = true;
  }
}
