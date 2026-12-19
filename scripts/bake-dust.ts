// Regenerate with node --import tsx scripts/bake-dust.ts (Node 22+).
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import * as THREE from 'three';
import { noiseField } from '../src/render/noise-field.ts';
import { DustCell } from '../src/render/dust-atlas.ts';

const N = 128; // Power of two for wrapping displaced noise coordinates.
const { smoothstep, clamp } = THREE.MathUtils;

// Luminance and coverage share one lookup. Leave a transparent gutter around
// each cell for bilinear filtering and the first few levels of the mip chain.
function bake() {
  const pixels = new Uint8Array(N * N * 8 * 4);
  const noise = noiseField(N, 673, 4);
  const grain = noiseField(N, 387, 16);
  const flake = noiseField(N, 1221, 32);
  let seed = 937;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  function put(tile: number, x: number, y: number, light: number, alpha: number) {
    const p = 4 * ((tile % 4) * N + x + (y + (tile >> 2) * N) * N * 4);
    const a = Math.round(255 * clamp(alpha, 0, 1));
    if (pixels[p+3] >= a) return;
    pixels[p] = pixels[p+1] = pixels[p+2] = Math.round(clamp(light, 0, 1) * 255);
    pixels[p+3] = a;
  }

  // A curl displaces the density field around a rolling eddy. Light the
  // ridges from above and leave thin filaments between the denser lobes.
  const density = new Float32Array(N * N);
  // Overlapping billows leave scalloped edges and separated streamers.
  // The two main sprites carry their weight on opposite sides.
  const lobes = [
    [-.3, -.09, .45], [.06, .14, .49], [.46, .03, .31], [-.28, .34, .26],
    [.23, -.36, .31], [-.12, -.39, .3], [-.56, -.32, .18], [.37, .43, .15],
  ];
  for (let tile = 0; tile < 4; tile++) {
    const sheet = tile === DustCell.sheet, veil = tile === DustCell.veil;
    for (let i = 0; i < density.length; i++) {
      const x = ((i % N) + .5) * 2/N - 1, y = (Math.floor(i/N) + .5) * 2/N - 1;
      const j = (i + tile * 4373) % noise.length;
      const a = noise[j] - .49, b = noise[(j + 5127) % noise.length] - .49;
      const u = x + .48 * a, v = y + .55 * b;
      const dx = u - (tile === 1 ? -.18 : .19), dy = v - .09;
      const turn = (tile === 1 ? -2.9 : 2.4) * Math.max(0, 1 - (dx*dx + dy*dy) * 1.8) ** 2;
      const c = Math.cos(turn), s = Math.sin(turn);
      const px = Math.floor(75 * (dx*c - dy*s)) & (N-1);
      const py = Math.floor(75 * (dy*c + dx*s)) & (N-1);
      const billow = noise[py*N + px] - .49;
      const edge = 1 - smoothstep(x*x + y*y, .43, .85);
      const grit = grain[j] - .48, fleck = flake[i] - .48;
      if (sheet) {
        // Fast streaks ride close to the road with fine grains above them.
        const line = v - .18*u + .14 * billow;
        const comb = Math.cos(37*line - 6*a) + .52*Math.sin(77*line + 3*b);
        const bed = 1 - u*u*1.35 - line*line*4 + .76*billow + .38*grit;
        const jet = smoothstep(bed + .19*comb, .03, 1.3);
        const spray = smoothstep(fleck + grit*.48, .18, .35) * smoothstep(bed, -.64, .22);
        density[i] = edge * Math.max(.88*jet, .85*spray);
      } else {
        const across = tile === DustCell.curl ? -u : u;
        let body = 0;
        for (const [lx, ly, radius] of lobes) {
          const range = ((across - lx)**2 + (v - ly)**2) / (radius*radius);
          body += Math.max(0, 1 - range*.64) ** 2;
        }
        const tendril = .16 - Math.abs(billow + .25*a);
        const d = Math.min(.99, body) + 1.03*billow + .38*grit + .13*fleck;
        density[i] = edge * (veil
          ? .72 * smoothstep(.54*d + 2.4*tendril + .25*b, .12, .8)
          : .96 * smoothstep(d, .015, 1.14));
      }
    }
    for (let i = N*4; i < density.length - N*4; i++) {
      const slope = density[i-N*3+1] - density[i+N*3-1];
      const detail = .27*(grain[i]-.48) + .17*(flake[i]-.48);
      put(tile, i%N, Math.floor(i/N), .94 - .31*density[i] + .56*slope + detail, density[i]);
    }
  }

  // Groups of chips and droplets, each with a lit rim and a dark underside.
  // Bounding each deposit keeps baking proportional to covered texels.
  for (let tile = 4; tile < 8; tile++) {
    const mud = tile === DustCell.clump, spray = tile === DustCell.spray;
    const count = mud ? 36 : spray ? 138 : tile === DustCell.grit ? 83 : 55;
    for (let k = 0; k < count; k++) {
      const angle = 2*Math.PI*random(), radius = .37*N*Math.sqrt(random());
      const x = N*.5 + Math.cos(angle)*radius, y = N*.5 + Math.sin(angle)*radius*.84;
      const fan = spray || tile === DustCell.spatter;
      const big = mud && k < 5;
      const cx = N*.5 + (x - N*.5) * (big ? .38 : fan ? .43 + y/N*.63 : 1);
      const cy = big ? N*.5 + (y - N*.5)*.3 : y;
      const rx = big ? 9 + random()*9 : 1 + random()**3 * (spray ? 1.1 : mud ? 5 : 3.2);
      const ry = rx * (spray ? 1.4 + 3.4*random() : fan ? .8 + random()*1.65 : .52 + random()*.58);
      const lean = fan ? (cx - N*.5)/90 : random() - .5;
      const shade = .62 + random()*.34;
      for (let b = Math.floor(cy-ry*1.3); b <= cy+ry*1.3; b++) {
        for (let a = Math.floor(cx-rx*1.3+(b-cy)*lean); a <= cx+rx*1.3+(b-cy)*lean; a++) {
          if (a < 5 || a >= N-5 || b < 5 || b >= N-5) continue;
          const u = (a-cx-(b-cy)*lean)/rx, v = (b-cy)/ry;
          const rough = (grain[b*N+a]-.48) * (spray ? .19 : 1.63);
          const dist = u*u + v*v + rough + (big ? .45*(noise[b*N+a]-.48) : 0);
          put(tile, a, b, shade + .27*v - .16*u - .28*rough, 1-smoothstep(dist, .42, 1.2));
        }
      }
    }
  }
  return pixels;
}

// Lossless greyscale + alpha PNG. Store the first bank of four cells
// at the bottom so the shader can index rows in Three's UV order.
function uint(n: number) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type: string, bytes: Buffer) {
  const data = Buffer.concat([Buffer.from(type), bytes]);
  return Buffer.concat([uint(bytes.length), data, uint(crc32(data))]);
}
const pixels = bake(), width = N * 4, height = N * 2;
const rows = Buffer.alloc(height * (1 + 2 * width));
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const src = ((height - 1 - y) * width + x) * 4;
    const dst = y * (1 + 2 * width) + 1 + 2 * x;
    rows[dst] = pixels[src];
    rows[dst + 1] = pixels[src + 3];
  }
}
const header = Buffer.concat([uint(width), uint(height), Buffer.from([8, 4, 0, 0, 0])]);
writeFileSync(new URL('../public/scenery/tyre-debris.png', import.meta.url), Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
]));
