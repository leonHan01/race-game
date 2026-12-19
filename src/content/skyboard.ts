import { carpetHull, cloudHull, swordHull, type MagicRide } from './magic-rides';
import type { LongboardMotion } from '../simulation/longboard-motion';
import type { AirframePoint } from './airframes';
import { boardOutline } from './board-outline';

const foilOffset = -.16;
export const SKYBOARD = {
  id: 'skyboard', style: '站立式飞行滑板', sweep: undefined,
  finish: { color: '#f4f1df', name: '云白橙翼', accent: '#ff722e' },
  deck: { shape: 'race', length: 1.8, width: .45 },
  foil: [[.14, -.45], [.57, .42], [.57, .56], [.14, .32]],
  engineX: [-.265, .265], engineScale: .32, nozzle: 'round',
  foilOffset, engineY: .016 + foilOffset, nozzleZ: .72,
} as const;

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

const hardware: AirframePoint[] = [];
const deck: AirframePoint[] = [];
for (const [x, z] of boardOutline(SKYBOARD.deck)) deck.push([x, .045, z], [x, .155, z]);
for (const x of SKYBOARD.engineX) {
  for (const [u, z] of SKYBOARD.foil) hardware.push([Math.sign(x) * u, .035 + foilOffset, z], [Math.sign(x) * u, .085 + foilOffset, z]);
  for (const [r, z] of [[.09, -.37], [.113, -.24], [.113, .48], [.096, SKYBOARD.nozzleZ]]) {
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      hardware.push([x + r * Math.cos(a), SKYBOARD.engineY + r * Math.sin(a), z]);
    }
  }
}

/** Approximate rider clearance in travel space without constructing a render rig in physics. */
export function skyboardContactSource(motion?: LongboardMotion, id: 'skyboard' | MagicRide['id'] = 'skyboard') {
  const fixed = id === 'sword' ? swordHull : id === 'cloud' ? cloudHull : id === 'skyboard' ? hardware : [];
  const moving = id === 'carpet' ? carpetHull : id === 'skyboard' ? deck : [];
  const crown = [0, 0, 0] as [number, number, number];
  const shoulders: [number, number, number][] = [[0, 0, 0], [0, 0, 0]];
  const pivot = moving.map(([x, y, z]): [number, number, number] => [x, y, z]);
  const points = [...fixed, ...pivot, crown, ...shoulders];
  let lastYaw = 0;
  return (speed: number, steering = 0) => {
    const pose = motion?.pose;
    const yaw = motion ? motion.angle + motion.pose.stanceYaw : 0;
    if (yaw !== lastYaw) {
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      for (let i = 0; i < moving.length; i++) {
        const [x, , z] = moving[i];
        pivot[i][0] = x * cos + z * sin;
        pivot[i][2] = z * cos - x * sin;
      }
      lastYaw = yaw;
    }
    const cruise = smooth((speed - 6) / 36);
    const carve = pose?.carve ?? steering * smooth((speed - 4) / 14);
    const low = smooth((Math.abs(carve) - .26) / .74);
    const tuck = pose?.tuck ?? 0;
    const drop = Math.max(.23 * cruise, .62 * low, .56 * tuck,
      .38 * (pose?.handsDown ?? 0), .15 * (pose?.slide ?? 0), .12 * (pose?.switchCompression ?? 0));
    crown[0] = .07 * (1 - cruise) + .39 * carve;
    crown[1] = 1.62 - drop;
    crown[2] = -.29 - .18 * cruise - .20 * tuck;
    for (const shoulder of shoulders) {
      shoulder[0] = crown[0] + (shoulder === shoulders[0] ? -.19 : .19);
      shoulder[1] = crown[1] - .26;
      shoulder[2] = crown[2] + .10;
    }
    return points;
  };
}
