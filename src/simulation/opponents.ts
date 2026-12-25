import { rainGrip } from './driving-feedback';
import { motorAcceleration } from './powertrain';
import { isMixedAircraft, MIXED_ALTITUDE, mixedClass } from '../content/mixed';
import { RoadRide, type RidePose } from './road-ride';
import { roadProfile } from './road-profile';
import { bikeGeometry, LONGBOARDS, MOUNTAIN_BIKES, VEHICLES, vehicleClearance, type VehicleDefinition, type VehicleMode } from '../content/vehicles';
import { rivalCarLineup } from '../content/rival-cars';
import { getAircraft } from '../content/aircraft';
import { clamp, type Track, type TrackPoint } from './track';
import type { Race } from './race';
import { LONGBOARD_ACCELERATION_SCALE, longboardAcceleration, PUSH_SPEED_LIMIT } from './longboard';
import { bikeAcceleration, bikeNitroAcceleration, bikeTrickAmount, isBikeRotation, BIKE_JUMP_SPEED, BIKE_TRICKS, PEDAL_LIMIT, STANDING_EFFORT, type BikeAction, type BikeTrickPose } from './mountain-bike';
import { FALL_SECONDS, type DownhillTraffic, type RiderFall } from './downhill-traffic';
import type { RailBrush } from './longboard-motion';
import { GRAVITY, VerticalMotion } from './vertical-motion';
import { moveWithinTrack, railBounds, railLimit } from './track-collision';
import { difficultyProfile, ROAD_AI, type Difficulty, type DifficultyProfile, type RoadAILevel, type RoadAIProfile } from '../content/difficulties';
import { NITRO_CAPACITY, NITRO_DRAIN_PER_SECOND, NITRO_CHARGE_PER_SECOND, NITRO_ACCELERATION, NITRO_SPEED_BONUS_KMH } from './nitro';
import { vehicleBody, type VehicleMovement } from './vehicle-collision';
import { updateRivalDrift, type DriftPhase } from './opponent-drift';
import { flightGates, flightGateCrossing, FLIGHT_RECHARGE, FLIGHT_CLEARANCE, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH } from './flight';

type DrivingProfile = DifficultyProfile | RoadAIProfile;
const expertDriver = (profile: DrivingProfile) => profile.id === 'hard' || profile.id === 'master';

const flightLineup = ['falcon', 'vortex', 'swift', 'summit', 'thunder'].map(getAircraft);
export const RIVAL_DRIVERS = [
  { id: 'rival-1', name: '林岳', color: '#d77850', pace: 1.01 },
  { id: 'rival-2', name: '夏岚', color: '#679ac7', pace: 0.98 },
  { id: 'rival-3', name: '陈墨', color: '#d5bb61', pace: 1.02 },
  { id: 'rival-4', name: '苏禾', color: '#80a17d', pace: 1.04 },
  { id: 'rival-5', name: '周野', color: '#b592b7', pace: 1.02 },
] as const;
const motorcycles = VEHICLES.filter(vehicle => vehicle.mode === 'motorcycle');
// Sample nearby and more distant models around the player's catalogue position.
function trailLineup(playerBike?: string) {
  const start = Math.max(0, MOUNTAIN_BIKES.findIndex(bike => bike.id === playerBike));
  const count = MOUNTAIN_BIKES.length;
  // Count forward to keep the folding bike slot stable as the catalogue grows.
  return [-1, -2, -4, 9, 1].map(offset => MOUNTAIN_BIKES[(start + count + offset) % count]);
}
export const rivalDrivers = (mode: VehicleMode | 'flight', mixedLineup?: readonly VehicleDefinition[], playerId?: string, stageId?: string) => {
  const lineup = mixedLineup ?? (mode === 'bicycle' ? trailLineup(playerId)
    : mode === 'motorcycle' ? motorcycles : mode === 'longboard' ? LONGBOARDS
    : mode === 'flight' ? flightLineup : rivalCarLineup(playerId, stageId));
  return RIVAL_DRIVERS.map((driver, i) => ({
    ...driver,
    // Give the riders different braking points and pedal effort.
    pace: !mixedLineup && mode === 'bicycle' ? 1 + (driver.pace - 1.02) * 2.5 : driver.pace,
    vehicle: lineup[i % lineup.length],
  }));
};
export interface RivalPose extends BikeTrickPose { bikeAction?: BikeAction; ride?: RidePose; position: TrackPoint; heading: number; speed: number; steering: number; pitch: number; airHeight: number; airborne: boolean; driftAngle: number; drifting: boolean; boosting: boolean }
export interface Rival extends RivalPose {
  fall?: RiderFall;
  railImpact: number;
  railBrush?: RailBrush;
  ride?: RoadRide;
  id: string; name: string; color: string; vehicle: VehicleDefinition; pace: number;
  distance: number; lane: number; targetLane: number; planIn: number;
  acceleration: number; laneVelocity: number; laneHold: number;
  nitro: number; usingNitro: boolean; nitroCooldown: number;
  driftPhase: DriftPhase; driftCooldown: number;
  finishTime: number | null; braking: boolean;
  gatesPassed: number;
  cruiseHeight: number;
  active: boolean; lapSpeed: number;
  vertical: VerticalMotion;
  collisionVelocity: { x: number; z: number };
}
export interface Standing { id: string; name: string; color: string; vehicle: string; distance: number; finishTime: number | null; player: boolean }

// Use the same tie breaks for the live rank and the full results table.
function compareProgress(a: string, aTime: number | null, aDistance: number,
  b: string, bTime: number | null, bDistance: number) {
  if (aTime !== null && bTime !== null) return aTime - bTime || a.localeCompare(b);
  if (aTime !== null) return -1;
  if (bTime !== null) return 1;
  return bDistance - aDistance || Number(a === 'player') - Number(b === 'player') || a.localeCompare(b);
}

const playerProgress = (race: Race) => Math.min(race.distance, race.nextCheckpointDistance);
const playerFinish = (race: Race) => race.phase === 'finished' && !race.crashed ? race.elapsed : null;
export interface Traffic {
  distance: number; lane: number; targetLane: number; speed: number; id: string;
  radius: number; lateralExtent: number;
}
// On the desk, keep the outside passing lanes a full car width from the centre.
const laneSpacing = (track: Track) => Math.min(4.2 * track.vehicleScale,
  track.roadWidth * (track.definition.id === 'desktop' ? .34 : .28));
export const startingGrid = (track: Track) => {
  const lane = laneSpacing(track);
  if (track.definition.bikeTrail) {
    // Three abreast, with the player centred in the second row.
    return [{ distance: 0, lane: 0 }, { distance: 3.5, lane: -lane }, { distance: 3.5, lane },
      { distance: 3.5, lane: 0 }, { distance: 0, lane: -lane }, { distance: 0, lane }];
  }
  const row = 8 * track.vehicleScale;
  if (track.definition.id === 'desktop') {
    // A centred player and pole car leave room for the widest truck on either row.
    const offset = track.boundaryEdge / 2;
    return [{ distance: 0, lane: 0 }, { distance: 3 * row, lane: 0 },
      { distance: 2 * row, lane: -offset }, { distance: 2 * row, lane: offset },
      { distance: row, lane: -offset }, { distance: row, lane: offset }];
  }
  return [{ distance: 0, lane: 0 }, { distance: 2 * row, lane: -lane }, { distance: 2 * row, lane },
    { distance: row, lane: -lane }, { distance: row, lane }, { distance: 0, lane }];
};

/** Deterministic, road-following opponents. Player controls are never changed here. */
export class Opponents {
  readonly cars: Rival[];
  readonly usesVerticalMotion: boolean;
  private readonly traffic: Traffic[] = [];
  private readonly laneSpacing: number;
  private readonly spacing;
  readonly #trailFeatures;
  constructor(readonly track: Track, mode: VehicleMode = 'car', private readonly mixedLineup?: readonly VehicleDefinition[], playerId?: string) {
    this.#trailFeatures = !mixedLineup && mode === 'bicycle' ? roadProfile(track).features : undefined;
    this.usesVerticalMotion = track.hasJumps || !!this.#trailFeatures;
    this.laneSpacing = laneSpacing(track);
    const scale = track.vehicleScale;
    // Distances in metres. Even the outside lanes must fit inside the trail tape.
    this.spacing = !mixedLineup && mode === 'bicycle'
      ? { width: 1.05, ahead: 4, behind: 3, stop: 2.25, follow: 3, passing: 2.6, headway: .35, alongside: 3, side: .95 }
      : { width: 2.9 * scale, ahead: 11 * scale, behind: 9 * scale, stop: 5.5 * scale, follow: 7 * scale,
          passing: 6 * scale, headway: 1, alongside: 6 * scale, side: 2.7 * scale };
    const drivers = track.definition.freeRoam ? []
      : rivalDrivers(track.definition.flight ? 'flight' : mode, mixedLineup, playerId, track.definition.id);
    this.cars = drivers.map(driver => ({ ...driver,
      ride: track.definition.flight || isMixedAircraft(driver.vehicle) ? undefined : new RoadRide(track, driver.vehicle),
      position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, steering: 0, distance: 0, lane: 0,
      targetLane: 0, planIn: 0, acceleration: 0, laneVelocity: 0, laneHold: 0, finishTime: null, braking: false, gatesPassed: 0, cruiseHeight: 0,
      driftAngle: 0, drifting: false, boosting: false, nitro: 0, usingNitro: false, nitroCooldown: 0,
      driftPhase: 'grip', driftCooldown: 0, active: true, lapSpeed: 0, railImpact: 0,
      pitch: 0, airHeight: 0, airborne: false, vertical: new VerticalMotion(), collisionVelocity: { x: 0, z: 0 } }));
    this.reset();
  }
  reset(level: RoadAILevel = 'medium') {
    const grid = startingGrid(this.track);
    let aircraft = 0;
    this.cars.forEach((car, i) => {
      car.ride?.reset();
      car.bikeTrick = undefined; car.trickAmount = 0;
      car.fall = undefined;
      car.railImpact = 0;
      car.railBrush = undefined;
      car.distance = grid[i + 1].distance; car.lane = grid[i + 1].lane;
      car.targetLane = car.lane; car.planIn = i * 0.06;
      car.speed = 0; car.steering = 0; car.braking = false; car.finishTime = null;
      car.gatesPassed = 0;
      car.active = true; car.lapSpeed = 0;
      car.acceleration = 0; car.laneVelocity = 0; car.laneHold = 0;
      car.driftAngle = 0; car.drifting = false; car.boosting = false; car.usingNitro = false; car.nitroCooldown = 0;
      car.driftPhase = 'grip'; car.driftCooldown = 0;
      if (car.vehicle.mode === 'bicycle') car.bikeAction = 'coast';
      car.nitro = car.vehicle.mode === 'bicycle' ? NITRO_CAPACITY
        : car.vehicle.mode === 'longboard' || isMixedAircraft(car.vehicle) ? 0 : ROAD_AI[level].initialNitro;
      car.collisionVelocity.x = car.collisionVelocity.z = 0;
      car.heading = this.track.positionInto(car.position, car.distance, car.lane);
      car.pitch = this.usesVerticalMotion ? Math.atan(this.track.grade(car.distance)) : 0;
      car.airHeight = 0; car.airborne = false; car.vertical.reset(car.position.y, car.pitch);
      if (this.mixedLineup && isMixedAircraft(car.vehicle)) {
        // Separate aircraft vertically when several draw the same road lane.
        car.cruiseHeight = MIXED_ALTITUDE + 2 * aircraft++;
        car.airborne = true; car.airHeight = car.cruiseHeight;
        car.position.y += car.airHeight;
        // The finish solver can shorten a tick and rebase every body against the road.
        car.vertical.airborne = true;
        car.vertical.height = car.position.y;
        car.vertical.clearance = car.airHeight;
      }
      if (this.track.definition.flight) {
        car.nitro = NITRO_CAPACITY;
        car.airborne = true; car.airHeight = car.position.y - this.track.definition.flight.floor;
      }
    });
  }

  private tryBikeJump(car: Rival, curvature: number) {
    const { speed, distance, lane } = car;
    if (car.airborne || car.braking || speed < 6 || Math.abs(car.laneVelocity) > 1
      || Math.abs(curvature) * speed > .32) return;

    // Aim for the apex over the middle of the two-metre obstacle row. Leave
    // room for the front wheel and a short timing window between ticks.
    const apex = BIKE_JUMP_SPEED / GRAVITY;
    const reach = 1 + bikeGeometry(car.vehicle).halfBase;
    const obstacle = this.#trailFeatures?.obstacleBetween(lane,
      distance + Math.max(reach + .25, speed * (apex - .09)), distance + speed * apex);
    if (!obstacle || Math.abs(this.track.curvature(obstacle.distance)) * speed > .32) return;

    // On a rising trail the rear tyre may touch down before clearing the row.
    const exit = obstacle.distance + reach;
    const time = (exit - distance) / speed;
    const velocity = this.track.grade(distance, 1.3) * speed + BIKE_JUMP_SPEED;
    const height = car.position.y + velocity * time - .5 * GRAVITY * time * time;
    if (height > this.track.elevation(exit) + .1) car.airborne = car.vertical.launch(velocity);
  }

  private bikeSprint(car: Rival, difficulty: DrivingProfile, curvature: number, roadTarget: number, trafficTarget: number) {
    // Start at different cadences and leave room to accelerate before the next bend.
    const continuing = car.usingNitro;
    const launchSpeed = (difficulty.id === 'easy' ? 13 : 11.5) / car.pace;
    if (car.airborne || car.braking || car.nitroCooldown > 0 || car.speed < launchSpeed
      || trafficTarget < car.speed + (continuing ? 2 : 4)) return false;
    const margin = continuing ? .7 : difficulty.id === 'easy' ? 4 : 3;
    return roadTarget > car.speed + margin && Math.abs(curvature) < (continuing ? .009 : .006)
      && Math.abs(this.track.curvature(car.distance + car.speed * .9)) < .011;
  }

  private targetSpeed(car: Rival, difficulty: DrivingProfile, limit: number, currentCurvature: number, wet = 1) {
    const pace = car.pace * difficulty.pace;
    let target = Math.min(limit, limit * pace);
    // Include braking build-up in the preview; fast cars need more than 100 m.
    const road = 'braking' in difficulty;
    const braking = wet * car.vehicle.braking * this.track.definition.grip * (road ? difficulty.braking : expertDriver(difficulty) ? .6 : .45);
    const anticipation = car.speed * (road ? difficulty.anticipation : expertDriver(difficulty) ? 1.2 : 1);
    const horizon = clamp(car.speed ** 2 / (2 * braking) + anticipation + 30, 100, 500);
    const lateralLimit = car.vehicle.mode === 'bicycle' ? 5 * Math.sqrt(difficulty.cornerGrip) : 8.4 * difficulty.cornerGrip;
    const cornerGrip = wet * lateralLimit * this.track.definition.grip * car.vehicle.grip * pace ** 2;
    for (let sample = 0; sample <= 12; sample++) {
      const ahead = horizon * (sample / 12) ** 2;
      // Even a full stop at this distance cannot lower the target speed.
      // Later samples only increase the available braking distance.
      const brakingTerm = 2 * braking * Math.max(0, ahead - anticipation);
      if (brakingTerm >= target * target) break;
      const curvature = sample === 0 ? currentCurvature : this.track.curvature(car.distance + ahead);
      // Limit yaw rate through hairpins, with a floor on the lateral acceleration budget.
      const bend = Math.max(.0005, Math.abs(curvature));
      const turnLimit = road ? Math.min(cornerGrip, Math.max(16, .47 / bend)) : cornerGrip;
      const cornerSpeed = Math.sqrt(turnLimit / bend);
      if (cornerSpeed < target) target = Math.min(target, Math.sqrt(cornerSpeed ** 2 + brakingTerm));
    }
    return target;
  }

  /** Outside on entry, inside at the apex, then open the exit. Traffic still has priority. */
  private racingLine(car: Rival) {
    const span = clamp(car.speed, 25, 70);
    // Lead the body by the time needed to build lateral velocity.
    const distance = car.distance + span * 0.6;
    const behind = this.track.curvature(distance - span * 0.65);
    const current = this.track.curvature(distance);
    const near = this.track.curvature(distance + span * 0.6);
    const ahead = this.track.curvature(distance + span * 1.5);
    const width = Math.max(0, Math.min(this.laneSpacing * 0.8, this.track.roadWidth / 2 - vehicleClearance(car.vehicle) * this.track.vehicleScale - (car.vehicle.mode === 'bicycle' ? .6 : 1.4)));
    if (Math.abs(current) > 0.0015) {
      const peak = Math.max(Math.abs(current), Math.abs(near), Math.abs(ahead));
      const exiting = Math.sign(behind) === Math.sign(current) && Math.abs(behind) > Math.abs(current) * 1.25 && Math.abs(near) < Math.abs(current);
      return Math.sign(current) * width * (exiting ? 0.8 : 1 - 2 * Math.min(1, Math.abs(current) / peak * 1.8));
    }
    const upcoming = Math.abs(near) > Math.abs(ahead) ? near : ahead;
    if (Math.abs(upcoming) > 0.0015) return Math.sign(upcoming) * width;
    if (Math.abs(behind) > 0.0015) return Math.sign(behind) * width * 0.8;
    return 0;
  }

  private chooseLane(car: Rival, traffic: Traffic[], difficulty: DrivingProfile) {
    const score = (lane: number) => {
      let ahead = Math.max(100, car.speed * 3);
      for (const other of traffic) {
        if (other.id === car.id || Math.min(Math.abs(other.lane - lane), Math.abs(other.targetLane - lane)) > this.spacing.width) continue;
        const gap = other.distance - car.distance;
        const predictedGap = gap + (other.speed - car.speed) * 1.2;
        if (Math.min(gap, predictedGap) < this.spacing.ahead && Math.max(gap, predictedGap) > -this.spacing.behind && Math.abs(lane - car.lane) > 0.8) return -Infinity;
        // Start passing while there is still time to move across, based on closing speed.
        if (gap > 0) ahead = Math.min(ahead, gap - Math.max(0, car.speed - other.speed) * (expertDriver(difficulty) ? 2.5 : 1.5));
      }
      return ahead - Math.abs(lane - car.lane) * 2;
    };
    let best = car.targetLane; let bestScore = score(best);
    // Complete a safe lane change and settle before considering another one.
    if (bestScore !== -Infinity && (Math.abs(car.targetLane - car.lane) > 0.2 || car.laneHold > 0)) return;
    for (const lane of [-this.laneSpacing, 0, this.laneSpacing]) {
      // Change one lane at a time rather than cutting across a neighbouring car.
      if (Math.abs(lane - car.lane) > this.laneSpacing + 0.8) continue;
      const candidate = score(lane);
      if (candidate > bestScore + 7) { best = lane; bestScore = candidate; }
    }
    if (best !== car.targetLane) { car.targetLane = best; car.laneHold = difficulty.laneHold; }
  }

  private snapshot(index: number, id: string, car: Rival | Race, targetLane: number, speed: number) {
    const { distance, lane, driftAngle } = car;
    const { halfWidth, halfLength, radius } = vehicleBody(car.vehicle, this.track.vehicleScale);
    // All opponents see the same projected width for this tick.
    const lateralExtent = driftAngle === 0 ? halfWidth
      : halfWidth * Math.abs(Math.cos(driftAngle)) + halfLength * Math.abs(Math.sin(driftAngle));
    const row = this.traffic[index];
    if (!row) {
      this.traffic.push({ id, distance, lane, targetLane, speed, radius, lateralExtent });
      return;
    }
    row.id = id; row.distance = distance; row.lane = lane; row.targetLane = targetLane;
    row.speed = speed; row.radius = radius; row.lateralExtent = lateralExtent;
  }

  checkDownhillContact(traffic: DownhillTraffic, car: Rival, move: VehicleMovement, from: number, to: number) {
    if (car.fall || car.finishTime !== null) return;
    car.fall = traffic.strike(this.track, car, move, from, to, car.lapSpeed);
    if (!car.fall) return;
    car.targetLane = car.lane;
    car.steering = car.laneVelocity = car.acceleration = car.planIn = car.laneHold = 0;
    car.collisionVelocity.x = car.collisionVelocity.z = 0;
    car.braking = car.boosting = car.usingNitro = car.drifting = false;
    car.driftAngle = 0; car.driftPhase = 'grip';
  }

  update(dt: number, player: Race, startTime: number, deferFinish = false) {
    if (dt <= 0) return;
    for (const car of this.cars) if (car.active && car.finishTime === null) car.lapSpeed = car.speed;
    if (player.isFlying) { this.updateFlight(dt, player.difficulty, startTime); return; }
    const base = difficultyProfile(player.difficulty);
    const roadAI = ROAD_AI[player.roadAILevel];
    // Snapshot traffic first: the result does not depend on opponent iteration order.
    const traffic = this.traffic;
    let count = 0;
    for (const car of this.cars) {
      if (car.active && car.finishTime === null && !car.cruiseHeight) this.snapshot(count++, car.id, car, car.targetLane, car.speed);
    }
    if (!count && !this.mixedLineup) { traffic.length = 0; return; }
    if (!player.spectating && !player.isMixedJet && Math.abs(player.lane) < this.track.roadWidth / 2 + 1.5) {
      const roadHeading = this.track.headingAt(player.distance);
      this.snapshot(count++, 'player', player, player.lane, Math.max(0, player.speed * Math.cos(player.travelHeading - roadHeading)));
    }
    traffic.length = count;
    const uphill = player.downhillTraffic?.car;
    for (const car of this.cars) {
      if (!car.active || car.finishTime !== null) continue;
      if (car.fall) {
        if (startTime + dt - car.fall.startedAt >= FALL_SECONDS) car.fall = undefined;
        continue;
      }
      const bicycle = car.vehicle.mode === 'bicycle';
      const powered = !car.cruiseHeight && !bicycle && car.vehicle.mode !== 'longboard';
      const difficulty = powered ? roadAI : base;
      if (car.cruiseHeight) {
        // The air lane shares road progress and braking distances, but has no surface traffic.
        const limit = car.vehicle.topSpeed / 3.6;
        const bend = this.track.curvature(car.distance);
        const target = this.targetSpeed(car, difficulty, limit, bend);
        car.acceleration = clamp((target - car.speed) * 1.4, -car.vehicle.braking,
          car.vehicle.acceleration * difficulty.acceleration * (1 - car.speed / (limit * 1.1)));
        car.speed = clamp(car.speed + car.acceleration * dt, 0, limit);
        car.distance += car.speed * dt;
        if (!deferFinish && car.distance >= this.track.length) {
          car.finishTime = startTime + dt - (car.distance - this.track.length) / Math.max(.001, car.speed);
          car.distance = this.track.length; car.speed = 0;
        }
        car.heading = this.track.positionInto(car.position, car.distance, car.lane);
        car.airHeight = car.cruiseHeight + .5 * (1 - Math.cos(car.distance * .017));
        car.position.y += car.airHeight;
        car.pitch = Math.atan(this.track.grade(car.distance) + .0085 * Math.sin(car.distance * .017));
        car.steering = clamp(-bend * car.speed * 2, -1, 1);
        continue;
      }
      const expert = expertDriver(difficulty);
      if (Math.abs(car.targetLane - car.lane) < 0.2) car.laneHold = Math.max(0, car.laneHold - dt);
      car.planIn -= dt;
      if (car.planIn <= 0) {
        const clearLine = expert && car.speed > 8 && !car.airborne && traffic.every(other => other.id === car.id
          || Math.abs(other.distance - car.distance) > Math.max(60, car.speed * 1.2, other.speed * 0.8,
            other.distance > car.distance ? Math.max(0, car.speed - other.speed) * 3.5 + 12 : 0));
        if (clearLine) car.targetLane = this.racingLine(car);
        else this.chooseLane(car, traffic, difficulty);
        // An uphill car is a passing hazard, never a leader to follow or draft.
        if (uphill) {
          const gap = uphill.distanceAt(startTime) - car.distance;
          const clearance = vehicleBody(uphill.vehicle).halfWidth + vehicleBody(car.vehicle).halfWidth + .68;
          if (gap > -4 && gap < (car.speed + uphill.speed) * 4 && Math.abs(car.targetLane - uphill.lane) < clearance) {
            car.targetLane = uphill.lane + (car.lane > uphill.lane ? 1 : -1) * (clearance + .2);
            car.targetLane = clamp(car.targetLane, -this.track.roadWidth / 2 + .6, this.track.roadWidth / 2 - .6);
          }
        }
        car.planIn = expert ? 0.2 : 0.45;
      }
      const engine = player.damage?.engine(car.id);
      const speedScale = engine?.speedScale ?? 1;
      const normalLimit = car.vehicle.topSpeed / 3.6 * speedScale;
      const nitroLimit = normalLimit + (powered ? NITRO_SPEED_BONUS_KMH : 0) / 3.6 * speedScale;
      const curvature = this.track.curvature(car.distance);
      const wet = rainGrip(this.track.definition, player.rain && (car.vehicle.mode === 'car' || car.vehicle.mode === 'motorcycle'), car.speed);
      const roadTarget = this.targetSpeed(car, difficulty, nitroLimit, curvature, wet);
      // Preview braking once at boost speed, but keep the driver's cruise cap off boost.
      const paceLimit = Math.min(1, car.pace * difficulty.pace);
      const cruiseLimit = normalLimit * paceLimit;
      let target = Math.min(cruiseLimit, roadTarget);
      let available = Infinity;
      let trafficTarget = Infinity;
      let emergencyBrake = false;
      for (const other of traffic) {
        if (other.id === car.id) continue;
        const gap = other.distance - car.distance;
        const inLane = Math.min(Math.abs(other.lane - car.lane), Math.abs(other.lane - car.targetLane),
          Math.abs(other.targetLane - car.lane), Math.abs(other.targetLane - car.targetLane)) < this.spacing.width;
        if (gap > 0 && inLane) {
          const closingSpeed = Math.max(0, car.speed - other.speed);
          const braking = wet * car.vehicle.braking * this.track.definition.grip;
          const passing = Math.min(Math.abs(other.lane - car.targetLane), Math.abs(other.targetLane - car.targetLane)) >= this.spacing.width;
          // A car already moving into a free lane needs less following margin; emergency stopping still applies.
          const followingGap = (passing ? this.spacing.passing : this.spacing.follow)
            + car.speed * difficulty.headway * this.spacing.headway * (passing ? 0.5 : 1)
            + closingSpeed ** 2 / (2 * braking * (passing ? 0.7 : 0.45));
          trafficTarget = Math.min(trafficTarget, Math.max(0, other.speed + (gap - followingGap) * 0.75));
          emergencyBrake ||= gap - this.spacing.stop < closingSpeed ** 2 / (2 * braking) + closingSpeed * 0.25;
          available = Math.min(available, Math.max(0, gap - this.spacing.stop));
        }
      }
      if (this.#trailFeatures && !emergencyBrake && trafficTarget >= car.speed && roadTarget >= car.speed - .5) {
        this.tryBikeJump(car, curvature);
      }
      const driftCharge = bicycle ? 0 : updateRivalDrift(car, this.track, traffic, difficulty.driftSkill, emergencyBrake, dt, curvature);
      if (powered) car.nitro = Math.min(NITRO_CAPACITY, car.nitro + NITRO_CHARGE_PER_SECOND * driftCharge * dt);
      car.nitroCooldown = Math.max(0, car.nitroCooldown - dt);
      const wasUsingNitro = car.usingNitro;
      const clearStraight = roadTarget >= nitroLimit * paceLimit - .5;
      const useNitro = bicycle ? !emergencyBrake && this.bikeSprint(car, difficulty, curvature, roadTarget, trafficTarget)
        : powered && !car.airborne && !car.braking && !emergencyBrake && !car.drifting && Math.abs(car.driftAngle) < 0.13
        && (car.driftPhase === 'grip' || car.driftPhase === 'exit') && car.driftCooldown === 0
        && car.nitro > (wasUsingNitro ? 0 : 15) && car.nitroCooldown === 0 && car.speed > roadAI.launchSpeed / car.pace
        && Math.abs(curvature) < 0.002 && roadTarget > car.speed + (wasUsingNitro ? -1 : roadAI.margin)
        // Short exits can fund a burst even when the next braking zone prevents maximum speed.
        && (clearStraight || roadTarget > car.speed + 3)
        && trafficTarget > car.speed + 8 && Math.abs(this.track.grade(car.distance + car.speed * 0.5)) < 0.18;
      const boostTime = !useNitro || engine?.burning || engine?.blast ? 0 : bicycle ? dt : Math.min(dt, car.nitro / NITRO_DRAIN_PER_SECOND);
      car.usingNitro = boostTime > 0;
      car.boosting = car.usingNitro;
      if (!bicycle) car.nitro = clamp(car.nitro - boostTime * NITRO_DRAIN_PER_SECOND, 0, NITRO_CAPACITY);
      if (wasUsingNitro && !car.usingNitro) car.nitroCooldown = powered ? roadAI.cooldown : .8;
      if (car.usingNitro) target = roadTarget;
      target = Math.min(target, trafficTarget);
      const boostAcceleration = (bicycle ? bikeNitroAcceleration(car.speed) : NITRO_ACCELERATION) * boostTime / dt;
      const response = powered && car.usingNitro && roadTarget >= nitroLimit - .5 ? roadAI.acceleration * 2 : 1.4;
      const motor = motorAcceleration(car.vehicle, car.speed, !!this.mixedLineup);
      let acceleration = clamp((target - car.speed) * response, -wet * car.vehicle.braking * this.track.definition.grip,
        Math.max(0, motor * difficulty.acceleration * (1 - car.speed / (normalLimit * 1.1))) + boostAcceleration);
      // A controlled power slide costs traction, but still allows exit acceleration.
      if (car.drifting && acceleration > 0) acceleration *= 1 - Math.abs(car.driftAngle) * (expert ? 0.35 : 0.5);
      if (!this.mixedLineup && car.vehicle.mode === 'longboard') {
        const natural = longboardAcceleration(car.speed, this.track.grade(car.distance), car.speed < PUSH_SPEED_LIMIT, car.speed >= PUSH_SPEED_LIMIT, false, false, 1, car.vehicle);
        acceleration = Math.min(natural * car.pace * difficulty.acceleration,
          clamp((target - car.speed) * 1.4, -car.vehicle.braking, 5 * LONGBOARD_ACCELERATION_SCALE));
      }
      if (bicycle) {
        // Stand for starts and slow exits, then tuck during sprints and fast descents.
        const clear = !car.airborne && !emergencyBrake && !car.braking && target > car.speed;
        const tuck = car.boosting || (clear && car.speed >= PEDAL_LIMIT);
        const pedal = clear && !tuck && car.speed < PEDAL_LIMIT;
        const stand = pedal && (car.speed < 12.5 * car.pace || target > car.speed + 2) && Math.abs(curvature) < .019;
        car.bikeAction = tuck ? 'tuck' : stand ? 'standing' : pedal ? 'seated' : 'coast';
        // Mixed bikes use the same power assistance as the player's bike.
        if (!this.mixedLineup) {
          const grade = this.track.grade(car.distance, 1.3);
          const effort = car.pace * Math.min(1, difficulty.acceleration) * (stand ? STANDING_EFFORT : 1);
          const free = bikeAcceleration(car.vehicle, car.speed, grade, pedal, tuck, false, false, effort);
          const braking = bikeAcceleration(car.vehicle, car.speed, grade, false, false, true, false);
          acceleration = clamp((target - car.speed) * 1.4, braking, free + boostAcceleration);
        }
      }
      // Limit jerk during normal driving. Sudden obstructions retain braking priority.
      const throttleResponse = powered && car.speed < 20 ? 10 * roadAI.acceleration : expert ? 12 : 8;
      car.acceleration += clamp(acceleration - car.acceleration, -(expert ? 24 : 14) * dt,
        (car.boosting ? 40 : car.acceleration < 0 ? 24 : throttleResponse) * dt);
      // Releasing nitro cuts its thrust immediately, even while the throttle is easing off.
      if (powered && (car.boosting || wasUsingNitro)) car.acceleration = Math.min(car.acceleration, Math.max(0, acceleration));
      if (emergencyBrake) car.acceleration = Math.min(car.acceleration, acceleration);
      if (car.airborne) car.acceleration = -car.speed * 0.035;
      car.braking = car.acceleration < (car.braking ? -0.6 : -1.8);
      if (bicycle && car.braking) car.bikeAction = 'coast';
      const speedLimit = bicycle || (car.usingNitro && !engine) ? nitroLimit : Math.max(car.usingNitro ? nitroLimit : normalLimit,
        car.speed - (car.airborne ? 0 : 12 * dt));
      const faults = player.damage?.wheels(car.id);
      const rolling = car.airborne ? undefined : faults;
      const power = car.acceleration > 0 ? car.acceleration * (engine?.output ?? 1) : car.acceleration;
      const thrust = rolling ? power * (car.braking ? rolling.brake : rolling.drive)
        - car.speed * rolling.drag : power;
      const coast = engine?.blast && !car.airborne ? Math.min(-5,thrust) : thrust;
      car.speed = clamp(car.speed + coast * dt, 0, speedLimit);
      if (car.speed === 0) car.acceleration = Math.max(0, car.acceleration);
      const previousDistance = car.distance;
      const advance = Math.min(car.speed * dt, available);
      if (advance < car.speed * dt) { car.speed = advance / dt; car.acceleration = Math.min(0, car.acceleration); }
      car.distance = deferFinish ? car.distance + advance : Math.min(this.track.length, car.distance + advance);
      const previousLane = car.lane;
      const aim = rolling ? clamp(car.targetLane + rolling.pull * Math.min(2,car.speed*.1),
        -this.track.roadWidth/2+.6, this.track.roadWidth/2-.6) : car.targetLane;
      const laneError = aim - car.lane;
      const passing = powered && trafficTarget < Infinity && Math.abs(laneError) > .2;
      const laneSpeedLimit = powered && expert ? 3.9 : expert || passing ? 3.4 : 2.1;
      const laneAcceleration = (powered && expert ? 6.5 : expert || passing ? 5.2 : 3.2)
        * (rolling ? rolling.steering * rolling.grip : 1);
      const desiredLaneVelocity = clamp(laneError * (expert ? 2 : 1.6), -laneSpeedLimit, laneSpeedLimit) * Math.min(1, car.speed / 3);
      car.laneVelocity += clamp(desiredLaneVelocity - car.laneVelocity, -laneAcceleration * dt, laneAcceleration * dt);
      let laneStep = car.laneVelocity * dt;
      if (Math.abs(laneStep) > Math.abs(laneError) && laneStep * laneError >= 0) laneStep = laneError;
      if (car.airborne || car.speed < 0.05) laneStep = 0;
      for (const other of traffic) {
        if (other.id !== car.id && Math.abs(other.distance - car.distance) < this.spacing.alongside
          && Math.abs(other.lane - car.lane - laneStep) < this.spacing.side && (other.lane - car.lane) * laneStep > 0) {
          laneStep = 0; car.planIn = 0;
        }
      }
      car.laneVelocity = laneStep / dt;
      car.lane += laneStep;
      let roadHeading = this.track.positionInto(car.position, car.distance, car.lane);
      car.railImpact = 0;
      if (Math.hypot(car.collisionVelocity.x, car.collisionVelocity.z) > 0.001) {
        const movement = moveWithinTrack(this.track, car.position, car.collisionVelocity.x, car.collisionVelocity.z,
          dt, car, car.distance);
        car.distance = movement.road.distance; car.lane = movement.road.lane;
        car.railImpact = movement.impactSpeed;
        roadHeading = movement.road.heading;
        car.position.y = this.track.surfaceHeight(car.position.x, car.position.z, movement.road);
        const decay = Math.exp(-dt * (car.airborne ? 0.3 : 5));
        car.collisionVelocity.x = movement.vx * decay; car.collisionVelocity.z = movement.vz * decay;
      } else car.collisionVelocity.x = car.collisionVelocity.z = 0;
      const laneSpeed = dt > 0 ? (car.lane - previousLane) / dt : 0;
      const heading = roadHeading - Math.atan2(laneSpeed, Math.max(1, car.speed));
      car.heading += Math.atan2(Math.sin(heading - car.heading), Math.cos(heading - car.heading)) * (1 - Math.exp(-dt * 9));
      // A shove can rotate the nose into the rail after the lane update.
      if (car.vehicle.mode === 'car' && Math.abs(car.lane) > this.track.boundaryEdge - railBounds(car.vehicle).radius * this.track.vehicleScale) {
        const limit = railLimit(this.track, car, { heading: roadHeading, lane: car.lane });
        if (Math.abs(car.lane) > limit) {
          car.lane = Math.sign(car.lane) * limit;
          this.track.positionInto(car.position, car.distance, car.lane);
        }
      }
      const steering = clamp(-this.track.curvature(car.distance + car.speed * 0.15) * 35 + laneSpeed * 0.2 + car.driftAngle * 1.1, -1, 1);
      car.steering += (steering - car.steering) * (1 - Math.exp(-dt * 7));
      if (this.usesVerticalMotion) {
        const grade = this.track.grade(car.distance, 1.3);
        car.vertical.update(dt, { height: car.position.y, speed: car.speed,
          launchVelocity: this.track.grade(previousDistance, 1.3) * car.speed,
          groundVelocity: grade * car.speed, pitch: Math.atan(grade) }, this.track.jumpGravity(car.speed));
        car.position.y = car.vertical.height; car.pitch = car.vertical.pitch;
        car.airHeight = car.vertical.clearance; car.airborne = car.vertical.airborne;
        if (bicycle) {
          if (!car.airborne) car.bikeTrick = undefined;
          else {
            car.bikeAction = 'coast';
            // Pick once at takeoff so slowing down cannot snap the rider out of a pose.
            if (car.vertical.airTime <= dt) {
              const turn = car.vertical.jumpCount + this.cars.indexOf(car);
              car.bikeTrick = turn % 3 === 0 && car.speed >= 8
                ? BIKE_TRICKS[(turn / 3) % BIKE_TRICKS.length] : undefined;
              if (isBikeRotation(car.bikeTrick) && car.vertical.remainingAirTime < .55) car.bikeTrick = undefined;
              car.trickAmount = 0;
            }
          }
          car.trickAmount = car.bikeTrick ? bikeTrickAmount(car.bikeTrick, car.vertical, dt, car.trickAmount, .06) : 0;
        }
        if (car.airborne) { car.boosting = false; car.usingNitro = false; car.drifting = false; car.driftPhase = 'exit'; car.driftCooldown = 0.25; }
      }
      // Spectating and player falls bypass Race's shared collision solver.
      if (player.downhillTraffic && !deferFinish && (Math.abs(car.lane) > this.track.roadWidth / 2
        || (uphill && previousDistance <= uphill.distanceAt(startTime) + 6 && car.distance >= uphill.distanceAt(startTime + dt) - 6))) {
        this.checkDownhillContact(player.downhillTraffic, car, { id: car.id, vehicle: car.vehicle, heading: car.heading + car.driftAngle,
          before: this.track.position(previousDistance, previousLane), after: car.position }, startTime, startTime + dt);
        if (car.fall) continue;
      }
      // Keep distant traffic on the coarse trajectory, outside the draw range.
      if (player.spectating || (car.position.x - player.position.x) ** 2 + (car.position.z - player.position.z) ** 2 < 230 ** 2) {
        car.ride?.update(dt, car.lane, car.distance, car.heading + car.driftAngle - roadHeading, car.airborne, car.vertical.landingSpeed, faults);
      }
      if (!deferFinish && car.distance >= this.track.length) {
        const fraction = advance > 0 ? (this.track.length - previousDistance) / advance : 1;
        car.finishTime = startTime + dt * clamp(fraction, 0, 1); car.speed = 0; car.braking = true;
        if (bicycle) car.bikeAction = 'coast';
        car.boosting = false; car.usingNitro = false; car.drifting = false;
        car.driftPhase = 'grip'; car.driftCooldown = 0;
      }
    }
  }

  private updateFlight(dt: number, level: Difficulty, startTime: number) {
    const difficulty = difficultyProfile(level); const space = this.track.definition.flight!;
    const gates = flightGates(this.track);
    this.cars.forEach((car, i) => {
      if (!car.active || car.finishTime !== null) return;
      const before = { ...car.position };
      const normalLimit = car.vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER / 3.6;
      const curvature = Math.abs(this.track.curvature(car.distance + car.speed));
      car.boosting = curvature < 0.002 && (startTime + i * 2) % 12 < 2 && car.nitro > 5;
      const boostTime = car.boosting ? Math.min(dt, car.nitro / NITRO_DRAIN_PER_SECOND) : 0;
      car.nitro = clamp(car.nitro - boostTime * NITRO_DRAIN_PER_SECOND + (!car.boosting ? FLIGHT_RECHARGE * dt : 0), 0, NITRO_CAPACITY);
      const limit = normalLimit + (car.boosting ? FLIGHT_NITRO_SPEED_BONUS_KMH / 3.6 : 0);
      const target = Math.min(limit, this.track.definition.goldSpeed * 1.2 * difficulty.pace * car.pace + (car.boosting ? 10 : 0), Math.sqrt(16 / Math.max(0.0005, curvature)));
      car.acceleration = clamp((target - car.speed) * 1.5, -car.vehicle.braking, car.vehicle.acceleration * difficulty.acceleration);
      car.braking = car.acceleration < -1;
      car.speed = clamp(car.speed + car.acceleration * dt, 0, limit);
      car.distance += car.speed * dt;
      car.heading = this.track.positionInto(car.position, car.distance, car.lane);
      car.pitch = Math.atan(this.track.grade(car.distance));
      car.steering = clamp(-this.track.curvature(car.distance) * car.speed * 1.8, -1, 1);
      car.airborne = true; car.airHeight = car.position.y - space.floor;
      while (car.gatesPassed < gates.length) {
        const crossing = flightGateCrossing(before, car.position, gates[car.gatesPassed], space.radius - FLIGHT_CLEARANCE);
        if (crossing === null) break;
        car.gatesPassed++;
        if (car.gatesPassed === gates.length) {
          car.finishTime = startTime + crossing * dt; car.distance = this.track.length;
          for (const axis of ['x', 'y', 'z'] as const) car.position[axis] = before[axis] + (car.position[axis] - before[axis]) * crossing;
          car.airHeight = car.position.y - space.floor;
          car.speed = 0; car.boosting = false; car.braking = true;
        }
      }
    });
  }

  playerRank(player: Race) {
    const distance = playerProgress(player), time = playerFinish(player);
    let rank = 1;
    for (const car of this.cars) {
      if (!car.active) continue;
      if (compareProgress(car.id, car.finishTime, car.distance,
        'player', time, distance) < 0) rank++;
    }
    return rank;
  }

  standings(player: Race): Standing[] {
    const rows: Standing[] = this.cars.filter(car => car.active).map(car => ({ id: car.id, name: player.isMixed ? car.name + '·' + mixedClass(car.vehicle) : car.name, color: car.color, vehicle: car.vehicle.name,
      distance: car.distance, finishTime: car.finishTime, player: false }));
    rows.push({ id: 'player', name: player.isMixed ? '你·' + mixedClass(player.vehicle) : '你', color: '#f1d175', vehicle: player.vehicle.name, player: true,
      distance: playerProgress(player), finishTime: playerFinish(player) });
    return rows.sort((a, b) => compareProgress(a.id, a.finishTime, a.distance, b.id, b.finishTime, b.distance));
  }
}
