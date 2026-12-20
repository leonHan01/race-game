import { bikeAcceleration, PEDAL_LIMIT } from './mountain-bike';
import { RoadRide } from './road-ride';
import { marshMud, marshOffset, mudTrials } from './mud-flats';
import { CrawlDrive } from './crawling';
import { climbTrails, mudDepth } from './climb-trails';
import { frontRack, rearSteering, Suspension } from './suspension';
import { SUMMIT_Z, trailOffset } from './mountain';
import { creekDepth, rangeLaunchVelocity, terrainPitch } from './free-roam';
import { clamp, SECTORS, Track, type TrackFrame, type TrackPoint } from './track';
import { getOffroader, getVehicle, MTB, roadMargin, vehicleClearance, type VehicleDefinition } from '../content/vehicles';
import { MIXED_JET, MIXED_ALTITUDE, mixedVehicle } from '../content/mixed';
import { Opponents, type Rival } from './opponents';
import { difficultyProfile, type Difficulty } from '../content/difficulties';
import type { RaceMode } from '../content/modes';
import { longboardAcceleration, PUSH_SPEED_LIMIT } from './longboard';
import { LongboardMotion, pickFinishTrick, sampleRailBalance, type FinishTrick, type RailBrush } from './longboard-motion';
import { DownhillTraffic, FALL_SECONDS } from './downhill-traffic';
import { GRAVITY, VerticalMotion } from './vertical-motion';
import { moveWithinTrack } from './track-collision';
import { updateScrapes, vehicleScrapes, type Scrape } from './scrapes';
import { mayHaveContact, observeVehicleContacts, resolveVehicleCollisions, type CollisionResult, type VehicleMovement } from './vehicle-collision';
import { RaceGhost } from './ghost';
import { NITRO_CAPACITY, NITRO_DRAIN_PER_SECOND, NITRO_CHARGE_PER_SECOND, NITRO_ACCELERATION, NITRO_SPEED_BONUS_KMH } from './nitro';
import { FlightMotion, flightGates, flightGateCrossing, flightTurnRate, flightBank, FLIGHT_RECHARGE, FLIGHT_CLEARANCE, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH } from './flight';
import { Competition } from './competition';
import { eventStageAllowed, type EventId, type PursuitRole } from '../content/events';
import { movingFlightGate } from './air-obstacles';
import { getAircraft } from '../content/aircraft';
import { FLIGHT_MISSED_GATE_PENALTY } from './flight';
import { airframeContactSource, getAirframe } from '../content/airframes';

export const MAX_SPEED_KMH = 250;
export const MAX_REVERSE_SPEED_KMH = 30;
export const FINISH_COAST_SECONDS = 2.5;
export { NITRO_SPEED_BONUS_KMH } from './nitro';
const HANDBRAKE_DECELERATION_SCALE = 0.4;
const COLLISION_SPEED_LOSS_SCALE = 0.4;

const angleDifference = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export type Phase = 'menu' | 'countdown' | 'racing' | 'paused' | 'finished';
export type { Difficulty } from '../content/difficulties';
export interface Controls { throttle: boolean; brake: boolean; steering: number; drift: boolean; nitro: boolean; tuck?: boolean; standupSlide?: boolean; fire?: boolean; missile?: boolean; lift?: number }
export const idleControls = (): Controls => ({ throttle: false, brake: false, steering: 0, drift: false, nitro: false });
export interface Split { time: number; total: number; delta: number; missed?: boolean }

interface TrafficMove extends VehicleMovement {
  car?: Rival;
  distance: number;
  speed: number;
}

export class Race {
  // Scratch data belongs to one race and is never part of a replay or snapshot.
  readonly #traffic: TrafficMove[] = [];
  readonly #spectatorTraffic: TrafficMove[] = [];
  readonly #previousPosition = { x: 0, y: 0, z: 0 };
  #gateDistance = NaN;
  #gate?: TrackFrame;
  phase: Phase = 'menu';
  previousPhase: 'racing' | 'countdown' = 'racing';
  distance = 0;
  lane = 0;
  position: TrackPoint = { x: 0, y: 0, z: 0 };
  heading = 0;
  travelHeading = 0;
  /** Signed metres per second along travelHeading; negative means reversing. */
  speed = 0;
  finishCoastRemaining = 0;
  finishTrick?: FinishTrick;
  private previousTrick?: FinishTrick;
  private finishCoastDistance = 0;
  spectatorMode: 'ai' | 'history' | null = null;
  get spectating() { return this.spectatorMode !== null; }
  set spectating(enabled: boolean) {
    this.spectatorMode = enabled ? this.spectatorMode ?? 'history' : null;
  }
  spectatorTarget = -1;
  elapsed = 0;
  countdown = 3.6;
  handbrake = false;
  handbrakeHeldTime = 0;
  drifting = false;
  driftAngle = 0;
  nitro = 0;
  boosting = false;
  tucking = false;
  pushing = false;
  footbraking = false;
  private driftDirection = 0;
  private driftEntrySpeed = 0;
  private releaseGripRate = 4.8;
  steerVisual = 0;
  lateralVelocity = 0;
  railImpact = 0;
  railBrush?: RailBrush;
  readonly scrapes = new Map<string, Scrape>();
  integrity = 100;
  splits: Split[] = [];
  peakSpeed = 0;
  driftTime = 0;
  penalty = 0;
  missedFlightGates = 0;
  crashed = false;
  difficulty: Difficulty = 'medium';
  autoThrottle = false;
  mode: RaceMode = 'classic';
  readonly targetTime: number;
  readonly opponents: Opponents;
  readonly suspension?: Suspension;
  readonly ride?: RoadRide;
  reachedPass = false;
  readonly crawl = new CrawlDrive();

  mountainAction(action: string) {
    const chassis = this.suspension;
    if (!chassis || this.phase !== 'racing') return;
    const drive = this.crawl;
    if (action === 'climb-trail') {
      const next = (drive.lane+1) % climbTrails.length;
      this.recover();
      drive.lane = next;
      this.lowRange = true;
      this.position.x = climbTrails[next].x;
      this.position.z = 0;
      this.heading = this.travelHeading = 0;
      chassis.reset(this.position,0);
      this.position.y = chassis.height;
      this.vertical.reset(chassis.height,chassis.pitch);
      return this.trialName(next) + ' · 低速挡 · 向北穿过六道旗门';
    }
    if (action === 'winch') {
      const status = drive.toggleWinch(this.position,this.heading+this.driftAngle,this.track,chassis.spec.nose,this.speed,chassis.rocks);
      if (drive.anchor) this.lowRange = true;
      return status;
    }
    if (action === 'steer-mode') {
      if (!chassis.spec.crawler) return '切换转向模式需要攀爬车';
      return drive.cycleSteering() + '转向';
    }
    if (action === 'front-lock' || action === 'rear-lock') {
      const front = action === 'front-lock';
      const key = front ? 'frontLock' : 'rearLock';
      drive[key] = !drive[key];
      return (front ? '前' : '后') + '差速锁' + (drive[key] ? '已锁止' : '已解除');
    }
  }
  lowRange = false;
  mountainCamera: 'chase' | 'right' | 'left' | 'hood' = 'chase';
  cameraDistanceScale = 1;
  zoomCamera(pixels: number) {
    const minimum = this.spectating ? .15 : this.isFlying ? .65 : .55;
    const scale = this.cameraDistanceScale * Math.exp(clamp(pixels, -150, 150) * .0018);
    this.cameraDistanceScale = Math.abs(scale - 1) < 1e-8 ? 1 : clamp(scale, minimum, 2.5);
  }
  resetCameraView() {
    const zoomed = this.cameraDistanceScale !== 1;
    this.cameraDistanceScale = 1;
    return this.resetCameraOrbit() || zoomed;
  }
  cameraOrbit?: { yaw: number; pitch: number; startedAt: number };
  orbitCamera(dx: number, dy: number) {
    const side = this.mountainCamera === 'right' ? 1 : this.mountainCamera === 'left' ? -1 : 0;
    const orbit = this.cameraOrbit ??= {
      yaw: side * Math.atan2(1, .29),
      pitch: this.spectating ? 1.05 : side ? .055 : this.isFlying ? .24 : .31,
      startedAt: this.elapsed,
    };
    orbit.yaw = (orbit.yaw - dx * .009) % (Math.PI * 2);
    orbit.pitch = clamp(orbit.pitch + dy * .006, this.spectating ? .18 : this.isFlying ? -1.36 : 0, 1.36);
  }
  resetCameraOrbit() {
    if (!this.cameraOrbit) return false;
    this.cameraOrbit = undefined;
    return true;
  }
  get mountainCameraLabel() {
    if (this.cameraOrbit) return '自由环视';
    return { chase: '跟随视角', right: '右侧观轮', left: '左侧观轮', hood: '低位视角' }[this.mountainCamera];
  }
  cycleMountainCamera() {
    if (this.resetCameraOrbit()) return;
    const order = ['chase', 'right', 'left', 'hood'] as const;
    this.mountainCamera = order[(order.indexOf(this.mountainCamera) + 1) % order.length];
  }
  readonly vertical = new VerticalMotion();
  readonly flight: FlightMotion;
  readonly longboard = new LongboardMotion();
  readonly downhillTraffic?: DownhillTraffic;
  readonly ghost = new RaceGhost();
  readonly challenge: Competition;

  constructor(readonly track: Track, readonly vehicle: VehicleDefinition = getVehicle('falcon'), event: EventId = 'race', role: PursuitRole = 'escape') {
    this.challenge = new Competition(eventStageAllowed(event, track.definition) ? event : track.definition.freeRoam ? 'free' : 'race', role);
    if (track.definition.bikeTrail) {
      this.mode = 'mtb';
      this.vehicle = MTB;
    } else if (this.isMixed) this.vehicle = mixedVehicle(vehicle.id);
    else if (track.definition.offroad) {
      this.mode = 'mountain';
      this.vehicle = getOffroader(vehicle.id);
      this.suspension = new Suspension(this.vehicle.suspension!, track);
    } else if (vehicle.mode === 'longboard') {
      this.mode = 'downhill';
      if (track.definition.downhill) this.downhillTraffic = new DownhillTraffic();
    }
    else if (track.definition.flight) { this.mode = 'flight'; this.vehicle = getAircraft(vehicle.id); }
    if (!track.definition.flight && !this.isMixedJet && !this.suspension) this.ride = new RoadRide(track, this.vehicle);
    this.flight = new FlightMotion(track.definition.flight || this.isMixedJet ? airframeContactSource(getAirframe(this.vehicle.id), this.longboard) : undefined);
    this.targetTime = track.length / track.definition.goldSpeed;
    this.opponents = new Opponents(track, this.vehicle.mode, this.isMixed ? this.vehicleId : undefined);
    this.reset();
  }
  get standings() { return this.isFree ? [] : this.opponents.standings(this); }
  get rank() { return this.isFree ? 0 : this.opponents.playerRank(this); }
  get stageId() { return this.track.definition.id; }
  get vehicleId() { return this.vehicle.id; }
  get vehicleMode() { return this.vehicle.mode; }
  get eventId() { return this.challenge.id; }
  get isMixed() { return this.eventId === 'mixed'; }
  get isMixedJet() { return this.isMixed && this.vehicleId === MIXED_JET; }
  get isAircraft() { return this.isFlying || this.isMixedJet; }
  get isFree() { return this.eventId === 'free'; }
  get isMTB() { return this.vehicle.mode === 'bicycle'; }
  get isMountain() { return !!this.suspension; }
  get isMarsh() { return this.track.definition.offroad === 'mud'; }
  trialName(index: number) { return this.isMarsh ? mudTrials[index] : climbTrails[index].name; }
  get mudLevel() {
    const { x, z } = this.position;
    return this.isMarsh ? marshMud(x, z) : this.isMountain ? mudDepth(x, z) : 0;
  }
  get waterDepth() { return this.isMountain && !this.isMarsh && !this.airborne ? creekDepth(this.position.x, this.position.z) : 0; }
  get isLongboard() { return this.vehicle.mode === 'longboard'; }
  get isSkyboard() { return this.isFlying && this.vehicleId === 'skyboard'; }
  get isMagicRide() { return this.isFlying && (this.vehicleId === 'carpet' || this.vehicleId === 'cloud' || this.vehicleId === 'sword'); }
  get isFlyingRider() { return this.isSkyboard || this.isMagicRide; }
  get isBoard() { return this.isLongboard || this.isFlyingRider; }
  get isFlying() { return this.mode === 'flight' && Boolean(this.track.definition.flight); }
  get checkpointCount() { return this.isFree ? 0 : this.isFlying ? this.track.definition.flight!.gates : SECTORS; }
  get longboardPose() { return this.longboard.pose; }
  get celebrating() {
    return this.phase === 'finished' && this.isLongboard && !this.spectating && !this.crashed
      && this.checkpointCount > 0 && this.splits.length === this.checkpointCount && this.challenge.outcome !== 'lost';
  }
  get descent() { return Math.max(0, this.track.elevation(0) - this.position.y); }
  get gearSpeed() { return this.vehicle.electric ? this.vehicle.topSpeed : this.vehicle.topSpeed * (this.isFlying ? FLIGHT_SPEED_MULTIPLIER : 1) / 6; }
  get progress() { return this.challenge.combat?.progress ?? (this.isFree ? 0 : this.isFlying ? this.splits.length / this.checkpointCount : clamp(this.distance / this.track.length, 0, 1)); }
  get totalTime() { return this.elapsed + this.penalty; }
  get gear() { return this.speed < -0.5 ? -1 : this.speed < 0.5 ? 0 : this.vehicle.electric ? 1 : Math.min(6, 1 + Math.floor(this.speed * 3.6 / this.gearSpeed)); }
  get engineRevs() {
    if (this.isAircraft) return clamp(this.speed * 3.6 / (this.vehicle.topSpeed * (this.isFlying ? FLIGHT_SPEED_MULTIPLIER : 1)), 0, 1);
    return this.gear === -1 ? clamp(-this.speed * 3.6 / MAX_REVERSE_SPEED_KMH, 0, 1) : this.gear === 0 ? 0 : clamp((this.speed * 3.6 - (this.gear - 1) * this.gearSpeed) / this.gearSpeed, 0, 1);
  }
  get sector() { return Math.min(this.checkpointCount, this.splits.length + 1); }
  get nextCheckpointDistance() { return !this.checkpointCount ? Infinity : this.sector / this.checkpointCount * this.track.length; }
  get missedCheckpoint() { return !this.isFlying && this.splits.length < this.checkpointCount && this.distance > this.nextCheckpointDistance + 10; }
  get wrongWay() { return !this.track.definition.freeRoam && Math.abs(this.speed) > 2 && Math.sign(this.speed) * Math.cos(this.travelHeading - this.track.headingAt(this.distance)) < -0.2; }
  get medal() { return this.totalTime <= this.targetTime ? 'gold' : this.totalTime <= this.targetTime * 1.15 ? 'silver' : 'bronze'; }
  get nextNote() { return this.track.notes.find(note => note.distance > this.distance - 15); }
  get nextJump() { return this.track.definition.jumps?.find(crest => crest.distance > this.distance - 12); }
  get airborne() { return this.vertical.airborne; }
  get airHeight() { return this.vertical.clearance; }
  get pitch() { return this.vertical.pitch; }
  get flightRoll() { return this.isAircraft ? this.flight.roll : 0; }
  get driftIntensity() { return clamp(Math.max(Math.abs(this.driftAngle) / 0.65, this.isBoard ? this.longboard.pose.switchWeight : 0), 0, 1) * clamp(this.speed / 12, 0, 1); }
  get rearWheelSlip() { return this.airborne ? 0 : Math.max(this.driftIntensity, this.handbrake ? clamp(Math.abs(this.speed) / 30, 0, 0.65) : 0); }
  get nitroCharging() {
    return !this.isLongboard && !this.isMTB && !this.airborne && this.phase === 'racing' && this.drifting
      && this.speed > 6 && this.driftIntensity > 0.08 && this.nitro < NITRO_CAPACITY;
  }

  /** Explicit placement for the starting grid and player-requested rescue only. */
  placeOnTrack(distance: number, lane = 0, heading?: number) {
    this.distance = distance; this.lane = lane;
    this.position = { x: 0, y: 0, z: 0 };
    const roadHeading = this.track.positionInto(this.position, distance, lane);
    heading ??= roadHeading;
    if (!this.isFlying) this.position.y = this.track.surfaceHeight(this.position.x, this.position.z);
    this.heading = heading; this.travelHeading = heading; this.lateralVelocity = this.railImpact = 0;
    this.railBrush = undefined;
    this.scrapes.clear();
    this.longboardPose.railSway = this.longboardPose.railBrace = 0;
    this.vertical.reset(this.position.y, this.isFree && !this.isFlying ? terrainPitch(this.position.x, this.position.z, heading)
      : this.track.hasJumps ? Math.atan(this.track.grade(distance) * Math.cos(heading - roadHeading)) : 0);
    if (this.suspension) {
      this.suspension.reset(this.position, heading);
      this.position.y = this.suspension.height;
      this.vertical.reset(this.position.y, this.suspension.pitch);
    }
    this.ride?.reset();
    this.flight.reset();
    if (this.isMixedJet) this.position.y += MIXED_ALTITUDE;
    if (this.isAircraft) this.syncFlightPose();
  }

  reset(recovering = false) {
    if (!recovering) this.suspension?.rocks.reset();
    this.reachedPass = false;
    this.crawl.reset();
    this.lowRange = false;
    this.mountainCamera = 'chase';
    this.resetCameraView();
    this.spectatorTarget = -1;
    this.longboard.reset(recovering && this.isFlyingRider);
    this.downhillTraffic?.reset();
    this.distance = 0; this.lane = 0; this.speed = 0; this.elapsed = 0;
    this.finishCoastRemaining = 0; this.finishCoastDistance = 0;
    this.finishTrick = undefined;
    this.countdown = this.isFree ? 0 : 3.6; this.drifting = false; this.driftAngle = 0; this.steerVisual = 0;
    this.handbrake = false; this.handbrakeHeldTime = 0;
    this.nitro = this.isMixed || this.isFlying || this.isLongboard ? NITRO_CAPACITY : 0; this.boosting = false; this.tucking = false; this.pushing = false; this.footbraking = false;
    this.driftDirection = 0; this.driftEntrySpeed = 0; this.releaseGripRate = 4.8;
    this.lateralVelocity = 0; this.integrity = 100;
    this.splits = []; this.peakSpeed = 0; this.driftTime = 0; this.penalty = 0; this.missedFlightGates = 0; this.crashed = false;
    this.placeOnTrack(0);
    this.opponents.reset(this.difficulty);
    this.challenge.reset(this);
    if (!this.isFree) this.ghost.reset(this);
  }
  start() { this.reset(); this.phase = this.isFree ? 'racing' : 'countdown'; }
  pause() {
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.previousPhase = this.phase;
      this.phase = 'paused';
      this.drifting = false;
      this.boosting = false; this.tucking = false; this.pushing = false; this.footbraking = false;
      this.handbrake = false; this.handbrakeHeldTime = 0; this.driftDirection = 0;
    }
  }
  resume() { if (this.phase === 'paused') this.phase = this.previousPhase; }
  switchLongboardStance() {
    return this.phase === 'racing' && !this.spectating && (this.isFlyingRider || (this.isLongboard && !this.airborne))
      && this.longboard.requestSwitch(this.speed, this.steerVisual);
  }
  rollFlight(steering = this.steerVisual) {
    return this.isAircraft && this.phase === 'racing' && !this.spectating && !this.crashed
      && this.flight.requestRoll(steering);
  }

  recover() {
    if (this.phase !== 'racing' || this.challenge.combat || this.downhillTraffic?.fall) return;
    if (this.isFree) {
      const { distance, elapsed, nitro, peakSpeed, reachedPass, lowRange, mountainCamera, cameraOrbit, cameraDistanceScale } = this;
      const { completed, frontLock, rearLock, steering } = this.crawl;
      this.reset(true);
      Object.assign(this.crawl, { completed, frontLock, rearLock, steering });
      Object.assign(this, { distance, elapsed, nitro, peakSpeed, reachedPass, lowRange, mountainCamera, cameraOrbit, cameraDistanceScale });
      return;
    }
    this.ghost.record(this, false, true);
    // If a gate was missed, rescue puts the car before that gate, never beyond it.
    this.placeOnTrack(clamp(Math.min(this.distance, this.nextCheckpointDistance - (this.isFlying ? 80 : 8)), 0, this.track.length));
    this.speed = clamp(this.speed, 0, 8);
    this.clearManeuver();
    this.penalty += 5;
    this.challenge.recover(this);
    this.ghost.record(this, false, true, true);
  }

  private clearManeuver() {
    this.longboard.reset(true);
    this.boosting = false; this.tucking = false; this.pushing = false; this.footbraking = false;
    this.drifting = false; this.driftAngle = 0; this.steerVisual = 0;
    this.handbrake = false; this.handbrakeHeldTime = 0;
    this.driftDirection = 0; this.driftEntrySpeed = 0; this.releaseGripRate = 4.8;
  }

  /** Fixed-step arcade rally handling. All state is independent of WebGL. */
  update(dt: number, controls: Controls) {
    if (dt <= 0) return;
    if (this.phase !== 'racing' || this.spectating || this.isFree || this.challenge.id === 'race') {
      this.updateDriving(dt, controls);
    } else {
      const before = { distance: this.distance, integrity: this.integrity, airborne: this.airborne,
        position: { ...this.position }, gates: this.splits.length };
      const elapsed = this.elapsed;
      this.updateDriving(this.challenge.limitStep(dt, elapsed), controls);
      this.challenge.update(this, this.elapsed - elapsed, before, controls);
    }
    if (this.celebrating && !this.finishTrick) {
      this.finishTrick = pickFinishTrick(this.previousTrick);
      this.previousTrick = this.finishTrick;
    }
    if (this.phase === 'racing' && !this.isFree && !this.isFlying && !this.isMTB) updateScrapes(this);
  }

  private updateDriving(dt: number, controls: Controls) {
    if (dt <= 0) return;
    if (this.phase === 'finished' && this.finishCoastRemaining > 0) {
      this.coastPastFinish(Math.min(dt, this.finishCoastRemaining));
      return;
    }
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.phase = 'racing';
        if (this.challenge.combat) this.speed = 90;
      }
      return;
    }
    if (this.phase !== 'racing') return;
    if (this.spectating && this.ghost.loading) return;
    const traffic = this.downhillTraffic;
    if (traffic) {
      const distance = this.spectating
        ? this.opponents.cars.reduce((lead, car) => Math.max(lead, car.distance), 0) : this.distance;
      traffic.update(this.track, distance, this.elapsed, this.opponents.cars);
    }
    if (this.spectating) {
      this.advanceRivalsOnly(dt);
      this.elapsed += dt;
      if (this.opponents.cars.every(car => car.finishTime !== null)
        && this.ghost.replays.every(run => this.elapsed >= run.duration)) this.phase = 'finished';
      return;
    }
    if (traffic?.fall) {
      // Keep the board at the contact point, outside the pack's collision solver.
      this.advanceRivalsOnly(dt);
      this.elapsed += dt;
      if (this.elapsed - traffic.fall.startedAt >= FALL_SECONDS) traffic.fall = undefined;
      if (this.eventId === 'race') this.ghost.record(this);
      return;
    }
    // Both boards share steering, gesture priority and pose timing. Only the
    // propulsion and movement rules diverge once the rider has been updated.
    const steering = clamp(controls.steering, -1, 1);
    const reverse = steering * this.steerVisual < 0;
    const response = this.isAircraft && !this.isFlyingRider
      ? steering === 0 ? 22 : reverse ? 18 : 14
      : steering === 0 ? 14 : reverse ? 11 : 8;
    this.steerVisual += (steering - this.steerVisual) * (1 - Math.exp(-dt * response));
    if (steering === 0 && Math.abs(this.steerVisual) < .001) this.steerVisual = 0;

    if (this.isBoard) {
      const slide = controls.drift || Boolean(controls.standupSlide);
      const tuck = this.isFlyingRider ? controls.nitro : Boolean(controls.tuck);
      const push = (controls.throttle || this.autoThrottle) && !tuck && this.speed < PUSH_SPEED_LIMIT;
      this.longboard.update(dt, {
        speed: this.speed, steering, slide, standup: slide && !controls.drift,
        brake: controls.brake, tuck, push,
      });
      this.handbrake = slide || this.longboard.switching;
      this.footbraking = controls.brake;
      this.tucking = tuck && !controls.brake && !this.handbrake;
      this.pushing = push && !controls.brake && !this.handbrake;
    } else if (this.isMTB) {
      this.handbrake = controls.drift;
      this.footbraking = controls.brake;
      const rolling = !this.airborne && !controls.brake && !controls.drift;
      this.tucking = rolling && (controls.tuck ?? controls.nitro);
      this.pushing = rolling && !this.tucking && (controls.throttle || this.autoThrottle) && this.speed < PEDAL_LIMIT;
    } else this.handbrake = !this.isAircraft && controls.drift;
    this.handbrakeHeldTime = this.handbrake ? this.handbrakeHeldTime + dt : 0;
    if (this.isAircraft) { this.updateFlight(dt, controls); return; }
    const startTime = this.elapsed;
    this.elapsed += dt;
    if (!this.handbrake) this.driftDirection = 0;
    else if (!this.isLongboard && this.driftDirection === 0 && this.speed > 4) {
      // Initiate a slide from steering or existing momentum, then retain its direction
      // while the handbrake remains held, even when the steering keys are released.
      this.driftDirection = Math.abs(controls.steering) > 0.1 ? Math.sign(controls.steering)
        : Math.abs(this.driftAngle) > 0.04 ? -Math.sign(this.driftAngle) : 0;
      if (this.driftDirection !== 0) this.driftEntrySpeed = this.speed;
    }
    const condition = 0.75 + this.integrity * 0.0025;
    const speedCap = this.isLongboard ? this.vehicle.topSpeed : Math.min(MAX_SPEED_KMH, this.vehicle.topSpeed);
    const maximumSpeed = speedCap / 3.6 * condition;
    const canBoost = !this.isMTB && controls.nitro && !controls.brake && !this.handbrake && !this.airborne && !this.lowRange && this.speed >= 0;
    // Longboards have unlimited boost. Other vehicles can use a partial final tick.
    const boostTime = !canBoost ? 0 : this.isLongboard ? dt : Math.min(dt, this.nitro / NITRO_DRAIN_PER_SECOND);
    this.boosting = boostTime > 0;
    this.nitro = this.isLongboard ? NITRO_CAPACITY : clamp(this.nitro - boostTime * NITRO_DRAIN_PER_SECOND, 0, NITRO_CAPACITY);
    // Nitro temporarily raises the speed limit. After release, shed excess speed
    // progressively; an airborne car keeps its existing drag-only momentum.
    const speedLimit = boostTime > 0 ? maximumSpeed + NITRO_SPEED_BONUS_KMH / 3.6 * condition
      : Math.max(maximumSpeed, this.speed - (this.airborne ? 0 : 12 * dt));
    const throttle = controls.throttle || this.autoThrottle || this.boosting;
    const oldSpeed = this.speed, oldCourse = this.travelHeading;
    const wading = Math.min(1, this.waterDepth / .36);
    const mud = this.mudLevel;
    if (controls.brake || !this.lowRange) this.crawl.anchor = undefined;
    const tow = this.suspension && this.crawl.pullHeading(this.position, this.heading+this.driftAngle, this.suspension.spec.nose);
    const rough = this.isMarsh ? clamp((Math.abs(marshOffset(this.position.x, this.position.z)) - 8) / 10, 0, 1)
      : this.isMountain ? clamp((trailOffset(this.position.x, this.position.z) - 4) / 11, 0, 1) : 0;
    const gravityDriven = this.isLongboard || this.isMTB;
    const grade = gravityDriven ? this.track.grade(this.distance, this.isMTB ? 1.3 : 5) * Math.cos(this.travelHeading - this.track.headingAt(this.distance)) : 0;
    const reversing = !this.airborne && !gravityDriven && controls.brake && !this.handbrake && this.speed <= 0;
    const stopping = controls.brake || this.handbrake || (this.speed < 0 && throttle);
    const braking = this.vehicle.braking * Math.sqrt(this.track.definition.grip);
    const acceleration = this.isMixed && this.isLongboard && !stopping
      ? throttle || this.tucking ? this.vehicle.acceleration * (1 - this.speed / (maximumSpeed * 1.0656)) : -Math.min(2, this.speed / dt)
      : this.isLongboard ? longboardAcceleration(this.speed, grade, this.pushing, this.tucking, controls.brake, this.handbrake, this.longboard.brakingStrength, this.vehicle)
      : this.isMTB ? bikeAcceleration(this.vehicle, this.speed, grade, this.pushing, this.tucking, controls.brake, this.handbrake)
      : reversing ? -this.vehicle.acceleration * 0.45
      : stopping ? -Math.sign(this.speed) * (controls.brake ? braking : this.handbrake ? (this.vehicleMode === 'motorcycle' ? 15 : 18) * HANDBRAKE_DECELERATION_SCALE : braking)
      : throttle ? this.vehicle.acceleration * (1 - this.speed / (this.vehicle.topSpeed / 3.6 * 1.0656)) : -Math.sign(this.speed) * 5;
    const handbrakeScale = this.isLongboard && this.handbrake && !controls.brake ? HANDBRAKE_DECELERATION_SCALE : 1;
    // Tyre inputs resume on contact; airborne momentum only loses a little to drag.
    // Brakes and coasting stop at zero; changing drive direction takes the next tick.
    const minimumSpeed = gravityDriven ? 0 : reversing ? -MAX_REVERSE_SPEED_KMH / 3.6 * condition : Math.min(0, this.speed);
    const maximumSpeedThisStep = this.speed < 0 ? 0 : speedLimit;
    let drive = acceleration * handbrakeScale;
    let wheelEffort = 0;
    const slope = !this.airborne && this.suspension ? this.suspension.slope(oldCourse - this.heading - this.driftAngle) : 0;
    if (this.suspension && !this.airborne) {
      const { frontLock, rearLock } = this.crawl;
      const loaded = this.suspension.traction(frontLock,rearLock,mud);
      const powered = (throttle && !stopping) || reversing;
      if (powered && this.isMarsh) wheelEffort = (reversing ? -1 : 1) * (this.lowRange ? .52 : 1);
      const traction = (1 - rough * .24 - wading * .18) * (.4 + .6 * this.suspension.contactRatio)
        * (powered ? .24 + .76 * loaded : 1);
      if (this.lowRange && powered) drive *= 1.52;
      drive = drive * traction - this.speed * (rough * this.vehicle.offroadDrag
        + wading * (.39 + .024 * Math.abs(this.speed)) + .64 * mud);
      if (this.speed || (throttle && !stopping) || reversing) drive -= GRAVITY * Math.sin(slope);
      if (tow !== undefined && !this.handbrake) {
        // The motor takes up slack at walking pace and can provide up to
        // 14 m/s² of extra pull. Braking or leaving low range disconnects it.
        drive += clamp((1.65-this.speed)*5-drive, 0, 14);
      }
      // Low range meters torque in either direction. A downshift at speed
      // slows progressively and never cancels the player's service brake.
      if (this.lowRange && !this.handbrake) {
        if (reversing) drive = Math.max(drive, Math.min(6, (-2.5 - this.speed) * 5));
        else if (this.speed >= 0 && !controls.brake) drive = Math.min(drive, Math.max(-6, (2.5 - this.speed) * 5));
      }
      // Hill hold when stationary or changing direction.
      if (this.speed < 0 && !reversing) drive = Math.max(0, drive);
    }
    const boostGrip = this.isMarsh && boostTime ? this.suspension!.boostGrip : 1;
    this.speed = clamp(this.speed + (this.airborne ? -this.speed * 0.035 : drive) * dt
      + NITRO_ACCELERATION * boostTime * boostGrip, minimumSpeed, maximumSpeedThisStep);
    // The winch pulls on the chassis directly, even when every tyre is buried.
    if (this.isMarsh && this.suspension && !this.airborne && tow === undefined) {
      this.speed = this.suspension.resistMud(this.speed, dt, this.lowRange, this.crawl.frontLock, this.crawl.rearLock);
    }
    this.drifting = !this.airborne && this.handbrake && (this.isLongboard ? this.longboard.style !== 'none' || this.longboard.switching : this.driftDirection !== 0) && this.speed > 0.5;
    if (this.drifting) this.driftTime += dt;

    if (this.isLongboard) this.driftAngle = this.longboard.angle;
    else if (this.handbrake) {
      if (this.drifting) {
        const duration = clamp(this.handbrakeHeldTime / 1.5, 0, 1);
        const entryMomentum = clamp(this.driftEntrySpeed / (this.isLongboard ? 18 : 36), 0, 1);
        const countersteering = Math.max(0, -controls.steering * this.driftDirection);
        const amplitude = (0.22 + duration * 0.82) * entryMomentum * (1 - countersteering * 0.4) * this.vehicle.drift;
        const targetAngle = -this.driftDirection * amplitude;
        this.driftAngle += (targetAngle - this.driftAngle) * (1 - Math.exp(-dt * 6.8 * Math.min(1, this.speed / 8)));
        this.releaseGripRate = 4.8 - duration * 2;
      }
      // Once stopped, locked wheels retain their orientation; there is no parked spin.
    } else if (!this.airborne) {
      const gripRate = this.speed < 4 ? 9 : this.releaseGripRate;
      this.driftAngle *= Math.exp(-dt * gripRate);
      if (Math.abs(this.driftAngle) < 0.001) this.driftAngle = 0;
    }
    // Moving slides earn charge. A longboard stance switch alone earns none.
    if (this.nitroCharging) this.nitro = Math.min(NITRO_CAPACITY, this.nitro + NITRO_CHARGE_PER_SECOND * this.driftIntensity * dt);

    // Player steering changes a world-space heading. Road curvature never feeds steering.
    const rearRatio = this.suspension ? rearSteering(this.suspension.spec,this.speed,this.crawl.steering) : 0;
    const turnRate = Math.sign(this.speed) * Math.min(Math.abs(this.speed) / 8, 1) * 0.95 * this.vehicle.steering / (1 + Math.abs(this.speed) * 0.026)
      * (this.suspension ? (1 - .23 * rough - .17 * mud) * (.5 + this.suspension.contactRatio * .5)
        * (1 + rearRatio) * (this.crawl.frontLock ? .81 : 1) * (this.crawl.rearLock ? .91 : 1) : 1);
    if (!this.airborne) this.heading = angleDifference(this.heading - this.steerVisual * turnRate * (this.isLongboard && this.longboard.switching ? 0.55 : this.handbrake ? 1.08 : 1) * dt, 0);
    // Momentary unloading reduces lateral authority without steering the
    // vehicle or applying an arbitrary speed penalty to a straight run.
    const contactGrip = this.ride && Math.abs(this.speed) > 8 ? this.ride.grip : 1;
    const grip = contactGrip * (this.handbrake ? 1.6 : difficultyProfile(this.difficulty).grip - this.driftIntensity * 1.8) * this.vehicle.grip * this.track.definition.grip;
    if (!this.airborne && this.speed !== 0) {
      // A negative ratio puts both racks in phase. Deflect the velocity
      // vector while leaving the chassis parallel to its previous heading.
      const crab = rearRatio < 0 && this.suspension
        ? -rearRatio * frontRack(this.suspension.spec, this.vehicle.steering, this.speed, rearRatio, this.steerVisual, this.driftAngle) : 0;
      const target = tow ?? (this.heading+crab);
      this.travelHeading += angleDifference(target, this.travelHeading) * (1 - Math.exp(-dt * (tow !== undefined ? 7 : crab ? 10 : grip)));
    }
    let vx = -Math.sin(this.travelHeading) * this.speed;
    let vz = -Math.cos(this.travelHeading) * this.speed;
    if (this.isFree) {
      const p = this.position;
      const previousZ = p.z;
      const launch = !this.suspension && !this.airborne
        ? rangeLaunchVelocity(p.x, p.z, p.y, this.travelHeading, this.speed) : null;
      const horizontal = Math.cos(slope);
      p.x += vx * dt * horizontal; p.z += vz * dt * horizontal;
      if (this.suspension) {
        const chassis = this.suspension;
        chassis.rocks.time = this.elapsed;
        this.speed = chassis.rocks.collide(p, chassis.spec, this.heading + this.driftAngle,
          this.travelHeading, this.speed, this.airHeight);
        this.crawl.cross(p.x, previousZ, p.z);
        chassis.update(dt, p, this.heading + this.driftAngle, (this.speed - oldSpeed) / dt,
          -this.speed * angleDifference(this.travelHeading, oldCourse) / dt, this.speed, wheelEffort, this.travelHeading);
        p.y = this.vertical.height = chassis.height;
        this.vertical.pitch = chassis.pitch;
        this.vertical.velocity = chassis.velocity;
        this.vertical.airborne = chassis.contacts === 0;
        this.vertical.clearance = chassis.clearance;
        this.vertical.airTime = this.airborne ? this.vertical.airTime + dt : 0;
        if (this.airborne) this.drifting = this.boosting = false;
        if (!this.isMarsh && Math.abs(p.z - SUMMIT_Z) < 6 && trailOffset(p.x, p.z) < 7) this.reachedPass = true;
      } else {
        const height = this.track.surfaceHeight(p.x, p.z);
        const groundVelocity = (height - (p.y - this.airHeight)) / dt;
        this.vertical.update(dt, { height, speed: this.speed, launchVelocity: launch ?? groundVelocity,
          groundVelocity, pitch: terrainPitch(p.x, p.z, this.heading + this.driftAngle) });
        p.y = this.vertical.height;
        this.ride?.update(dt, p.x, -p.z, this.heading + this.driftAngle, this.airborne, this.vertical.landingSpeed);
        if (this.airborne) this.drifting = this.boosting = false;
      }
      this.distance += Math.abs(this.speed) * dt;
      this.peakSpeed = Math.max(this.peakSpeed, Math.abs(this.speed) * 3.6);
      return;
    }
    const before = this.#previousPosition;
    before.x = this.position.x; before.y = this.position.y; before.z = this.position.z;
    const previousDistance = this.distance;
    const approachSpeed = this.speed;
    const collision = moveWithinTrack(this.track, this.position, vx, vz, dt, vehicleClearance(this.vehicle), previousDistance);
    this.railImpact = collision.impactSpeed;
    const road = collision.road;
    if (collision.blocked) {
      const impactRatio = collision.impactSpeed / Math.max(Math.abs(this.speed), 0.001);
      // Preserve glancing speed, but dissipate a direct hit without a forced stop.
      const drag = traffic ? .6 + 6 * impactRatio + 12 * impactRatio ** 3 : 2 + 16 * impactRatio;
      const speedLoss = 1 - Math.exp(-dt * drag);
      this.speed *= 1 - speedLoss * COLLISION_SPEED_LOSS_SCALE;
      this.integrity = Math.max(0, this.integrity - dt * (0.8 + collision.impactSpeed * 0.2) / this.vehicle.durability);
      vx = collision.vx; vz = collision.vz;
    }
    this.distance = road.distance; this.lane = road.lane;
    const groundHeight = this.track.surfaceHeight(this.position.x, this.position.z, road);
    if (this.track.hasJumps) {
      const previousFrame = this.track.sample(previousDistance);
      const grade = this.track.grade(this.distance, 1.3);
      this.vertical.update(dt, { height: groundHeight, speed: this.speed,
        launchVelocity: this.track.grade(previousDistance, 1.3) * (vx * previousFrame.tx + vz * previousFrame.tz),
        groundVelocity: grade * (vx * road.tx + vz * road.tz),
        pitch: Math.atan(grade * Math.cos(this.heading + this.driftAngle - road.heading)) });
      this.position.y = this.vertical.height;
      if (this.airborne) { this.drifting = false; this.boosting = false; }
    } else this.position.y = groundHeight;
    this.lateralVelocity = vx * road.rx + vz * road.rz;

    const speedRatio = Math.min(1, Math.abs(this.speed) / 18);
    // Boards can use the entire shoulder. Only the rail collision above costs speed and integrity there.
    const offroadAmount = this.isLongboard ? 0
      : clamp((Math.abs(this.lane) - this.track.roadWidth / 2) / roadMargin(this.vehicle), 0, 1);
    if (!this.airborne && offroadAmount > 0) {
      this.speed *= Math.exp(-dt * (Math.abs(this.lane) > this.track.shoulderEdge ? 1.1 : 0.45) * this.vehicle.offroadDrag * offroadAmount);
      this.integrity = Math.max(0, this.integrity - dt * 0.8 * speedRatio * offroadAmount / this.vehicle.durability);
    }
    this.peakSpeed = Math.max(this.peakSpeed, Math.abs(this.speed) * 3.6);
    this.resolveTraffic(before, dt, startTime, collision.correctedStart, approachSpeed);
    const yaw = this.heading + this.driftAngle + (this.isLongboard ? this.longboardPose.stanceYaw : 0);
    this.ride?.update(dt, this.lane, this.distance, yaw - road.heading, this.airborne, this.vertical.landingSpeed);
    if (this.eventId === 'race') this.ghost.record(this, controls.brake);
  }

  private coastPastFinish(dt: number) {
    this.finishCoastRemaining = Math.max(0, this.finishCoastRemaining - dt);
    // Continue the crossing momentum along the runout while race time and
    // recorded trajectory stay fixed at the line.
    const runout = this.track.closed ? Infinity : 36;
    // Ease fast boards to a stop within the runout instead of hitting its end mid-gesture.
    const drag = this.isLongboard ? Math.max(.7, this.speed / Math.max(.01, runout - this.finishCoastDistance)) : .7;
    this.speed *= Math.exp(-dt * drag);
    if (this.isMTB) {
      this.steerVisual *= Math.exp(-14 * dt);
      this.driftAngle *= Math.exp(-8 * dt);
    }
    if (this.isLongboard) {
      // Unload a tuck or slide and let an in-progress stance switch finish.
      this.longboard.update(dt, { speed: this.speed, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false });
      this.driftAngle = this.longboard.angle;
      this.steerVisual *= Math.exp(-14 * dt);
      sampleRailBalance(this.longboardPose, this.railBrush, this.elapsed + FINISH_COAST_SECONDS - this.finishCoastRemaining);
    }
    this.finishCoastDistance = Math.min(runout, this.finishCoastDistance + Math.max(0, this.speed) * dt);
    this.distance = this.track.length + this.finishCoastDistance;
    const point = { x: 0, y: 0, z: 0 };
    const roadHeading = this.track.positionInto(point, this.distance, this.lane);
    const turn = angleDifference(roadHeading, this.heading);
    this.heading = angleDifference(this.heading + turn * (1 - Math.exp(-dt * 4)), 0);
    this.travelHeading = this.heading;
    this.position.x = point.x; this.position.z = point.z;
    const ground = this.track.surfaceHeight(point.x, point.z);
    if (this.isMixedJet) {
      this.position.y = ground + this.airHeight;
      this.syncFlightPose(ground);
    } else if (this.isFlying) {
      const space = this.track.definition.flight!;
      this.flight.update(dt, this.position, this.speed, 0, space.floor, space.ceiling); this.syncFlightPose();
    } else if (this.track.hasJumps) {
      const grade = this.track.grade(this.distance);
      this.vertical.update(dt, { height: ground, speed: this.speed, launchVelocity: 0,
        groundVelocity: grade * this.speed, pitch: Math.atan(grade) });
      this.position.y = this.vertical.height;
    } else this.position.y = ground;
    this.ride?.update(dt, this.lane, this.distance, this.heading + this.driftAngle - roadHeading, this.airborne, this.vertical.landingSpeed);
  }

  private syncFlightPose(floor = this.track.surfaceHeight(this.position.x, this.position.z)) {
    this.vertical.height = this.position.y;
    this.vertical.clearance = this.position.y - floor;
    this.vertical.airborne = true;
    this.vertical.pitch = this.flight.pitch;
  }

  private crashFlight() {
    this.crashed = true; this.phase = 'finished'; this.integrity = 0;
    this.speed = this.lateralVelocity = this.finishCoastRemaining = 0;
    this.flight.verticalSpeed = 0; this.flight.stopRoll(); this.vertical.airborne = false;
    this.boosting = this.drifting = this.handbrake = this.tucking = this.pushing = this.footbraking = false;
    this.handbrakeHeldTime = 0;
    this.challenge.outcome = 'lost'; this.challenge.reason = '触地坠毁，本次飞行未完成';
    this.challenge.combo = 0;
    this.opponents.cars.forEach(car => { car.speed = 0; car.boosting = car.usingNitro = false; });
  }

  private updateFlight(dt: number, controls: Controls) {
    const before = { ...this.position }; const startTime = this.elapsed;
    const beforeDistance = this.distance;
    this.elapsed += dt;
    if (this.isFlyingRider) {
      this.driftAngle = this.longboard.angle;
      this.drifting = this.handbrake && (this.longboard.style !== 'none' || this.longboard.switching) && this.speed > .5;
    }
    const sliding = this.isFlyingRider && this.handbrake;
    const boostTime = controls.nitro && !controls.brake && !sliding ? Math.min(dt, this.nitro / NITRO_DRAIN_PER_SECOND) : 0;
    this.boosting = boostTime > 0;
    this.nitro = clamp(this.nitro - boostTime * NITRO_DRAIN_PER_SECOND + (!controls.nitro ? FLIGHT_RECHARGE * dt : 0), 0, NITRO_CAPACITY);
    const maximum = this.vehicle.topSpeed * (this.isMixedJet ? 1 : FLIGHT_SPEED_MULTIPLIER) / 3.6 * (0.75 + this.integrity * 0.0025);
    const throttle = controls.throttle || this.autoThrottle || this.boosting;
    const thrust = this.vehicle.acceleration * (this.isMixedJet ? Math.max(0, 1 - this.speed / (maximum * 1.0656)) : 1);
    const acceleration = controls.brake ? -this.vehicle.braking
      : sliding ? -this.vehicle.braking * this.longboard.brakingStrength * HANDBRAKE_DECELERATION_SCALE
      : throttle ? thrust : this.challenge.combat ? 0 : -4;
    const limit = this.boosting ? maximum + (this.isMixedJet ? NITRO_SPEED_BONUS_KMH : FLIGHT_NITRO_SPEED_BONUS_KMH) / 3.6 : Math.max(maximum, this.speed - dt * 12);
    this.speed = clamp(this.speed + acceleration * dt + NITRO_ACCELERATION * boostTime, 0, limit);
    if (this.isMixedJet) {
      // Follow the road corridor without letting the pilot shortcut hairpins.
      const turn = Math.min(this.speed / 8, 1) * this.vehicle.steering / (1 + this.speed * .026);
      this.heading = this.travelHeading = angleDifference(this.heading - this.steerVisual * turn * dt, 0);
      const movement = moveWithinTrack(this.track, this.position, -Math.sin(this.heading) * this.speed,
        -Math.cos(this.heading) * this.speed, dt, vehicleClearance(this.vehicle), beforeDistance);
      this.distance = movement.road.distance; this.lane = movement.road.lane;
      if (movement.blocked) this.speed = Math.hypot(movement.vx, movement.vz);
      const ground = this.track.surfaceHeight(this.position.x, this.position.z, movement.road);
      this.position.y = ground + this.airHeight;
      const lift = controls.lift ?? Number(controls.drift);
      const atLimit = (lift < 0 && this.airHeight <= MIXED_ALTITUDE) || (lift > 0 && this.airHeight >= 18);
      this.flight.update(dt, this.position, this.speed, atLimit ? 0 : lift * .25,
        ground, ground + 18, flightBank(this.steerVisual));
      if (this.position.y < ground + MIXED_ALTITUDE) {
        this.position.y = ground + MIXED_ALTITUDE;
        this.flight.verticalSpeed = 0;
      }
      this.syncFlightPose(ground);
      this.peakSpeed = Math.max(this.peakSpeed, this.speed * 3.6);
      this.resolveTraffic(before, dt, startTime, movement.correctedStart, this.speed);
      return;
    }
    const space = this.track.definition.flight!;
    const turnScale = this.longboard.switching ? .55 : sliding ? 1.08 : 1;
    this.heading = angleDifference(this.heading - this.steerVisual * flightTurnRate(this.speed, this.vehicle.steering) * turnScale * dt, 0);
    this.travelHeading = this.heading;
    this.position.x -= Math.sin(this.heading) * this.speed * dt;
    this.position.z -= Math.cos(this.heading) * this.speed * dt;
    const floor = this.track.surfaceHeight(this.position.x, this.position.z);
    const lift = controls.lift ?? Number(!this.isFlyingRider && controls.drift);
    const impact = this.flight.update(dt, this.position, this.speed, lift, floor, space.ceiling, flightBank(this.steerVisual));
    if (this.track.definition.freeRoam) {
      // Clear the canopy and leave room for a full roll, even while descending.
      if (this.position.y < floor + 18) {
        this.position.y = floor + 18;
        this.flight.verticalSpeed = Math.max(0, this.flight.verticalSpeed);
      }
      this.syncFlightPose(floor);
      this.distance += this.speed * dt;
      this.peakSpeed = Math.max(this.peakSpeed, this.speed * 3.6);
      return;
    }
    if (impact !== null) {
      this.position.x = before.x + (this.position.x - before.x) * impact;
      this.position.z = before.z + (this.position.z - before.z) * impact;
      this.elapsed = startTime + dt * impact;
    }
    const frame = this.track.project(this.position.x, this.position.z, this.distance);
    this.distance = frame.distance; this.lane = frame.lane;
    this.lateralVelocity = this.speed * (-Math.sin(this.heading) * frame.rx - Math.cos(this.heading) * frame.rz);
    this.syncFlightPose();
    this.peakSpeed = Math.max(this.peakSpeed, this.speed * 3.6);
    if (impact !== null) { this.crashFlight(); return; }
    this.recordSplits(before, dt, beforeDistance);
    // Flying racers have independent airspace; overtakes do not inherit road barriers or ground collisions.
    this.opponents.update(this.elapsed - startTime, this, startTime);
    if (this.eventId === 'race') this.ghost.record(this, controls.brake);
  }

  private advanceRivalsOnly(dt: number) {
    if (this.isFlying || this.isMTB || (this.isLongboard && !this.isMixed)) {
      this.opponents.update(dt, this, this.elapsed);
      return;
    }
    this.moveRivals(this.#spectatorTraffic, dt, this.elapsed, false);
    observeVehicleContacts(this.#spectatorTraffic, dt, vehicleScrapes(this, this.elapsed));
  }

  private moveRivals(moves: TrafficMove[], dt: number, startTime: number, withPlayer: boolean) {
    const first = withPlayer ? 1 : 0;
    let count = first;
    for (const car of this.opponents.cars) {
      if (!car.active || car.finishTime !== null || car.fall) continue;
      // AI route coordinates are authoritative, including explicit test/grid placement.
      const move = moves[count++] ??= { id: car.id, vehicle: car.vehicle, heading: 0, before: { x: 0, y: 0, z: 0 },
        after: car.position, distance: 0, speed: 0 };
      move.car = car; move.distance = car.distance; move.speed = car.speed;
      this.track.positionInto(move.before, car.distance, car.lane);
      if (car.airborne) move.before.y = car.position.y;
    }
    moves.length = count;
    this.opponents.update(dt, this, startTime, withPlayer);
    let nearFinish = false;
    for (let i = first; i < count; i++) {
      const move = moves[i], car = move.car!;
      move.id = car.id; move.vehicle = car.vehicle; move.after = car.position;
      move.heading = car.heading + car.driftAngle;
      move.canFinish = car.distance >= this.track.length - 10;
      if (move.canFinish) nearFinish = true;
    }
    return nearFinish;
  }

  private resolveTraffic(before: TrackPoint, dt: number, startTime: number, correctedStart: boolean, approachSpeed: number) {
    const moves = this.#traffic;
    const player = moves[0] ??= { id: 'player', vehicle: this.vehicle, heading: 0, before, after: this.position,
      endsRace: true, distance: 0, speed: 0 };
    player.before = correctedStart ? this.position : before;
    player.after = this.position;
    player.heading = this.heading + this.driftAngle;
    player.canFinish = !correctedStart && this.splits.length === SECTORS - 1;
    const nearFinish = this.moveRivals(moves, dt, startTime, true) || player.canFinish;
    // Finish crossings can shorten the tick even when no bodies meet.
    if (nearFinish || mayHaveContact(moves, dt)) dt = this.solveTraffic(moves, dt, startTime, nearFinish);
    this.elapsed = startTime + dt;
    const traffic = this.downhillTraffic;
    if (traffic) {
      for (let i = 1; i < moves.length; i++) {
        const move = moves[i];
        this.opponents.checkDownhillContact(traffic, move.car!, move, startTime, this.elapsed);
      }
      if (!correctedStart) {
        player.heading += this.longboardPose.stanceYaw;
        traffic.fall = traffic.strike(this.track, this, player, startTime, this.elapsed, approachSpeed);
        if (traffic.fall) {
          dt = traffic.fall.startedAt - startTime;
          this.travelHeading = this.heading;
          this.lateralVelocity = 0;
          this.clearManeuver();
        }
      }
      sampleRailBalance(this.longboardPose, this.railBrush, this.elapsed);
    }
    if (!correctedStart) this.recordSplits(before, dt, this.distance, startTime);
  }

  private solveTraffic(moves: TrafficMove[], dt: number, startTime: number, nearFinish: boolean) {
    // Only contacted bodies need a mutable projection hint during the solver.
    let reference: Map<string, { distance: number; source: Race | Rival }> | undefined;
    const constrain = (body: CollisionResult) => {
      reference ??= new Map();
      let context = reference.get(body.id);
      if (!context) {
        const source = body.id === 'player' ? this : moves.find(move => move.id === body.id)!.car!;
        context = { distance: source.distance, source };
        reference.set(body.id, context);
      }
      const road = this.track.project(body.position.x, body.position.z, context.distance);
      const dx = body.position.x - road.x; const dz = body.position.z - road.z;
      const offset = Math.hypot(dx, dz); const limit = Math.max(0, this.track.boundaryEdge - vehicleClearance(context.source.vehicle));
      if (offset > limit) {
        const nx = dx / offset; const nz = dz / offset;
        body.position.x = road.x + nx * limit; body.position.z = road.z + nz * limit;
        const outward = Math.max(0, body.vx * nx + body.vz * nz);
        context.source.railImpact = Math.max(context.source.railImpact, outward);
        body.vx -= nx * outward; body.vz -= nz * outward;
      }
      context.distance = road.distance;
    };
    // The solver owns its working positions and only reads these endpoints.
    const result = resolveVehicleCollisions(moves, dt, constrain, nearFinish ? {
      frame: this.checkpointFrame(this.track.length), halfWidth: this.track.roadWidth / 2 + 1.4,
    } : undefined, this.isMTB || (this.isLongboard && !this.isMixed) ? undefined : vehicleScrapes(this, startTime));
    for (const body of result.bodies) {
      if (!body.collided && result.elapsed >= dt && body.finishTime === null) continue;
      if (body.id === 'player') {
        Object.assign(this.position, body.position);
        const road = this.track.project(this.position.x, this.position.z, this.distance);
        this.distance = road.distance; this.lane = road.lane;
        this.vertical.height = this.position.y;
        this.vertical.rebaseGround(this.track.surfaceHeight(this.position.x, this.position.z, road));
        this.position.y = this.vertical.height;
        if (body.collided) {
          const direction = !this.isLongboard && !this.isMTB && body.vx * -Math.sin(this.heading) + body.vz * -Math.cos(this.heading) < 0 ? -1 : 1;
          this.speed = Math.hypot(body.vx, body.vz) * direction;
          if (Math.abs(this.speed) > 0.001) this.travelHeading = Math.atan2(-body.vx * direction, -body.vz * direction);
          this.lateralVelocity = body.vx * road.rx + body.vz * road.rz;
          this.integrity = Math.max(0, this.integrity - Math.min(30, Math.max(0, body.impact - 2.5) * 0.7 / this.vehicle.durability));
        }
        continue;
      }
      const move = moves.find(move => move.id === body.id)!;
      const car = move.car!, { distance, speed } = move;
      Object.assign(car.position, body.position);
      const road = this.track.project(car.position.x, car.position.z, car.distance);
      car.distance = road.distance; car.lane = road.lane;
      car.vertical.height = car.position.y;
      car.vertical.rebaseGround(this.track.surfaceHeight(car.position.x, car.position.z, road));
      car.position.y = car.vertical.height; car.airHeight = car.vertical.clearance; car.airborne = car.vertical.airborne;
      if (body.collided) {
        car.speed = clamp(body.vx * road.tx + body.vz * road.tz, 0,
          (car.vehicle.topSpeed + (this.difficulty === 'hard' && car.vehicle.mode !== 'longboard' && car.vehicle.mode !== 'bicycle' ? NITRO_SPEED_BONUS_KMH : 0)) / 3.6);
        car.collisionVelocity.x = body.vx - road.tx * car.speed;
        car.collisionVelocity.z = body.vz - road.tz * car.speed;
        car.braking = car.speed < speed; car.planIn = 0;
        car.boosting = false; car.usingNitro = false; car.nitroCooldown = 0.8;
        car.drifting = false; car.driftPhase = 'exit'; car.driftCooldown = 0.6;
      }
      if (body.finishTime !== null && distance < this.track.length) {
        car.finishTime = startTime + body.finishTime;
        car.distance = this.track.length; car.speed = 0; car.braking = true;
        car.boosting = false; car.usingNitro = false; car.drifting = false;
        car.driftPhase = 'grip'; car.driftCooldown = 0;
        car.collisionVelocity.x = car.collisionVelocity.z = 0;
      }
    }
    return result.elapsed;
  }

  private checkpointFrame(distance: number) {
    if (!this.#gate || this.#gateDistance !== distance) {
      this.#gate = this.track.sample(distance, this.#gate);
      this.#gateDistance = distance;
    }
    return this.#gate;
  }

  private recordSplits(before: TrackPoint, dt: number, beforeDistance = this.distance, startTime = this.elapsed - dt) {
    // Ground checkpoints require a real crossing. Flight also resolves missed gates
    // with a time penalty so the next target and finish never require a return trip.
    let lastFraction = 0;
    while (this.splits.length < this.checkpointCount) {
      const gateDistance = this.nextCheckpointDistance;
      const gate = this.checkpointFrame(gateDistance);
      const from = (before.x - gate.x) * gate.tx + (before.z - gate.z) * gate.tz;
      const to = (this.position.x - gate.x) * gate.tx + (this.position.z - gate.z) * gate.tz;
      const crossedPlane = from < 0 && to >= -1e-7;
      // A distant bend can intersect the same infinite plane. Only resolve a miss
      // near that checkpoint or after forward route progress has gone beyond it.
      const nearGate = !this.isFlying || this.distance >= gateDistance - this.track.definition.flight!.radius - 10;
      const passedAlongRoute = this.isFlying && this.distance > gateDistance + 10 && this.distance > beforeDistance + 1e-7;
      if (!(crossedPlane && nearGate) && !passedAlongRoute) break;
      const fraction = Math.max(lastFraction, crossedPlane && nearGate ? clamp(-from / (to - from), 0, 1)
        : clamp((gateDistance + 10 - beforeDistance) / (this.distance - beforeDistance), 0, 1));
      lastFraction = fraction;
      const x = before.x + (this.position.x - before.x) * fraction;
      const z = before.z + (this.position.z - before.z) * fraction;
      const lane = (x - gate.x) * gate.rx + (z - gate.z) * gate.rz;
      let missed = false;
      if (this.isFlying) {
        const airGate = this.eventId === 'air-obstacles'
          ? movingFlightGate(this.track, this.splits.length, startTime + fraction * dt)
          : flightGates(this.track)[this.splits.length];
        missed = flightGateCrossing(before, this.position, airGate, this.track.definition.flight!.radius - FLIGHT_CLEARANCE) === null;
        if (missed) { this.penalty += FLIGHT_MISSED_GATE_PENALTY; this.missedFlightGates++; }
        else if (this.eventId === 'air-obstacles') {
          const lateral = (x - airGate.x) * airGate.rx + (z - airGate.z) * airGate.rz;
          const height = before.y + (this.position.y - before.y) * fraction - airGate.y;
          this.challenge.score += Math.hypot(lateral, height) <= 12 ? 300 : 100;
        }
      } else if (Math.abs(lane) > this.track.roadWidth / 2 + 1.4) break;
      const crossing = startTime + fraction * dt + this.penalty;
      const last = this.splits[this.splits.length - 1]?.total ?? 0;
      this.splits.push({ time: crossing - last, total: crossing, delta: crossing - this.targetTime * (this.splits.length + 1) / this.checkpointCount,
        ...(this.isFlying ? { missed } : {}) });
      if (this.splits.length === this.checkpointCount) {
        this.position.x = x; this.position.z = z;
        this.position.y = this.airborne ? before.y + (this.position.y - before.y) * fraction : gate.y;
        this.vertical.height = this.position.y;
        this.distance = this.track.length; this.lane = lane;
      }
    }
    if (this.splits.length === this.checkpointCount) {
      this.phase = 'finished'; this.drifting = false;
      this.finishCoastRemaining = this.spectating ? 0 : FINISH_COAST_SECONDS;
      this.finishCoastDistance = 0;
      this.boosting = false; this.tucking = false; this.pushing = false; this.footbraking = false;
      this.handbrake = false; this.handbrakeHeldTime = 0; this.driftDirection = 0;
      this.elapsed = this.splits[this.checkpointCount - 1].total - this.penalty;
    }
  }
}
