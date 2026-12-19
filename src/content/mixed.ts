import { getAircraft } from './aircraft';
import { getVehicle, LONGBOARD, type VehicleDefinition } from './vehicles';

// Six fixed entries. Picking a different seat moves the other five into the AI grid.
export const MIXED_JET = 'kestrel';
export const MIXED_SPEED = 216;
export const MIXED_ALTITUDE = 9;
export const MIXED_GRID: readonly VehicleDefinition[] = [
  getVehicle('falcon'), getVehicle('apex'), LONGBOARD, getAircraft(MIXED_JET), getVehicle('ember'), getVehicle('vortex'),
].map(vehicle => ({
  ...vehicle, topSpeed: MIXED_SPEED,
  acceleration: vehicle.mode === 'longboard' ? 13 : vehicle.mode === 'motorcycle' ? 15 : 14,
  braking: vehicle.mode === 'longboard' ? 19 : vehicle.braking,
}));

export const mixedVehicle = (id: unknown) => MIXED_GRID.find(v => v.id === id) ?? MIXED_GRID[0];
export const mixedClass = (v: VehicleDefinition) => v.id === MIXED_JET ? '飞机'
  : v.mode === 'longboard' ? '滑板' : v.mode === 'motorcycle' ? '摩托车' : '汽车';
