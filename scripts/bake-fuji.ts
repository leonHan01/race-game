/**
 * node --import tsx scripts/bake-fuji.ts <tile-directory>
 * Input: https://cyberjapandata.gsi.go.jp/xyz/dem/{zoom}/{x}/{y}.txt
 * Save as {x}-{y}.txt. Z11: 1811..1814 x 806..809, Z13: 7250..7255 x 3232..3235.
 * See public/scenery/fuji-credits.txt for attribution.
 */
import { execFileSync } from 'node:child_process';
import { elevationGrid } from './elevation-grid.ts';
import { fujiProjection } from '../src/render/fuji-panorama.ts';

const dir = process.argv[2];
if (!dir) throw new Error('Specify a directory of GSI elevation tiles');
const { width, rows, halfAngle, halfU, height } = fujiProjection;
const pixels = Buffer.alloc(width * rows * 4);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function hash(x: number, y: number) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  n = Math.imul(n ^ n >>> 16, 0x45d9f3b);
  return ((n ^ n >>> 16) >>> 0) / 0x100000000 - .5;
}
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x-i), v = smooth(0, 1, y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u), mix(hash(i,j+1),hash(i+1,j+1),u), v);
}

// Look south from the north foot. Blend resolution outside the cone.
const lat = 35.475, lon = 138.727;
const wide = elevationGrid(dir, 11, 1811, 806, 4, 4)(lat, lon);
const cone = elevationGrid(dir, 13, 7250, 3232, 6, 4)(lat, lon);
function ground(x: number, y: number) {
  const t = Math.max(smooth(8500, 10400, Math.hypot(x, y - 12700)), smooth(15100, 16500, y));
  if (t === 1) return wide.sample(x, y);
  return mix(cone.sample(x, y), wide.sample(x, y), t);
}

for (let col = 0; col < width; col++) {
  const u = (col + .5) / width - .5;
  const bearing = Math.sign(u) * (Math.min(Math.abs(u), halfU) * halfAngle / halfU
    + Math.max(0, Math.abs(u) - halfU) * (Math.PI - halfAngle) / (.5 - halfU));
  const dx = -Math.sin(bearing - .0514), dy = Math.cos(bearing - .0514);
  let filled = 0, last = -1;
  // March outward in metres. Only shade samples that clear all nearer ridges.
  for (let r = 1750; r < 22600; r += r < 14500 && dy > .6 ? 6 : 24) {
    const x = r * dx, y = r * dy, h = ground(x, y);
    const forest = 1 - smooth(1900, 2450, h);
    const altitude = Math.atan2((h - 1000) * 1.12, r + 1250 * forest);
    // Foreshorten the near lip so the notches on the crater rim read as
    // a broad crown from a driver's low viewpoint.
    const rim = Math.max(0, altitude - .234);
    const row = rows / height * ((altitude - .67 * rim) * smooth(1750, 3600, r)
      + .011 * forest + .0027 * noise(x/83,y/70) * smooth(.216,.24,altitude));
    if (row < filled - 5) continue;
    const grove = noise(x/45, y/45), fine = noise(x/12, y/12);
    const top = row + forest * (9 + 14 * grove + 9 * fine) * rows / (height * r);
    if (top < filled) continue;
    const east = (ground(x+22,y) - ground(x-22,y)) / 44;
    const south = (ground(x,y+22) - ground(x,y-22)) / 44;
    const slope = Math.hypot(east, south);
    // The route's low sun comes from the left and slightly behind the summit.
    let facing = (.407 - .847 * east - .342 * south) / Math.sqrt(1 + slope * slope);
    for (const d of [65, 160, 380, 800, 1500]) {
      const block = ground(x + .927*d, y + .375*d) - h - .445*d;
      facing -= .18 * smooth(-5, 12, block);
    }
    // Compare each slope to its neighbours across the fall line. A trough
    // retains snow long after the wind has stripped the projecting spurs.
    const a = Math.atan2(x, 12700-y), tx = Math.cos(a), ty = Math.sin(a);
    const valley = (d: number) => (ground(x+tx*d,y+ty*d) + ground(x-tx*d,y-ty*d)) * .5 - h;
    const gully = valley(68) + .42 * valley(185);
    const ribs = noise(a*238 + grove*.6, h/265);
    const drift = noise(a*61, h/350) + .48 * noise(a*147, h/121) + .24 * grove + .45*ribs;
    const snowline = 2590 - 21 * gully + 460 * drift + 145 * facing;
    const snow = smooth(-75, 54, h - snowline + 155*fine) * (1 - .95*smooth(.64,.95,slope));
    const key = smooth(-.22, .66, facing + .21*drift + .08*fine + .15*ribs);
    const air = clamp(.07 + .53 * smooth(2390, 1100, h) + .48 * smooth(12000, 22000, r))
      * smooth(1900, 8400, r);
    const stone = 54 * key + 26 * drift + 18 * fine - 20 * smooth(0, 12, gully);
    const pine = (39 * key + 21 * grove + 21 * fine + 21 * noise(x/180, y/180)) * smooth(0, 4600, r);
    const red = mix(mix(35 + stone, 155 + 120 * key, snow), 19 + pine, forest);
    const green = mix(mix(51 + .87*stone, 187 + 67 * key, snow), 49 + pine, forest);
    const blue = mix(mix(89 + .7*stone, 231 + 8 * key, snow), 70 + .7*pine, forest);
    for (; filled <= top; filled++) {
      if (filled >= rows - 1) throw new Error('Clipped horizon at ' + col);
      const k = 4 * ((rows - 1 - filled) * width + col);
      const grain = hash(col, filled) * (9 + 8 * forest);
      pixels[k] = Math.round(255 * clamp((mix(red, 168, air) + grain)/255));
      pixels[k+1] = Math.round(255 * clamp((mix(green, 191, air) + grain)/255));
      pixels[k+2] = Math.round(255 * clamp((mix(blue, 216, air) + grain)/255));
      pixels[k+3] = 255;
      last = k;
    }
  }
  if (last < 0) throw new Error('Missing horizon at ' + col);
  for (let k = last-width*4; k >= 0; k -= width*4) pixels.copy(pixels,k,last,last+3);
}
execFileSync('ffmpeg', ['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+rows,
  '-i','pipe:0','-frames:v','1','-c:v','libwebp','-quality','95','-threads','1','public/scenery/fuji.webp'],
  { input: pixels });
