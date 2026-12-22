/**
 * Offline cylindrical horizons from GSI elevation tiles. No game or renderer.
 * node --import tsx scripts/bake-gunma.ts <tile-directory> [stage]
 * Source: https://maps.gsi.go.jp/development/demtile.html
 * Input: https://cyberjapandata.gsi.go.jp/xyz/dem/{zoom}/{x}/{y}.txt
 * Store each as {x}-{y}.txt. The two zooms have disjoint tile numbers.
 * Z11: 1811..1817 x 799..803. Z13: the rectangles below.
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { projection } from '../src/render/gunma-air.ts';
import { PASS_SUN } from '../src/render/road-shade.ts';

const dir = process.argv[2];
if (!dir) throw new Error('Specify a directory of GSI elevation tiles');
const out = 'public/scenery/gunma';
mkdirSync(out, {recursive:true});
const { width } = projection;
const tau = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
function hash(x: number, y: number) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  n = Math.imul(n ^ n >>> 16, 0x45d9f3b);
  return ((n ^ n >>> 16) >>> 0) / 0x100000000 - .5;
}
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x-i), v = smooth(y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u), mix(hash(i,j+1),hash(i+1,j+1),u), v);
}

function grid(z: number, left: number, top: number, nx: number, ny: number) {
  const w = nx * 256, h = ny * 256;
  const heights = new Float32Array(w * h);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const file = join(dir, (left+i) + '-' + (top+j) + '.txt');
    const values = readFileSync(file, 'utf8').trim().split(/[,\s]+/).map(Number);
    if (values.length !== 65536 || !values.every(Number.isFinite)) throw new Error(file);
    for (let y = 0; y < 256; y++) {
      heights.set(values.slice(y * 256, y * 256 + 256), (256 * j + y) * w + 256 * i);
    }
  }
  return (lat: number, lon: number) => {
    const rad = lat * Math.PI / 180, tiles = 2 ** z;
    const cx = ((lon / 360 + .5) * tiles - left) * 256 - .5;
    const cy = ((.5 - Math.asinh(Math.tan(rad)) / tau) * tiles - top) * 256 - .5;
    const pitch = 40075017 * Math.cos(rad) / (tiles * 256);
    function sample(east: number, south: number) {
      const x = cx + east / pitch, y = cy + south / pitch;
      const i = Math.floor(x), j = Math.floor(y);
      if (i < 0 || i >= w-1 || j < 0 || j >= h-1) throw new Error('Outside DEM at ' + [x,y]);
      const k = i + j * w;
      return mix(mix(heights[k], heights[k+1], x-i), mix(heights[k+w], heights[k+w+1], x-i), y-j);
    }
    return { sample, pitch };
  };
}

const regional = grid(11,1811,799,7,5);
// Approximate viewpoints. Turn the view towards the most legible ridge on
// the opening straight. The courses are fictional and don't use GPS headings.
const locations = {
  akina: [36.460,138.868, 18, 7255,3203,2,2],
  akagi: [36.540,139.167, 55, 7261,3200,3,3],
  myogi: [36.281,138.737,  5, 7252,3208,2,2],
  usui:  [36.367,138.656,-36, 7250,3205,3,3],
};
for (const [id,[lat,lon,yaw,tx,ty,nx,ny]] of Object.entries(locations)) {
  if (process.argv[3] && process.argv[3] !== id) continue;
  const local = grid(13,tx,ty,nx,ny)(lat,lon), wide = regional(lat,lon);
  const eye = local.sample(0,0) + 9;
  const sun = Math.atan2(PASS_SUN.x, -PASS_SUN.z) + yaw * Math.PI / 180;
  const sx = Math.sin(sun), sy = -Math.cos(sun);
  const grade = PASS_SUN.y / Math.hypot(PASS_SUN.x, PASS_SUN.z);
  const fog = id === 'usui' ? 10400 : id === 'myogi' ? 17800 : 13400;

  // Transition to the coarser grid before the edge of a local tile group.
  function ground(x: number, y: number, r: number) {
    if (r >= 3390) return wide.sample(x,y);
    const h = local.sample(x,y);
    return r <= 2630 ? h : mix(h, wide.sample(x,y), smooth((r - 2630) / 760));
  }
  for (const near of [true,false]) {
    const { rows, bottom } = near ? projection.near : projection.far;
    const pixels = Buffer.alloc(rows * width * 4);
    for (let col = 0; col < width; col++) {
      const a = (col + .5) * tau / width + yaw * Math.PI / 180;
      const dx = Math.sin(a), dy = -Math.cos(a);
      let filled = 0, last = -1;
      let waterStart = -1, shore = -1;
      // March out from the observer, retaining only the visible part of
      // each successive slope. Feather the two radial cuts into the valley.
      for (let r = near ? 680 : 4780; r <= (near ? 5900 : 20700); r += near ? (r < 2300 ? 2 : 6) : 22) {
        const x = r * dx, y = r * dy, h = ground(x,y,r);
        const taper = near ? smooth((r-680)/540) * smooth((5900-r)/1050) : smooth((r-4780)/1700);
        const base = near ? .015 + .04 * smooth((r-1200)/4000) : .058 + .04 * smooth((r-5200)/8400) - .052 * smooth((r-16300)/4300);
        const theta = base + Math.atan2((h - eye) * (near ? 1.06 : 1.57), r + (near ? 485 : 0));
        const row = (mix(bottom - .04, theta, taper) - bottom) * width / tau;
        if (row < filled - 6) continue;
        const step = r < 3100 ? local.pitch : wide.pitch;
        const east = (ground(x+step,y,r)-ground(x-step,y,r))/(2*step);
        const south = (ground(x,y+step,r)-ground(x,y-step,r))/(2*step);
        const steep = Math.hypot(east,south);
        const patch = noise(x/96, y/96), grove = noise(x/23, y/23);
        const cliff = smooth((steep + .34*patch + .18*grove - (id === 'myogi' ? .61 : .86)) / .46);
        // The measured elevation represents the soil. Add crowns and small
        // clefts in metres before projection, with less foliage on bare rock.
        const detail = noise(x/8,y/8);
        // The level 1085 m patch north of the Haruna viewpoint is lake
        // surface. Require flat neighbours to reject the same contour on land.
        const lake = id === 'akina' && near && r < 2850 && y < -650
          && Math.abs(h - 1085) < .015 && steep < .018;
        const crown = lake ? 0 : (1-cliff) * (12 + 10*grove + 9*detail) + 4*detail
          + (id === 'myogi' && near ? 21 * noise(x/16,y/24) * smooth(steep) : 0);
        const top = Math.min(rows - 1, row + crown * width / (tau * r));
        if (top < filled) continue;
        if (lake) {
          if (waterStart < 0) waterStart = filled;
          shore = Math.floor(top);
        }
        const facing = (grade - east*sx - south*sy) / Math.sqrt((1+grade*grade)*(1+steep*steep));
        let light = clamp(facing);
        if (light > 0) for (const offset of [38,83,162,310,585,1020]) {
          const xx = x + sx*offset, yy = y + sy*offset;
          const obstruction = ground(xx, yy, Math.hypot(xx,yy)) - h - grade * offset;
          light *= 1 - .85 * smooth((obstruction + 6)/16);
          if (light < .07) break;
        }
        const air = 1 - Math.exp(-r / fog * (near ? 1.28 : 1.07));
        const rib = noise((x + y*.36)/10, y/63);
        const copper = smooth((patch - grove + .16)*1.57);
        const autumn = id === 'akina' ? smooth(.47 + 1.43*patch + .81*grove) : 0;
        for (; filled <= top; filled++) {
          const k = 4 * ((rows - filled - 1) * width + col);
          const fine = hash(col,filled), tip = noise(x/5 + filled*.31,y/7);
          const sprig = noise(col*.39,filled*.61);
          const grain = grove * 15 + detail * 19 + 19 * fine + tip * 21 + 21 * sprig;
          const shade = (.58 + .66 * light) * (1 + patch*.19);
          const cleft = noise((x - y*.62 + 6*rib + .22*filled) / 4.5, (y+filled)/43);
          const breakage = smooth((.16 - Math.abs(cleft + .16*grove))*6.25);
          const stone = mix(92,159,light) + grain + 51*rib + 36*cleft - 41*breakage;
          const rock = smooth(cliff + .36 * sprig + .28 * tip + .14 * fine);
          const r0 = mix((56 + 126*autumn + grain) * shade, stone, rock);
          const g0 = mix((83 + (55 - 75*copper)*autumn + grain) * shade, stone*.977, rock);
          const b0 = mix((62 - 29*autumn + grain) * shade + 15*(1-light), stone*.954, rock);
          pixels[k] = Math.max(0, mix(r0, 144, air));
          pixels[k+1] = Math.max(0, mix(g0, 172, air));
          pixels[k+2] = Math.max(0, mix(b0, 201, air));
          pixels[k+3] = 255;
          last = k;
        }
      }
      if (last < 0 || filled >= rows - 1) throw new Error('Skyline clipped: ' + id + ' ' + col);
      // Project the opposite shore down into the lake. Narrow horizontal
      // ripples blur the reflection and let more sky through further out.
      for (let row = shore; row >= 0 && row >= waterStart; row--) {
        const dist = shore - row;
        const ripples = noise(col / 13, row * .91);
        const source = Math.min(filled - 1, shore + 1 + Math.round(dist * (1.2 + ripples)));
        const mirror = 4 * ((rows - source - 1) * width + col);
        const pixel = 4 * ((rows - row - 1) * width + col);
        const reflection = .46 * Math.exp(-dist / 10);
        const glint = ripples * 20 + hash(col,row) * 6;
        pixels[pixel] = mix(64 + glint, pixels[mirror], reflection);
        pixels[pixel+1] = mix(105 + glint, pixels[mirror+1], reflection);
        pixels[pixel+2] = mix(136 + glint, pixels[mirror+2], reflection);
      }
      // Avoid a black bilinear fringe just above the silhouette.
      for (let k = last-width*4; k >= 0; k -= width*4) pixels.copy(pixels,k,last,last+3);
    }
    const file = join(out,id + (near ? '-near' : '-far') + '.webp');
    execFileSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+rows,
      '-i','pipe:0','-frames:v','1','-c:v','libwebp','-quality','94','-threads','1',file], {input:pixels});
    console.log(file);
  }
}
