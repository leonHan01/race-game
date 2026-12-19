import type { VehicleDefinition } from './vehicles';

// Local dimensions before body scaling. Keep the physical contact points
// on the same centres as the mesh, including the narrower front wheel arch.
export const AXLES = [-1.3, 1.29] as const;
export const BIKE_AXLES = [-1.02, 1.03] as const;
export const WHEEL_RADIUS = .46;
export const BIKE_WHEEL_RADIUS = .42;
export const WHEEL_WIDTH_SCALE = .95;

export function archFlare(vehicle: VehicleDefinition, rear: boolean) {
  return vehicle.body === 'prototype' ? .173 : vehicle.id === 'swift' ? .078
    : vehicle.body === 'supercar' ? (rear ? .165 : .132) : vehicle.body === 'coupe' ? (rear ? .145 : .126)
    : vehicle.body === 'raid' || vehicle.body === 'muscle' ? .13 : .104;
}

export function halfTrack(vehicle: VehicleDefinition) {
  const halfTyre = .18 * WHEEL_WIDTH_SCALE * vehicle.scale[1] / vehicle.scale[0];
  return Math.min(1.015, 1.005 + archFlare(vehicle, false) - halfTyre);
}
