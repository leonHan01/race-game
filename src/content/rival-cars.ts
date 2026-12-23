import { DEFAULT_CAR, VEHICLES, type VehicleDefinition } from './vehicles';

// The garage lists each wrap separately, but it still occupies the same grid slot.
const model = (car: VehicleDefinition) => car.edition ?? car.id;
// Keep seeded grids stable when adding player tunes of existing chassis.
const contenders = VEHICLES.filter(car => !car.velocity && car.mode === 'car' && car.topSpeed >= 250
  && car.acceleration >= 19.5 && car.grip >= 1.1);
const supercars = contenders.filter(car => !car.edition && car.body === 'supercar');
const prototypes = contenders.filter(car => car.body === 'prototype');
const gt3 = contenders.filter(car => car.type === 'GT3');
const specials = contenders.filter(car => car.edition && car.type !== 'GT3');

/** Keep a repeatable grid for retries, with a different draw for each course and player car. */
export function rivalCarLineup(playerId: string = DEFAULT_CAR, stageId = 'pine') {
  const player = VEHICLES.find(car => car.id === playerId);
  const taken = new Set(player ? [model(player)] : []);
  let seed = 0;
  for (const char of playerId + '/' + stageId) seed = Math.imul(seed, 31) + char.charCodeAt(0);

  const available = (car: VehicleDefinition) => !taken.has(model(car));
  return [supercars, prototypes, gt3, supercars, specials].map(pool => {
    const choices = (pool.some(available) ? pool : contenders).filter(available);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const car = choices[Math.floor(seed / 2 ** 32 * choices.length)];
    taken.add(model(car));
    return car;
  });
}
