import type { AirframePoint } from './airframes';

// The deck describes the rider's stance. The mount can extend beyond both shoes.
const stance = {
  deck: { shape: 'race', length: 1.8, width: .45 },
  sweep: undefined, engineX: [], nozzle: 'none',
} as const;

export const CARPET = {
  ...stance, id: 'carpet', style: '织锦飞毯', halfWidth: .68, halfLength: 1.22,
  finish: { name: '绯红织金', color: '#af1948', accent: '#ffd363' },
  wake: [.63, .19, 1.14],
} as const;

export const CLOUD = {
  ...stance, id: 'cloud', style: '白色筋斗云',
  finish: { name: '晴空白云', color: '#ffffff', accent: '#e7f7ff' },
  wake: [.52, -.12, .6],
} as const;
export const SWORD = {
  ...stance, id: 'sword', style: '青霄飞剑',
  finish: { name: '青霄流光', color: '#cbf4ff', accent: '#35f5ef' },
  wake: [.53, .11, .73],
  // Longitudinal position and half-width, tip to guard.
  blade: [[-2.46, 0], [-1.88, .153], [-.75, .207], [.52, .221], [.8, .25]],
} as const;
export type MagicRide = typeof CARPET | typeof CLOUD | typeof SWORD;

export const swordHull: AirframePoint[] = [];
for (const side of [-1, 1]) {
  for (const [z, width] of SWORD.blade) {
    swordHull.push([side * width, .09, z], [0, .09 + side * (width ? .06 : 0), z]);
  }
  // Rigid guard, collars and pommel only. The silk is decorative.
  swordHull.push([side * .56, .11, .70], [side * .48, .018, .88], [side * .48, .162, .88],
    [0, .09 + side * .087, 1.016], [0, .09 + side * .087, 1.56], [0, .14 + side * .029, 1.828]);
}

// Centre and radii of the load-bearing cloud lobes. Thin wisps are visual only.
export const cloudLobes = [
  [0, -.17, 0, .71, .335, 1.02],
  [0, .025, -.96, .51, .465, .52],
  [-.42, -.04, -.62, .395, .37, .437], [.42, -.04, -.62, .395, .37, .437],
  [-.60, -.095, -.055, .378, .395, .445], [.60, -.095, -.055, .378, .395, .445],
  [-.425, -.105, .505, .364, .34, .40], [.425, -.105, .505, .364, .34, .40],
  [0, -.124, .79, .394, .30, .41],
] as const;

export const carpetHull: AirframePoint[] = [];
for (const side of [-1, 1]) for (const end of [-1, 1]) {
  carpetHull.push([side * CARPET.halfWidth, .14, end * .62],
    [side * CARPET.halfWidth, .29, end * CARPET.halfLength], [0, .22, end * CARPET.halfLength]);
}

export const cloudHull: AirframePoint[] = [];
for (const [x, y, z, w, h, d] of cloudLobes) {
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 4;
    cloudHull.push([x + w * Math.cos(a), y + h * Math.sin(a), z],
      [x, y + h * Math.sin(a), z + d * Math.cos(a)]);
  }
}
