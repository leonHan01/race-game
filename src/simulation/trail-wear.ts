import wear from './granite-wear.json';
import { bankDistance, SUMMIT_Z, trailX } from './mountain';

export const TRAIL_STEP = .5;
// Metres uphill, lateral offset and scale. Leave the five fords to the creek.
export const hollows = [
  [8,-1.2,1.08], [17,1.25,.92], [25,-1.45,1.16], [37,1,.76],
  [65,.8,1.14], [86,-1.1,.83], [112,1.4,1], [137,-1.6,1.17], [161,1,.81],
  [181,-1.25,.96], [277,1.3,.92], [303,-1.1,1.1], [333,-1.35,.82],
  [360,.75,1.1], [385,1.6,.86], [443,-1,1.2], [468,1.3,.79], [500,-1.25,.9],
  [544,1.1,1.12], [578,-1.3,.83], [608,1.6,.99], [661,-.8,1], [692,1,.8],
].filter(([s, offset]) => bankDistance(trailX(-s) + offset, -s) > 4);
const nearby = new Map<number, number[]>();
for (const pit of hollows) for (let s = pit[0]-3; s <= pit[0]+3; s++) nearby.set(s, pit);

function sample(grid: typeof wear.ruts, x: number, y: number, wet: boolean) {
  const { cols, rows, step } = grid;
  const u = x / step + (cols - 1) / 2, v = y / step;
  if (u < 0 || u >= cols - 1 || v < 0 || v >= rows - 1) return 0;
  const i = Math.floor(u), j = Math.floor(v), a = j * cols + i, b = a + cols;
  const dx = u - i, dy = v - j, f = wet ? grid.wet : grid.height;
  return ((f[a]*(1-dx) + f[a+1]*dx)*(1-dy) + (f[b]*(1-dx) + f[b+1]*dx)*dy) / (wet ? 255 : 1000);
}

// The same Blender stamps drive the contact surface, mud spray and road shader.
export function trailWear(x: number, z: number, wet = false) {
  if (z >= -2 || z <= SUMMIT_Z || Math.abs(x) > 62) return 0;
  const dx = x - trailX(z);
  if (Math.abs(dx) >= 5) return 0;
  const fade = Math.min(1, (-z-2)/4, (z-SUMMIT_Z)/10, (bankDistance(x,z)-1)/4);
  if (fade <= 0) return 0;
  const ruts = sample(wear.ruts, dx, -z % 48, wet);
  const pit = nearby.get(Math.round(-z));
  if (!pit) return fade * (wet ? ruts * .22 : ruts);
  const [s, offset, scale] = pit;
  const cut = sample(wear.bowl, (dx-offset)/scale, (-z-s)/scale + 2.5, wet);
  return fade * (wet ? Math.max(cut, ruts * .22) : ruts + cut * scale);
}
