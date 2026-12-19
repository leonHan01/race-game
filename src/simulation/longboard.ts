import { clamp } from './track';
import { LONGBOARD, LONGBOARD_SPEED_SCALE, type VehicleDefinition } from '../content/vehicles';

export const PUSH_SPEED_LIMIT = 9 * LONGBOARD_SPEED_SCALE; // m/s
export const LONGBOARD_ACCELERATION_SCALE = 1.1;
const DOWNHILL_DRIVE_MULTIPLIER = 5;
const PUSH_MULTIPLIER = 5;
const BRAKE_MULTIPLIER = 0.8;
const MINIMUM_BRAKE_DECELERATION = 0.8;

/** Arcade forces in m/s². Positive grade climbs; gravity follows travel direction. */
export function longboardAcceleration(speed: number, grade: number, pushing: boolean, tucking: boolean, braking: boolean, sliding: boolean, slideStrength = 1, vehicle: VehicleDefinition = LONGBOARD) {
  const gravity = -9.81 * grade / Math.sqrt(1 + grade * grade);
  // Scale the free-rolling speed curve, keeping braking at the actual road speed.
  const scale = braking || sliding ? 1 : LONGBOARD_SPEED_SCALE;
  const referenceSpeed = speed / scale;
  const air = referenceSpeed * referenceSpeed * (tucking ? 0.00105 : 0.0025);
  if (braking || sliding) {
    const brakeForce = braking ? vehicle.braking : 8 * slideStrength * vehicle.drift / LONGBOARD.drift;
    return Math.min(-MINIMUM_BRAKE_DECELERATION, gravity - 0.13 - air - brakeForce * BRAKE_MULTIPLIER);
  }
  // Extra downhill drive helps regain speed after a corner; it never fights braking.
  const downhillAssist = Math.max(0, gravity) * (DOWNHILL_DRIVE_MULTIPLIER - 1);
  const push = pushing ? vehicle.acceleration * PUSH_MULTIPLIER * clamp(1 - speed / PUSH_SPEED_LIMIT, 0, 1) : 0;
  const acceleration = (gravity + downhillAssist + push - 0.13 - air) * scale;
  return acceleration > 0 ? acceleration * LONGBOARD_ACCELERATION_SCALE : acceleration;
}
