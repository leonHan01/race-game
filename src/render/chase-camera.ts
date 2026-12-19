import { roadSpec, type VehicleDefinition } from '../content/vehicles';

// Shared with the offline Blender camera. Distances are in metres from the
// level road datum. The body origin sits on the rendered road surface.
export const CHASE_FOV = 64;
export const ROAD_SURFACE_OFFSET = .065;
export const LOOK_AHEAD = 20;
export function chaseLift(vehicle: VehicleDefinition) {
  const chassis = vehicle.suspension;
  return chassis ? chassis.lift + chassis.radius - .435 : Math.max(0, (roadSpec(vehicle)?.height ?? 0) - 1.85);
}
export const chaseDistance = (lift: number) => 9.5 + lift * 1.75;
export const chaseHeight = (lift: number) => 3.9 + lift * 1.24;
export const chaseTarget = (lift: number) => 1.1 + lift * .6;
