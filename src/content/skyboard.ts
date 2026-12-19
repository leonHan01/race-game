import type { AirframePoint } from './airframes';
import { boardOutline } from './board-outline';

export const SKYBOARD = {
  id: 'skyboard', style: '站立式飞行滑板', sweep: undefined,
  finish: { color: '#f4f1df', name: '云白橙翼', accent: '#ff722e' },
  deck: { shape: 'race', length: 1.8, width: .45 },
  foil: [[.14, -.45], [.57, .42], [.57, .56], [.14, .32]],
  engineX: [-.265, .265], engineScale: .32, nozzle: 'round',
  engineY: .016, nozzleZ: .72,
} as const;

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

// Flight already smooths steering. Use the same inputs for live riding, replays and ground contact.
export const skyboardTurn = (speed: number, steering: number) => steering * smooth(speed / 28);

const hardware: AirframePoint[] = [];
for (const [x, z] of boardOutline(SKYBOARD.deck)) hardware.push([x, .045, z], [x, .155, z]);
for (const x of SKYBOARD.engineX) {
  for (const [u, z] of SKYBOARD.foil) hardware.push([Math.sign(x) * u, .035, z], [Math.sign(x) * u, .085, z]);
  for (const [r, z] of [[.09, -.37], [.113, -.24], [.113, .48], [.096, SKYBOARD.nozzleZ]]) {
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      hardware.push([x + r * Math.cos(a), SKYBOARD.engineY + r * Math.sin(a), z]);
    }
  }
}

/** Keep a small moving envelope for the helmet and shoulders during inverted rolls. */
export function skyboardContactSource() {
  const crown: [number, number, number] = [0, 0, 0];
  const left: [number, number, number] = [0, 0, 0], right: [number, number, number] = [0, 0, 0];
  const shoulders = [left, right];
  const points = [...hardware, crown, ...shoulders];
  return (speed: number, steering = 0) => {
    const turn = skyboardTurn(speed, steering);
    crown[0] = .016 + .084 * turn;
    crown[1] = 1.77;
    crown[2] = -.028;
    // The shoulders now run along the deck, with the left shoulder leading.
    for (const shoulder of shoulders) {
      shoulder[0] = .012 + .074 * turn + (shoulder === left ? -.06 : .06);
      shoulder[1] = 1.47;
      shoulder[2] = shoulder === left ? -.23 : .23;
    }
    return points;
  };
}
