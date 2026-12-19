/**
 * node --import tsx scripts/bake-ground.ts
 * Periodic relief tile packed as linear data. R is fractured stone, G is
 * coarse turf and B is fine gravel. All three have a midpoint of 0.5.
 */
import { execFileSync } from 'node:child_process';

const size = 512;
let seed = 297;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const grid = Float32Array.from({ length: size * size }, rand);
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function noise(x: number, y: number, step: number) {
  const mask = size / step - 1;
  const u = x / step, v = y / step, i = Math.floor(u), j = Math.floor(v);
  const tx = smooth(u - i), ty = smooth(v - j);
  const a = (j & mask) * size, b = ((j + 1) & mask) * size;
  return mix(mix(grid[a + (i & mask)], grid[a + ((i+1) & mask)], tx),
    mix(grid[b + (i & mask)], grid[b + ((i+1) & mask)], tx), ty) - .5;
}

// Distort a cellular fracture network. The distance to the second closest
// seed gives narrow shadowed joints and the slope of the adjoining face.
function joints(x: number, y: number, nx: number, ny: number) {
  const u = x * nx / size, v = y * ny / size;
  let near = 10, far = 10, grade = 0;
  for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
    for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
      const k = ((i + nx) % nx + nx * ((j + ny) % ny)) * 3;
      const dx = u - i - (.12 + .76 * grid[k]), dy = v - j - (.12 + .76 * grid[k + 1]);
      const d = dx*dx + dy*dy;
      if (d < near) {
        far = near;
        near = d;
        grade = grid[k+2] - .5 + .33 * dx - .42 * dy;
      } else far = Math.min(far, d);
    }
  }
  const edge = Math.sqrt(far) - Math.sqrt(near);
  return grade * .26 + .11 * Math.min(.5, edge) - .35 * Math.exp(-edge * 15);
}

const pixels = Buffer.alloc(size * size * 3);
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(255 * (.5 + v))));
for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
  const i = 3 * (y * size + x);
  const macro = noise(x, y, 64), speck = noise(x, y, 2), grain = rand() - .5;
  const stones = noise(x,y,8) + .49*noise(x,y,4) + .33*speck;
  const u = x + 22 * macro + 4 * stones;
  const v = y + 11 * noise(y,x,32) + 3 * stones + .57 * speck;
  // Tilted mineral bands broken by sparse faults. Use integer shears so
  // the ridges and their shadowed undersides match across the tile seam.
  const bed = v + x + 27 * noise(x,y,64) + 4.8 * stones;
  const strata = (h: number) => noise(u, h, 16) + .53 * noise(u, h * 2, 8) + .26 * noise(u, h, 2);
  const ledge = strata(bed);
  const facets = strata(bed + 1.8) - ledge;
  const shear = noise(y,x,64) + .42 * noise(u,v,16);
  const planes = (.37 + .55 * shear) * joints(u,bed,5,11) + .28 * joints(v,u,32,13);
  const grit = grain * .39 + speck * .23 + stones * .12;
  pixels[i] = byte(.019 + planes + .66 * grit + .18 * macro + .23 * ledge + .32 * facets);
  pixels[i+1] = byte(.18 * macro + .21 * noise(x,y,16) + .19 * stones + .82 * grit);
  pixels[i+2] = byte(.83 * grit + .62 * joints(x,y,82,82) + .03);
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', size+'x'+size,
  '-i', 'pipe:0', '-frames:v', '1', '-threads', '1', 'public/scenery/ground.png'], { input: pixels });
