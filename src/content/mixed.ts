import { AIRCRAFT, legacyFlightIds } from './aircraft';
import { DEFAULT_CAR, VEHICLES, LONGBOARDS, MOUNTAIN_BIKES, OFFROAD_VEHICLES, type VehicleDefinition, type VehicleId } from './vehicles';

export const MIXED_SPEED = 216;
export const MIXED_ALTITUDE = 9;

// Keep existing save keys. Reserve historical aircraft prefixes even after a car leaves the garage.
export type MixedVehicleId = VehicleId | `flight:${VehicleId}`;
const ground = [...VEHICLES, ...LONGBOARDS, ...MOUNTAIN_BIKES, ...OFFROAD_VEHICLES];
const sharedIds = new Set<string>(AIRCRAFT.filter(a => legacyFlightIds.has(a.id) || ground.some(v => v.id === a.id)).map(a => a.id));
function entrant(vehicle: VehicleDefinition, flying: boolean) {
  const mixedId: MixedVehicleId = flying && sharedIds.has(vehicle.id) ? `flight:${vehicle.id}` : vehicle.id;
  return {
    ...vehicle, mixedId, topSpeed: MIXED_SPEED,
    acceleration: vehicle.mode === 'longboard' ? 13 : vehicle.mode === 'motorcycle' ? 15 : 14,
    braking: vehicle.mode === 'longboard' ? 19 : vehicle.braking,
  };
}
const aircraft = AIRCRAFT.map(v => entrant(v, true));
const flyingVehicles = new Set<VehicleDefinition>([...AIRCRAFT, ...aircraft]);
export const isMixedAircraft = (vehicle: VehicleDefinition) => flyingVehicles.has(vehicle);
const catalog = new Map<string, ReturnType<typeof entrant>>(
  [...ground.map(v => entrant(v, false)), ...aircraft].map(v => [v.mixedId, v]),
);
export function mixedVehicle(id: unknown, flying = false) {
  if (typeof id === 'string') {
    const vehicle = catalog.get(flying && sharedIds.has(id) ? `flight:${id}` : id);
    if (vehicle) return vehicle;
  }
  return catalog.get(DEFAULT_CAR)!;
}

// Sample without replacement. Cars and aircraft with the same model ID have distinct keys.
export function mixedRivals(playerId: MixedVehicleId, count = 5, random = Math.random) {
  const available = [...catalog.values()].filter(v => v.mixedId !== playerId);
  if (count > available.length) throw new RangeError('Not enough vehicles for a mixed grid');
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (available.length - i));
    [available[i], available[j]] = [available[j], available[i]];
  }
  return available.slice(0, count);
}

export const mixedClass = (v: VehicleDefinition) => isMixedAircraft(v) ? (['skyboard', 'cloud', 'sword', 'carpet'].includes(v.id) ? '飞行器' : '飞机')
  : v.mode === 'bicycle' ? '山地自行车' : v.suspension ? '越野车'
  : v.mode === 'longboard' ? '滑板' : v.mode === 'motorcycle' ? '摩托车' : '汽车';
