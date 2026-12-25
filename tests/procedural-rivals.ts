import { PROCEDURAL_VEHICLES } from '../src/content/vehicles.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { rivalDrivers } from '../src/simulation/opponents.ts';

// Exercise the lightweight bodies, instanced wheels and lazy exhaust used in mixed races.
const grid = rivalDrivers('car', PROCEDURAL_VEHICLES.filter(v => v.mode === 'car'));
export const proceduralRivals = () => new RivalCars('car', false, false, grid);
