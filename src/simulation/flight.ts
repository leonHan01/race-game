import { clamp, type Track, type TrackFrame, type TrackPoint } from './track';
import { NITRO_SPEED_BONUS_KMH } from './nitro';
import { airframeContacts, getAirframe, type AirframeContactSource } from '../content/airframes';

export const FLIGHT_SPEED_MULTIPLIER = 4; // +300% over the original flight speed limits.
export const FLIGHT_NITRO_SPEED_BONUS_KMH = NITRO_SPEED_BONUS_KMH * FLIGHT_SPEED_MULTIPLIER;
export const FLIGHT_CLIMB_SPEED = 22;
export const FLIGHT_RECHARGE = 12;
export const FLIGHT_CLEARANCE = 3.2;
export const FLIGHT_MIN_ALTITUDE = 8; // Safe clearance for gate openings, not an invisible ground barrier.
export const FLIGHT_MISSED_GATE_PENALTY = 5;
export const FLIGHT_ROLL_DURATION = 0.9;
const FLIGHT_MAX_BANK = 0.7; // About 40 degrees, shared by rendering and wingtip contact.
export const flightBank = (steering: number) => -clamp(steering, -1, 1) * FLIGHT_MAX_BANK;
/** Keep useful steering authority at the four-times-higher flight speed limits. */
export const flightTurnRate = (speed: number, handling: number) => 1.65 * handling / (1 + Math.max(0, speed) * 0.006);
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

const defaultContacts = airframeContacts(getAirframe('falcon'));
export function flightGroundClearance(pitch: number, bank = 0, contacts = defaultContacts) {
  // Water sits 8 cm above the terrain; the render root is offset by 6.5 cm.
  const sinBank = Math.sin(bank), cosBank = Math.cos(bank), sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
  let lowest = Infinity;
  for (const [x, y, z] of contacts) lowest = Math.min(lowest, (x * sinBank + y * cosBank) * cosPitch - z * sinPitch);
  return 0.015 - lowest;
}

/** Release lift to settle at the current height; ground contact ends the flight. */
export class FlightMotion {
  constructor(private readonly contacts: AirframeContactSource = defaultContacts) {}
  verticalSpeed = 0;
  pitch = 0;
  // Keep whole turns: wrapping to zero would make interpolation spin backwards.
  roll = 0;
  private rollTime = FLIGHT_ROLL_DURATION;
  private rollStart = 0;
  private rollDirection = -1;
  get rolling() { return this.rollTime < FLIGHT_ROLL_DURATION; }
  requestRoll(steering = 0) {
    if (this.rolling) return false;
    this.rollStart = this.roll; this.rollTime = 0; this.rollDirection = steering < 0 ? 1 : -1;
    return true;
  }
  stopRoll() { this.rollTime = FLIGHT_ROLL_DURATION; }
  reset() { this.verticalSpeed = 0; this.pitch = 0; this.roll = 0; this.rollStart = 0; this.stopRoll(); }
  private rollAt(time: number) {
    const t = clamp(time / FLIGHT_ROLL_DURATION, 0, 1);
    return this.rollStart + this.rollDirection * Math.PI * 2 * t * t * (3 - 2 * t);
  }
  private advanceRoll(dt: number) {
    if (!this.rolling) return;
    this.rollTime = Math.min(FLIGHT_ROLL_DURATION, this.rollTime + dt);
    if (FLIGHT_ROLL_DURATION - this.rollTime < 1e-9) this.rollTime = FLIGHT_ROLL_DURATION;
    this.roll = this.rollAt(this.rollTime);
  }
  update(dt: number, position: TrackPoint, speed: number, lift: number, floor: number, ceiling: number, bank = 0): number | null {
    if (dt <= 0) return null;
    const contacts = typeof this.contacts === 'function' ? this.contacts(speed, -bank / FLIGHT_MAX_BANK) : this.contacts;
    const startHeight = position.y;
    const startRoll = this.roll; const startPitch = this.pitch; const startRollTime = this.rollTime;
    const target = clamp(lift, -1, 1) * FLIGHT_CLIMB_SPEED;
    this.verticalSpeed += (target - this.verticalSpeed) * (1 - Math.exp(-dt * 4));
    if (Math.abs(this.verticalSpeed) < 0.001 && target === 0) this.verticalSpeed = 0;
    const wanted = position.y + this.verticalSpeed * dt;
    const pitch = clamp(Math.atan2(this.verticalSpeed, Math.max(22, speed)), -0.48, 0.48);
    this.pitch += (pitch - this.pitch) * (1 - Math.exp(-dt * 6));
    this.advanceRoll(dt);
    if (this.roll !== startRoll) {
      // Sweep the rotating airframe so a wing cannot cross the surface between ticks.
      const endPitch = this.pitch;
      const groundAt = (t: number) => floor + flightGroundClearance(startPitch + (endPitch - startPitch) * t,
        bank + this.rollAt(startRollTime + dt * t), contacts);
      const touches = (t: number) => startHeight + (wanted - startHeight) * t <= groundAt(t);
      const maximumTurn = dt * 3 * Math.PI / FLIGHT_ROLL_DURATION;
      const steps = Math.max(1, Math.ceil(maximumTurn / (Math.PI / 36)));
      for (let step = 0; step <= steps; step++) {
        let fraction = step / steps;
        if (!touches(fraction)) continue;
        let before = Math.max(0, (step - 1) / steps);
        for (let i = 0; i < 12 && fraction > before; i++) {
          const middle = (before + fraction) / 2;
          if (touches(middle)) fraction = middle; else before = middle;
        }
        position.y = groundAt(fraction);
        this.roll = this.rollAt(startRollTime + dt * fraction);
        this.pitch = startPitch + (endPitch - startPitch) * fraction;
        this.verticalSpeed = 0; this.stopRoll();
        return fraction;
      }
      position.y = Math.min(wanted, ceiling);
      if (position.y !== wanted) this.verticalSpeed = 0;
      return null;
    }
    const ground = floor + flightGroundClearance(this.pitch, bank + this.roll, contacts);
    const hit = startHeight <= ground || wanted <= ground;
    const fraction = hit ? startHeight <= ground ? 0 : clamp((startHeight - ground) / (startHeight - wanted), 0, 1) : null;
    position.y = hit ? ground : Math.min(wanted, ceiling);
    if (position.y !== wanted || hit) this.verticalSpeed = 0;
    return fraction;
  }
}
