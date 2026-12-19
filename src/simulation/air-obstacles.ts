import { flightGates, FLIGHT_CLEARANCE, FLIGHT_MIN_ALTITUDE, type FlightGate } from './flight';
import type { Track, TrackPoint } from './track';

/** Shared by collision checks and the renderer; motion only depends on race time. */
export function movingFlightGate(track: Track, index: number, time: number): FlightGate {
  const gate = { ...flightGates(track)[index] };
  writeGatePosition(track, index, time, gate);
  return gate;
}

export function writeGatePosition(track: Track, index: number, time: number, out: TrackPoint) {
  const gate = flightGates(track)[index];
  const space = track.definition.flight!;
  const travel = Math.max(0, space.radius - FLIGHT_CLEARANCE - 2) * Math.SQRT1_2;
  // Keep the complete opening and its outer marker inside the low-altitude airspace.
  const amplitude = Math.max(0, Math.min(12, travel, gate.y - space.floor - space.radius - FLIGHT_MIN_ALTITUDE - 4,
    space.ceiling - gate.y - space.radius - 4));
  const lateral = Math.sin(time * 0.65 + index * 1.7) * Math.min(11, travel);
  out.x = gate.x + gate.rx * lateral;
  out.z = gate.z + gate.rz * lateral;
  out.y = gate.y + Math.sin(time * 0.5 + index * 1.3) * amplitude;
  return out;
}

const cache = new WeakMap<Track, readonly FlightGate[]>();
export function airObstacles(track: Track): readonly FlightGate[] {
  let obstacles = cache.get(track);
  if (!obstacles) {
    const count = track.definition.flight?.gates ?? 0;
    obstacles = Array.from({ length: Math.max(0, count - 1) }, (_, i) => {
      const distance = track.length * (i + 1.5) / count;
      return { ...track.sample(distance), distance };
    });
    cache.set(track, obstacles);
  }
  return obstacles;
}

/** Swept oriented box, expanded for the entire car and its wings; fast boosts cannot tunnel. */
export function hitsAirObstacle(before: TrackPoint, after: TrackPoint, obstacle: FlightGate) {
  const ax = before.x - obstacle.x, az = before.z - obstacle.z;
  const bx = after.x - obstacle.x, bz = after.z - obstacle.z;
  // The horizontal half-diagonal is under 17 m at every heading. Reject
  // only when the entire swept segment lies beyond the same face.
  if ((ax > 17 && bx > 17) || (ax < -17 && bx < -17) ||
      (az > 17 && bz > 17) || (az < -17 && bz < -17)) return false;
  let first = 0; let last = 1;
  for (let axis = 0; axis < 3; axis++) {
    let a: number, b: number, half: number;
    if (axis === 0) {
      a = ax * obstacle.rx + az * obstacle.rz;
      b = bx * obstacle.rx + bz * obstacle.rz;
      half = 15.2;
    } else if (axis === 1) {
      a = before.y - obstacle.y; b = after.y - obstacle.y; half = 14.2;
    } else {
      a = ax * obstacle.tx + az * obstacle.tz;
      b = bx * obstacle.tx + bz * obstacle.tz;
      half = 7.2;
    }
    const delta = b - a;
    if (Math.abs(delta) < 1e-9) { if (Math.abs(a) > half) return false; continue; }
    const t1 = (-half - a) / delta; const t2 = (half - a) / delta;
    first = Math.max(first, Math.min(t1, t2)); last = Math.min(last, Math.max(t1, t2));
    if (first > last) return false;
  }
  return true;
}
