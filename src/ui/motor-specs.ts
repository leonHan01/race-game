import type { VehicleDefinition } from '../content/vehicles';

export function motorSpecs(vehicle: VehicleDefinition) {
  return `${vehicle.topSpeed} KM/H · ${vehicle.power} HP · ${vehicle.torque} N·m`;
}
