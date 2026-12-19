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

function foothills(z: number, level: number, amplitude: number, dark: RGB, light: RGB, air: RGB) {
  const contour = (x: number) => level + amplitude * (noise(x, z, 256) + .48 * noise(x, z, 64)
    + .19 * noise(x, z, 16) + .05 * noise(x, z, 4) + .013 * noise(x, z, 1));
  ridge(0, width, contour, (x, y, top, slope) => {
    const u = x - y * (.48 + .22 * noise(x, z, 128)) + 9 * noise(x, y, 32);
    const key = .46 + slope * .26 * smooth(14, 0, top - y) + .4 * noise(u, z + y, 32) + .17 * noise(u, z + .84 * y, 8);
    return mix(mix(dark, light, clamp(key)), air, .78 * smooth(level, 0, y));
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
  const air: RGB = [255, 185, 133];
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
    const cap = shelf(d) + d * tilt + 3.4 * noise(x, cx, 16) + 1.6 * noise(x, cx, 4);
    const edge = Math.abs(d) - radius;
    const wall = peak - Math.max(0, edge + 1.2 * noise(x, cx, 8)) / thickness;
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
    const strata = 13 * layer + 6 * noise(bed, cx, 2) - 13 * smooth(.69, .87, layer);
    const apron = smooth(base + 20, base - 2, y + 10 * fold + 3 * crack);
    const run = x - .86 * depth * Math.min(1, Math.max(-1, u)) + 6 * noise(x, y, 16);
    const gully = noise(run, y, 16) + .47 * noise(run, y * .6, 4);
    const light = lerp(face, .48 + .15 * slope * smooth(12, 0, top - y) - .16 * u + .26 * gully, apron);
    let color = mix([99, 46, 62], [236, 125, 64], clamp(light));
    color = shade(color, strata * (1 - .72 * apron) + 7 * (random() - .5) + 21 * smooth(2, 0, top - y));
    return mix(color, air, distance + (.78 - distance) * smooth(base + 11, 17, y));
  });
}

function canyon() {
  const haze: RGB = [252, 188, 141];
  foothills(520, 107, 40, [157, 116, 134], [213, 149, 128], haze);
  foothills(193, 81, 27, [140, 86, 102], [214, 130, 99], haze);
  for (const [x, r, y, d] of monuments) sandstone(x, r, y, d);
  foothills(791, 45, 19, [95, 50, 59], [192, 93, 52], haze);
  foothills(544, 24, 13, [94, 46, 44], [162, 72, 43], haze);
}

// A succession of overlapping slip faces. The boundary of light follows
// a curved knife edge downwind from each summit, independently of the skyline.
function dunes() {
  const haze: RGB = [255, 212, 157];
  foothills(956, 94, 42, [145, 91, 100], [210, 140, 98], haze);
  foothills(457, 71, 28, [138, 79, 81], [224, 142, 82], haze);
  for (const [z, level, amp, count, air] of [[395, 96, 54, 9, .38], [171, 72, 48, 11, .2], [736, 49, 37, 8, .09], [38, 24, 20, 12, .01]]) {
    const angle = Math.PI * 2 * count / width;
    const phase = (x: number) => angle * x + z + 1.17 * noise(x, z, 256) + .32 * noise(x, z, 128);
    const contour = (x: number) => level + amp * (.73 * Math.cos(phase(x)) - .17 * Math.sin(2 * phase(x))
      + .5 * noise(x, z + 599, 256) + .17 * noise(x, z, 64));
    ridge(0, width, contour, (x, y, top, slope) => {
      const depth = top - y;
      const curl = noise(x, z + 105, 256);
      const p = phase(x) + .29 + depth * (.019 + .008 * curl) + .28 * Math.sin(.044 * depth) + .31 * curl;
      const edge = Math.sin(p);
      const lee = smooth(-.02, .018, edge) * smooth(-.89, .12, Math.cos(p));
      const lit = mix([224, 122, 52], [255, 223, 149], clamp(.32 + .53 * slope + .49 * Math.exp(-depth * .047)));
      const shadow = mix([137, 63, 54], [228, 128, 68], clamp(.39 + .56 * edge - .27 * Math.cos(p)));
      const ripple = 2.4 * Math.cos(y * 2.1 + x * Math.PI / 32 + 4 * noise(x, y, 32));
      const sand = shade(mix(lit, shadow, lee), 18 * smooth(2, 0, depth) + ripple + 4 * (random() - .5));
      return mix(sand, haze, air + .33 * smooth(level, 0, y));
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
      if (x >= 0) shadow[x] = smooth(-3, 6, occluder - y);
    }
    for (let x = 0; x < width; x++) {
      const top = row[x];
      if (top <= cutoff[x]) continue;
      const slope = .5 * (row[(x + 1) % width] - row[(x + width - 1) % width]);
      const rise = top - last[x];
      const normal = Math.hypot(1, slope, rise);
      const light = clamp((.78 * slope + .58 + .23 * rise) / normal) * (1 - .94 * shadow[x]);
      const ice = smooth(.46, .72, top / scale + .78 / normal - .35 + .13 * noise(x, z, 16) + .11 * (random() - .5));
      const stone = mix([25, 44, 74], [155, 146, 138], light);
      const snow = mix([106, 146, 191], [255, 251, 235], smooth(.04, .8, light));
      const air = mist + (.89 - mist) * smooth(.82, .12, top / scale + .05 * noise(x, z, 64));
      const color = mix(mix(stone, snow, ice), [193, 216, 230], air);
      for (let y = Math.floor(cutoff[x]) + 1; y <= top; y++) put(x, y, color);
      cutoff[x] = top;
    }
    [row, last] = [last, row];
  }
}

type Hills = 'mountains' | 'woods' | 'autumn' | 'prairie' | 'fields' | 'coast';

function grove(x: number, y: number, h: number, color: RGB, pine: boolean) {
  for (let j = 0; j <= h; j++) {
    const t = j / h;
    const r = pine ? (.29 + .07 * Math.sin(j * 2)) * (1 - t) : .36 * Math.sqrt(Math.max(0, 1 - (2.45 * t - 1.45) ** 2));
    const w = Math.floor(h * r + random() * .69);
    for (let k = -w; k <= w; k++) put(x + k, y + j, shade(color, random() * 11 + 15 * t - 16 * k / h - 14));
  }
}

function hills(kind: Hills) {
  const snow = kind === 'mountains', autumn = kind === 'autumn', fields = kind === 'fields';
  const coast = kind === 'coast', meadow = kind === 'prairie' || fields;
  const air: RGB = fields ? [255, 220, 161] : autumn ? [252, 213, 173] : coast ? [194, 220, 224] : [202, 224, 220];
  const offset = { woods: 132, coast: 315, mountains: 568, autumn: 918, fields: 744, prairie: 217 }[kind];
  if (snow) {
    massif(287, 245, .18);
    massif(1846, 162, .08);
  } else {
    const level = coast ? 46 : fields ? 91 : meadow ? 102 : 151;
    foothills(129 + offset, level, level * .4, [105, 126, 153], fields ? [207, 165, 141] : [161, 184, 197], air);
    foothills(795 + offset, level * .73, level * .28, [69, 98, 128], fields ? [175, 136, 115] : [133, 157, 164], air);
  }
  const heights = snow ? [105, 70, 41] : coast ? [37, 25, 13] : meadow ? [71, 49, 28] : [112, 78, 44];
  for (const [layer, level] of heights.entries()) {
    const z = 272 + 591 * layer + offset;
    const contour = (x: number) => level * (1 + .49 * noise(x, z, 256) + .17 * noise(x, z, 64)
      + (meadow ? .018 : .088) * noise(x, z, 16) + (meadow ? .007 : .03) * noise(x, z, 4));
    const veil = [.44, .25, .08][layer];
    const vegetation = (x: number, y: number) => {
      const patch = noise(x, z + y, 32) + .3 * noise(x, z + y, 8);
      const leaves = autumn ? mix([104, 52, 46], [232, 131, 42], clamp(.47 + .74 * patch))
        : mix([19, 48, 64], snow ? [47, 94, 96] : [77, 127, 72], clamp(.4 + .65 * patch));
      return mix(leaves, air, veil);
    };
    ridge(0, width, contour, (x, y, top, slope) => {
      const depth = top - y;
      const u = x + depth * (.76 + .64 * noise(x, z, 128));
      let color = vegetation(x + .42 * depth, y);
      if (meadow) {
        const parcel = (Math.floor((u + 24 * noise(x, z, 128)) / 64) & 63) + 73 * Math.floor((depth + 4 * noise(x, z, 64)) / 11);
        const crop = fields ? .21 * Math.sin(parcel * 4.31) : .14 * noise(u, z, 32);
        const light = clamp(.59 + .55 * slope + crop + .29 * noise(x + y, z, 128));
        const grass = fields ? mix([131, 86, 41], [255, 202, 85], light) : mix([56, 108, 65], [185, 204, 87], light);
        color = mix(grass, air, veil);
      }
      const grain = (random() - .5) * (meadow ? 7 : 18) + 8 * noise(u, y, 4);
      return mix(shade(color, grain), air, .74 * smooth(level * .9, 0, y));
    });
    for (let x = 0; x < width; x++) {
      if (noise(x, z + 413, 64) < (meadow ? .32 : -.64)) continue;
      const h = (2.6 + layer * 2.5) * (.52 + random()) * (coast ? .64 : 1);
      const y = Math.floor(contour(x));
      if (meadow) {
        for (let k = 0; k < h; k++) put(x + k, y - 2, [53, 58, 42], .38 * (1 - k / h));
      }
      grove(x, y - 2, h, shade(vegetation(x, y), 18 * (random() - .5)), snow || kind === 'woods');
      if (meadow) x += Math.floor(random() * 4);
    }
  }
}

// The pass camera can look well below the skyline. Paint the opposite side
// of the valley separately so it can move relative to the distant peaks.
const valleys = {
  'valley-pine': [[14, 47, 61], [63, 110, 79], [180, 193, 98], [173, 204, 220]],
  'valley-amber': [[56, 49, 61], [191, 84, 37], [248, 176, 60], [229, 196, 167]],
  'valley-gold': [[60, 56, 60], [148, 116, 51], [251, 193, 84], [241, 185, 135]],
  'valley-rock': [[87, 42, 53], [171, 82, 56], [245, 157, 84], [255, 191, 139]],
} satisfies Record<Valley, RGB[]>;

function valley(kind: keyof typeof valleys) {
  const [dark, leaf, sun, air] = valleys[kind];
  const rock = kind === 'valley-rock', pine = kind === 'valley-pine';
  const gold = kind === 'valley-gold';
  function spur(z: number, level: number, relief: number, mist: number, size: number) {
    const contour = (x: number) => {
      const u = x + 21 * noise(x, z, 64);
      const fold = noise(u, z, 256) + .42 * noise(u, z, 128) + .15 * noise(u, z, 32);
      const crest = rock ? .62 * fold + .38 * Math.tanh(9 * fold) : fold;
      return level + relief * crest + 3 * noise(x, z, 8) + noise(x, z, 2);
    };
    ridge(0, width, contour, (x, y, top, slope) => {
      const depth = top - y;
      const u = x + depth * (.48 + .44 * noise(x, z, 128)) + 8 * noise(x, y, 32);
      const gully = noise(u, z + .55 * y, 64) + .43 * noise(u, z + .37 * y, 16);
      const patch = noise(u, z + 2.4 * y, 32) + .41 * noise(u, y * 2, 8) + .23 * noise(x, y, 2);
      const key = clamp(.45 + .54 * gully + .24 * slope * smooth(16, 0, depth));
      const clearing = smooth(gold ? -.48 : .29, .9, patch + .16 * gully);
      const grain = 12 * noise(u, y, 4) + 8 * noise(x, y * .6, 2) + 24 * (random() - .5);
      const strata = 14 * noise(y + 3 * noise(x, z, 128), z, 4);
      const color = mix(mix(dark, leaf, key), sun, key * (rock ? .62 : pine ? .55 * clearing : clearing));
      const veil = mist + .27 * smooth(0, 86, depth) + .08 * noise(x, z + y * 6, 128);
      return mix(shade(color, rock ? strata + .45 * grain : grain), air, clamp(veil));
    });
    if (rock) return;
    for (let x = 0; x < width; x++) {
      if (noise(x, z + 47, 64) < (gold ? .38 : -.58)) continue;
      const h = size * (.46 + .75 * random());
      const color = mix(dark, leaf, .19 + .6 * random());
      grove(x, Math.floor(contour(x)) - 2, h, mix(color, air, mist), pine);
    }
  }

  spur(947, 181, 39, .5, 3);
  spur(354, 149, 42, .29, 5);
  if (rock) {
    spur(1642, 108, 36, .18, 0);
  } else {
    // Inlets, reflected hills, wind ripples and small groups of shore houses.
    for (let x = 0; x < width; x++) {
      const shore = Math.round(94 + 11 * noise(x, 81, 128) + 5 * noise(x, 516, 32) + noise(x, 215, 4));
      for (let y = 0; y <= shore; y++) {
        const depth = shore - y;
        const ripple = noise(x, y * 14, 16) + .48 * noise(x, y * 7, 4);
        const glint = smooth(.64, 1.2, ripple + .53 * noise(x, 456, 128));
        const sample = (height - 1 - shore - 1 - Math.floor(depth * .6)) * width * 4 + x * 4;
        const reflection: RGB = [pixels[sample], pixels[sample + 1], pixels[sample + 2]];
        const water = mix(gold ? [104, 104, 113] : [44, 132, 148], air, .34 + .14 * ripple + .42 * glint);
        put(x, y, mix(water, reflection, .66 * smooth(17 + 6 * ripple, 0, depth)));
      }
      put(x, shore, [229, 217, 179], .2 + .14 * noise(x, 33, 16));
      if (noise(x, 78, 64) < .42 || random() > .19) continue;
      const base = shore + 1 + Math.floor(random() * 6);
      const w = 2 + Math.floor(random() * 3);
      for (let j = 0; j < w; j++) {
        put(x - j, base, j === 0 ? dark : [231, 213, 171]);
        put(x - j, base + 1, [148, 76, 52]);
      }
    }
  }
  spur(1149, 64, 66, .12, 8);
  spur(662, 15, 82, .035, 13);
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
  autumn: () => hills('autumn'), fields: () => hills('fields'), prairie: () => hills('prairie'), coast: () => hills('coast'),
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
