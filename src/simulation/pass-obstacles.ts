import type { LooseStone } from './loose-stone';
import type { RockBreaks } from './rock-breaks';
import { trailX } from './mountain';
import { terrainSurface } from './free-roam';

// Across-trail distance and yaw are measured in the local trail frame.
// The middle line stays open even for the wide-track monster truck.
function obstacle(kind: 'rock' | 'log', z: number, offset: number, length: number, height: number, skew: number) {
  const slope = (trailX(z + 1) - trailX(z - 1)) / 2;
  const angle = -Math.atan(slope) + skew;
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = trailX(z) + offset * Math.hypot(1, slope);
  const half = length / 2;
  const end = (u: number) => terrainSurface(x + c * u, z + s * u, false, true);
  const grade = (end(half) - end(-half)) / length;
  return { kind, x, z, c, s, half, height, width: kind === 'log' ? height * .64 : length * .4,
    base: end(0), grade };
}

const rock = (z: number, offset: number, length: number, height: number) =>
  obstacle('rock', z, offset, length, height, .28 * Math.sin(z));
const log = (z: number, offset: number, length: number, height: number, skew: number) =>
  obstacle('log', z, offset, length, height, skew);

// These granite steps support individual tyres until they fracture.
// Sample each cap against the same triangulated slope used to place the mesh.
const boulderField = Array.from({length: 12}, (_,i) => {
  const x = 30 + (i%2 ? 1.28 : -1.28);
  const z = -11 - i*4.54;
  const half = 1.81 + .32*Math.cos(i*1.4);
  const ground = (u: number) => terrainSurface(x+u,z,false,true);
  return { kind: 'rock' as const, x,z, half, width: 1.54, height: .41 + .035*i,
    c: 1, s: 0, base: ground(0), grade: (ground(half)-ground(-half))/(2*half) };
});

export const passObstacles = [
  rock(-12, 2.84, 1.06, .255), rock(-14.5, 4.12, 1.31, .31),
  log(-20, 3.92, 3.24, .29, -.32), rock(-30, -3.15, 1.51, .37),
  log(-69, -3.95, 3.28, .37, .48), rock(-75, -3.28, 1.28, .32),
  rock(-98, 3.62, 1.74, .42), rock(-101, 2.96, 1.22, .26),
  log(-123, 4.03, 3.54, .34, -.44), log(-127, 3.73, 2.68, .24, .24),
  rock(-151, -3.21, 1.48, .38), rock(-155, -4.1, 1.74, .44),
  log(-185, -3.85, 3.10, .31, .31), rock(-222, 2.94, 1.18, .27),
  rock(-287, -3.18, 1.56, .38), log(-292, -3.92, 3.26, .33, -.39),
  log(-343, 3.98, 3.41, .4, .55), rock(-351, 3.04, 1.21, .29),
  rock(-394, -3.27, 1.48, .38), log(-453, 4.02, 3.53, .31, -.28),
  rock(-486, 3.07, 1.33, .27), rock(-489, 4.01, 1.45, .36),
  log(-522, -3.83, 3.11, .38, -.35), log(-567, 3.92, 3.18, .36, .43),
  rock(-596, -3.26, 1.68, .43), rock(-600, -4.13, 1.47, .33),
  rock(-671, 2.93, 1.22, .32), rock(-706, -3.51, 1.76, .41),
  rock(-738, 3.03, 1.29, .31), rock(-745, 4.18, 1.33, .35),
  rock(-831, -3.03, 1.39, .29), rock(-835, -4.06, 1.6, .39),
  rock(-869, 3.72, 1.86, .46), rock(-909, -3.17, 1.47, .37),
  ...boulderField,
];
export type PassObstacle = typeof passObstacles[number];

const buckets = new Map<number, PassObstacle[]>();
for (const item of passObstacles) {
  for (let i = Math.floor((item.z - 7) / 12); i <= Math.floor((item.z + 7) / 12); i++) {
    if (!buckets.has(i)) buckets.set(i, []);
    buckets.get(i)!.push(item);
  }
}

export function nearbyObstacles(z: number) {
  return buckets.get(Math.floor(z/12));
}

// Same profiles as the exposed stone caps and bark cylinders in the scene.
// Sweep a round tread over them so a narrow log lifts the wheel before the
// hub reaches it. Only wheels in the obstacle's neighbourhood pay for this.
export function treadHeight(x: number, z: number, sin: number, cos: number, radius: number, width: number,
  roll: number, ground: number, breaks?: RockBreaks, hit?: { block?: LooseStone }) {
  if (hit) hit.block = undefined;
  const nearby = breaks?.marsh ? undefined : nearbyObstacles(z);
  const blocks = breaks?.under(x,z);
  if (nearby) ground = support(nearby,x,z,sin,cos,radius,width,roll,ground,breaks);
  return blocks ? support(blocks,x,z,sin,cos,radius,width,roll,ground,undefined,hit) : ground;
}

function support<T extends PassObstacle>(nearby: T[], x: number, z: number, sin: number, cos: number,
  radius: number, width: number, roll: number, ground: number, breaks?: RockBreaks, hit?: { block?: T }) {
  for (const o of nearby) {
    const dx = x - o.x, dz = z - o.z;
    if (dx * dx + dz * dz > (Math.max(o.half,o.width) + radius + width / 2) ** 2) continue;
    if (breaks?.broken(o)) continue;
    const steps = Math.ceil(radius / .06);
    for (let lane = -1; lane <= 1; lane++) {
      const lateral = lane * width * .38;
      for (let j = 1 - steps; j < steps; j++) {
        const along = j * radius / steps;
        const px = dx + sin * along + cos * lateral;
        const pz = dz + cos * along - sin * lateral;
        const u = px * o.c + pz * o.s;
        if (Math.abs(u) > o.half) continue;
        const v = (pz * o.c - px * o.s) / o.width;
        const t = 1 - v * v - (o.kind === 'rock' ? (u / o.half) ** 2 : 0);
        if (t < 0) continue;
        const h = o.kind === 'rock' ? o.height * Math.sqrt(t) : o.height - o.width + o.width * Math.sqrt(t);
        const contact = o.base + u * o.grade + h + Math.sqrt(radius ** 2 - along ** 2) - radius - lateral * roll;
        if (contact > ground) {
          ground = contact;
          if (hit) hit.block = o;
        }
      }
    }
  }
  return ground;
}
