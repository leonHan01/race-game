import { clamp, type Track, type TrackFrame, type TrackPoint } from './track';
import { NITRO_SPEED_BONUS_KMH } from './nitro';

export const FLIGHT_SPEED_MULTIPLIER = 4; // +300% over the original flight speed limits.
export const FLIGHT_NITRO_SPEED_BONUS_KMH = NITRO_SPEED_BONUS_KMH * FLIGHT_SPEED_MULTIPLIER;
export const FLIGHT_CLIMB_SPEED = 22;
export const FLIGHT_RECHARGE = 12;
export const FLIGHT_CLEARANCE = 3.2;
export const FLIGHT_MIN_ALTITUDE = 8;
export const FLIGHT_MISSED_GATE_PENALTY = 5;
export interface FlightGate extends TrackFrame { distance: number }
const gateCache = new WeakMap<Track, readonly FlightGate[]>();

export function flightGates(track: Track): readonly FlightGate[] {
  let gates = gateCache.get(track);
  if (!gates) {
    gates = Array.from({ length: track.definition.flight?.gates ?? 0 }, (_, i) => {
      const distance = track.length * (i + 1) / track.definition.flight!.gates;
      return { ...track.sample(distance), distance };
    });
    gateCache.set(track, gates);
  }
  return gates;
}

/** Swept forward crossing through the circular opening; altitude is part of the checkpoint. */
export function flightGateCrossing(before: TrackPoint, after: TrackPoint, gate: FlightGate, radius: number): number | null {
  const from = (before.x - gate.x) * gate.tx + (before.z - gate.z) * gate.tz;
  const to = (after.x - gate.x) * gate.tx + (after.z - gate.z) * gate.tz;
  if (from >= 0 || to < 0) return null;
  const fraction = -from / (to - from);
  const x = before.x + (after.x - before.x) * fraction;
  const z = before.z + (after.z - before.z) * fraction;
  const y = before.y + (after.y - before.y) * fraction;
  const lateral = (x - gate.x) * gate.rx + (z - gate.z) * gate.rz;
  return Math.hypot(lateral, y - gate.y) <= radius ? fraction : null;
}

/** Hover propulsion: release lift to settle at the current height, never auto-follow the route. */
export class FlightMotion {
  verticalSpeed = 0;
  pitch = 0;
  reset() { this.verticalSpeed = 0; this.pitch = 0; }
  update(dt: number, position: TrackPoint, speed: number, lift: number, floor: number, ceiling: number) {
    const target = clamp(lift, -1, 1) * FLIGHT_CLIMB_SPEED;
    this.verticalSpeed += (target - this.verticalSpeed) * (1 - Math.exp(-dt * 4));
    if (Math.abs(this.verticalSpeed) < 0.001 && target === 0) this.verticalSpeed = 0;
    const wanted = position.y + this.verticalSpeed * dt;
    position.y = clamp(wanted, floor + FLIGHT_MIN_ALTITUDE, ceiling);
    const hitFloor = wanted < floor + FLIGHT_MIN_ALTITUDE;
    if (position.y !== wanted) this.verticalSpeed = 0;
    const pitch = clamp(Math.atan2(this.verticalSpeed, Math.max(22, speed)), -0.48, 0.48);
    this.pitch += (pitch - this.pitch) * (1 - Math.exp(-dt * 6));
    return hitFloor;
  }
}
