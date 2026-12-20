import type { VehicleDefinition } from '../content/vehicles';
import { GRAVITY } from './vertical-motion';

export const PEDAL_LIMIT = 15; // m/s, above this cadence the freehub overruns the cranks

/** Gravity acts along the direction of travel. Pedal torque falls with cadence,
 * while a tuck reduces frontal area and leaves the freewheel engaged. */
export function bikeAcceleration(vehicle: VehicleDefinition, speed: number, grade: number,
  pedalling: boolean, tucked: boolean, braking: boolean, rearBrake: boolean, pedalForce = 1) {
  const gravity = -GRAVITY * grade / Math.hypot(1, grade);
  const effort = pedalling && !tucked && !braking && !rearBrake
    ? pedalForce * vehicle.acceleration * Math.max(0, 1 - speed / PEDAL_LIMIT) : 0;
  const resistance = .19 + speed * speed * (tucked ? .0027 : .0047);
  const brake = braking ? vehicle.braking : rearBrake ? vehicle.braking * .52 : 0;
  return gravity + effort - resistance - brake;
}
