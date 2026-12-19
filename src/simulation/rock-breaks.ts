import type { TrackPoint } from './track';
import type { OffroadSpec } from '../content/vehicles';
import { marshTrailX } from './mud-flats';
import { nearbyObstacles, type PassObstacle } from './pass-obstacles';
import { avoidMountainRocks, ROCK_CELL } from './mountain';
import { marshSurface, terrainSurface } from './free-roam';

export const BLOCK_COUNT = 17;
export interface Boulder { x: number; z: number; radius: number; height: number }
export interface RockPile extends Boulder {
  time: number;
  impact: number;
  direction: number;
  blocks: PassObstacle[];
}

export const rockKey = (rock: Pick<Boulder, 'x' | 'z'>) => rock.x + ':' + rock.z;

// Keep the open mud line and the three trial lanes clear. Each outcrop
// lies between successive flag pairs, with room to pass on either side.
export const marshBoulders: Boulder[] = Array.from({length: 11}, (_, i) => {
  const z = -18 - i*54;
  return { x: marshTrailX(z) + (i%2 ? 1 : -1)*(4.8 + .47*Math.sin(i*2)), z,
    radius: 1.32 + .34*Math.cos(i), height: 1.22 + .41*Math.sin(i*2.7) };
});

// Fractures belong to a run, never to the shared track or recycled render
// tiles. Only wheel queries within reach of a broken site visit its blocks.
export class RockBreaks {
  readonly piles = new Map<string, RockPile>();
  private readonly cells = new Map<string, PassObstacle[]>();
  version = 0;
  time = 0;

  constructor(readonly marsh: boolean) {}

  reset() {
    this.piles.clear();
    this.cells.clear();
    this.time = 0;
    this.version++;
  }

  broken(rock: Pick<Boulder, 'x' | 'z'>) {
    return this.piles.size > 0 && this.piles.has(rockKey(rock));
  }

  under(x: number, z: number) {
    if (!this.cells.size) return;
    return this.cells.get(Math.floor(x/ROCK_CELL) + ':' + Math.floor(z/ROCK_CELL));
  }

  fracture(rock: Boulder, direction: number, impact: number) {
    if (this.broken(rock)) return;
    const { x, z, radius, height } = rock;
    let seed = Math.imul(Math.floor(x*100), 7193) ^ Math.imul(Math.floor(z*100), 9719);
    const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
    const ground = this.marsh ? marshSurface : (u: number, v: number) => terrainSurface(u,v,false,true);
    const blocks: PassObstacle[] = [];
    const span = Math.max(1.05, radius);
    // One core plus two irregular rings. Fore and aft taper down to a
    // shallow ramp; the two wheel paths meet different broken faces.
    for (let i = 0; i < BLOCK_COUNT; i++) {
      const outer = i > 6;
      const a = -direction + (i + .47*random()) * Math.PI / (outer ? 5 : 3);
      const r = i === 0 ? 0 : span * (outer ? 1.01 + .49*random() : .59 + .13*random());
      const wx = x + r*Math.cos(a), wz = z + r*Math.sin(a);
      const yaw = a + (random()-.5)*1.68;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const half = span * (i === 0 ? .68 : outer ? .31 : .5) * (.81 + random()*.43);
      const width = half * (.69 + .27*random());
      const peak = Math.min(.56, .24 + .17*height);
      const h = peak * (i === 0 ? 1 : outer ? .27 + .24*random() : .56 + .37*random());
      const grade = (ground(wx+c*half,wz+s*half)-ground(wx-c*half,wz-s*half))/(2*half);
      const block: PassObstacle = {kind:'rock', x:wx, z:wz, c, s, half, width, height:h, grade, base:ground(wx,wz)};
      blocks.push(block);
      // Include a tyre radius and tread overhang across cell boundaries.
      const reach = half + 2;
      for (let j = Math.floor((wz-reach)/ROCK_CELL); j <= Math.floor((wz+reach)/ROCK_CELL); j++) {
        for (let k = Math.floor((wx-reach)/ROCK_CELL); k <= Math.floor((wx+reach)/ROCK_CELL); k++) {
          const key = k + ':' + j;
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key)!.push(block);
        }
      }
    }
    this.piles.set(rockKey(rock), {...rock, time:this.time, direction, impact, blocks});
    this.version++;
  }

  collide(p: Pick<TrackPoint, 'x' | 'z'>, spec: OffroadSpec, yaw: number, course: number, speed: number, clearance: number) {
    if (!speed) return speed;
    return avoidMountainRocks(p, spec, yaw, course, speed, clearance, this);
  }

  // Extra placed obstacles share the wilderness contact test.
  visitPlaced(p: Pick<TrackPoint, 'z'>, hit: (rock: Boulder) => void) {
    if (this.marsh) {
      for (const rock of marshBoulders) if (Math.abs(rock.z-p.z) < 9) hit(rock);
    } else {
      const nearby = nearbyObstacles(p.z);
      if (nearby) for (const o of nearby) {
        if (o.kind === 'rock' && o.height >= .4) hit({x:o.x, z:o.z, radius:o.width, height:o.height});
      }
    }
  }
}
