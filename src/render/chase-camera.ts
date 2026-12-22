import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import type { Vector3 } from 'three';

// Shared with the offline Blender camera. Distances are in metres from the
// level road datum. The body origin sits on the rendered road surface.
export const CHASE_FOV = 64;
export { ROAD_SURFACE_OFFSET } from './road';
export const LOOK_AHEAD = 20;
export function chaseLift(vehicle: VehicleDefinition) {
  const chassis = vehicle.suspension;
  return chassis ? chassis.lift + chassis.radius - .435 : Math.max(0, (roadSpec(vehicle)?.height ?? 0) - 1.85);
}
export const chaseDistance = (lift: number) => 9.5 + lift * 1.75;
export const chaseHeight = (lift: number) => 3.9 + lift * 1.24;
export const chaseTarget = (lift: number) => 1.1 + lift * .6;

/** Measure the two shorter booms from the tail so a long van and a compact
 * leave comparable space below the bumper. Aim along the road during drifts. */
export function frameVehicleFollow(vehicle: VehicleDefinition, close: boolean, aspect: number, zoom: number,
  position: { x: number; z: number }, cameraHeight: number, fx: number, fz: number, eye: Vector3, look: Vector3) {
  const bike = vehicle.mode === 'motorcycle';
  const spec = roadSpec(vehicle);
  const tail = spec?.tail ?? (bike ? 1.45 : 2.35) * vehicle.scale[2];
  const halfWidth = spec ? spec.bodyWidth / 2 : (bike ? .58 : 1.2) * vehicle.scale[0];
  const roof = spec?.height ?? (bike ? 1.72 : 1.92) * vehicle.scale[1];
  const base = bike ? (close ? 2.35 : 3.55) : (close ? 3.15 : 4.85);
  // Leave a margin at both sides of a narrow screen without collapsing the two presets.
  const fit = halfWidth * 1.86 / Math.max(.42, aspect);
  const clearance = Math.max(base, fit + (close ? 0 : .82));
  const gap = Math.max(bike ? 1.35 : 1.9, clearance * zoom);
  const distance = tail + gap;
  const height = roof + .12 + gap * (close ? .14 : .23);
  const pitch = Math.min(.31, Math.max(.1, Math.atan2(height, gap) - .43));
  eye.set(position.x - fx * distance, cameraHeight + height, position.z - fz * distance);
  look.set(position.x + fx * LOOK_AHEAD, eye.y - (distance + LOOK_AHEAD) * Math.tan(pitch),
    position.z + fz * LOOK_AHEAD);
}
