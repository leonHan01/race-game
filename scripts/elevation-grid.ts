import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// GSI text tiles. Position the origin at the viewpoint, then sample in metres.
export function elevationGrid(dir: string, z: number, left: number, top: number, nx: number, ny: number) {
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
    const cy = ((.5 - Math.asinh(Math.tan(rad)) / (2 * Math.PI)) * tiles - top) * 256 - .5;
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
