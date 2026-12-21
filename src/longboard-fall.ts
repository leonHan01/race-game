import type { RiderFall } from './simulation/downhill-traffic';
import { railForce, type RailBrush } from './simulation/longboard-motion';
import { clamp, type Track, type TrackPoint } from './simulation/track';
import { GRAVITY } from './simulation/vertical-motion';

export const riderFlightTime = (fall: RiderFall) => 1 + .6 * fall.severity;

/** Constrain the rider, loose deck and impact effects to the same bend. */
export function fallGround(track: Track, point: TrackPoint, inset: number) {
  const road = track.project(point.x, point.z);
  const edge = track.boundaryEdge - inset;
  const excess = road.lane - clamp(road.lane, -edge, edge);
  point.x -= road.rx * excess;
  point.z -= road.rz * excess;
  point.y = track.surfaceHeight(point.x, point.z, excess ? undefined : road) + .045;
  return road;
}

/** Recoil away from the rail. Normal speed sets the kick, not speed along it. */
export function railShake(brush: RailBrush, elapsed: number, amplitude = 1) {
  const age = elapsed - brush.start;
  const force = railForce(brush);
  const duration = .22 + .38 * force;
  if (age < 0 || age >= duration) return;
  const gain = amplitude * force * (1 - age / duration) ** 2;
  const side = Math.sign(brush.impulse);
  return {
    x: side * gain * (.19 * Math.cos(46 * age) + .05 * Math.sin(89 * age)),
    y: gain * (.12 * Math.sin(62 * age - .8) - .045 * Math.cos(97 * age)),
    roll: -side * gain * (.2 * Math.cos(34 * age) + .04 * Math.sin(71 * age)),
    fov: gain * (6 + 4 * Math.cos(39 * age)),
  };
}

/** Two short, damped camera impulses. Use race time so pausing freezes the frame. */
export function impactShake(fall: RiderFall, elapsed: number) {
  const time = elapsed - fall.startedAt;
  const landing = time - riderFlightTime(fall);
  const age = landing >= 0 ? landing : time;
  const duration = landing >= 0 ? .46 : .78;
  if (age < 0 || age >= duration) return;
  const gain = (.58 + .42 * fall.severity) * (landing >= 0 ? .68 : 1) * (1 - age / duration) ** 2;
  return {
    lateral: fall.side * gain * (.72 * Math.cos(40 * age) + .21 * Math.sin(73 * age)),
    lift: gain * (.51 * Math.sin(52 * age - 1) - .19 * Math.cos(81 * age)),
    roll: fall.side * gain * (.18 * Math.cos(31 * age) + .055 * Math.sin(59 * age)),
    fov: gain * (8 + 6 * Math.cos(36 * age)),
  };
}

/** One race-clock sample drives the throw, the scraping sound and the sparks. */
export function fallMotion(fall: RiderFall, elapsed: number, part: 'board' | 'rider', reduced: boolean) {
  const time = Math.max(0, elapsed - fall.startedAt);
  const { severity } = fall;
  const board = part === 'board';
  const flight = board ? .76 + .42 * severity : riderFlightTime(fall);
  const slide = board ? .78 + .18 * severity : .36 + .2 * severity;
  const t = Math.min(1, time / flight);
  const landed = Math.max(0, time - flight);
  const remaining = Math.max(0, 1 - landed / slide);
  const skid = 1 - remaining ** 2;
  const bounce = Math.min(1, landed / (board ? .25 : .2));
  const lift = !board && !reduced ? 1.18 + .12 * severity : 1;
  const arc = lift * GRAVITY * .5 * flight ** 2 * t * (1 - t);
  const rebound = reduced ? 0 : (board ? .25 + .42 * severity : .14 + .42 * severity) * bounce * (1 - bounce);
  // A brief touch before the rebound, then sustained contact until the slide stops.
  const friction = t < 1 ? 0 : Math.max(0, 1 - rebound / .035) * remaining * (.45 + .55 * severity);
  const launch = 2.2 + severity * (8 + 3 * severity);
  const reach = board
    ? (launch + .45) * (t + .5 * slide / flight * skid)
    : launch * t + (.4 + 2.6 * severity) * skid;
  const side = fall.side * (board
    ? (-.65 - .5 * severity) * (t + .16 * skid)
    : (1 + severity) * t + .42 * skid);
  return { t, landed, skid, reach, side, arc, height: arc + rebound, friction };
}
