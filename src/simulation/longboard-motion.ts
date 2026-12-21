import { PUSH_SPEED_LIMIT } from './longboard';
import { motionCurve } from '../content/longboard-curves';
import { clamp } from './track';

export type LongboardStance = 'regular' | 'switch';
export const finishTricks = ['victory', 'carve', 'switch', 'slide'] as const;
export type FinishTrick = typeof finishTricks[number];

export function pickFinishTrick(previous?: FinishTrick, random = Math.random): FinishTrick {
  const choices = finishTricks.filter(trick => trick !== previous);
  return choices[Math.floor(random() * choices.length)];
}

export const HAND_BRAKE_SPEED_KMH = 100;
type BrakeKind = 'hand' | 'cross' | 'standingCross';
export const pickBrake = (): BrakeKind => Math.random() < .5 ? 'hand' : 'cross';
export type SlideStyle = 'none' | 'low' | 'standup';
export interface RailBalance { railSway: number; railBrace: number }
export interface LongboardPose extends RailBalance {
  stanceYaw: number; switchWeight: number; slide: number;
  // Legacy ghost key for the low slide. The signed carve controls glove contact.
  handsDown: number;
  switchCompression: number; switchLead: number; supportSide: number;
  carve: number;
  tuck: number; dive: number; footbrake: number; push: number; pushPhase: number;
}
export const longboardPoseKeys = ['stanceYaw', 'switchWeight', 'switchCompression', 'switchLead', 'supportSide', 'carve', 'slide', 'handsDown', 'tuck', 'dive', 'footbrake', 'push', 'pushPhase', 'railSway', 'railBrace'] as const;
export const idleLongboardPose = (): LongboardPose => ({ stanceYaw: 0, switchWeight: 0, switchCompression: 0, switchLead: 0, supportSide: -1, carve: 0, slide: 0, handsDown: 0, tuck: 0, dive: 0, footbrake: 0, push: 0, pushPhase: 0, railSway: 0, railBrace: 0 });
/** A visual weight shift only: ordinary cornering never engages the brake. */
export const longboardCarve = (speed: number, steering: number) => clamp(steering, -1, 1) * smooth((speed - 4) / 14);
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** Shared by a manual pivot and the post-finish 180. */
export function sampleSwitch(pose: LongboardPose, progress: number, start: number, target: number, direction: number) {
  pose.stanceYaw = start + (target - start) * smooth((progress - .12) / .78);
  pose.switchWeight = Math.sin(progress * Math.PI);
  pose.switchCompression = motionCurve('compress', progress);
  pose.switchLead = direction * motionCurve('shoulders', progress);
}

/** Lateral wheel speed drives both pavement noise and white smoke. */
export function crossSlideStrength(speed: number, driftAngle: number) {
  return smooth((Math.abs(speed * Math.sin(driftAngle)) - .8) / (12 - .8));
}

export interface RailBrush { start: number; lastContact: number; impulse: number; impactSpeed: number }
export const railForce = (brush: RailBrush) => brush.impactSpeed / (brush.impactSpeed + 22);
export const RAIL_RECOVERY = .68;

/** Signed in travel space. The arms trail the first weight shift and stay
 * open through a smaller counter-motion before settling back into the pose. */
export function sampleRailBalance(pose: RailBalance, brush: RailBrush | undefined, time: number) {
  if (!brush || time <= brush.start || time >= brush.start + RAIL_RECOVERY) {
    pose.railSway = pose.railBrace = 0;
    return;
  }
  const t = time - brush.start;
  const load = smooth(t / .105) * (1 - smooth((t - .105) / .205));
  const settle = smooth((t - .23) / .16) * (1 - smooth((t - .39) / .27));
  pose.railSway = brush.impulse * (load - .28 * settle);
  pose.railBrace = brush.impulse * smooth((t - .035) / .165) * (1 - smooth((t - .2) / (RAIL_RECOVERY - .2)));
}

/** Fixed-step stance and slide choreography. The renderer only reads its pose. */
export class LongboardMotion {
  readonly pose = idleLongboardPose();
  stance: LongboardStance = 'regular';
  style: SlideStyle = 'none';
  direction = 1;
  angle = 0;
  heldTime = 0;
  private choosingEdge = false;
  private brakeKind?: BrakeKind;

  private switchTime = 0;
  private switchStart = 0;
  private switchTarget = 0;
  private switchCrouch = 0;
  private baseYaw = 0;
  private pendingSwitch = false;
  private switchDirection = 1;

  constructor(public chooseBrake?: () => BrakeKind) {}

  get switching() { return this.pendingSwitch || this.switchTime > 0; }
  get crossBraking() { return this.style !== 'none' && (this.brakeKind === 'cross' || this.brakeKind === 'standingCross'); }
  // X is a lighter speed check, even though both it and low-speed Space use the standing pose.
  get speedChecking() { return this.style === 'standup' && !this.brakeKind; }
  get heelside() { return this.direction * (this.stance === 'regular' ? 1 : -1) > 0; }
  get brakingStrength() { return this.switching ? 0.55 : this.speedChecking ? 0.48 + this.pose.slide * 0.2 : 0.75 + this.pose.slide * 0.4; }
  get label() {
    if (this.switching) return this.stance === 'regular' ? '180° → SWITCH' : '180° → REGULAR';
    if (this.style === 'none') return this.pose.slide > 0.08 ? '收板回正' : '';
    if (this.brakeKind === 'hand' && this.pose.carve * this.direction > .72) return this.direction > 0 ? '手刹 · 右手' : '手刹 · 左手';
    const action = this.brakeKind === 'standingCross' ? '站立横刹' : this.speedChecking ? '站立刹滑' : this.brakeKind === 'cross' ? '横刹' : '低位刹滑';
    return `${this.heelside ? '脚跟侧' : '脚尖侧'} · ${action}`;
  }

  requestSwitch(speed: number, steering: number) {
    if (this.switching || speed < 3) return false;
    this.pendingSwitch = true;
    this.switchDirection = Math.abs(steering) > 0.1 ? -Math.sign(steering) : -this.direction;
    return true;
  }

  reset(preserveStance = false) {
    if (!preserveStance) { this.stance = 'regular'; this.baseYaw = 0; }
    this.style = 'none'; this.angle = 0; this.heldTime = 0; this.choosingEdge = false;
    this.brakeKind = undefined;
    this.pendingSwitch = false; this.switchTime = 0;
    this.switchCrouch = 0;
    this.direction = this.stance === 'regular' ? 1 : -1;
    Object.assign(this.pose, idleLongboardPose(), { stanceYaw: this.baseYaw });
  }

  update(dt: number, input: { speed: number; steering: number; slide: boolean; standup: boolean; brake: boolean; tuck: boolean; dive?: boolean; push: boolean }) {
    if (dt <= 0) return;
    const { speed, steering, brake } = input;
    // Flying riders and scripted poses latch a choice. Ground Space follows speed throughout the slide.
    if (!input.slide || input.standup) this.brakeKind = undefined;
    else if (this.chooseBrake) this.brakeKind ??= this.chooseBrake();
    else this.brakeKind = speed >= HAND_BRAKE_SPEED_KMH / 3.6 ? 'hand' : 'standingCross';
    const handLoad = this.brakeKind === 'hand' ? smooth((speed - 8) / 6) : 0;
    if (this.pendingSwitch) {
      this.pendingSwitch = false; this.switchTime = 0.001;
      this.switchStart = this.baseYaw + this.angle;
      this.switchTarget = this.baseYaw + this.switchDirection * Math.PI;
      this.switchCrouch = this.pose.handsDown;
      this.pose.stanceYaw = this.switchStart; this.angle = 0;
    }
    if (this.switchTime > 0) {
      // Shift weight, unweight through the pivot, then bend into the new stance.
      this.switchTime = Math.min(0.9, this.switchTime + dt);
      const progress = this.switchTime / 0.9;
      sampleSwitch(this.pose, progress, this.switchStart, this.switchTarget, this.switchDirection);
      this.style = 'none'; this.heldTime = 0;
      if (progress >= 1) {
        this.stance = this.stance === 'regular' ? 'switch' : 'regular';
        this.baseYaw = this.switchTarget; this.pose.stanceYaw = this.baseYaw;
        this.switchTime = 0; this.pose.switchWeight = 0;
        this.pose.switchCompression = 0; this.pose.switchLead = 0;
      }
    } else {
      const sliding = input.slide && speed > 0.5 && !brake;
      if (sliding) {
        // Space may arrive a few ticks before the direction key. Once the
        // rider loads an edge, opposite input is countersteer.
        if (this.style === 'none') {
          this.direction = this.stance === 'regular' ? 1 : -1;
          this.choosingEdge = true;
        }
        if (this.choosingEdge && (this.heldTime >= .12 || Math.abs(steering) > .1)) {
          if (this.heldTime < .12) this.direction = Math.sign(steering);
          this.choosingEdge = false;
        }
        this.style = input.standup || this.brakeKind === 'standingCross' ? 'standup' : 'low';
        this.heldTime += dt;
        const countersteer = Math.max(0, -steering * this.direction);
        // A loaded inside glove keeps the board tracking the bend. Only a
        // hands-free speed check swings the tail all the way across the road.
        const bank = this.brakeKind === 'hand' ? 1 : smooth((this.pose.carve * this.direction - .12) / .52);
        // Let the knees compress before the rear truck breaks loose (04:35).
        const entry = this.crossBraking ? .46 : .30;
        const amplitude = (this.speedChecking ? 0.62 : 1.18 - .78 * bank) * smooth(this.heldTime / entry)
          * clamp(speed / 12, 0, 1) * (1 - countersteer * 0.5);
        const target = -this.direction * amplitude;
        // Ease the board through centre when re-engaging in the opposite direction.
        const response = target * this.angle < 0 ? 4 + 5 * smooth(this.heldTime / .20) : 9;
        this.angle += (target - this.angle) * (1 - Math.exp(-dt * response));
      } else {
        this.style = 'none'; this.heldTime = 0;
        // Recover progressively, including after a stopped slide; never spin in place.
        // Ease the broadside deck back under the hips before straightening.
        const recovery = 7 - 4.6 * smooth((Math.abs(this.angle) - .62) / .42);
        this.angle *= Math.exp(-dt * recovery);
        if (Math.abs(this.angle) < 0.0001) this.angle = 0;
      }
    }
    const slide = this.style !== 'none' ? smooth(this.heldTime / 0.28) : this.switching ? this.pose.switchWeight * 0.7 : 0;
    // Captured descent timing drives entry only. Recovery still unloads
    // independently, including a direct transition back into a tuck.
    const crouch = this.style === 'low' ? motionCurve('sink', this.heldTime / .27)
      : this.switching ? this.switchCrouch * (1 - smooth(this.switchTime / .38)) : 0;
    const busy = input.slide || brake || this.switching;
    // Match the inside hand to the turn in travel space, even after a 180.
    // Countersteer unloads this hand before another slide can change sides.
    const corner = this.style === 'low' && !this.choosingEdge ? handLoad * (1 - smooth(-steering * this.direction)) : 0;
    const carve = busy || input.push ? this.direction * corner * (1 - smooth((this.pose.tuck - .44) / .35)) : longboardCarve(speed, steering);
    // Keep the edge in travel space. The rig accounts for the current stance.
    const support = -this.direction;
    if (this.switching) this.pose.handsDown = crouch;
    else updateLowSlide(this.pose, dt, crouch, this.style === 'low' ? support : this.pose.supportSide);
    this.pose.slide += (slide - this.pose.slide) * (1 - Math.exp(-dt * 11));
    updateStance(this.pose, dt, speed, carve, input.tuck && !busy, brake && !this.switching, input.push && !busy, corner,
      input.dive && !busy && !input.push);
  }
}

/** Unload the previous edge before swapping sides, even on a one-tick release and re-press. */
export function updateLowSlide(pose: LongboardPose, dt: number, crouch: number, side: number) {
  if (dt <= 0) {
    pose.supportSide = side;
    pose.handsDown = crouch;
    return;
  }
  if (side !== pose.supportSide && pose.handsDown > 0) {
    pose.handsDown = Math.max(0, pose.handsDown - dt * 2.8);
    return;
  }
  pose.supportSide = side;
  const response = crouch === 0 ? 1.5 + 7.5 * (1 - pose.handsDown) : 21;
  const change = (crouch - pose.handsDown) * (1 - Math.exp(-dt * response));
  // Recover from a tuck or a one-foot stance before crouching.
  const occupied = Math.max(pose.tuck, pose.push + pose.footbrake);
  const ready = 1 - smooth((occupied - .22) / .49);
  const fromStand = pose.slide * (1 - pose.handsDown);
  pose.handsDown += Math.min(change, dt * (5.5 - 2.7 * fromStand) * ready);
}

/** Shared by recorded player poses and the visual-only opponent rig. */
export function updateStance(pose: LongboardPose, dt: number, speed: number, carve: number,
  tucking: boolean, braking: boolean, pushing: boolean, corner = 0, diving = false) {
  // Allow a short steer to bank the deck without immediately planting a glove.
  // Sit into the brake promptly but let the planted arm unload before
  // changing edges or bringing the hips back over the board.
  // Unweight at a nearly constant lateral speed before loading the opposite edge.
  const turnRate = carve * pose.carve < 0 ? (3.1 - .85 * pose.handsDown) / (1 + Math.abs(pose.carve))
    : Math.abs(carve) > Math.abs(pose.carve) ? 3.4 + 2 * corner : 4.5 - 2 * pose.handsDown;
  pose.carve += (carve - pose.carve) * (dt > 0 ? 1 - Math.exp(-dt * turnRate) : 1);
  // Keep arms out while crossing centre. Fold only once steering and body lean both settle.
  // Hold the tuck on sweepers; open the arms only for a deeper lean.
  const turn = Math.max(Math.abs(carve), Math.abs(pose.carve));
  const tuck = tucking || diving ? 1 - smooth((turn - .30) / .62) : 0;
  const step = dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
  // Both styles share the leg setup. Track the dive's share of the fold so
  // switching between F and Shift never makes the rider stand up midway.
  const response = braking || pushing || dt <= 0 ? step : 1 - Math.exp(-dt * 5);
  pose.tuck += (tuck - pose.tuck) * response;
  pose.dive += ((diving ? tuck : 0) - pose.dive) * response;
  // Transfer weight before swinging the rear foot across the rail. Bound
  // the high initial rate of the exponential, keeping the soft landing.
  const transfer = dt > 0 ? dt * 2.55 : 1;
  pose.footbrake += clamp((Number(braking) - pose.footbrake) * step, -transfer, transfer);
  pose.push += clamp((Number(pushing) - pose.push) * step, -transfer, transfer);
  // Keep an unwrapped phase for interpolation until both feet settle.
  if (pose.push < .01) pose.pushPhase = 0;
  else if (pushing) {
    const cadence = 6.5 + 2.4 * smooth(speed / PUSH_SPEED_LIMIT);
    pose.pushPhase += dt * cadence * smooth((pose.push - .55) / .34);
  }
}
