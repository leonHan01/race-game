import { DrivingFeedback, rainGrip, steeringRate, travelGrip, type LightMode } from './driving-feedback';
import { CITIES, CITY_CLEARANCE, nearestCityStreet, onCityStreet } from '../content/city-maps';
import { motorAcceleration } from './powertrain';
import { bikeAcceleration, bikeAction, bikeNitroAcceleration, bikeTrickAmount, isBikeRotation, BIKE_JUMP_SPEED, STANDING_EFFORT, type BikeTrick } from './mountain-bike';
import { RoadRide } from './road-ride';
import { marshMud, marshOffset, mudTrials } from './mud-flats';
import { CrawlDrive } from './crawling';
import { climbTrails, mudDepth } from './climb-trails';
import { frontRack, rearSteering, Suspension } from './suspension';
import { SUMMIT_Z, trailOffset } from './mountain';
import { creekDepth, rangeLaunchVelocity, terrainPitch } from './free-roam';
import { clamp, SECTORS, Track, type TrackFrame, type TrackPoint } from './track';
import { DEFAULT_CAR, getMountainBike, getOffroader, getVehicle, roadMargin, vehicleClearance, type VehicleDefinition } from '../content/vehicles';
import { isMixedAircraft, MIXED_ALTITUDE, mixedRivals, mixedVehicle, type MixedVehicleId } from '../content/mixed';
import { Opponents, RIVAL_DRIVERS, type Rival } from './opponents';
import type { AIDifficulty, Difficulty } from '../content/difficulties';
import type { RaceMode } from '../content/modes';
import { longboardAcceleration, PUSH_SPEED_LIMIT } from './longboard';
import { LongboardMotion, pickBrake, pickFinishTrick, sampleRailBalance, type FinishTrick, type RailBrush } from './longboard-motion';
import { DownhillTraffic, FALL_SECONDS, updateRailBrush } from './downhill-traffic';
import { GRAVITY, VerticalMotion } from './vertical-motion';
import { moveWithinTrack, railLimit } from './track-collision';
import { BodyDamage, effectiveDurability, impactLoss } from './body-damage';
import { updateScrapes, vehicleScrapes, type Scrape } from './scrapes';
import { mayHaveContact, observeVehicleContacts, resolveVehicleCollisions, type CollisionResult, type VehicleMovement } from './vehicle-collision';
import { RaceGhost } from './ghost';
import { NITRO_CAPACITY, NITRO_DRAIN_PER_SECOND, NITRO_CHARGE_PER_SECOND, NITRO_ACCELERATION, NITRO_SPEED_BONUS_KMH } from './nitro';
import { FlightMotion, flightGates, flightGateCrossing, flightTurnRate, flightBank, FLIGHT_RECHARGE, FLIGHT_CLEARANCE, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH } from './flight';
import { eventStageAllowed, type EventId } from '../content/events';
import { FREE_FLIGHT_CEILING } from '../content/free-roam';
import { getAircraft, usesFlight } from '../content/aircraft';
import { FLIGHT_MISSED_GATE_PENALTY } from './flight';
import { airframeContactSource, getAirframe } from '../content/airframes';

export const MAX_REVERSE_SPEED_KMH = 30;
const FREE_FLIGHT_CLEARANCE = 18;
export const FINISH_COAST_SECONDS = 2.5;
export { NITRO_SPEED_BONUS_KMH } from './nitro';
const FORWARD_BRAKE_DECELERATION_SCALE = 1.15;
const HANDBRAKE_DECELERATION_SCALE = 0.46;
const DRIFT_BRAKE_MULTIPLIER = 1.15;
const BOARD_SLIDE_DECELERATION_SCALE = 0.4;
const COLLISION_SPEED_LOSS_SCALE = 0.4;

const angleDifference = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export type Phase = 'menu' | 'countdown' | 'racing' | 'paused' | 'finished';
export type { Difficulty } from '../content/difficulties';
export interface Controls { cruise?: boolean; throttle: boolean; brake: boolean; steering: number; drift: boolean; nitro: boolean; tuck?: boolean; dive?: boolean; standPedal?: boolean; standupSlide?: boolean; lift?: number }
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
  private courseExitDistance?: number;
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
  standingPedal = false;
  bikeTrick?: BikeTrick;
  trickAmount = 0;
  private trickStart = 0;
  footbraking = false;
  private driftDirection = 0;
  private driftEntrySpeed = 0;
  private releaseGripRate = 4.8;
  steerVisual = 0;
  lateralVelocity = 0;
  railImpact = 0;
  railBrush?: RailBrush;
  readonly scrapes = new Map<string, Scrape>();
  readonly damage = new BodyDamage();
  integrity = 100;
  splits: Split[] = [];
  peakSpeed = 0;
  driftTime = 0;
  penalty = 0;
  missedFlightGates = 0;
  crashed = false;
  difficulty: Difficulty = 'medium';
  aiDifficulty: AIDifficulty = 'auto';
  get hasRoadAI() { return !this.isFree && (this.isMixed || this.isMini || this.mode === 'classic'); }
  get roadAILevel() { return this.aiDifficulty === 'auto' ? this.difficulty : this.aiDifficulty; }

  readonly feedback = new DrivingFeedback();
  rain = false;
  lights: LightMode = 'auto';
  get motorized() { return !this.isAircraft && !this.isDownhillRider; }
  get kerbs() { return this.ride?.kerbs ?? this.suspension?.kerbs; }
  get crashRoll() { return this.feedback.roll; }

  applyDrivingSettings(settings: { rain?: boolean; difficulty: Difficulty; aiDifficulty?: AIDifficulty; autoThrottle: boolean; vehicleDamage?: boolean }) {
    this.rain = !!settings.rain;
    this.difficulty = settings.difficulty;
    this.aiDifficulty = this.hasRoadAI ? settings.aiDifficulty ?? 'auto' : 'auto';
    this.autoThrottle = settings.autoThrottle;
    this.setVehicleDamage(settings.vehicleDamage ?? true);
  }

  setVehicleDamage(enabled: boolean) {
    this.damage.setEnabled(enabled);
    if (!enabled && this.motorized) this.integrity = 100;
  }

  private loseIntegrity(amount: number) {
    if (this.damage.enabled || !this.motorized) this.integrity = Math.max(0, this.integrity - amount);
  }

  autoThrottle = false;
  mode: RaceMode = 'classic';
  readonly targetTime: number;
  opponents: Opponents;
  readonly suspension?: Suspension;
  readonly ride?: RoadRide;
  reachedPass = false;
  readonly crawl = new CrawlDrive();

  mountainAction(action: string) {
    const chassis = this.suspension;
    if (!chassis || this.phase !== 'racing') return;
    const drive = this.crawl;
    if (!this.track.definition.offroad && (action === 'climb-trail' || action === 'winch')) return;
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
  readonly eventId: EventId;
  readonly mixedVehicleId?: MixedVehicleId;

  constructor(readonly track: Track, readonly vehicle: VehicleDefinition = track.definition.offroad
    ? getOffroader('ibex') : track.definition.flight ? getAircraft('falcon') : getVehicle(DEFAULT_CAR), event: EventId = 'race') {
    this.eventId = eventStageAllowed(event, track.definition) ? event : track.definition.freeRoam ? 'free' : 'race';
    if (track.definition.venue?.kind === 'desk') this.mode = 'mini';
    else if (this.isFree ? vehicle.mode === 'bicycle' : track.definition.bikeTrail) {
      this.mode = 'mtb';
      this.vehicle = getMountainBike(vehicle.id);
    } else if (this.isMixed) {
      const entrant = mixedVehicle(vehicle.id, isMixedAircraft(vehicle));
      this.vehicle = entrant;
      this.mixedVehicleId = entrant.mixedId;
    } else if (this.isFree && vehicle.suspension) {
      this.mode = 'mountain';
      this.vehicle = getOffroader(vehicle.id);
      this.suspension = new Suspension(this.vehicle.suspension!, track);
      this.suspension.rocks.onImpact = (speed, x, y, z, nx, nz) =>
        this.damage.hit('player', this.vehicle, this.elapsed, speed, x, y, z, nx, nz);
    } else if (vehicle.mode === 'longboard') {
      this.mode = 'downhill';
      if (!this.isFree && track.definition.downhill) this.downhillTraffic = new DownhillTraffic();
    }
    else if (usesFlight(track.definition, vehicle)) { this.mode = 'flight'; this.vehicle = getAircraft(vehicle.id); }
    if (!this.isAircraft && !this.suspension) this.ride = new RoadRide(track, this.vehicle);
    if (this.isFlyingRider) this.longboard.chooseBrake = pickBrake;
    this.flight = new FlightMotion(this.isAircraft ? airframeContactSource(getAirframe(this.vehicle.id), this.longboard) : undefined);
    this.targetTime = track.length / track.definition.goldSpeed;
    this.opponents = this.createOpponents();
    this.reset();
  }
  private createOpponents() {
    const lineup = this.mixedVehicleId ? mixedRivals(this.mixedVehicleId, RIVAL_DRIVERS.length) : undefined;
    return new Opponents(this.track, this.vehicleMode, lineup, this.vehicle.id);
  }
  get standings() { return this.isFree ? [] : this.opponents.standings(this); }
  get rank() { return this.isFree ? 0 : this.opponents.playerRank(this); }
  get stageId() { return this.track.definition.id; }
  get vehicleId() { return this.vehicle.id; }
  get vehicleMode() { return this.vehicle.mode; }
  get isMini() { return this.mode === 'mini'; }
  get isMixed() { return this.eventId === 'mixed'; }
  get isMixedJet() { return this.isMixed && isMixedAircraft(this.vehicle); }
  get isAircraft() { return this.isFlying || this.isMixedJet; }
  get isFree() { return this.eventId === 'free'; }
  get hasCourseRecovery() {
    return this.isFree && !!this.track.definition.freeCourse && !this.track.definition.flight && !this.isFlying;
  }
  get isMTB() { return this.vehicle.mode === 'bicycle'; }
  get isMountain() { return !!this.suspension; }
  get isPass() { return this.track.definition.offroad === 'granite'; }
  get isMarsh() { return this.track.definition.offroad === 'mud'; }
  trialName(index: number) { return this.isMarsh ? mudTrials[index] : climbTrails[index].name; }
  get mudLevel() {
    const { x, z } = this.position;
    return this.isMarsh ? marshMud(x, z) : this.isPass ? mudDepth(x, z) : 0;
  }
  get waterDepth() { return this.isPass && !this.airborne ? creekDepth(this.position.x, this.position.z) : 0; }
  get isLongboard() { return this.vehicle.mode === 'longboard'; }
  get isDownhillRider() { return this.isLongboard || this.isMTB; }
  get followCameraKey(): 'miniCamera' | 'longboardCamera' | 'vehicleCamera' | undefined {
    if (this.spectating || this.isAircraft || this.isMountain) return undefined;
    if (this.isMini) return 'miniCamera';
    return this.isDownhillRider ? 'longboardCamera' : 'vehicleCamera';
  }
  get isSkyboard() { return this.isAircraft && this.vehicleId === 'skyboard'; }
  get isMagicRide() { return this.isAircraft && (this.vehicleId === 'carpet' || this.vehicleId === 'cloud' || this.vehicleId === 'sword'); }
  get isFlyingRider() { return this.isSkyboard || this.isMagicRide; }
  get isBoard() { return this.isLongboard || this.isFlyingRider; }
  get isFlying() { return this.mode === 'flight'; }
  get flightCeiling() { return this.isFree ? FREE_FLIGHT_CEILING : this.track.definition.flight!.ceiling; }
  get checkpointCount() { return this.isFree ? 0 : this.isFlying ? this.track.definition.flight!.gates : SECTORS; }
  get longboardPose() { return this.longboard.pose; }
  get groundFinish() {
    return this.phase === 'finished' && !this.isAircraft && !this.spectating && !this.crashed
      && this.checkpointCount > 0 && this.splits.length === this.checkpointCount;
  }
  get celebrating() { return this.groundFinish && this.isDownhillRider; }
  get descent() { return Math.max(0, this.track.elevation(0) - this.position.y); }
  get gearCount() { return this.vehicle.gears ?? this.vehicle.velocity?.gears ?? 6; }
  get topSpeedKmh() { return this.vehicle.topSpeed; }
  get gearSpeed() { return this.vehicle.electric ? this.topSpeedKmh : this.topSpeedKmh * (this.isFlying ? FLIGHT_SPEED_MULTIPLIER : 1) / this.gearCount; }
  get progress() { return this.isFree ? 0 : this.isFlying ? this.splits.length / this.checkpointCount : clamp(this.distance / this.track.length, 0, 1); }
  get totalTime() { return this.elapsed + this.penalty; }
  get gear() {
    if (this.speed < -0.5) return -1;
    if (this.speed < 0.5) return 0;
    if (this.vehicle.electric) return 1;
    // A conversion back to km/h can land one rounding error below a shift point.
    return Math.min(this.gearCount, 1 + Math.floor(this.speed * 3.6 / this.gearSpeed + 1e-10));
  }
  get engineRevs() {
    if (this.damage.engine('player')?.blast) return 0;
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
  get unlimitedNitro() { return this.isLongboard || this.isMTB; }
  get nitroCharging() {
    if (this.airborne || this.phase !== 'racing' || this.nitro >= NITRO_CAPACITY) return false;
    return !this.unlimitedNitro && this.drifting && this.speed > 6 && this.driftIntensity > 0.08;
  }

  /** Explicit placement for the starting grid and recovery. */
  placeOnTrack(distance: number, lane = 0, heading?: number) {
    this.distance = distance; this.lane = lane;
    this.position = { x: 0, y: 0, z: 0 };
    const roadHeading = this.track.positionInto(this.position, distance, lane);
    heading ??= roadHeading;
    const city = this.track.definition.city;
    if (city) {
      const starts = CITIES[city].starts;
      const start = starts[this.track.cityStart] ?? starts[0];
      this.position.x = start.x; this.position.z = start.z;
    }
    if (this.isFree && !this.isFlying && this.stageId === 'open-sky') {
      // The original flight start is above water. Start ground vehicles on the island.
      this.position.x = 120;
      this.position.z = 96;
    }
    if (!this.isFlying || this.isFree) {
      this.position.y = this.track.surfaceHeight(this.position.x, this.position.z, this.isMini ? distance : undefined) + (this.isFlying ? 130 : 0);
    }
    const pitch = this.isFree && !this.isFlying ? terrainPitch(this.track, this.position.x, this.position.z, heading)
      : this.track.hasJumps || this.isMTB ? Math.atan(this.track.grade(distance) * Math.cos(heading - roadHeading)) : 0;
    this.alignVehicle(heading, pitch);
  }

  private alignVehicle(heading: number, pitch: number) {
    this.courseExitDistance = undefined;
    this.bikeTrick = undefined;
    this.trickAmount = 0;
    this.heading = heading; this.travelHeading = heading; this.lateralVelocity = this.railImpact = 0;
    this.railBrush = undefined;
    this.feedback.reset();
    this.scrapes.clear();
    this.longboardPose.railSway = this.longboardPose.railBrace = 0;
    this.vertical.reset(this.position.y, pitch);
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

  /** Keep trip totals across maps. Only carry world coordinates within the same map. */
  continueFreeRoam(previous: Race) {
    if (!this.isFree || !previous.isFree) throw new Error('Only free exploration supports live changes');
    this.difficulty = previous.difficulty;
    this.autoThrottle = previous.autoThrottle;
    this.setVehicleDamage(previous.damage.enabled);
    this.rain = previous.rain;
    this.lights = previous.lights;
    this.distance = previous.distance;
    this.elapsed = previous.elapsed;
    this.peakSpeed = previous.peakSpeed;
    this.driftTime = previous.driftTime;
    this.phase = 'racing';
    if (previous.vehicle.id === this.vehicle.id && !this.isFlying && !previous.isFlying) this.damage.carryPlayer(previous.damage);
    if (this.track !== previous.track) {
      // The new map already placed this vehicle at its ground or flight start.
      this.nitro = previous.nitro;
      if (this.damage.enabled || !this.motorized) this.integrity = previous.integrity;
      return;
    }
    let { x, z } = previous.position;
    const { y } = previous.position;
    const city = this.track.definition.city;
    if (city && !this.isFlying && !onCityStreet(city, x, z, vehicleClearance(this.vehicle))) {
      ({ x, z } = nearestCityStreet(city, x, z));
    }
    const floor = this.track.surfaceHeight(x, z);
    this.position = { x, z, y: this.isFlying ? Math.max(y, floor + (city ? 130 : FREE_FLIGHT_CLEARANCE)) : floor };
    this.alignVehicle(previous.heading, this.isFlying ? 0 : terrainPitch(this.track, x, z, previous.heading));

    // Continue a jump between ground vehicles. Leaving an aircraft lands directly below it.
    if (!this.isFlying && !previous.isFlying && previous.airborne && y > this.position.y) {
      this.vertical.launch(previous.vertical.velocity);
      this.vertical.airTime = previous.vertical.airTime;
      this.vertical.clearance = y - this.position.y;
      this.position.y = this.vertical.height = y;
      if (this.suspension) {
        this.suspension.height = y;
        this.suspension.velocity = this.vertical.velocity;
        this.suspension.contacts = 0;
      }
    }
    const maxSpeed = this.vehicle.topSpeed * (this.isFlying ? FLIGHT_SPEED_MULTIPLIER : 1);
    const minSpeed = this.isFlying || this.isDownhillRider ? 0 : -MAX_REVERSE_SPEED_KMH;
    this.speed = clamp(previous.speed, minSpeed / 3.6, maxSpeed / 3.6);
    if (previous.cameraOrbit) {
      this.cameraOrbit = { ...previous.cameraOrbit };
      if (!this.isFlying) this.cameraOrbit.pitch = Math.max(0, this.cameraOrbit.pitch);
    }
    this.cameraDistanceScale = previous.cameraDistanceScale;
    this.zoomCamera(0);
    if (this.isMountain && previous.isMountain) this.mountainCamera = previous.mountainCamera;
    this.reachedPass = previous.reachedPass;
    this.crawl.completed = previous.crawl.completed;
    this.crawl.lane = previous.crawl.lane;
    this.crawl.gates = previous.crawl.gates;
  }

  reset(recovering = false) {
    if (!recovering) {
      this.damage.clear();
      this.suspension?.rocks.reset();
    }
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
    this.nitro = this.isMixed || this.isFlying || this.unlimitedNitro ? NITRO_CAPACITY : 0; this.boosting = false; this.tucking = false; this.pushing = false; this.standingPedal = false; this.footbraking = false;
    this.driftDirection = 0; this.driftEntrySpeed = 0; this.releaseGripRate = 4.8;
    this.lateralVelocity = 0; this.integrity = 100;
    this.splits = []; this.peakSpeed = 0; this.driftTime = 0; this.penalty = 0; this.missedFlightGates = 0; this.crashed = false;
    this.placeOnTrack(0);
    this.opponents.reset(this.roadAILevel);
    if (this.isFree) for (const car of this.opponents.cars) car.active = false;
    if (!this.isFree) this.ghost.reset(this);
  }
  start() {
    if (this.isMixed) this.opponents = this.createOpponents();
    this.reset();
    this.phase = this.isFree ? 'racing' : 'countdown';
  }
  pause() {
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.previousPhase = this.phase;
      this.phase = 'paused';
      this.drifting = false;
      this.boosting = false; this.tucking = false; this.pushing = false; this.standingPedal = false; this.footbraking = false;
      this.handbrake = false; this.handbrakeHeldTime = 0; this.driftDirection = 0;
    }
  }
  resume() { if (this.phase === 'paused') this.phase = this.previousPhase; }
  private travelGrade() {
    return this.isFree
      ? Math.tan(terrainPitch(this.track, this.position.x, this.position.z, this.travelHeading))
      : this.track.grade(this.distance, this.isMTB ? 1.3 : 5) * Math.cos(this.travelHeading - this.track.headingAt(this.distance));
  }
  get canJumpBike() {
    return this.isMTB && this.phase === 'racing' && !this.spectating && !this.feedback.overturned && !this.airborne;
  }
  jumpBike() {
    if (!this.canJumpBike) return false;
    this.boosting = this.tucking = this.pushing = this.standingPedal = this.drifting = false;
    return this.vertical.launch(this.speed * this.travelGrade() + BIKE_JUMP_SPEED);
  }
  get canTrickBike() {
    return this.isMTB && this.phase === 'racing' && !this.spectating && !this.feedback.overturned && this.airborne && !this.bikeTrick;
  }
  get canRotateBike() {
    return this.canJumpBike || (this.canTrickBike && (this.vertical.airTime === 0 || this.vertical.remainingAirTime >= .32));
  }
  rotateBike(trick: 'frontFlip' | 'backFlip' | 'spinLeft' | 'spinRight') {
    if (!this.canRotateBike) return false;
    if (!this.airborne) this.jumpBike();
    return this.startBikeTrick(trick);
  }
  startBikeTrick(trick: BikeTrick) {
    if (!this.canTrickBike || (isBikeRotation(trick) && !this.canRotateBike)) return false;
    this.bikeTrick = trick;
    this.trickStart = this.vertical.airTime;
    this.trickAmount = 0;
    return true;
  }
  private updateBikeTrick(dt: number) {
    if (!this.bikeTrick) return;
    this.trickAmount = bikeTrickAmount(this.bikeTrick, this.vertical, dt, this.trickAmount, this.trickStart);
    if (!this.airborne) this.bikeTrick = undefined;
  }
  switchLongboardStance() {
    return this.phase === 'racing' && !this.spectating && !this.feedback.overturned && (this.isFlyingRider || (this.isLongboard && !this.airborne))
      && this.longboard.requestSwitch(this.speed, this.steerVisual);
  }
  rollFlight(steering = this.steerVisual) {
    return this.isAircraft && this.phase === 'racing' && !this.spectating && !this.crashed
      && this.flight.requestRoll(steering);
  }

  // Preserve velocity along the wall and rebound weakly across it. Unloaded
  // tyres cannot redirect the car back into the same wall on the next tick.
  private deflectRoll(vx: number, vz: number, nx: number, nz: number) {
    const outward = vx * nx + vz * nz;
    if (outward <= 0) return;
    const direction = Math.sign(this.speed);
    vx -= 1.2 * outward * nx;
    vz -= 1.2 * outward * nz;
    this.speed = direction * Math.hypot(vx, vz);
    this.travelHeading = Math.atan2(-vx * direction, -vz * direction);
  }

  private respawnAfterRoll() {
    if (!this.isFree) {
      // A missed gate still needs a real crossing. Never award it on relocation.
      const distance = this.distance >= this.nextCheckpointDistance ? this.nextCheckpointDistance - 8 : this.distance;
      this.placeOnTrack(Math.max(0, distance));
    } else {
      // Free roam counts trip mileage, not distance along a particular road.
      const { city, freeCourse } = this.track.definition;
      const p = this.position;
      let heading = this.heading;
      if (city) {
        const road = nearestCityStreet(city, p.x, p.z);
        p.x = road.x; p.z = road.z;
        heading = road.heading + (Math.cos(this.heading - road.heading) < 0 ? Math.PI : 0);
      } else if (freeCourse) {
        // A long slide can cross another branch of a hairpin.
        const distance = this.courseExitDistance ?? this.track.project(p.x, p.z).distance;
        heading = this.track.positionInto(p, clamp(distance, 0, this.track.length));
      }
      p.y = this.track.surfaceHeight(p.x, p.z);
      this.lane = 0;
      this.alignVehicle(heading, terrainPitch(this.track, p.x, p.z, heading));
    }
    this.speed = 0;
    this.clearManeuver();
    this.feedback.blinkAfterRescue();
    if (this.eventId === 'race') this.ghost.record(this, false, true, true);
  }

  recover() {
    if (this.phase !== 'racing' || this.downhillTraffic?.fall) return;
    // Recovery jumps across the road without traversing intervening debris.
    this.damage.relocate('player');
    const overturned = this.feedback.overturned;
    if (this.isFree) {
      const { distance, elapsed, nitro, peakSpeed, reachedPass, lowRange, mountainCamera, cameraOrbit, cameraDistanceScale } = this;
      const { completed, frontLock, rearLock, steering } = this.crawl;
      this.reset(true);
      if (overturned) this.feedback.blinkAfterRescue();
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
    if (overturned) this.feedback.blinkAfterRescue();
    this.ghost.record(this, false, true, true);
  }

  private clearManeuver() {
    this.longboard.reset(true);
    this.boosting = false; this.tucking = false; this.pushing = false; this.standingPedal = false; this.footbraking = false;
    this.drifting = false; this.driftAngle = 0; this.steerVisual = 0;
    this.handbrake = false; this.handbrakeHeldTime = 0;
    this.driftDirection = 0; this.driftEntrySpeed = 0; this.releaseGripRate = 4.8;
  }

  /** Fixed-step arcade rally handling. All state is independent of WebGL. */
  update(dt: number, controls: Controls) {
    if (dt <= 0) return;
    this.updateDriving(dt, controls);
    if (this.damage.hasEngineDamage) {
      const time = this.elapsed + (this.groundFinish ? FINISH_COAST_SECONDS - this.finishCoastRemaining : 0);
      const impact = this.damage.advance(time,this);
      if (impact) this.loseIntegrity(impactLoss(this.vehicle, impact));
      if (this.damage.engine('player')?.blast) {
        this.integrity = 0;
        this.feedback.engineLoad = 0;
      }
    }
    if (this.celebrating && !this.finishTrick) {
      this.finishTrick = pickFinishTrick(this.previousTrick);
      this.previousTrick = this.finishTrick;
    }
    if (this.phase === 'racing' && !this.isFree && !this.isFlying) {
      // A pack collision can push a rival into the fence after its own movement.
      if (this.isMTB || this.isMixed) for (const rider of this.opponents.cars) {
        if (rider.vehicle.mode !== 'bicycle') continue;
        if (!rider.railBrush && !rider.railImpact) continue;
        if (rider.airborne || !rider.active || rider.finishTime !== null) rider.railBrush = undefined;
        else updateRailBrush(this.track, rider, this.elapsed - dt, this.elapsed, rider.lapSpeed);
      }
      updateScrapes(this);
    }
  }

  private updateDriving(dt: number, controls: Controls) {
    if (dt <= 0) return;
    if (this.phase === 'finished' && this.finishCoastRemaining > 0) {
      this.coastPastFinish(Math.min(dt, this.finishCoastRemaining));
      return;
    }
    if (this.phase === 'countdown') {
      // Manual revving on the grid never applies drive to the wheels.
      if (this.vehicleMode === 'car' && !this.isAircraft && !this.vehicle.electric) {
        this.feedback.engineLoad = controls.throttle && !controls.brake ? 1 : 0;
      }
      this.countdown -= dt;
      if (this.countdown <= 0) this.phase = 'racing';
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
      if (this.opponents.cars.every(car => {
        if (car.finishTime !== null) return true;
        const engine = this.damage.engine(car.id);
        return engine?.blast && !engine.burning;
      })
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
    if (this.motorized || this.hasCourseRecovery) {
      if (this.feedback.tick(dt)) this.respawnAfterRoll();
      if (this.feedback.overturned) {
        // Keep the clock, momentum and contact solver running while the tyres are unloaded.
        controls = { ...idleControls(), cruise: controls.cruise };
        this.steerVisual = 0;
        this.drifting = false;
        this.crawl.anchor = undefined;
      }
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
      const push = !this.feedback.overturned && (controls.throttle || this.autoThrottle) && !tuck && this.speed < PUSH_SPEED_LIMIT;
      this.longboard.update(dt, {
        speed: this.speed, steering, slide, standup: slide && !controls.drift,
        brake: controls.brake, tuck, push, dive: this.isLongboard && controls.dive,
      });
      this.handbrake = slide || this.longboard.switching;
      this.footbraking = controls.brake;
      this.tucking = tuck && !controls.brake && !this.handbrake;
      this.pushing = push && !controls.brake && !this.handbrake;
    } else if (this.isMTB) {
      this.handbrake = controls.drift;
      this.footbraking = controls.brake;
      const action = bikeAction(controls, this.speed, this.airborne, this.autoThrottle && !this.feedback.overturned);
      this.tucking = action === 'tuck';
      this.standingPedal = action === 'standing';
      this.pushing = this.standingPedal || action === 'seated';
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
    const engine = this.damage.engine('player');
    const output = engine?.output ?? 1;
    const condition = (0.75 + this.integrity * 0.0025) * (engine?.speedScale ?? 1);
    const ratedSpeed = this.topSpeedKmh / 3.6;
    const maximumSpeed = ratedSpeed * condition;
    const canBoost = !engine?.burning && !engine?.blast && controls.nitro && !controls.brake && !this.handbrake && !this.airborne && !this.lowRange && this.speed >= 0;
    const boostTime = !canBoost ? 0 : this.unlimitedNitro ? dt : Math.min(dt, this.nitro / NITRO_DRAIN_PER_SECOND);
    this.boosting = boostTime > 0;
    this.nitro = this.unlimitedNitro ? NITRO_CAPACITY : clamp(this.nitro - boostTime * NITRO_DRAIN_PER_SECOND, 0, NITRO_CAPACITY);
    // Bikes keep the same ceiling under nitro. Other vehicles shed the bonus gradually.
    const speedLimit = this.isMTB ? maximumSpeed
      : boostTime > 0 ? Math.max(maximumSpeed + NITRO_SPEED_BONUS_KMH / 3.6 * condition,
        engine ? this.speed - 12 * dt : 0)
      : Math.max(maximumSpeed, this.speed - (this.airborne ? 0 : 12 * dt));
    const cruiseDrive = this.feedback.cruise(controls, this.speed, this.motorized && !!this.track.definition.city);
    const throttle = !engine?.blast && !this.feedback.overturned && (controls.throttle || (this.autoThrottle && !this.feedback.cruiseBlocked) || this.boosting || this.feedback.cruising);
    const previousGear = this.gear;
    const wet = rainGrip(this.track.definition, this.motorized && this.rain, this.speed);
    const oldSpeed = this.speed, oldCourse = this.travelHeading;
    const previousBodyHeading = this.heading + this.driftAngle;
    const wading = Math.min(1, this.waterDepth / .36);
    const mud = this.mudLevel;
    if (controls.brake || !this.lowRange) this.crawl.anchor = undefined;
    const tow = this.suspension && this.crawl.pullHeading(this.position, this.heading+this.driftAngle, this.suspension.spec.nose);
    const rough = this.isMarsh ? clamp((Math.abs(marshOffset(this.position.x, this.position.z)) - 8) / 10, 0, 1)
      : this.isPass ? clamp((trailOffset(this.position.x, this.position.z) - 4) / 11, 0, 1) : 0;
    const gravityDriven = this.isLongboard || this.isMTB;
    const grade = gravityDriven ? this.travelGrade() : 0;
    const reversing = !engine?.blast && !this.airborne && !gravityDriven && controls.brake && !this.handbrake && this.speed <= 0;
    const stopping = controls.brake || this.handbrake || (this.speed < 0 && throttle);
    // Keep route warnings on the base tune so the extra stopping margin stays with the player.
    const brakeScale = this.speed > 0 && controls.brake ? FORWARD_BRAKE_DECELERATION_SCALE : 1;
    const braking = this.vehicle.braking * Math.sqrt(this.track.definition.grip) * wet * brakeScale;
    // The slide direction stays latched while the handbrake is held, even with neutral steering.
    const driftScale = this.driftDirection !== 0 && this.speed > 0.5 ? DRIFT_BRAKE_MULTIPLIER : 1;
    const handbrakeDeceleration = (this.vehicleMode === 'motorcycle' ? 15 : 18) * HANDBRAKE_DECELERATION_SCALE * wet * driftScale;
    const motor = motorAcceleration(this.vehicle, this.speed, this.isMixed);
    const acceleration = this.isMixed && gravityDriven && !stopping
      ? throttle || this.tucking || this.standingPedal ? this.vehicle.acceleration * (1 - this.speed / (maximumSpeed * 1.0656)) : -Math.min(2, this.speed / dt)
      : this.isLongboard ? longboardAcceleration(this.speed, grade, this.pushing, this.tucking, controls.brake, this.handbrake, this.longboard.brakingStrength, this.vehicle)
      : this.isMTB ? bikeAcceleration(this.vehicle, this.speed, grade, this.pushing, this.tucking, controls.brake, this.handbrake,
        this.standingPedal ? STANDING_EFFORT : 1)
      : reversing ? -motor * 0.45
      : this.feedback.cruising && !engine?.blast && !stopping ? cruiseDrive
      : stopping ? -Math.sign(this.speed) * (this.handbrake && !controls.brake ? handbrakeDeceleration : braking)
      : throttle ? motor * (1 - this.speed / (ratedSpeed * 1.0656)) : -Math.sign(this.speed) * 5;
    const handbrakeScale = this.isLongboard && this.handbrake && !controls.brake ? BOARD_SLIDE_DECELERATION_SCALE : 1;
    // Tyre inputs resume on contact; airborne momentum only loses a little to drag.
    // Brakes and coasting stop at zero; changing drive direction takes the next tick.
    const reverseLimit = -MAX_REVERSE_SPEED_KMH / 3.6 * condition;
    const minimumSpeed = gravityDriven ? 0 : reversing
      ? (engine ? Math.min(reverseLimit,this.speed + 12*dt) : reverseLimit) : Math.min(0, this.speed);
    const maximumSpeedThisStep = this.speed < 0 ? 0 : speedLimit;
    const faults = this.damage.wheels('player');
    const grounded = !this.airborne && !this.feedback.overturned ? faults : undefined;
    // Reduce powered thrust (including reverse and cruise), never service
    // braking, gravity, airborne momentum or a recovery winch.
    let drive = acceleration * handbrakeScale;
    if (engine && (reversing || (throttle && !stopping && drive > 0))) drive *= output;
    if (grounded) {
      drive *= stopping && !reversing ? grounded.brake : grounded.drive;
      drive -= this.speed * grounded.drag;
    }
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
    const boostGrip = (this.isMarsh && this.suspension && boostTime ? this.suspension.boostGrip : 1)
      * (grounded?.drive ?? 1) * output;
    this.speed = this.feedback.overturned ? this.feedback.slideSpeed(this.speed, dt)
      : clamp(this.speed + (this.airborne ? -this.speed * 0.035 : drive) * dt
        + (this.isMTB ? bikeNitroAcceleration(this.speed) : NITRO_ACCELERATION) * boostTime * boostGrip, minimumSpeed, maximumSpeedThisStep);
    // The winch pulls on the chassis directly, even when every tyre is buried.
    if (this.isMarsh && this.suspension && !this.airborne && tow === undefined) {
      this.speed = this.suspension.resistMud(this.speed, dt, this.lowRange, this.crawl.frontLock, this.crawl.rearLock);
    }
    if (this.vehicleMode === 'car') {
      // Use the actual drive request. Speed alone cannot distinguish coasting
      // downhill from pulling up a slope or holding speed at the limiter.
      this.feedback.engineLoad = reversing ? .45 : stopping || !throttle ? 0
        : this.feedback.cruising ? clamp(.16 + cruiseDrive / motor, 0, .65) : 1;
      if (!this.airborne && previousGear > 0 && this.gear > previousGear) {
        this.feedback.shiftCut = this.feedback.engineLoad;
      }
    }
    if (this.motorized) this.feedback.updateExhaust(this, dt, previousGear, throttle && !stopping);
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
    if (this.nitroCharging) {
      const rate = NITRO_CHARGE_PER_SECOND * this.driftIntensity;
      this.nitro = Math.min(NITRO_CAPACITY, this.nitro + rate * dt);
    }

    // Player steering changes a world-space heading. Road curvature never feeds steering.
    const rearRatio = this.suspension ? rearSteering(this.suspension.spec,this.speed,this.crawl.steering) : 0;
    const turnRate = steeringRate(this.speed, this.vehicle.steering, wet)
      * (this.suspension ? (1 - .23 * rough - .17 * mud) * (.5 + this.suspension.contactRatio * .5)
        * (1 + rearRatio) * (this.crawl.frontLock ? .81 : 1) * (this.crawl.rearLock ? .91 : 1) : 1);
    // The drag moment reverses when backing up and vanishes at rest.
    const rack = grounded ? this.steerVisual * grounded.steering + grounded.pull : this.steerVisual;
    if (!this.airborne) this.heading = angleDifference(this.heading - rack * turnRate * (this.isLongboard && this.longboard.switching ? 0.55 : this.handbrake ? 1.08 : 1) * dt, 0);
    // Momentary unloading reduces lateral authority without steering the
    // vehicle or applying an arbitrary speed penalty to a straight run.
    const grip = travelGrip(this, wet) * (grounded?.grip ?? 1);
    if (!this.feedback.overturned && !this.airborne && this.speed !== 0) {
      // A negative ratio puts both racks in phase. Deflect the velocity
      // vector while leaving the chassis parallel to its previous heading.
      const crab = rearRatio < 0 && this.suspension
        ? -rearRatio * frontRack(this.suspension.spec, this.vehicle.steering, this.speed, rearRatio, this.steerVisual, this.driftAngle) : 0;
      const target = tow ?? (this.heading+crab);
      this.travelHeading += angleDifference(target, this.travelHeading) * (1 - Math.exp(-dt * (tow !== undefined ? 7 : crab ? 10 : grip)));
    }
    if (this.motorized) {
      const lateral = this.speed * angleDifference(this.travelHeading, oldCourse) / dt;
      this.feedback.sampleGrip(dt, this.vehicle, (this.speed - oldSpeed) / dt, lateral,
        wet * this.track.definition.grip, stopping,
        this.handbrake ? Math.max(this.rearWheelSlip, Math.min(1, Math.abs(this.speed) / 8)) : this.rearWheelSlip,
        !this.airborne, this.ride?.load);
    }
    let vx = -Math.sin(this.travelHeading) * this.speed;
    let vz = -Math.cos(this.travelHeading) * this.speed;
    if (this.isFree) {
      const p = this.position;
      const previousX = p.x, previousZ = p.z;
      const launch = this.suspension || this.airborne ? null
        : this.stageId === 'open-range' ? rangeLaunchVelocity(p.x, p.z, p.y, this.travelHeading, this.speed)
        : this.track.definition.freeCourse && (this.track.hasJumps || this.track.definition.bikeTrail)
          ? this.speed * (gravityDriven ? grade : this.travelGrade()) : null;
      const horizontal = Math.cos(slope);
      p.x += vx * dt * horizontal; p.z += vz * dt * horizontal;
      const city = this.track.definition.city;
      if (city) {
        const radius = vehicleClearance(this.vehicle);
        if (!onCityStreet(city, p.x, p.z, radius)) {
          // Slide along a block face or bridge rail, losing only the blocked component.
          if (onCityStreet(city, p.x, previousZ, radius)) p.z = previousZ;
          else if (onCityStreet(city, previousX, p.z, radius)) p.x = previousX;
          else { p.x = previousX; p.z = previousZ; }
          const lostX = p.x === previousX ? vx : 0, lostZ = p.z === previousZ ? vz : 0;
          const impulse = Math.hypot(lostX, lostZ);
          const yaw = this.heading + this.driftAngle;
          if (!this.airborne && impulse > 0) {
            const nx = (lostX * Math.cos(yaw) - lostZ * Math.sin(yaw)) / impulse;
            const nz = (lostX * Math.sin(yaw) + lostZ * Math.cos(yaw)) / impulse;
            this.damage.wall('player', this.vehicle, this.elapsed, impulse, nx, nz, Math.hypot(vx - lostX, vz - lostZ));
            this.feedback.impact(this.vehicle, impulse, -nx, this.speed);
          }
          if (this.feedback.overturned && impulse > 0) {
            this.deflectRoll(vx, vz, lostX / impulse, lostZ / impulse);
          } else {
            const travelled = Math.hypot(p.x - previousX, p.z - previousZ);
            this.speed = Math.sign(this.speed) * travelled / dt;
          }
        }
      }
      const road = this.hasCourseRecovery && !this.feedback.overturned
        ? this.track.project(p.x, p.z) : undefined;
      if (road && this.track.outsideCourse(p.x, p.z, road) && this.feedback.startRoll(-road.lane, this.speed)) {
        this.courseExitDistance = road.distance;
      }
      if (this.suspension) {
        const chassis = this.suspension;
        if (this.track.definition.offroad) {
          chassis.rocks.time = this.elapsed;
          this.speed = chassis.rocks.collide(p, chassis.spec, this.heading + this.driftAngle,
            this.travelHeading, this.speed, this.airHeight);
          this.crawl.cross(p.x, previousZ, p.z);
        }
        chassis.update(dt, p, this.heading + this.driftAngle, (this.speed - oldSpeed) / dt,
          -this.speed * angleDifference(this.travelHeading, oldCourse) / dt, this.speed, wheelEffort, this.travelHeading, this.damage.wheels('player'));
        p.y = this.vertical.height = chassis.height;
        this.vertical.pitch = chassis.pitch;
        this.vertical.velocity = chassis.velocity;
        this.vertical.airborne = chassis.contacts === 0;
        this.vertical.clearance = chassis.clearance;
        this.vertical.airTime = this.airborne ? this.vertical.airTime + dt : 0;
        if (this.airborne) this.drifting = this.boosting = false;
        if (this.isPass && Math.abs(p.z - SUMMIT_Z) < 6 && trailOffset(p.x, p.z) < 7) this.reachedPass = true;
      } else {
        const height = this.track.surfaceHeight(p.x, p.z, road);
        const groundVelocity = (height - (p.y - this.airHeight)) / dt;
        const yaw = this.heading + this.driftAngle + (this.isLongboard ? this.longboardPose.stanceYaw : 0);
        this.vertical.update(dt, { height, speed: this.speed, launchVelocity: launch ?? groundVelocity,
          groundVelocity, pitch: terrainPitch(this.track, p.x, p.z, yaw) });
        p.y = this.vertical.height;
        this.ride?.update(dt, p.x, -p.z, yaw, this.airborne, this.vertical.landingSpeed, this.damage.wheels('player'));
        this.updateBikeTrick(dt);
        if (this.airborne) {
          this.drifting = this.boosting = false;
          if (gravityDriven) this.standingPedal = this.pushing = this.tucking = false;
        }
      }
      this.distance += Math.abs(this.speed) * dt;
      this.peakSpeed = Math.max(this.peakSpeed, Math.abs(this.speed) * 3.6);
      return;
    }
    const before = this.#previousPosition;
    before.x = this.position.x; before.y = this.position.y; before.z = this.position.z;
    const previousDistance = this.distance;
    const approachSpeed = this.speed;
    const collision = moveWithinTrack(this.track, this.position, vx, vz, dt, this, previousDistance, previousBodyHeading);
    this.railImpact = collision.impactSpeed;
    const road = collision.road;
    if (collision.blocked) {
      if (!this.airborne && !collision.correctedStart) {
        this.railDamage('player', this, road, collision.impactSpeed);
        const lateral = -Math.sign(road.lane) * Math.cos(this.heading + this.driftAngle - road.heading);
        this.feedback.impact(this.vehicle, collision.impactSpeed, lateral, approachSpeed);
      }
      if (this.feedback.overturned) {
        const side = Math.sign(road.lane);
        this.deflectRoll(vx, vz, side * road.rx, side * road.rz);
      } else {
        const impactRatio = collision.impactSpeed / Math.max(Math.abs(this.speed), 0.001);
        // Preserve glancing speed, but dissipate a direct hit without a forced stop.
        const drag = traffic || this.isMTB ? .6 + 6 * impactRatio + 12 * impactRatio ** 3 : 2 + 16 * impactRatio;
        const speedLoss = 1 - Math.exp(-dt * drag);
        this.speed *= 1 - speedLoss * COLLISION_SPEED_LOSS_SCALE;
      }
      this.loseIntegrity(dt * (0.8 + collision.impactSpeed * 0.2) / effectiveDurability(this.vehicle));
      vx = collision.vx; vz = collision.vz;
    }
    this.distance = road.distance; this.lane = road.lane;
    const groundHeight = this.track.surfaceHeight(this.position.x, this.position.z, road);
    if (this.track.hasJumps || this.isMTB) {
      const previousFrame = this.track.sample(previousDistance);
      const grade = this.track.grade(this.distance, 1.3);
      this.vertical.update(dt, { height: groundHeight, speed: this.speed,
        launchVelocity: this.track.grade(previousDistance, 1.3) * (vx * previousFrame.tx + vz * previousFrame.tz),
        groundVelocity: grade * (vx * road.tx + vz * road.tz),
        pitch: Math.atan(grade * Math.cos(this.heading + this.driftAngle - road.heading)) }, this.track.jumpGravity(this.speed));
      this.position.y = this.vertical.height;
      if (this.airborne) {
        this.drifting = false; this.boosting = false;
        if (this.isMTB) this.standingPedal = this.pushing = this.tucking = false;
      }
    } else this.position.y = groundHeight;
    this.lateralVelocity = vx * road.rx + vz * road.rz;

    const speedRatio = Math.min(1, Math.abs(this.speed) / 18);
    // Boards roll freely on the shoulder. Bikes keep a small tyre-dependent resistance.
    const offroadAmount = this.isLongboard ? 0
      : clamp((Math.abs(this.lane) - this.track.roadWidth / 2) / roadMargin(this.vehicle), 0, 1);
    if (!this.airborne && offroadAmount > 0) {
      const drag = this.isMTB ? .06 : Math.abs(this.lane) > this.track.shoulderEdge ? 1.1 : .45;
      this.speed *= Math.exp(-dt * drag * this.vehicle.offroadDrag * offroadAmount);
      this.loseIntegrity(dt * 0.8 * speedRatio * offroadAmount / effectiveDurability(this.vehicle));
    }
    this.peakSpeed = Math.max(this.peakSpeed, Math.abs(this.speed) * 3.6);
    this.resolveTraffic(before, dt, startTime, collision.correctedStart, approachSpeed);
    const yaw = this.heading + this.driftAngle + (this.isLongboard ? this.longboardPose.stanceYaw : 0);
    this.ride?.update(dt, this.lane, this.distance, yaw - road.heading, this.airborne, this.vertical.landingSpeed, this.damage.wheels('player'));
    this.updateBikeTrick(dt);
    if (this.eventId === 'race') this.ghost.record(this, controls.brake);
  }

  private coastPastFinish(dt: number) {
    this.finishCoastRemaining = Math.max(0, this.finishCoastRemaining - dt);
    // Continue the crossing momentum along the runout while race time and
    // recorded trajectory stay fixed at the line.
    const runout = this.track.closed ? Infinity : 36;
    // Leave room for the whole tracking shot, even after a boosted crossing.
    const drag = this.isAircraft ? .7 : Math.max(this.motorized ? 1.4 : .7,
      this.speed / Math.max(.01, runout - this.finishCoastDistance));
    this.speed *= Math.exp(-dt * drag);
    if (!this.isAircraft) this.steerVisual *= Math.exp(-14 * dt);
    if (this.isMTB || this.motorized) this.driftAngle *= Math.exp(-8 * dt);
    if (this.isLongboard) {
      // Unload a tuck or slide and let an in-progress stance switch finish.
      this.longboard.update(dt, { speed: this.speed, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false });
      this.driftAngle = this.longboard.angle;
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
    } else if (this.track.hasJumps || this.isMTB) {
      const grade = this.track.grade(this.distance);
      this.vertical.update(dt, { height: ground, speed: this.speed, launchVelocity: 0,
        groundVelocity: grade * this.speed, pitch: Math.atan(grade) });
      this.position.y = this.vertical.height;
    } else this.position.y = ground;
    this.ride?.update(dt, this.lane, this.distance, this.heading + this.driftAngle - roadHeading, this.airborne, this.vertical.landingSpeed, this.damage.wheels('player'));
    this.updateBikeTrick(dt);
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
      : sliding ? -this.vehicle.braking * this.longboard.brakingStrength * BOARD_SLIDE_DECELERATION_SCALE
      : throttle ? thrust : -4;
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
      const lift = controls.lift ?? Number(!this.isFlyingRider && controls.drift);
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
    const turnScale = this.longboard.switching ? .55 : sliding ? 1.08 : 1;
    this.heading = angleDifference(this.heading - this.steerVisual * flightTurnRate(this.speed, this.vehicle.steering) * turnScale * dt, 0);
    this.travelHeading = this.heading;
    this.position.x -= Math.sin(this.heading) * this.speed * dt;
    this.position.z -= Math.cos(this.heading) * this.speed * dt;
    const floor = this.track.surfaceHeight(this.position.x, this.position.z);
    const lift = controls.lift ?? Number(!this.isFlyingRider && controls.drift);
    const impact = this.flight.update(dt, this.position, this.speed, lift, floor, this.flightCeiling, flightBank(this.steerVisual));
    if (this.track.definition.freeRoam) {
      // Clear the canopy and leave room for a full roll, even while descending.
      const clearance = this.track.definition.city ? CITY_CLEARANCE : FREE_FLIGHT_CLEARANCE;
      if (this.position.y < floor + clearance) {
        this.position.y = floor + clearance;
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

  private railDamage(id: string, body: Race | Rival, road: { lane: number; heading: number }, speed: number) {
    if (speed <= 0 || body.airborne) return;
    const yaw = body.heading + body.driftAngle - road.heading, side = Math.sign(road.lane);
    this.damage.wall(id, body.vehicle, this.elapsed, speed, side * Math.cos(yaw), side * Math.sin(yaw));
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
      const move = moves[count++] ??= { id: car.id, vehicle: car.vehicle, vehicleScale: this.track.vehicleScale, heading: 0, before: { x: 0, y: 0, z: 0 },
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
      if (car.railImpact > 0) this.railDamage(car.id, car, { lane: car.lane, heading: this.track.headingAt(car.distance) }, car.railImpact);
      move.canFinish = car.distance >= this.track.length - 10;
      if (move.canFinish) nearFinish = true;
    }
    return nearFinish;
  }

  private resolveTraffic(before: TrackPoint, dt: number, startTime: number, correctedStart: boolean, approachSpeed: number) {
    const moves = this.#traffic;
    const player = moves[0] ??= { id: 'player', vehicle: this.vehicle, vehicleScale: this.track.vehicleScale, heading: 0, before, after: this.position,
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
    } else if (this.isMTB) {
      if (this.airborne || correctedStart) this.railBrush = undefined;
      else updateRailBrush(this.track, this, startTime, this.elapsed, approachSpeed);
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
      const offset = Math.hypot(dx, dz); const limit = railLimit(this.track, context.source, road);
      if (offset > limit) {
        const nx = dx / offset; const nz = dz / offset;
        body.position.x = road.x + nx * limit; body.position.z = road.z + nz * limit;
        const outward = Math.max(0, body.vx * nx + body.vz * nz);
        context.source.railImpact = Math.max(context.source.railImpact, outward);
        this.railDamage(body.id, context.source, road, outward);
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
          if (!this.airborne && body.impact > 0) this.feedback.impact(this.vehicle, body.impact, (body.sideImpulse ?? 0) / body.impact, this.speed);
          const direction = !this.isLongboard && !this.isMTB && body.vx * -Math.sin(this.heading) + body.vz * -Math.cos(this.heading) < 0 ? -1 : 1;
          this.speed = Math.hypot(body.vx, body.vz) * direction;
          if (this.isMTB) this.speed = Math.min(this.speed, this.vehicle.topSpeed / 3.6);
          if (Math.abs(this.speed) > 0.001) this.travelHeading = Math.atan2(-body.vx * direction, -body.vz * direction);
          this.lateralVelocity = body.vx * road.rx + body.vz * road.rz;
          this.loseIntegrity(impactLoss(this.vehicle, body.impact));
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
        // Preserve speed already earned by boosting without granting a bonus from the impact.
        car.speed = clamp(body.vx * road.tx + body.vz * road.tz, 0, Math.max(car.speed, car.vehicle.topSpeed / 3.6));
        car.collisionVelocity.x = body.vx - road.tx * car.speed;
        car.collisionVelocity.z = body.vz - road.tz * car.speed;
        car.braking = car.speed < speed; car.planIn = 0;
        if (car.vehicle.mode === 'bicycle') car.bikeAction = 'coast';
        car.boosting = false; car.usingNitro = false; car.nitroCooldown = 0.8;
        car.drifting = false; car.driftPhase = 'exit'; car.driftCooldown = 0.6;
      }
      if (body.finishTime !== null && distance < this.track.length) {
        if (car.vehicle.mode === 'bicycle') car.bikeAction = 'coast';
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
        const airGate = flightGates(this.track)[this.splits.length];
        missed = flightGateCrossing(before, this.position, airGate, this.track.definition.flight!.radius - FLIGHT_CLEARANCE) === null;
        if (missed) { this.penalty += FLIGHT_MISSED_GATE_PENALTY; this.missedFlightGates++; }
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
      this.finishCoastRemaining = this.spectating || this.isMixedJet ? 0 : FINISH_COAST_SECONDS;
      this.finishCoastDistance = 0;
      this.boosting = false; this.tucking = false; this.pushing = false; this.standingPedal = false; this.footbraking = false;
      this.handbrake = false; this.handbrakeHeldTime = 0; this.driftDirection = 0;
      this.elapsed = this.splits[this.checkpointCount - 1].total - this.penalty;
    }
  }
}
