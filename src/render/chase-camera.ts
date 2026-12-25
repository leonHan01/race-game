import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import type { VehiclePose } from '../presentation';
import type { Race } from '../simulation/race';
import { vehicleBody } from '../simulation/vehicle-collision';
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

export const miniChaseHeight = (scale: number, lift: number) => 5.3 + lift + Math.max(0, scale - 1.5) * 1.7;

// Keep the rear contact patch in view without pulling back for shorter toys.
export function miniChaseDistance(vehicle: VehicleDefinition, scale: number, lift: number) {
  const tail = vehicle.suspension?.tail ?? roadSpec(vehicle)?.tail ?? vehicleBody(vehicle).halfLength;
  const normal = vehicle.mode === 'motorcycle' ? 7 : chaseDistance(lift);
  return Math.max(normal, tail * scale + miniChaseHeight(scale, lift) * 1.18);
}

/** Track from the open side of the finish straight, lowering the eye towards the grille. */
export function frameVehicleFinish(race: Race, pose: VehiclePose, aspect: number, pushIn: number,
  eye: Vector3, look: Vector3) {
  const { vehicle, track, lane } = race;
  const { position: p, distance } = pose;
  const body = vehicleBody(vehicle, track.vehicleScale), chassis = vehicle.suspension;
  const radius = chassis ? track.vehicleScale * Math.hypot(Math.max(chassis.nose, chassis.tail), chassis.halfTrack + chassis.width / 2) : body.radius;
  const height = chassis ? track.vehicleScale * (chassis.radius + chassis.lift + 1.57) : body.height;
  // Keep a 40 degree field on the shorter axis. Fit the full turning circle
  // horizontally even if the driver crossed sideways, and clear the near bumper vertically.
  const tangent = Math.tan(20 * Math.PI / 180) / Math.min(1, aspect);
  const fit = Math.max(radius * Math.hypot(1, 1 / (.85 * tangent * aspect)),
    radius + (.55 * height + .15) / (.86 * tangent));
  const reach = fit * (1.22 - .22 * pushIn);
  const side = lane > 0 ? -1 : 1;
  const across = side * Math.min(reach * Math.sin(.82 - .53 * pushIn), track.roadWidth / 2 + Math.abs(lane) - .6);
  const ahead = Math.sqrt(reach * reach - across * across);
  const heading = track.headingBetween(distance - 4, distance + 6);
  const sin = Math.sin(heading), cos = Math.cos(heading);
  look.set(p.x, p.y + .5 * height, p.z);
  eye.set(p.x - sin * ahead + cos * across, look.y + height * (.78 - .58 * pushIn),
    p.z - cos * ahead - sin * across);
  track.confine(eye, .4);
  eye.y = Math.max(eye.y, track.surfaceHeight(eye.x, eye.z) + .8);
  return 2 * Math.atan(tangent) * 180 / Math.PI;
}

/** Measure the two shorter booms from the tail so a long van and a compact
 * leave comparable space below the bumper. Aim along the road during drifts. */
export function frameVehicleFollow(vehicle: VehicleDefinition, close: boolean, aspect: number, zoom: number,
  position: { x: number; z: number }, cameraHeight: number, fx: number, fz: number, eye: Vector3, look: Vector3, scale = 1) {
  const bike = vehicle.mode === 'motorcycle';
  const spec = roadSpec(vehicle);
  const tail = spec?.tail ?? (bike ? 1.45 : 2.35) * vehicle.scale[2];
  const halfWidth = spec ? spec.bodyWidth / 2 : (bike ? .58 : 1.2) * vehicle.scale[0];
  const roof = spec?.height ?? (bike ? 1.72 : 1.92) * vehicle.scale[1];
  const base = bike ? (close ? 2.35 : 3.55) : (close ? 3.15 : 4.85);
  // Leave a margin at both sides of a narrow screen without collapsing the two presets.
  const fit = halfWidth * scale * 1.86 / Math.max(.42, aspect);
  const clearance = Math.max(base, fit + (close ? 0 : .82));
  const gap = Math.max(bike ? 1.35 : 1.9, clearance * zoom);
  const distance = tail * scale + gap;
  const height = roof * scale + .12 + gap * (close ? .14 : .23);
  const pitch = Math.min(.31, Math.max(.1, Math.atan2(height, gap) - .43));
  eye.set(position.x - fx * distance, cameraHeight + height, position.z - fz * distance);
  look.set(position.x + fx * LOOK_AHEAD, eye.y - (distance + LOOK_AHEAD) * Math.tan(pitch),
    position.z + fz * LOOK_AHEAD);
}
