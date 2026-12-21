import { PROCEDURAL_VEHICLES, vehicleClearance, type MotorVehicle } from '../content/vehicles';
import type { Race } from './race';
import type { Rival } from './opponents';
import { RAIL_RECOVERY } from './longboard-motion';
import { NITRO_SPEED_BONUS_KMH } from './nitro';
import { clamp, type Track } from './track';
import { vehicleContactFraction, type VehicleMovement } from './vehicle-collision';

// Both pools use the same lightweight models as race opponents.
const trafficCars = PROCEDURAL_VEHICLES.filter(vehicle => vehicle.mode === 'car');
const trafficBikes = PROCEDURAL_VEHICLES.filter(vehicle => vehicle.mode === 'motorcycle');
const FIRST_CAR = 150;
const APPROACH = 250;
export const FALL_SECONDS = 2.3;
// Scale the balance reaction up to a full brace at a steep impact.
const FULL_BRACE_SINE = Math.sin(20 * Math.PI / 180);

export interface RiderFall {
  cause: 'car';
  startedAt: number;
  side: number;
  severity: number;
}

/** One uphill vehicle at a time. Its path uses the race clock, including during a fall. */
export class OncomingCar {
  constructor(readonly start: number, readonly startedAt: number, readonly lane: number, readonly speed: number,
    readonly vehicle = trafficCars[0]) {}

  distanceAt(time: number) { return this.start - (time - this.startedAt) * this.speed; }
  headingAt(track: Track, distance: number) { return track.headingBetween(distance - 2, distance + 2) + Math.PI; }

  contact(track: Track, move: VehicleMovement, distance: number, from: number, to: number) {
    const start = this.distanceAt(from), end = this.distanceAt(to);
    const { before, after } = move;
    const travel = Math.hypot(after.x - before.x, after.z - before.z);
    if (end - distance > 6 + travel || distance - start > 6 + travel) return;
    return vehicleContactFraction(move, {
      id: 'oncoming', vehicle: this.vehicle, heading: this.headingAt(track, end),
      before: track.position(start, this.lane), after: track.position(end, this.lane),
    });
  }
}

type RailRider = Pick<Race, 'vehicle' | 'lane' | 'railImpact' | 'railBrush'>;

export function updateRailBrush(track: Track, rider: RailRider, from: number, to: number, approachSpeed: number) {
  const atRail = Math.abs(rider.lane) >= track.boundaryEdge - vehicleClearance(rider.vehicle) - .001;
  // One kick per contact, independent of the longer balance animation.
  // Bridge small gaps between rail segments without resetting the clock.
  const brush = rider.railBrush;
  if (brush && atRail && from - brush.lastContact < .18 && brush.impulse * rider.lane > 0) {
    brush.lastContact = to;
    // A glancing first tick may precede the peak of a shove.
    if (from - brush.start < .05) brush.impactSpeed = Math.max(brush.impactSpeed, rider.railImpact);
  } else if (atRail && rider.railImpact > .2) {
    const fullBrace = Math.max(7.5, Math.abs(approachSpeed) * FULL_BRACE_SINE);
    const strength = (.32 + .68 * Math.min(1, rider.railImpact / fullBrace)) * clamp(approachSpeed / 6, 0, 1);
    rider.railBrush = { start: from, lastContact: to, impulse: Math.sign(rider.lane) * strength, impactSpeed: rider.railImpact };
  } else if (brush && from - brush.start >= RAIL_RECOVERY && from - brush.lastContact >= .18) rider.railBrush = undefined;
}

class TrafficRotation {
  private readonly remaining: MotorVehicle[] = [];
  private previous?: MotorVehicle;

  constructor(private readonly pool: readonly MotorVehicle[]) {}

  draw() {
    if (!this.remaining.length) this.remaining.push(...this.pool);
    let index = Math.floor(Math.random() * this.remaining.length);
    if (this.remaining[index] === this.previous) index = (index + 1) % this.remaining.length;
    this.previous = this.remaining.splice(index, 1)[0];
    return this.previous;
  }
}

export class DownhillTraffic {
  car?: OncomingCar;
  fall?: RiderFall;
  private next = FIRST_CAR;
  // Keep independent rotations across restarts, including on short routes.
  private readonly cars = new TrafficRotation(trafficCars);
  private readonly bikes = new TrafficRotation(trafficBikes);
  private carsUntilBike = Math.floor(Math.random() * 6);

  private nextVehicle() {
    if (this.carsUntilBike > 0) {
      this.carsUntilBike--;
      return this.cars.draw();
    }
    this.carsUntilBike = 3 + Math.floor(Math.random() * 4);
    return this.bikes.draw();
  }

  /** Rail hits keep the board rolling. Only a car strike detaches the rider. */
  strike(track: Track, rider: RailRider & Pick<Race, 'distance' | 'speed' | 'position' | 'heading' | 'vertical' | 'ride'>,
    move: VehicleMovement, from: number, to: number, approachSpeed: number): RiderFall | undefined {
    const hit = this.car?.contact(track, move, rider.distance, from, to);
    if (hit === undefined) {
      updateRailBrush(track, rider, from, to, approachSpeed);
      return;
    }
    rider.railBrush = undefined;
    const { before, after } = move;
    const p = rider.position;
    p.x = before.x + (after.x - before.x) * hit;
    p.z = before.z + (after.z - before.z) * hit;
    const road = track.project(p.x, p.z, rider.distance);
    // Use speed before the barrier and pack solver absorbed the impact.
    // Even a stationary rider can be launched by the uphill car.
    const closing = this.car!.speed;
    const maximum = (move.vehicle.topSpeed + NITRO_SPEED_BONUS_KMH) / 3.6;
    const severity = clamp((Math.max(approachSpeed, rider.speed) + closing) / (maximum + closing), 0, 1);
    rider.distance = road.distance; rider.lane = road.lane;
    rider.heading = road.heading;
    rider.speed = 0;
    p.y = track.surfaceHeight(p.x, p.z, road);
    rider.vertical.reset(p.y);
    rider.ride?.reset();
    return { cause: 'car', startedAt: from + (to - from) * hit, side: road.lane > 0 ? -1 : 1, severity };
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
    this.car = new OncomingCar(distance + APPROACH, time, lane, 14 + 6 * Math.random(), this.nextVehicle());
    this.next = distance + 540 + 310 * Math.random();
  }
}
