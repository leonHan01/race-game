import type { VehicleDefinition } from '../content/vehicles';
import type { StageDefinition } from '../content/stages';
import type { Controls } from './race';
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

export function lampState(mode: LightMode, night: boolean, rain: boolean, speed: number, brake: boolean, handbrake: boolean, throttle: boolean) {
  const reverse = speed < -.5;
  return {
    beam: mode === 'on' || (mode === 'auto' && (night || rain)),
    stop: handbrake || (reverse ? throttle : brake),
    reverse,
  };
}

// Origin is on the road between the wheels. The lowest corner of the
// rotated chassis stays on the ground throughout the tip and recovery.
export function rollLift(vehicle: VehicleDefinition, angle: number) {
  const body = vehicleBody(vehicle);
  return Math.abs(Math.sin(angle)) * body.halfWidth + Math.max(0, -Math.cos(angle)) * body.height;
}

export class DrivingFeedback {
  front = 0;
  rear = 0;
  cruising = false;
  cruiseBlocked = false;
  flame = 0;
  pops = 0;
  private shiftLock = 0;
  roll = 0;
  private rollAge = 0;
  private direction = 0;
  private tipTime = 0;
  private cooldown = 0;

  get overturned() { return this.direction !== 0; }

  reset() {
    this.front = this.rear = this.flame = this.shiftLock = 0;
    this.roll = this.rollAge = this.direction = this.cooldown = 0;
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
  impact(vehicle: VehicleDefinition, impulse: number, lateral: number) {
    if (impulse > 1 && this.cruising) { this.cruising = false; this.cruiseBlocked = true; }
    if (vehicle.mode !== 'car' || this.overturned || this.cooldown > 0 || Math.abs(lateral) < .58) return;
    const { halfWidth, height } = vehicleBody(vehicle);
    const sideSpeed = impulse * Math.abs(lateral);
    const threshold = 14 + 11 * halfWidth / height;
    if (sideSpeed < threshold) return;
    this.direction = Math.sign(lateral);
    this.tipTime = Math.max(.42, .85 * threshold / sideSpeed);
    this.rollAge = 0;
    this.flame = 0;
  }

  tick(dt: number) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.shiftLock = Math.max(0, this.shiftLock - dt);
    this.flame = Math.max(0, this.flame - dt * 7);
    if (!this.overturned) return;
    this.rollAge += dt;
    const t = clamp01(this.rollAge / this.tipTime);
    const recovery = clamp01((this.rollAge - this.tipTime - 2.5) / .65);
    this.roll = this.direction * Math.PI * (t * (2 - t) - recovery * recovery * (3 - 2 * recovery));
    if (recovery === 1) { this.direction = this.roll = 0; this.cooldown = 1; }
  }

  downshift(gear: number, next: number, speed: number, revs: number, electric: boolean) {
    // The automatic gearbox reports revs in the new gear after the shift.
    if (electric || next < 1 || next >= gear || speed < 20 || revs < .6 || this.shiftLock || this.overturned) return;
    this.flame = .55 + .45 * revs;
    this.shiftLock = .26;
    this.pops++;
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
