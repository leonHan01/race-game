/**
 * Offline cylindrical matte paintings. node --import tsx scripts/bake-ranges.ts [name]
 * Requires ffmpeg with libwebp. Coordinates are angular texels above the horizon.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import type { Panorama, Valley } from '../src/render/horizon.ts';

const width = 4096, height = 416;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
function smooth(a: number, b: number, t: number) {
  const v = clamp((t - a) / (b - a));
  return v * v * (3 - 2 * v);
}
type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, f: number): RGB => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
const shade = ([r, g, b]: RGB, d: number): RGB => [r + d, g + d, b + d];

let seed = 491430;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const lattice = Float32Array.from({ length: 512 * 512 }, () => random() * 2 - 1);
const at = (i: number, j: number, period: number) => lattice[(i & (period - 1) & 511) + ((j & 511) << 9)];
// Only use powers of two as wavelengths so every octave closes at the same meridian.
function noise(x: number, z: number, size: number) {
  x /= size; z /= size;
  const i = Math.floor(x), j = Math.floor(z), n = width / size;
  const tx = smooth(0, 1, x - i), tz = smooth(0, 1, z - j);
  return lerp(lerp(at(i, j, n), at(i + 1, j, n), tx), lerp(at(i, j + 1, n), at(i + 1, j + 1, n), tx), tz);
}

const pixels = Buffer.alloc(width * height * 4);
function put(x: number, y: number, color: RGB, coverage = 1) {
  if (y < 0 || y >= height || coverage <= 0) return;
  const i = ((height - 1 - y) * width + (x & (width - 1))) * 4;
  const a = coverage + pixels[i + 3] / 255 * (1 - coverage);
  for (let c = 0; c < 3; c++) {
    const v = lerp(pixels[i + c], color[c], coverage / a);
    pixels[i + c] = Math.min(255, Math.max(0, v + .5));
  }
  pixels[i + 3] = Math.round(a * 255);
}

// Paint one continuous skyline with a feathered subpixel edge. Local coordinates
// can extend past either end of the image (e.g. a butte crossing due south).
function ridge(start: number, end: number, contour: (x: number) => number,
  paint: (x: number, y: number, top: number, slope: number) => RGB) {
  for (let x = start; x < end; x++) {
    const top = contour(x), slope = (contour(x + 3) - contour(x - 3)) / 6;
    const radius = Math.min(2, .5 + .3 * Math.abs(slope));
    for (let y = 0; y < top + radius; y++) {
      put(x, y, paint(x, y, top, slope), clamp(.5 + (top - y) / (2 * radius)));
    }
  }
}

function foothills(z: number, level: number, amplitude: number, dark: RGB, light: RGB, air: RGB, relief = 1) {
  const contour = (x: number) => level + amplitude * (noise(x, z, 256) + .48 * noise(x, z, 64)
    + .19 * noise(x, z, 16) + .05 * noise(x, z, 4) + .013 * noise(x, z, 1));
  ridge(0, width, contour, (x, y, top, slope) => {
    const u = x - y * (.48 + .22 * noise(x, z, 128)) + 9 * noise(x, y, 32);
    const key = .46 + slope * .26 * smooth(14, 0, top - y) + .4 * noise(u, z + y, 32) + .17 * noise(u, z + .84 * y, 8);
    const fan = x + (top - y) * (.53 + .72 * noise(x, z, 128)) + 4 * noise(x, y + z, 16);
    const rib = noise(fan, z + y * .42, 16) + .56 * noise(fan, z + y * .23, 8) + .24 * noise(fan, y, 2);
    const lighting = key + relief * (.28 * rib - .14 * smooth(.2, 0, Math.abs(rib)));
    return mix(mix(dark, light, clamp(lighting)), air, .78 * smooth(level, 0, y));
  });
}

// Centre, half-width, summit elevation, distance. Deliberately uneven groups
// leave open passes between the monuments and a clear view of the far rim.
const monuments = [
  [55, 60, 128, .46], [176, 23, 114, .42], [449, 58, 132, .51], [521, 35, 119, .46],
  [904, 76, 113, .53], [1001, 18, 104, .48], [1360, 45, 123, .45],
  [1670, 62, 164, .49], [1810, 38, 129, .46], [2055, 48, 110, .46],
  [2335, 73, 120, .44], [2630, 47, 118, .4], [2960, 71, 162, .44],
  [3218, 74, 135, .51], [3500, 28, 107, .51], [3880, 110, 135, .51],
  [145, 33, 163, .18], [217, 13, 124, .19], [630, 61, 199, .14], [554, 17, 136, .15],
  [1137, 84, 156, .21], [1320, 17, 119, .23], [1546, 36, 183, .13], [1604, 15, 147, .13],
  [1960, 87, 149, .16], [2195, 30, 169, .22], [2540, 13, 122, .22], [2766, 52, 202, .12],
  [2829, 21, 148, .15], [3130, 22, 159, .21], [3483, 67, 177, .17], [3564, 18, 131, .18],
  [3735, 36, 119, .21], [4042, 24, 152, .23],
];

function sandstone(cx: number, radius: number, peak: number, distance: number) {
  const air: RGB = [222, 177, 147];
  const base = peak * (.49 + .12 * random());
  const tilt = random() * .075 - .037;
  const turn = random() * .94 - .59;
  const step = random() * 1.42 - .68;
  const drop = random() * .24 + .025;
  const spur = random() > .5 ? 1 : -1;
  const shelf = (d: number) => peak * (1 - drop * smooth(step - .065, step, (d + noise(d, cx, 8) * 1.7) / radius));
  const thickness = .06 + .11 * random();
  const extent = Math.ceil(radius + peak * 1.6);
  function silhouette(x: number) {
    const d = x - cx;
    // Capstone, broken shoulder, steep face and a long apron of scree.
    const joint = Math.abs(noise(x, cx, 8) + .32 * noise(x, cx, 4));
    const cap = shelf(d) + d * tilt + 4.6 * noise(x, cx, 16) + 1.6 * noise(x, cx, 4)
      - (2 + 5 * Math.abs(noise(x, cx, 16))) * smooth(.24, 0, joint);
    const edge = Math.abs(d) - radius;
    const wall = peak - Math.max(0, edge + 2.1 * noise(x, cx, 8) - 1.6 * joint) / thickness;
    const pillar = peak * .73 - Math.max(0, Math.abs(d - spur * (radius + 9)) - 9) * 6;
    const talus = base + 13 - .54 * edge + 9 * noise(x, cx, 32) + 3 * noise(x, cx, 8);
    return Math.max(Math.min(cap, Math.max(wall, pillar)), Math.min(base + 18, talus)) + .8 * noise(x, cx, 2);
  }
  ridge(cx - extent, cx + extent, silhouette, (x, y, top, slope) => {
    const bed = y + (cx - x) * tilt + 1.8 * noise(x, cx, 64) + .48 * noise(x, y, 8);
    const layer = noise(bed, cx, 8);
    const depth = peak - y;
    const bench = 2.3 * layer + noise(x, y, 4) + 2.7 * noise(x, y, 16);
    const u = (x - cx + bench) / (radius + depth * thickness);
    const buttress = smooth(.4, 1, u * spur) * smooth(peak * .74, peak * .67, y);
    const fold = noise(x + .09 * depth, cx + y * .25, 16);
    const crack = noise(x - .05 * depth + layer, cx + y * .3, 4);
    const face = .12 + .56 * smooth(.038, -.025, u - turn + .18 * fold) + .14 * fold
      + .21 * smooth(.015, -.015, u - step + .12 * crack) + .21 * spur * buttress
      - .22 * smooth(.14, .01, Math.abs(u - step + .065 * fold))
      + .1 * crack + .14 * smooth(.68, .96, -u) - .15 * smooth(.78, .98, u);
    const joint = noise(x + .04 * depth + .67 * layer, cx + .16 * y, 8) + .31 * crack;
    const fissure = smooth(.13, .01, Math.abs(joint)) * smooth(.1, .65, fold + .31);
    const strata = 16 * layer + 9 * noise(bed, cx, 2) - 21 * smooth(.69, .87, layer)
      + 24 * joint - 50 * fissure + 9 * noise(x, y * .23, 2);
    const apron = smooth(base + 20, base - 2, y + 10 * fold + 3 * crack);
    const run = x - .86 * depth * Math.min(1, Math.max(-1, u)) + 6 * noise(x, y, 16);
    const gully = noise(run, y, 16) + .47 * noise(run, y * .6, 4);
    const rill = noise(run + 3 * gully, y * .4, 4);
    const light = lerp(face, .46 + .15 * slope * smooth(12, 0, top - y) - .18 * u + .37 * gully + .14 * rill, apron);
    let color = mix([65, 39, 53], [229, 132, 77], clamp(light));
    color = shade(color, strata * (1 - .79 * apron) + 15 * (random() - .5) + 23 * smooth(2, 0, top - y));
    return mix(color, air, distance + (.65 - distance) * smooth(base + 4, 17, y));
  });
}

function canyon() {
  const haze: RGB = [225, 175, 140];
  foothills(520, 107, 40, [129, 105, 128], [196, 150, 131], haze);
  foothills(193, 81, 27, [116, 83, 97], [195, 137, 109], haze);
  for (const [x, r, y, d] of monuments) sandstone(x, r, y, d);
  woodedRange('rock', 791, 37, 23, .14, haze, 0);
  woodedRange('rock', 544, 9, 20, .06, haze, 0);
}

// A succession of overlapping slip faces. The boundary of light follows
// a curved knife edge downwind from each summit, independently of the skyline.
function dunes() {
  const haze: RGB = [235, 201, 156];
  foothills(956, 101, 45, [121, 103, 120], [196, 156, 133], haze);
  foothills(457, 76, 30, [124, 86, 89], [202, 141, 102], haze);
  for (const [z, level, amp, count, air] of [[395, 86, 48, 12, .51], [171, 61, 48, 8, .33],
    [736, 48, 33, 15, .19], [38, 25, 28, 7, .085], [894, 9, 20, 17, .03]]) {
    const angle = Math.PI * 2 * count / width;
    const phase = (x: number) => angle * x + z + 1.43 * noise(x, z, 256) + .53 * noise(x, z, 128);
    const contour = (x: number) => level + amp * ((.5 + .36 * noise(x, z, 256)) * Math.cos(phase(x))
      - .14 * Math.sin(2 * phase(x)) + .77 * noise(x, z + 599, 256) + .29 * noise(x, z, 64)
      + .093 * noise(x, z, 32) + .022 * noise(x, z, 8));
    ridge(0, width, contour, (x, y, top, slope) => {
      const depth = top - y;
      const curl = noise(x, z + 105, 256);
      const p = phase(x) + .29 + depth * (.016 + .011 * curl) + .28 * Math.sin(.044 * depth) + .55 * curl
        + .46 * noise(x, z + .48 * y, 64);
      const flow = x + depth * (.6 + .42 * curl) + 5 * noise(x, y, 32);
      const scour = noise(flow, z + .36 * y, 16) + .39 * noise(flow, z + .44 * y, 4);
      const edge = Math.sin(p) + .038 * scour;
      const lee = smooth(-.024, .02, edge) * smooth(-.83, .18, Math.cos(p)) * smooth(-.92, .16, curl);
      const lit = mix([178, 91, 46], [255, 213, 139], clamp(.34 + .64 * slope + .44 * Math.exp(-depth * .052)));
      const shadow = mix([97, 55, 58], [212, 129, 80], clamp(.37 + .51 * edge - .26 * Math.cos(p)));
      const ripple = 4 * Math.cos(y * 1.7 + x * Math.PI / 32 + 5 * noise(x, y, 32) + 2 * scour);
      const wind = 11 * scour + 9 * noise(x, y + z, 32) + ripple + 9 * (random() - .5);
      const sand = shade(mix(lit, shadow, lee), 17 * smooth(2, 0, depth) + wind);
      return mix(sand, haze, air + .22 * smooth(level, 0, y));
    });
  }
}

// Scan a folded height field from the valley out to the divide. Keep broad
// cast shadows separate from the fine slopes that retain the snow.
function massif(offset: number, scale: number, mist: number) {
  const cutoff = new Float32Array(width).fill(-1);
  let row = new Float32Array(width), last = new Float32Array(width);
  const shadow = new Float32Array(width);
  for (let z = -48; z < scale * 1.4; z++) {
    for (let i = 0; i < width; i++) {
      const x = i + offset;
      const u = x + .36 * z + 41 * noise(x, z + 913, 128) + 9 * noise(x, z, 32);
      let h = .88 - Math.abs(z / scale - .97 + .2 * noise(x, 317, 128))
        + .31 * noise(u, 486, 256) + .14 * noise(x, z, 64);
      for (let size = 128, strength = .39; size >= 1; size /= 2, strength *= .49) {
        h += strength * (.26 - Math.abs(noise(u, z * .79 + 827, size)));
      }
      row[i] = h * scale;
    }
    // Traverse twice so a peak at the last meridian casts onto the first.
    let occluder = -Infinity;
    for (let x = -width; x < width; x++) {
      const y = row[x & (width - 1)];
      occluder = Math.max(occluder - .66, y);
      if (x >= 0) shadow[x] = smooth(.2, 7, occluder - y);
    }
    for (let x = 0; x < width; x++) {
      const top = row[x];
      if (top <= cutoff[x]) continue;
      const slope = .5 * (row[(x + 1) % width] - row[(x + width - 1) % width]);
      const rise = top - last[x];
      const normal = Math.hypot(1, slope, rise);
      const light = clamp((.78 * slope + .58 + .23 * rise) / normal) * (1 - .86 * shadow[x]);
      // Wind scours the convex ribs. Cool skylight still models rock and
      // ice on the shaded side of the divide, even in a deep cast shadow.
      const bowl = .5 * (row[(x + 4) % width] + row[(x + width - 4) % width]) - top;
      const wind = noise(x + .38 * z, z * .48, 16) + .43 * noise(x, z, 4);
      const ice = smooth(.49, .76, top / scale + .86 / normal - .43 + .1 * wind + .022 * bowl);
      const sky = clamp(.34 + .56 / normal - .023 * bowl + .1 * wind);
      const stone = mix([19, 32, 55], [162, 144, 126], light);
      const snow = mix(mix([65, 94, 138], [143, 181, 212], sky), [252, 248, 235], smooth(.02, .89, light));
      const air = mist + (.75 - mist) * smooth(.79, .1, top / scale + .05 * noise(x, z, 64));
      const color = mix(shade(mix(stone, snow, ice), 8 * wind + 9 * (random() - .5)), [180, 204, 222], air);
      for (let y = Math.floor(cutoff[x]) + 1; y <= top; y++) put(x, y, color);
      cutoff[x] = top;
    }
    [row, last] = [last, row];
  }
}

// Project overlapping strips of terrain from back to front. A hollow in one
// strip can reveal an entire hillside behind it, including its tree canopy.
function prairie() {
  const air: RGB = [169, 192, 207];
  foothills(346, 111, 46, [103, 125, 151], [157, 177, 191], air, 0);
  foothills(1012, 90, 32, [67, 93, 124], [125, 151, 167], air, 0);
  for (const [z, level, relief, haze] of [[489, 75, 32, .57], [1080, 50, 28, .33], [1671, 27, 20, .14]]) {
    const elevation = (x: number, d: number) => {
      const u = x + 22 * noise(x, z + d, 128) + 5 * noise(x, z + d, 32);
      const v = z + d + 16 * noise(x, z + d, 64);
      const fold = .55 * noise(u, v, 256) + .65 * noise(u, v, 128) + .31 * noise(u, v, 64) + .09 * noise(u, v, 32);
      const ravine = Math.abs(noise(u, z + .52 * d, 32) + .23 * noise(u, v, 16));
      return level + relief * (fold + .135 * ravine + .028 * noise(u, v, 8)) - d * d / 270;
    };
    // Sample gradients in ground space, before projecting onto the panorama.
    const row = (d: number) => Float32Array.from({ length: width }, (_, x) => elevation(x, d));
    let behind = row(-97), current = row(-96);
    for (let d = -96; d <= 200; d++) {
      const front = row(d + 1);
      for (let x = 0; x < width; x++) {
        const y = current[x];
        if (y < 0 || y < front[x]) continue;
        const dx = (current[(x + 1) % width] - current[(x + width - 1) % width]) * .5;
        const dz = (front[x] - behind[x]) * .5 + d / 135;
        const light = clamp((.54 + 1.02 * dx - .4 * dz) / Math.hypot(1, dx, dz));
        const v = z + d, grain = noise(x, v, 4) + .6 * noise(x, v, 2);
        const patch = noise(x + 5 * grain, v, 64) + .4 * noise(x, v, 16);
        const dry = clamp(.36 + .42 * patch + .22 * (y - level) / relief);
        const grass = mix([67, 113, 53], [188, 165, 75], dry);
        const sun = mix([44, 69, 79], shade(grass, 29), light);
        const forest = smooth(.23, .48, noise(x, v + 315, 32) + .28 * noise(x, v, 8) + .22 * grain - .34 * dry - .15 * dx);
        const leaves = mix([19, 43, 51], [62, 97, 56], light);
        const veil = clamp(haze + .15 * smooth(30, -70, d) + .16 * smooth(42, 0, y));
        const color = mix(shade(mix(sun, leaves, forest), 10 * grain + 8 * random()), air, veil);
        const crown = forest * (.8 + 2.6 * (1 - haze)) * (.6 + .8 * random());
        const top = y + crown;
        for (let j = Math.max(0, Math.floor(front[x])); j <= Math.ceil(top); j++) {
          put(x, j, color, clamp(top - j + .8));
        }
      }
      behind = current;
      current = front;
    }
  }
}

type Hills = 'mountains' | 'woods' | 'autumn' | 'fields' | 'coast';
type Cover = Hills | 'rock';

// Draw strips back to front. Sample slopes before projecting the ground,
// so a valley and a sunlit spur can overlap at the same image height.
function woodedRange(kind: Cover, z: number, level: number, relief: number,
  haze: number, air: RGB, size: number) {
  const alpine = kind === 'mountains', autumn = kind === 'autumn';
  const farm = kind === 'fields', rock = kind === 'rock';
  const elevation = (x: number, d: number) => {
    const v = z + d;
    const u = x + 24 * noise(x, v, 128) + 4 * noise(x, v, 32);
    const t = v + 14 * noise(x, v + 71, 64);
    const ridge = .78 * noise(u, t, 256) + .54 * noise(u, t, 128) + .27 * noise(u, t, 64);
    const fan = u + d * (.38 + .32 * noise(x, z, 128));
    const gully = Math.abs(noise(fan, t * .46, 32) + .28 * noise(fan, t, 16) + .08 * noise(u, t, 4));
    const form = rock ? .25 * ridge + .74 * Math.tanh(9 * ridge) + .12 * gully + .03 * noise(u, t, 8)
      : ridge + (farm ? .08 : .17) * gully + (farm ? .022 : .047) * noise(u, t, 16);
    return level + relief * form - d * d / 244;
  };
  const row = (d: number) => Float32Array.from({ length: width }, (_, x) => elevation(x, d));
  let behind = row(-129), current = row(-128);
  const end = Math.ceil(Math.sqrt((Math.max(0, level) + 2.25 * relief + size) * 244));
  for (let d = -128; d <= end; d++) {
    const front = row(d + 1);
    // Carry the occluder across the wrap before painting the first texel.
    let horizon = -Infinity;
    for (let i = -width; i < width; i++) {
      const x = i & (width - 1), y = current[x];
      horizon = Math.max(horizon - .68, y);
      if (i < 0 || y + size < 0 || y < front[x]) continue;
      const dx = .5 * (current[(x + 1) % width] - current[(x + width - 1) % width]);
      const dz = .5 * (front[x] - behind[x]) + d / 122;
      const normal = Math.hypot(1, dx, dz);
      const shadeCast = smooth(.4, 7, horizon - y);
      const light = clamp((.6 + .94 * dx - .33 * dz) / normal) * (1 - .77 * shadeCast);
      const v = z + d, grain = noise(x, v, 4) + .6 * noise(x, v, 2);
      const patch = noise(x + 7 * grain, v, 32) + .5 * noise(x, v, 8);
      const airDepth = clamp(haze + .16 * smooth(36, -95, d) + .19 * smooth(0, 165, d));
      const foot = Math.max(0, Math.floor(front[x]));
      if (rock) {
        for (let j = foot; j <= Math.ceil(y); j++) {
          const bed = j + 6 * noise(x, z, 128) + 1.6 * noise(x, z, 32) + .6 * grain;
          const seam = noise(bed, z, 8) + .45 * noise(bed, z, 2);
          const oxidation = mix([169, 79, 49], [223, 151, 99], clamp(.52 + .38 * seam));
          const face = mix([65, 43, 57], oxidation, .14 + .86 * light);
          const ledge = 7 * seam - 19 * smooth(.51, .93, seam) + 13 * grain + 9 * noise(x, bed * .37, 2);
          put(x, j, mix(shade(face, ledge), air, airDepth), clamp(y - j + .7));
        }
        continue;
      }
      const aspect = clamp(.56 + .31 * patch + .16 * grain - .21 * dz);
      const meadow = mix([56, 90, 56], [175, 168, 79], aspect);
      const forest = mix([13, 35, 44], alpine ? [57, 101, 85] : [91, 132, 65], aspect);
      let cover = smooth(-.68, -.24, patch + .22 * grain + .19 * dz);
      let leaves = forest, ground = meadow;
      if (autumn) {
        // Separate mixed evergreen stands, ochre crowns and rust-red maples.
        const season = noise(x, v + 134, 64) + .39 * patch + .22 * grain;
        const maple = mix([105, 30, 23], [224, 134, 34], aspect);
        leaves = mix(forest, maple, smooth(-.53, -.15, season));
        ground = mix([79, 66, 50], [212, 147, 66], aspect);
      } else if (alpine) {
        const scree = smooth(1.24, 2.2, normal + .21 * grain);
        cover *= 1 - scree;
        ground = mix(meadow, [129, 133, 135], scree);
      } else if (farm) {
        // Warp the parcel boundaries in ground space. Shelterbelts follow
        // the field margins and low, moist areas between the harvested plots.
        const s = (x + .39 * d + 17 * noise(x, z, 128)) / 64;
        const t = (v + 19 * noise(x, z, 64) + 4 * noise(x, v, 32)) / 43;
        const parcel = (Math.floor(s) & 63) + 73 * Math.floor(t);
        const crop = .5 + .5 * Math.sin(parcel * 4.31);
        ground = mix([152, 111, 57], [248, 199, 93], clamp(.13 + .74 * crop + .18 * patch));
        const margin = smooth(.055, 0, Math.abs(s - Math.round(s)));
        cover = smooth(.64, .96, patch + .57 * margin + .12 * grain - .23 * dx);
      }
      const crown = size * cover * clamp(.57 + .23 * grain + .52 * (random() - .5));
      const top = y + crown;
      const lit = mix([17, 34, 51], shade(mix(ground, leaves, cover), 19), .22 + .78 * light);
      const color = mix(shade(lit, 13 * grain + 16 * (random() - .5)), air, airDepth);
      for (let j = foot; j <= Math.ceil(top); j++) {
        const tip = cover * (1 - airDepth) * (18 * smooth(y, top + .01, j) - 10);
        put(x, j, shade(color, tip), clamp(top - j + .7));
      }
      if (crown > 1.3 && random() < .055) {
        const pine = alpine || kind === 'woods';
        const h = Math.ceil(crown * (pine ? 1.75 : 1.35));
        for (let j = 0; j < h; j++) {
          const f = j / h;
          const radius = Math.floor(h * (pine ? .36 * (1 - f) : .37 * Math.sqrt(4 * f * (1 - f))) + .45 * random());
          for (let k = -radius; k <= radius; k++) {
            const litTip = 26 * f - 21 * k / h + 13 * random() - 26;
            put(x + k, Math.floor(y) + j, shade(color, litTip * (1 - airDepth)));
          }
        }
      }
    }
    behind = current;
    current = front;
  }
}

function hills(kind: Hills) {
  const snow = kind === 'mountains', fields = kind === 'fields', coast = kind === 'coast';
  const air: RGB = fields ? [222, 194, 157] : kind === 'autumn' ? [214, 186, 161]
    : coast ? [166, 198, 212] : [166, 190, 208];
  const offset = { woods: 132, coast: 315, mountains: 568, autumn: 918, fields: 744 }[kind];
  if (snow) {
    massif(287, 245, .23);
    massif(1846, 162, .09);
  } else {
    const level = coast ? 60 : fields ? 102 : 145;
    foothills(129 + offset, level, level * .41, [94, 120, 148], fields ? [193, 161, 139] : [161, 184, 197], air);
    foothills(795 + offset, level * .73, level * .28, [65, 87, 113], fields ? [157, 131, 119] : [133, 157, 164], air);
  }
  const layers = snow ? [[94, 52], [59, 35], [27, 26]] : coast ? [[49, 34], [29, 26], [7, 30]]
    : fields ? [[73, 34], [46, 27], [22, 21]] : [[107, 50], [67, 41], [28, 34]];
  for (const [i, [level, relief]] of layers.entries()) {
    if (coast && i === 2) shoreline(26, 729, air, [57, 117, 137]);
    woodedRange(kind, 272 + 591 * i + offset, level, relief, [.53, .3, .09][i], air, [2, 4, 7][i]);
  }
}

// The shore is projected in image space. Sample only land above each inlet
// for the reflection so neighbouring ripples cannot feed back into the lake.
function shoreline(level: number, z: number, air: RGB, water: RGB, settlements = false) {
  for (let x = 0; x < width; x++) {
    const bank = level + level * (.11 * noise(x, z, 128) + .053 * noise(x, z + 435, 32)) + noise(x, z + 134, 4);
    const shore = Math.ceil(bank);
    for (let y = 0; y <= shore; y++) {
      const depth = bank - y;
      const ripple = noise(x, y * 14, 16) + .48 * noise(x, y * 7, 4);
      const glint = smooth(.74, 1.35, ripple + .53 * noise(x, z + 375, 128));
      const reflectedY = Math.max(shore + 1, bank + 1 + depth * .76 + ripple * 5);
      const sample = ((height - 1 - Math.floor(reflectedY)) * width + x) * 4;
      const reflected = (i: number) => mix(air, [pixels[i], pixels[i + 1], pixels[i + 2]], pixels[i + 3] / 255);
      const reflection = mix(reflected(sample), reflected(sample - width * 4), reflectedY % 1);
      const lake = mix(water, air, .31 + .09 * ripple + .39 * glint + .07 * noise(x, y * 3, 64));
      put(x, y, mix(lake, reflection, .57 * smooth(22 + 7 * ripple, 0, depth)), smooth(-1, 1, depth));
    }
    put(x, shore, [217, 204, 173], .16 + .12 * noise(x, z + 33, 16));
    if (!settlements || noise(x, z + 26, 64) < .48 || random() > .17) continue;
    const base = shore + 1 + Math.floor(random() * 5);
    const w = 2 + Math.floor(random() * 3);
    for (let j = 0; j < w; j++) {
      put(x - j, base, j === 0 ? [50, 52, 54] : [207, 189, 152]);
      put(x - j, base + 1, [127, 76, 58]);
    }
  }
}

const valleys = {
  'valley-pine':  { cover: 'mountains', offset: 0, air: [167, 195, 211] },
  'valley-amber': { cover: 'autumn', offset: 326, air: [223, 189, 161] },
  'valley-gold':  { cover: 'fields', offset: 791, air: [235, 198, 155] },
  'valley-rock':  { cover: 'rock', offset: 1294, air: [223, 173, 141] },
} satisfies Record<Valley, { cover: Cover, offset: number, air: RGB }>;

function valley(kind: Valley) {
  const { cover, offset, air } = valleys[kind];
  const rock = cover === 'rock', farm = cover === 'fields';
  const spur = (z: number, level: number, relief: number, mist: number, size: number) =>
    woodedRange(cover, z + offset, level, relief, mist, air, size);
  spur(947, 178, 38, .55, 3);
  spur(354, 139, 35, .32, 5);
  if (rock) spur(1642, 103, 33, .21, 0);
  else shoreline(94, 81 + offset, air, farm ? [88, 105, 124] : [49, 109, 135], true);
  spur(1149, 55, farm ? 35 : 47, .14, 8);
  spur(662, 4, farm ? 41 : 54, .045, 11);
}

function save(name: string, rows = height) {
  // Close subpixel holes under treetops, then extend summit colours into
  // the transparent sky for bilinear filtering.
  for (let x = 0; x < width; x++) {
    let c = (height - 1) * width * 4 + x * 4;
    for (let y = 0; y < rows; y++) {
      const i = (height - 1 - y) * width * 4 + x * 4;
      if (pixels[i + 3]) c = i;
      else for (let j = 0; j < 3; j++) pixels[i + j] = pixels[c + j];
      if (y + 1 < rows && pixels[i - width * 4 + 3] === 255) pixels[i + 3] = 255;
    }
  }
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', width + 'x' + rows,
    '-i', 'pipe:0', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '94', '-threads', '1', 'public/scenery/' + name + '.webp'],
    { input: pixels.subarray((height - rows) * width * 4) });
}

const painters = {
  wasteland: canyon, desert: dunes, mountains: () => hills('mountains'), woods: () => hills('woods'),
  autumn: () => hills('autumn'), fields: () => hills('fields'), prairie, coast: () => hills('coast'),
} satisfies Record<Panorama, () => void>;
mkdirSync('public/scenery', { recursive: true });
for (const [name, paint] of Object.entries(painters)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  seed = 4819;
  pixels.fill(0);
  paint();
  save(name);
}
for (const name of Object.keys(valleys) as (keyof typeof valleys)[]) {
  if (process.argv[2] && !['valleys', name].includes(process.argv[2])) continue;
  seed = 4819;
  pixels.fill(0);
  valley(name);
  save(name, 256);
}
