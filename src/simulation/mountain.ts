import type { Boulder, RockBreaks } from './rock-breaks';
import { climbGround, inClimbPark } from './climb-trails';
import relief from './granite-relief.json';
import type { OffroadSpec } from '../content/vehicles';

// World coordinates in metres. The first pass is due north of the trailhead.
export const trailX = (z: number) => 42 * Math.sin(z / 73) - 14 * Math.sin(z / 25);
export const trailOffset = (x: number, z: number) => Math.abs(x - trailX(z));
export const SUMMIT_Z = -945;
export const MOUNTAIN_STEP = relief.step;

function smooth(min: number, max: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

const climb = (z: number) => 86 * (1 - Math.cos(z / 301));
export const creekX = (z: number) => -22 * Math.cos(z / 51) + 8 * Math.sin(z / 70) + 6 * Math.sin(z / 14)
  - 9 * smooth(159, 171, climb(z));
export const creekWidth = (z: number) => 6.35 + 1.15 * Math.sin(z / 32) + .49 * Math.cos(z / 15);
export const bankDistance = (x: number, z: number) => Math.abs(x - creekX(z)) - creekWidth(z);

// Broad pools alternate with riffles. Elevation remains monotone on the climb.
export function creekLevel(z: number) {
  const h = climb(z);
  return h + .15 * Math.sin(h * .27);
}

// The water ribbon is linear between rows, just like the ground mesh.
export function waterLevel(z: number) {
  const a = Math.floor(z / MOUNTAIN_STEP) * MOUNTAIN_STEP;
  const t = (z - a) / MOUNTAIN_STEP;
  return creekLevel(a) * (1 - t) + creekLevel(a + MOUNTAIN_STEP) * t;
}

// Blender's periodic height grid is sampled at exactly the same spacing as
// the contact mesh. Keep the pass, fords and all three trials at their datum.
function foothills(x: number, z: number, distance: number, bank: number) {
  if (distance <= 13 || bank <= 8) return 0;
  const park = Math.max(12 - x, x - 84, -108 - z, z - 12);
  const weight = smooth(13, 88, distance) * smooth(8, 49, bank) * smooth(0, 38, park);
  if (!weight) return 0;
  const { size, levels } = relief;
  const u = x / MOUNTAIN_STEP, v = z / MOUNTAIN_STEP;
  const i = Math.floor(u), j = Math.floor(v);
  const ix = (i % size + size) % size, iz = (j % size + size) % size;
  const a = iz * size, b = ((iz + 1) % size) * size, right = (ix + 1) % size;
  let h = levels[a + ix];
  if (u !== i || v !== j) {
    const s = u - i, t = v - j;
    h = (1 - t) * (h * (1 - s) + levels[a + right] * s)
      + t * (levels[b + ix] * (1 - s) + levels[b + right] * s);
  }
  return weight * h * (.123 + .032 * Math.sin(x / 119 - z / 86));
}

export function mountainHeight(x: number, z: number) {
  const d = trailOffset(x, z);
  const flank = smooth(0, 135, d);
  const ridge = 34 * Math.sin(x / 102 + .8 * Math.sin(z / 165)) + 9 * Math.cos(z / 67 + x / 55);
  const rolls = 2.2 * Math.sin(z / 25) * Math.cos(x / 30) + .54 * Math.sin(x / 11 - z / 8);
  const rubble = Math.sin(x * .91 + z * .64) + .65 * Math.cos(z * .97 - x * .39);
  const scree = (.044 + Math.min(1, d / 19) * .106) * rubble;
  const natural = climb(z) + flank * ridge + rolls + scree;
  const edge = Math.abs(x) > 128 ? Infinity : bankDistance(x, z);
  const rise = foothills(x, z, d, edge);
  if (edge >= 72) return inClimbPark(x,z) ? climbGround(x,z,natural) : natural + rise;
  // Soft shoulders grade down to a stony bed. Keep the marked fords shallow.
  const wild = smooth(6, 24, d);
  const depth = .136 + .22 * wild;
  const bed = creekLevel(z) + depth * (2 * smooth(-6, 6, edge) - 1)
    + rubble * (.013 + .072 * wild);
  const ground = bed + (natural - bed) * smooth(7, 72, edge);
  return inClimbPark(x,z) ? climbGround(x,z,ground) : ground + rise;
}

// A cell owns at most one solid rock. Its neighbours are cosmetic chips.
// Physics can query the same layout without creating a world or loading tiles.
export const ROCK_CELL = 12;
export function mountainRock(ix: number, iz: number) {
  let seed = Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663) ^ 0x61d754;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const x = (ix + .27 + random() * .46) * ROCK_CELL;
  const z = (iz + .27 + random() * .46) * ROCK_CELL;
  const radius = .78 + random() ** 2 * 2.08;
  const distance = trailOffset(x, z);
  if (inClimbPark(x,z) || distance < 6.6 + 1.55 * radius) return;
  const channel = Math.abs(x - creekX(z));
  const density = .36 + .17 * Math.sin(x / 34 + z / 23) + .14 * Math.cos(z / 16 - x / 21);
  if (random() > (distance < 18 || channel < 11 ? .74 : density)) return;
  return { x, z, radius, height: radius * (.78 + random() * .71), angle: random() * Math.PI * 2 };
}

// Stateless probes retain the rigid contact response. During an off-road
// run a fracture consumes part of the incoming momentum before the tyres
// sample the fragments, without translating the car back outside the rock.
export function avoidMountainRocks(p: {x: number; z: number}, spec: OffroadSpec, yaw: number,
  course: number, speed: number, clearance: number, breaks?: RockBreaks) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const half = spec.halfTrack + spec.width / 2;
  const hit = (rock: Boulder) => {
    if (clearance > rock.height) return;
    const dx = rock.x - p.x, dz = rock.z - p.z;
    const x = dx * c - dz * s, z = dx * s + dz * c;
    const rx = Math.max(-half, Math.min(half, x)) - x;
    const rz = Math.max(-spec.nose, Math.min(spec.tail, z)) - z;
    const gap = Math.hypot(rx, rz);
    if (gap >= rock.radius || breaks?.broken(rock)) return;
    const nx = gap ? (rx * c + rz * s) / gap : (x > 0 ? -c : c);
    const nz = gap ? (rz * c - rx * s) / gap : (x > 0 ? s : -s);
    const direction = speed < 0 ? course + Math.PI : course;
    const inward = gap || !breaks ? nx*Math.sin(direction) + nz*Math.cos(direction)
      : -(dx*Math.sin(direction) + dz*Math.cos(direction))/Math.max(.01,Math.hypot(dx,dz));
    if (breaks) {
      if (inward <= 0) return;
      const impact = Math.abs(speed)*inward;
      const height = Math.min(spec.radius + .35, (rock.height - clearance) * .7);
      breaks.onImpact?.(impact, x + rx, height, z + rz,
        gap ? -rx / gap : -Math.sin(direction - yaw), gap ? -rz / gap : -Math.cos(direction - yaw));
      breaks.fracture(rock, direction, impact);
      speed -= Math.sign(speed)*Math.min(3, impact*(.072 + .034*rock.radius));
      return;
    }
    const correction = rock.radius - gap + (gap ? 0 : half - Math.abs(x));
    p.x += nx * correction; p.z += nz * correction;
    speed *= 1 - Math.max(0,inward) ** 2;
  };
  if (!breaks?.marsh) {
    const ix = Math.floor(p.x / ROCK_CELL), iz = Math.floor(p.z / ROCK_CELL);
    for (let j = iz - 1; j <= iz + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) {
      const rock = mountainRock(i, j);
      if (rock) hit(rock);
    }
  }
  breaks?.visitPlaced(p, hit);
  return speed;
}
