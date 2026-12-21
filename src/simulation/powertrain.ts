import type { VehicleDefinition } from '../content/vehicles';

const referenceTorque = 410 / 1230;
const referencePower = 300 / 1230;

// Blend launch torque into power at speed, before drag, tyre grip and nitro.
// Compare per kg against the Falcon. The bounded adjustment keeps even the
// extreme concept cars within the range of the arcade handling model.
export function motorAcceleration(vehicle: VehicleDefinition, speed: number, mixed = false) {
  const { acceleration, torque, power, weight, topSpeed } = vehicle;
  if (mixed || !torque) return acceleration;
  const launch = torque / weight;
  const pull = power / weight;
  const low = (launch - referenceTorque) / (launch + referenceTorque);
  const high = (pull - referencePower) / (pull + referencePower);
  const blend = Math.min(1, Math.abs(speed) * 3.6 / (topSpeed * .65));
  return acceleration * (1 + .36 * (low + (high - low) * blend));
}
