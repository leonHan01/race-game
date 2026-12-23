import type { VehicleDefinition } from '../content/vehicles';
import type { StageDefinition } from '../content/stages';
import { difficultyProfile } from '../content/difficulties';
import type { Controls, Race } from './race';
import { vehicleBody } from './vehicle-collision';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const CRUISE_KMH = 38;
export type LightMode = 'auto' | 'on' | 'off';
export const lightLabels = { auto: '自动', on: '开启', off: '关闭' };

// Velocity's physics.js models speed-dependent water grip. Keep the native
// dry handling and scale each surface separately in Dustline's arcade model.
export function rainGrip(stage: StageDefinition, rain: boolean, speed: number) {
  if (!rain || stage.venue || (stage.flight && !stage.freeRoam)) return 1;
  const loss = stage.surfaceCode === 'SNOW' ? .08 : stage.surfaceCode === 'ASPHALT' ? .21 : .14;
  return 1 - loss * (1 + .45 * clamp01(Math.abs(speed) / 70));
}

// Shared by the driving step and the read-only corner preview.
export function steeringRate(speed: number, steering: number, wet: number) {
  return Math.sqrt(wet) * Math.sign(speed) * Math.min(Math.abs(speed) / 8, 1) * .95 * steering / (1 + Math.abs(speed) * .026);
}

export function travelGrip(race: Race, wet: number) {
  const contact = race.ride && Math.abs(race.speed) > 8 ? race.ride.grip : 1;
  const response = race.handbrake ? 1.6 : difficultyProfile(race.difficulty).grip - race.driftIntensity * 1.8;
  return wet * contact * response * race.vehicle.grip * race.track.definition.grip;
}

export function lampState(mode: LightMode, night: boolean, rain: boolean, speed: number, brake: boolean, handbrake: boolean, throttle: boolean) {
  const reverse = speed < -.5;
  return {
    beam: mode === 'on' || (mode === 'auto' && (night || rain)),
    stop: handbrake || (reverse ? throttle : brake),
    reverse,
  };
}

// Minimum lift to keep the lowest corner of the rotated chassis on the road.
export function rollLift(vehicle: VehicleDefinition, angle: number) {
  const body = vehicleBody(vehicle);
  return Math.abs(Math.sin(angle)) * body.halfWidth + Math.max(0, -Math.cos(angle)) * body.height;
}

// Side, roof, opposite side, tyres. Each new contact launches a smaller
// parabolic hop. The unwrapped angle keeps it in sync at any playback rate.
export function rollBounce(angle: number) {
  const quarters = Math.abs(angle) / (Math.PI / 2);
  const contacts = Math.floor(quarters);
  if (!contacts) return 0;
  const phase = quarters - contacts;
  const peak = .09 * .84 ** (contacts - 1);
  return peak * 4 * phase * (1 - phase);
}

export const MAX_ROLLOVER_TURNS = 6;
const BLINK_PERIOD = .34;
const HIDDEN_TIME = .14;
// Three disappearances while the upright car is already driveable.
const BLINK_DURATION = 2 * BLINK_PERIOD + HIDDEN_TIME;

export class DrivingFeedback {
  front = 0;
  rear = 0;
  cruising = false;
  cruiseBlocked = false;
  engineLoad = 0;
  shiftCut = 0;
  flame = 0;
  pops = 0;
  popStrength = 0;
  private popLock = 0;
  private poweredTime = 0;
  private followUp = 0;
  roll = 0;
  private respawnRemaining = 0;
  private rollTarget = 0;
  private rollDuration = 0;
  private rollAge = 0;
  private cooldown = 0;

  get overturned() { return this.rollTarget !== 0; }

  // Decay the actual velocity left by the last contact. The remaining time
  // ratio tapers it to zero at touchdown without cancelling later impulses.
  slideSpeed(speed: number, dt: number) {
    const remaining = this.rollDuration - this.rollAge;
    return speed * Math.exp(-.45 * dt) * remaining / (remaining + dt);
  }

  get respawnHidden() {
    const elapsed = BLINK_DURATION - this.respawnRemaining;
    return this.respawnRemaining > 0 && elapsed >= 0 && elapsed % BLINK_PERIOD < HIDDEN_TIME;
  }

  blinkAfterRescue() {
    this.respawnRemaining = BLINK_DURATION;
    this.cooldown = 2;
  }

  reset() {
    this.front = this.rear = this.flame = this.popLock = 0;
    this.popStrength = this.poweredTime = this.followUp = 0;
    this.engineLoad = this.shiftCut = 0;
    this.roll = this.rollTarget = this.rollAge = this.rollDuration = 0;
    this.respawnRemaining = this.cooldown = 0;
    this.cruising = this.cruiseBlocked = false;
  }

  cruise(input: Controls, speed: number, inCity: boolean) {
    if (!input.cruise || !inCity) this.cruiseBlocked = false;
    else if (input.brake || input.drift || speed < -.5 || this.overturned) this.cruiseBlocked = true;
    this.cruising = !!input.cruise && inCity && !this.cruiseBlocked && !input.throttle && !input.nitro;
    // A soft speed governor leaves the brake and steering entirely to the driver.
    return Math.max(-3.5, Math.min(2.65, (CRUISE_KMH / 3.6 - speed) * 1.6));
  }

  // Project the normal impulse onto the vehicle's own lateral axis. A
  // head-on stop, a glancing scrape and a slow parking bump cannot tip it.
  impact(vehicle: VehicleDefinition, impulse: number, lateral: number, approachSpeed = 0) {
    if (impulse > 1 && this.cruising) { this.cruising = false; this.cruiseBlocked = true; }
    if (vehicle.mode !== 'car' || Math.abs(lateral) < .82) return;
    const { halfWidth, height } = vehicleBody(vehicle);
    const sideSpeed = impulse * Math.abs(lateral);
    const threshold = 25 + 18 * halfWidth / height;
    if (sideSpeed < threshold) return;
    this.startRoll(lateral, approachSpeed);
  }

  // Leaving a free course needs the same motion even without a collision.
  startRoll(lateral: number, approachSpeed: number) {
    if (this.overturned || this.cooldown > 0) return false;
    const kmh = Math.abs(approachSpeed) * 3.6;
    const turns = Math.min(MAX_ROLLOVER_TURNS, 1 + Math.floor(Math.max(0, kmh - 100) / 50));
    this.rollTarget = (lateral < 0 ? -1 : 1) * turns * 2 * Math.PI;
    this.rollDuration = .42 + .5 * turns;
    this.rollAge = 0;
    this.flame = this.poweredTime = this.followUp = 0;
    this.engineLoad = this.shiftCut = 0;
    return true;
  }

  /** True once, on the tick that needs a new road pose before reading input. */
  tick(dt: number) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.popLock = Math.max(0, this.popLock - dt);
    this.shiftCut = Math.max(0, this.shiftCut - dt * 8);
    // Even a quiet pop must outlast the presentation loop's 100 ms frame cap.
    this.flame = Math.max(0, this.flame - dt * 7 * this.popStrength);
    this.respawnRemaining = Math.max(0, this.respawnRemaining - dt);
    if (!this.overturned) return false;
    this.rollAge += dt;
    if (this.rollAge >= this.rollDuration) {
      this.rollTarget = this.roll = 0;
      return true;
    }
    const t = this.rollAge / this.rollDuration;
    // Start at peak angular speed and slow continuously to rest at touchdown.
    this.roll = this.rollTarget * t * (1.6 - .2 * t - .4 * t * t);
    return false;
  }

  private pop(strength: number) {
    // The audio frame can arrive several physics ticks into the flame decay.
    this.flame = this.popStrength = strength;
    this.popLock = .26;
    this.pops++;
  }

  downshift(gear: number, next: number, speed: number, revs: number, electric: boolean) {
    // The automatic gearbox reports revs in the new gear after the shift.
    if (electric || next < 1 || next >= gear || speed < 20 || revs < .6 || this.popLock || this.overturned) return;
    this.pop(.55 + .45 * revs);
  }

  updateExhaust(race: Race, dt: number, previousGear: number, powered: boolean) {
    if (race.vehicle.electric || race.airborne || race.boosting || this.overturned || this.cruising || race.speed < 10) {
      this.poweredTime = this.followUp = 0;
      return;
    }
    const gear = race.gear;
    const lifted = !powered && this.poweredTime >= .16;
    this.poweredTime = powered ? this.poweredTime + dt : 0;
    if (powered || gear !== previousGear) this.followUp = 0;
    if (gear < previousGear) {
      this.downshift(previousGear, gear, race.speed, race.engineRevs, false);
    } else if (powered && gear > previousGear && previousGear > 0 && !this.popLock) {
      this.pop(.52 + .16 * clamp01(race.speed / 60));
    } else if (lifted && !this.popLock && race.speed >= 15 && race.engineRevs >= .62) {
      this.pop(.4 + .5 * race.engineRevs);
      if (race.engineRevs >= .88) this.followUp = .14;
    } else if (this.followUp > 0) {
      // A single softer crackle belongs to the same lift, inside the lockout.
      this.followUp = Math.max(0, this.followUp - dt);
      if (!this.followUp) this.pop(.44);
    }
  }

  // Estimated friction-circle use, not a wheel force sensor. Braking shifts
  // load forward. Drive torque is shared according to the selected drivetrain.
  sampleGrip(dt: number, vehicle: VehicleDefinition, acceleration: number, lateral: number,
    traction: number, brake: boolean, slide: number, grounded: boolean, loads?: readonly number[]) {
    if (!grounded || this.overturned) { this.front = this.rear = 0; return; }
    const transfer = Math.max(-.18, Math.min(.18, -acceleration * .012));
    const share = brake ? .68 : vehicle.drive === 'FWD' ? 1 : vehicle.drive === 'RWD' ? 0 : .46;
    const frontLoad = loads ? (loads[0] + loads[loads.length === 2 ? 0 : 1]) / 2 : 1;
    const rearLoad = loads ? (loads[loads.length - 1] + loads[loads.length === 2 ? 1 : 2]) / 2 : 1;
    const longitudinal = Math.abs(acceleration) / Math.max(1, brake ? vehicle.braking : vehicle.acceleration);
    const corner = Math.abs(lateral) / (10.5 * vehicle.grip);
    const front = Math.hypot(longitudinal * share, corner * .53) / Math.max(.12, traction * (.53 + transfer) * frontLoad);
    const rear = Math.hypot(longitudinal * (1 - share), corner * .47) / Math.max(.12, traction * (.47 - transfer) * rearLoad);
    const weight = 1 - Math.exp(-dt * 14);
    this.front += (clamp01(front) - this.front) * weight;
    this.rear += (clamp01(Math.max(slide, rear)) - this.rear) * weight;
  }
}
