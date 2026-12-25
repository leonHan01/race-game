import type { TrackPoint } from './track';
import type { OffroadSpec } from '../content/vehicles';
import { marshTrailX } from './mud-flats';
import { nearbyObstacles } from './pass-obstacles';
import { avoidMountainRocks, ROCK_CELL } from './mountain';
import { LooseStone, STONE_SHAPES } from './loose-stone';

const PRIMARY = 17;
export const BLOCK_COUNT = PRIMARY + 10;
export interface Boulder { x: number; z: number; radius: number; height: number }
export interface RockPile extends Boulder {
  time: number;
  impact: number;
  direction: number;
  blocks: LooseStone[];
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
  private readonly cells = new Map<string, LooseStone[]>();
  private readonly moving = new Set<LooseStone>();
  private readonly loaded = new Set<LooseStone>();
  version = 0;
  motion = 0;
  time = 0;
  onImpact?: (speed: number, x: number, y: number, z: number, nx: number, nz: number) => void;

  constructor(readonly marsh: boolean) {}

  reset() {
    this.piles.clear();
    this.cells.clear();
    this.moving.clear();
    this.loaded.clear();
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

  // Register a padded footprint. A sliding rock needs reindexing only
  // after travelling half a metre from its last registered centre.
  private index(block: LooseStone) {
    if (Math.abs(block.x-block.cellX) < .5 && Math.abs(block.z-block.cellZ) < .5) return;
    const reach = block.reach + .5;
    const register = (x: number, z: number, add: boolean) => {
      for (let j = Math.floor((z-reach)/ROCK_CELL); j <= Math.floor((z+reach)/ROCK_CELL); j++) {
        for (let i = Math.floor((x-reach)/ROCK_CELL); i <= Math.floor((x+reach)/ROCK_CELL); i++) {
          const key = i + ':' + j, list = this.cells.get(key);
          if (add) {
            if (list) list.push(block);
            else this.cells.set(key,[block]);
          } else if (list) {
            list.splice(list.indexOf(block),1);
            if (!list.length) this.cells.delete(key);
          }
        }
      }
    };
    if (Number.isFinite(block.cellX)) register(block.cellX, block.cellZ, false);
    block.cellX = block.x;
    block.cellZ = block.z;
    register(block.x,block.z,true);
  }

  fracture(rock: Boulder, direction: number, impact: number) {
    if (this.broken(rock)) return;
    const {x,z,radius,height} = rock;
    let seed = Math.imul(Math.floor(x*100), 7193) ^ Math.imul(Math.floor(z*100), 9719);
    const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
    const blocks: LooseStone[] = [];
    const span = Math.max(1.05,radius), peak = Math.min(.53,.22+.15*height);
    const s = Math.sin(direction), c = Math.cos(direction);
    const bias = random()-.5, shape = Math.floor(random()*STONE_SHAPES);
    const scatter = Math.min(1,impact/14);
    // Retain a few split pieces close to the original centre. Cast the
    // smaller chips farther along the impact path, leaving gaps between fans.
    for (let i = 0; i < BLOCK_COUNT; i++) {
      const chip = i >= PRIMARY;
      const weight = chip ? random()*.065 : i === 0 ? 1 : (.12 + .7*(1-i/PRIMARY)**1.55)*(.78+.41*random());
      const length = chip ? .045+weight : Math.min(1.18,span*(.054+.5*weight));
      const depth = length*(.48+.47*random());
      const thickness = Math.min(length*.83, peak*(.14+.49*weight)*(.84+.29*random()));
      let wx = x, wz = z, best = -Infinity;
      const origin = chip ? blocks[3 + Math.floor(random()*(PRIMARY-3))] : rock;
      for (let attempt = 0; attempt < 14; attempt++) {
        const fan = 1-weight;
        const side = (random()-random()+bias*fan)*(.26+1.69*fan);
        const along = (random()-random())*(.25+1.95*fan) + fan*fan*scatter*.95;
        const spread = chip ? .43 : span;
        const tx = origin.x + spread*(c*side-s*along), tz = origin.z - spread*(s*side+c*along);
        let gap = Infinity;
        for (const other of blocks) {
          const separation = Math.hypot(tx-other.x,tz-other.z);
          gap = Math.min(gap,separation - .78*(Math.max(other.half,other.width)+length));
        }
        if (gap > best) { wx = tx; wz = tz; best = gap; }
        if (gap >= 0) break;
      }
      const block = new LooseStone(wx,wz,(shape+i)%STONE_SHAPES,random(),
        random()*Math.PI*2,length,thickness,depth,this.marsh);
      blocks.push(block);
      this.index(block);
    }
    this.piles.set(rockKey(rock), {...rock,time:this.time,direction,impact,blocks});
    this.version++;
  }

  // Called once per loaded tyre, never during static suspension probes.
  press(block: LooseStone, x: number, z: number, course: number, speed: number, load: number, dt: number) {
    if (load <= 0 || dt <= 0) return;
    this.loaded.add(block);
    if (Math.abs(speed) < .045) return;
    const fx = -Math.sin(course)*Math.sign(speed), fz = -Math.cos(course)*Math.sign(speed);
    const dx = block.x-x, dz = block.z-z;
    const offset = Math.max(-1,Math.min(1,(dz*fx-dx*fz)/block.radius));
    const ahead = Math.max(0,Math.min(1,.5+.7*(dx*fx+dz*fz)/block.radius));
    const push = Math.min(5,Math.abs(speed)*.75)*block.mobility;
    const transfer = 1-Math.exp(-dt*13*Math.min(2,load));
    block.vx += ((fx*ahead-fz*offset)*push-block.vx)*transfer;
    block.vz += ((fz*ahead+fx*offset)*push-block.vz)*transfer;
    this.moving.add(block);
  }

  advance(dt: number) {
    if (dt <= 0 || !this.moving.size) {
      this.loaded.clear();
      return;
    }
    // Neighbours woken by an impact start moving on the next step.
    // Bound downhill acceleration by the loss from digging into the bed.
    let remaining = this.moving.size;
    for (const o of this.moving) {
      if (remaining-- === 0) break;
      const resistance = (this.marsh ? 1.3 : .68) + .8*(1-o.mobility);
      const slope = Math.hypot(o.slope.x,o.slope.y);
      const gravity = dt*Math.min(6*o.mobility,.82*resistance/Math.max(.001,slope));
      o.vx -= gravity*o.slope.x;
      o.vz -= gravity*o.slope.y;
      const speed = Math.hypot(o.vx,o.vz);
      const next = (speed - dt*resistance)*Math.exp(-dt*(this.marsh ? 3.7 : 1.95));
      if (next < .012) {
        o.vx = o.vz = 0;
        if (this.loaded.has(o)) continue;
        if (o.settle(dt)) {
          this.index(o);
          this.motion++;
        } else this.moving.delete(o);
        continue;
      }
      o.vx *= next/speed;
      o.vz *= next/speed;
      // Transfer part of an approaching impulse to a neighbouring chip.
      // No positional correction for the overlapping buried portions.
      for (const b of this.under(o.x,o.z)!) {
        if (o === b) continue;
        const dx = b.x-o.x, dz = b.z-o.z, d2 = dx*dx+dz*dz;
        if (d2 > (o.radius+b.radius)**2 || d2 < 1e-8) continue;
        const closing = (o.vx-b.vx)*dx + (o.vz-b.vz)*dz;
        if (closing <= .025*Math.sqrt(d2)) continue;
        const impulse = 1.2*closing/d2;
        const split = o.radius**3 / (o.radius**3+b.radius**3);
        o.vx -= dx*impulse*(1-split);
        o.vz -= dz*impulse*(1-split);
        b.vx += dx*impulse*split;
        b.vz += dz*impulse*split;
        this.moving.add(b);
      }
      o.move(o.vx*dt,o.vz*dt);
      this.index(o);
      this.motion++;
    }
    this.loaded.clear();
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
