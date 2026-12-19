import type { RiderFall } from './simulation/downhill-traffic';
import { GRAVITY } from './simulation/vertical-motion';

/** One race-clock sample drives the throw, the scraping sound and the sparks. */
export function fallMotion(fall: RiderFall, elapsed: number, part: 'board' | 'rider', reduced: boolean) {
  const time = Math.max(0, elapsed - fall.startedAt);
  const { severity } = fall;
  const board = part === 'board', rail = fall.cause === 'rail';
  const flight = board ? .76 + .42 * severity : 1 + .6 * severity;
  const slide = board ? .78 + .18 * severity : .36 + .2 * severity;
  const t = Math.min(1, time / flight);
  const landed = Math.max(0, time - flight);
  const remaining = Math.max(0, 1 - landed / slide);
  const skid = 1 - remaining ** 2;
  const bounce = Math.min(1, landed / (board ? .25 : .2));
  const arc = GRAVITY * .5 * flight ** 2 * t * (1 - t);
  const rebound = reduced ? 0 : (board ? .25 + .42 * severity : .14 + .42 * severity) * bounce * (1 - bounce);
  // A brief touch before the rebound, then sustained contact until the slide stops.
  const friction = t < 1 ? 0 : Math.max(0, 1 - rebound / .035) * remaining * (.45 + .55 * severity);
  const launch = (rail ? 1.5 : 2.2) + severity * (8 + 3 * severity);
  const reach = board
    ? (launch + .45) * (t + .5 * slide / flight * skid)
    : launch * t + (.4 + 2.6 * severity) * skid;
  const side = fall.side * (board
    ? (rail ? .85 + severity : -.65 - .5 * severity) * (t + .16 * skid)
    : (rail ? 1.9 + 2.3 * severity : 1 + severity) * t + .42 * skid);
  return { t, landed, skid, reach, side, arc, height: arc + rebound, friction };
}
