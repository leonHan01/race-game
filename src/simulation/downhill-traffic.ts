import { getVehicle, vehicleClearance } from '../content/vehicles';
import type { Race } from './race';
import type { Rival } from './opponents';
import { RAIL_RECOVERY } from './longboard-motion';
import { NITRO_SPEED_BONUS_KMH } from './nitro';
import { clamp, type Track } from './track';
import { vehicleContactFraction, type VehicleMovement } from './vehicle-collision';

export const ONCOMING_VEHICLE = getVehicle('swift');
const FIRST_CAR = 150;
const APPROACH = 250;
export const FALL_SECONDS = 2.3;
// Require both a substantial normal speed and a steep approach. A fast
// rider skimming the rail should still have time to steer back onto the road.
const RAIL_FALL_SINE = Math.sin(20 * Math.PI / 180);
export function railFallSpeed(speed: number) {
  return Math.max(7.5, Math.abs(speed) * RAIL_FALL_SINE);
}

export interface RiderFall {
  cause: 'car' | 'rail';
  startedAt: number;
  side: number;
  severity: number;
}

/** One uphill car at a time. Its path uses the race clock, including during a fall. */
export class OncomingCar {
  constructor(readonly start: number, readonly startedAt: number, readonly lane: number, readonly speed: number) {}

  distanceAt(time: number) { return this.start - (time - this.startedAt) * this.speed; }
  headingAt(track: Track, distance: number) { return track.headingBetween(distance - 2, distance + 2) + Math.PI; }

  contact(track: Track, move: VehicleMovement, distance: number, from: number, to: number) {
    const start = this.distanceAt(from), end = this.distanceAt(to);
    const { before, after } = move;
    const travel = Math.hypot(after.x - before.x, after.z - before.z);
    if (end - distance > 6 + travel || distance - start > 6 + travel) return;
    return vehicleContactFraction(move, {
      id: 'oncoming', vehicle: ONCOMING_VEHICLE, heading: this.headingAt(track, end),
      before: track.position(start, this.lane), after: track.position(end, this.lane),
    });
  }
}

export class DownhillTraffic {
  car?: OncomingCar;
  fall?: RiderFall;
  private next = FIRST_CAR;

  /** Freeze race progress at first contact while the rider and board tumble. */
  strike(track: Track, rider: Pick<Race, 'distance' | 'lane' | 'speed' | 'position' | 'heading' | 'vertical' | 'ride' | 'railImpact' | 'railBrush'>,
    move: VehicleMovement, from: number, to: number, approachSpeed: number, railFraction?: number): RiderFall | undefined {
    const limit = track.boundaryEdge - vehicleClearance(move.vehicle);
    // Measure before the rail constraint clips the outward velocity. Final
    // position alone can't distinguish a shallow scrape from a hard shove.
    const { before, after } = move;
    const atRail = Math.abs(rider.lane) >= limit - .001;
    const threshold = railFallSpeed(approachSpeed);
    const hardHit = atRail && rider.railImpact >= threshold;
    const end = railFraction !== undefined && hardHit ? from + (to - from) * railFraction : to;
    const contact = this.car?.contact(track, move, rider.distance, from, end);
    const rail = contact === undefined;
    if (rail && !hardHit) {
      // Keep one impulse through sustained rubbing and brief gaps between
      // rail segments. Re-arm only after the rider has had time to settle.
      const brush = rider.railBrush;
      if (brush && (from - brush.lastContact < .18 || from - brush.start < RAIL_RECOVERY)) {
        if (atRail) brush.lastContact = to;
      } else if (atRail && rider.railImpact > .2) {
        const strength = (.32 + .68 * rider.railImpact / threshold) * clamp(approachSpeed / 6, 0, 1);
        rider.railBrush = { start: from, lastContact: to, impulse: Math.sign(rider.lane) * strength };
      } else if (brush) rider.railBrush = undefined;
      return;
    }
    rider.railBrush = undefined;
    const hit = contact ?? 1;
    const p = rider.position;
    p.x = before.x + (after.x - before.x) * hit;
    p.z = before.z + (after.z - before.z) * hit;
    if (rail && Math.abs(rider.lane) > limit) track.positionInto(p, rider.distance, Math.sign(rider.lane) * limit);
    const road = track.project(p.x, p.z, rider.distance);
    // Use speed before the barrier and pack solver absorbed the impact.
    // Even a stationary rider can be launched by the uphill car.
    const closing = rail ? 0 : this.car!.speed;
    const maximum = (move.vehicle.topSpeed + NITRO_SPEED_BONUS_KMH) / 3.6;
    const severity = clamp((Math.max(approachSpeed, rider.speed) + closing) / (maximum + closing), 0, 1);
    rider.distance = road.distance; rider.lane = road.lane;
    if (!rail) rider.heading = road.heading;
    rider.speed = 0;
    p.y = track.surfaceHeight(p.x, p.z, road);
    rider.vertical.reset(p.y);
    rider.ride?.reset();
    return { cause: rail ? 'rail' : 'car', startedAt: from + (end - from) * hit, side: road.lane > 0 ? -1 : 1, severity };
  }

  reset() {
    this.car = this.fall = undefined;
    this.next = FIRST_CAR;
  }

  update(track: Track, distance: number, time: number, rivals?: readonly Rival[]) {
    if (this.car) {
      const at = this.car.distanceAt(time);
      // Let the car reach trailing riders until the next encounter is due.
      if (at < distance - 45 && (distance >= this.next || !rivals?.some(r => r.active && r.finishTime === null && r.distance < at + 6))) {
        this.car = undefined;
      }
    }
    if (this.car || this.fall || distance < this.next || distance + APPROACH > track.length - 20) return;
    // No tracking the rider after spawning. Give even a boosted board time to dodge.
    const side = Math.random() < .5 ? -1 : 1;
    const lane = side * track.roadWidth * (.17 + .10 * Math.random());
    this.car = new OncomingCar(distance + APPROACH, time, lane, 14 + 6 * Math.random());
    this.next = distance + 540 + 310 * Math.random();
  }
}
