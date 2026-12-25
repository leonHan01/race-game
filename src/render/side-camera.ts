import type { Vector3 } from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';

export const SIDE_FOV = 38;
const halfAngle = Math.tan(SIDE_FOV * Math.PI / 360);

/** Temporary view of a whole car, perpendicular to its actual heading.
 * Positive local X is the driver's right. Keep a level horizon during roll. */
export function frameSideCamera(
  vehicle: VehicleDefinition, position: { x: number; y: number; z: number },
  heading: number, aspect: number, side: -1 | 1, eye: Vector3, focus: Vector3, scale = 1,
) {
  const suspension = vehicle.suspension;
  const road = roadSpec(vehicle);
  const spec = suspension ?? road;
  const front = spec?.nose ?? 2.28 * vehicle.scale[2];
  const rear = spec?.tail ?? 2.28 * vehicle.scale[2];
  const width = spec ? spec.halfTrack + spec.width / 2 : 1.18 * vehicle.scale[0];
  const height = suspension ? suspension.radius + suspension.lift + 1.57
    : road?.height ?? 1.92 * vehicle.scale[1];
  // Leave road ahead of the nose and behind the tail, including in portrait.
  const distance = scale * 1.3 * (width + Math.max((front + rear) / (.8 * aspect), height / .68) / (2 * halfAngle));
  const along = scale * (rear - front) / 2;
  const sin = Math.sin(heading), cos = Math.cos(heading);
  focus.set(position.x + along*sin, position.y + .49*height*scale, position.z + along*cos);
  eye.set(focus.x + side*distance*cos, focus.y + .155*height*scale, focus.z - side*distance*sin);
}
