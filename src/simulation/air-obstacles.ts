import { flightGates, FLIGHT_CLEARANCE, FLIGHT_MIN_ALTITUDE, type FlightGate } from './flight';
import type { Track, TrackPoint } from './track';

/** Shared by collision checks and the renderer; motion only depends on race time. */
export function movingFlightGate(track: Track, index: number, time: number): FlightGate {
  const gate = flightGates(track)[index];
  const space = track.definition.flight!;
  const travel = Math.max(0, space.radius - FLIGHT_CLEARANCE - 2) * Math.SQRT1_2;
  // Keep the complete opening and its outer marker inside the low-altitude airspace.
  const amplitude = Math.max(0, Math.min(12, travel, gate.y - space.floor - space.radius - FLIGHT_MIN_ALTITUDE - 4,
    space.ceiling - gate.y - space.radius - 4));
  const lateral = Math.sin(time * 0.65 + index * 1.7) * Math.min(11, travel);
  return { ...gate, x: gate.x + gate.rx * lateral, z: gate.z + gate.rz * lateral,
    y: gate.y + Math.sin(time * 0.5 + index * 1.3) * amplitude };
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
  const coordinates = (p: TrackPoint) => [(p.x - obstacle.x) * obstacle.rx + (p.z - obstacle.z) * obstacle.rz,
    p.y - obstacle.y, (p.x - obstacle.x) * obstacle.tx + (p.z - obstacle.z) * obstacle.tz];
  const a = coordinates(before); const b = coordinates(after); const half = [15.2, 14.2, 7.2];
  let first = 0; let last = 1;
  for (let axis = 0; axis < 3; axis++) {
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 1e-9) { if (Math.abs(a[axis]) > half[axis]) return false; continue; }
    const t1 = (-half[axis] - a[axis]) / delta; const t2 = (half[axis] - a[axis]) / delta;
    first = Math.max(first, Math.min(t1, t2)); last = Math.min(last, Math.max(t1, t2));
    if (first > last) return false;
  }
  return true;
}
