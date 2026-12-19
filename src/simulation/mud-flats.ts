import { climbPosts, climbTrails, inClimbPark } from './climb-trails';

export const MUD_STEP = 3;
export const mudTrials = ['浅泥滩', '深泥沟', '交叉土埂'] as const;
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

// Start straight, then wind west of the three test lanes.
export const marshTrailX = (z: number) =>
  smooth((-z - 24) / 80) * (32 * Math.sin(z / 48) + 14 * Math.sin(z / 23) - 24);

export const marshPosts = [...climbPosts];
for (let z = -9; z >= -603; z -= 18) {
  for (const side of [-1, 1]) {
    marshPosts.push({ x: marshTrailX(z) + side * 6, z, side, color: '#44ecf3' });
  }
}

// Fold at the midpoints so interpolation between lanes cannot generate
// extra pairs of tyre grooves.
export function trialOffset(x: number) {
  const [left, middle, right] = climbTrails;
  return Math.max(left.x - x, Math.min(x - middle.x, right.x - x));
}

export function marshOffset(x: number, z: number) {
  const offset = x - marshTrailX(z);
  if (!inClimbPark(x, z)) return offset;
  const trial = trialOffset(x);
  return Math.abs(trial) < Math.abs(offset) ? trial : offset;
}

function trialWeight(x: number, z: number) {
  return smooth((x - 15) / 9) * smooth((81 - x) / 9) * smooth((12 - z) / 9) * smooth((96 + z) / 24);
}

// Saturation ranges from firm earth to deep mud. It drives ground tint,
// depressions, rolling drag, differential traction and tyre spray together.
export function marshMud(x: number, z: number, center = marshTrailX(z)) {
  const offset = Math.abs(x - center);
  const pools = Math.sin(x / 17 + z / 23) + .65 * Math.sin(z / 10 - x / 24);
  const wild = smooth((pools + .9) / 1.8);
  const trough = .34 + .66 * smooth((Math.sin(-z / 10 + .07 * x) + .7) / 1.4);
  const bank = smooth((offset - 4) / 4);
  const natural = trough * (1 - bank) + wild * smooth((offset - 9) / 12);
  const trial = trialWeight(x, z);
  const test = .32 + .68 * smooth((x - 36) / 6) - .38 * smooth((x - 54) / 6);
  return (natural + (test - natural) * trial) * smooth((Math.hypot(x, z) - 5) / 10)
    * (1 - trial * (1 - smooth((-z - 4) / 9)));
}

export function marshHeight(x: number, z: number, mud = marshMud(x, z)) {
  const trial = trialWeight(x, z);
  const rise = Math.sin(x / 53 + z / 71) * 2.1 + Math.sin(z / 31 - x / 19) * .86;
  const washboard = .13 * Math.sin(z * .57 + x * .38) * Math.cos(x * .77);
  const ridges = .56 * Math.sin(z * .54 + x * .52) * smooth((x - 54) / 6);
  const ramp = smooth((-z - 5) / 10);
  return (rise + washboard) * (1 - trial) * smooth((Math.hypot(x, z) - 4) / 14)
    + trial * ramp * (ridges + washboard) - .56 * mud;
}
