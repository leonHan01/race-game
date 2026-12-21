import type { VehicleDefinition } from '../content/vehicles';
import type { Controls } from './race';
import { GRAVITY, type VerticalMotion } from './vertical-motion';

export const PEDAL_LIMIT = 15; // m/s, above this cadence the freehub overruns the cranks

export const STANDING_EFFORT = 1.25;
export const BIKE_JUMP_SPEED = 3.5; // m/s above the trail, about 62 cm of lift

export const BIKE_TRICKS = ['whip', 'tabletop', 'noFooter', 'frontFlip', 'backFlip', 'spinLeft', 'spinRight'] as const;
export type BikeTrick = typeof BIKE_TRICKS[number];
export interface BikeTrickPose { bikeTrick?: BikeTrick; trickAmount?: number }

export function isBikeFlip(trick?: BikeTrick) {
  return trick === 'frontFlip' || trick === 'backFlip';
}

export function isBikeRotation(trick?: BikeTrick) {
  return isBikeFlip(trick) || trick === 'spinLeft' || trick === 'spinRight';
}

export function bikeTrickAmount(trick: BikeTrick, motion: VerticalMotion, dt: number, previous = 0, start = 0) {
  if (!motion.airborne) return 0;
  if (isBikeRotation(trick)) {
    // Keep rotation monotonic even when the slope changes. Reserve the last 65 ms for landing.
    const time = dt + Math.max(0, motion.remainingAirTime - .065);
    return Math.min(1, previous + dt * Math.max(1 / .85, (1 - previous) / time));
  }
  const seconds = motion.airTime - start;
  const t = Math.max(0, Math.min(1, seconds / .19, (.76 - seconds) / .25, motion.clearance / .46));
  return t * t * (3 - 2 * t);
}

/** A landed flip or spin ends at one revolution. Blending to zero would reverse it. */
export function blendBikeTrick(a: BikeTrickPose, b: BikeTrickPose, alpha: number) {
  const end = !b.bikeTrick && isBikeRotation(a.bikeTrick) ? 1 : b.trickAmount ?? 0;
  return (a.trickAmount ?? 0) * (1 - alpha) + end * alpha;
}

// Keep the original launch response through 90 km/h. Above it, offset the
// extra air resistance so even the wide tyres can reach the cap on a straight.
export function bikeNitroAcceleration(speed: number) {
  return 5.5 + .13 * Math.max(0, speed - 90 / 3.6);
}

export type BikeAction = 'standing' | 'seated' | 'tuck' | 'coast';

export function bikeAction(controls: Controls, speed: number, airborne: boolean, autoPedal: boolean): BikeAction {
  if (airborne || controls.brake || controls.drift) return 'coast';
  if (controls.tuck || controls.nitro) return 'tuck';
  // Standing keeps the cranks turning even when the freehub overruns.
  if (controls.standPedal) return 'standing';
  return (controls.throttle || autoPedal) && speed < PEDAL_LIMIT ? 'seated' : 'coast';
}

/** Gravity acts along the direction of travel. Pedal torque falls with cadence,
 * while a tuck reduces frontal area and leaves the freewheel engaged. */
export function bikeAcceleration(vehicle: VehicleDefinition, speed: number, grade: number,
  pedalling: boolean, tucked: boolean, braking: boolean, rearBrake: boolean, pedalForce = 1) {
  const gravity = -GRAVITY * grade / Math.hypot(1, grade);
  const effort = pedalling && !tucked && !braking && !rearBrake
    ? pedalForce * vehicle.acceleration * Math.max(0, 1 - speed / PEDAL_LIMIT) : 0;
  const resistance = (vehicle.bike?.rollingResistance ?? .19) + speed * speed * (tucked ? .0027 : .0047);
  const brake = braking ? vehicle.braking : rearBrake ? vehicle.braking * .52 : 0;
  return gravity + effort - resistance - brake;
}
