import { TRAIL_STEP, trailWear } from './trail-wear';
import { marshHeight, MUD_STEP } from './mud-flats';
import { mountainHeight, MOUNTAIN_STEP, SUMMIT_Z, bankDistance, waterLevel } from './mountain';
import type { Track } from './track';
import { GRAVITY } from './vertical-motion';

// Both the mesh and contact queries use the same world-aligned triangles, even
// across the origin and after a tile has been recycled.
export const terrainStep = (flying: boolean, mountain = false) => mountain ? MOUNTAIN_STEP : flying ? 24 : 8;

// Rounded ridges cross both families of gravel trails. Offset their centres
// across the plain so different approaches give different takeoff angles.
function crest(along: number, across: number, spacing: number) {
  const phase = along + 28 * Math.sin(across / 175);
  const offset = phase - (Math.floor(phase / spacing) + 0.5) * spacing;
  if (Math.abs(offset) >= 56) return 0;
  const height = 9 + 1.5 * Math.cos(across / 110 + along / 227);
  return height * 0.5 * (1 + Math.cos(Math.PI * offset / 56));
}

export function terrainHeight(x: number, z: number, flying: boolean, mountain = false) {
  if (mountain) return mountainHeight(x, z);
  const ridge = Math.sin(x / 248 + Math.sin(z / 183)) + Math.sin(z / 315 - x / 357)
    + 0.55 * Math.sin((x + z) / 106) + 0.26 * Math.sin(x / 61 - z / 74);
  if (flying) return 34 * ridge + 22 * Math.max(0, ridge) ** 2 - 8;
  return 7 * ridge + 0.85 * Math.sin(x / 39 + z / 52) + 0.55 * Math.sin(z / 27 - x / 43)
    + crest(z, x, 336) + crest(x, -z, 416);
}

// Adjacent wheel and suspension probes use the same static grid vertices.
// Each surface owns 8x8 slots. Check both full world coordinates on a hit
// so distant cells, negative coordinates and origin shifts cannot alias.
function cachedHeight(sample: (x: number, z: number) => number) {
  const slots = new Float64Array(8 * 8 * 3).fill(NaN);
  return (x: number, z: number, i: number, j: number) => {
    const k = ((j & 7) * 8 + (i & 7)) * 3;
    if (slots[k] === x && slots[k + 1] === z) return slots[k + 2];
    const height = sample(x, z);
    slots[k] = x; slots[k + 1] = z; slots[k + 2] = height;
    return height;
  };
}

// Optional (dh/dx, dh/dz) for scenery sharing the tyre contact triangle.
type Slope = { x: number; y: number };
function gridSurface(x: number, z: number, step: number, sample: ReturnType<typeof cachedHeight>,
  slope?: Slope, additive = false) {
  const i = Math.floor(x / step), j = Math.floor(z / step);
  const left = i * step, top = j * step;
  const u = (x - left) / step, v = (z - top) / step;
  const a = sample(left + step, top, i + 1, j), b = sample(left, top + step, i, j + 1);
  const first = u + v <= 1;
  const c = first ? sample(left, top, i, j) : sample(left + step, top + step, i + 1, j + 1);
  if (slope) {
    slope.x = (additive ? slope.x : 0) + (first ? a - c : c - b) / step;
    slope.y = (additive ? slope.y : 0) + (first ? b - c : c - a) / step;
  }
  return first ? a * u + b * v + c * (1 - u - v)
    : a * (1 - v) + b * (1 - u) + c * (u + v - 1);
}

const rangeHeight = cachedHeight((x, z) => terrainHeight(x, z, false));
const islandHeight = cachedHeight((x, z) => terrainHeight(x, z, true));
const passHeight = cachedHeight(mountainHeight);
const mudHeight = cachedHeight(marshHeight);
const wearHeight = cachedHeight(trailWear);
export const marshSurface = (x: number, z: number, slope?: Slope) => gridSurface(x, z, MUD_STEP, mudHeight, slope);

export function terrainSurface(x: number, z: number, flying: boolean, mountain = false, slope?: Slope) {
  const height = gridSurface(x, z, terrainStep(flying, mountain), mountain ? passHeight : flying ? islandHeight : rangeHeight, slope);
  if (mountain && Math.abs(x) < 62 && z < 0 && z > SUMMIT_Z)
    return height + gridSurface(x, z, TRAIL_STEP, wearHeight, slope, true);
  if (slope && flying && height < 0) slope.x = slope.y = 0;
  return flying ? Math.max(0, height) : height;
}

export function creekDepth(x: number, z: number) {
  if (Math.abs(x) > 58 || bankDistance(x, z) > 4) return 0;
  return Math.max(0, waterLevel(z) - terrainSurface(x, z, false, true));
}

export function terrainPitch(track: Track, x: number, z: number, heading: number) {
  const dx = Math.sin(heading) * 1.5, dz = Math.cos(heading) * 1.5;
  return Math.atan2(track.surfaceHeight(x - dx, z - dz) - track.surfaceHeight(x + dx, z + dz), 3);
}

// The rendered surface is triangulated. Measure curvature over a grid cell
// so a small change of plane cannot launch a slow vehicle at a triangle edge.
export function rangeLaunchVelocity(x: number, z: number, y: number, heading: number, speed: number) {
  const span = terrainStep(false);
  const dx = Math.sin(heading) * span, dz = Math.cos(heading) * span;
  const behind = terrainSurface(x + dx, z + dz, false);
  const ahead = terrainSurface(x - dx, z - dz, false);
  const curvature = (2 * y - behind - ahead) / (span * span);
  return curvature * speed * speed > GRAVITY ? (y - behind) / span * speed : null;
}

// Alternate signs across adjacent trails. Interpolating a sawtooth would
// invent a second pair of wheel tracks halfway between two real roads.
function repeat(v: number, span: number) {
  const index = Math.round(v / span);
  return (index % 2 ? -1 : 1) * (v - index * span);
}

// Two intersecting families of gravel tracks. All ground is equally drivable.
export function trailDistance(x: number, z: number, offsets?: { set(x: number, y: number): void }) {
  const north = repeat(x - 50 * Math.sin(z / 215) + 30 * Math.sin(z / 129), 380);
  const east = repeat(z - 160 - 75 * Math.sin(x / 182 + Math.sin(z / 350)), 490);
  offsets?.set(north, east);
  return Math.min(Math.abs(north), Math.abs(east));
}
