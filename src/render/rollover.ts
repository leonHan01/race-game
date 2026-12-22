import type { Object3D } from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { rollBounce, rollLift } from '../simulation/driving-feedback';
import { vehicleBody } from '../simulation/vehicle-collision';

/** The model origin is between the wheels. Keep the body centre over the
 * collision path while the contact point moves from tyres to side to roof. */
export function applyRollover(group: Object3D, vehicle: VehicleDefinition, angle: number, bounce = true) {
  group.translateX(Math.sin(angle) * vehicleBody(vehicle).height * .5);
  group.translateY(rollLift(vehicle, angle) + (bounce ? rollBounce(angle) : 0));
  group.rotation.z += angle;
}
