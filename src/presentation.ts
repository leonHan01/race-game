import type { RidePose } from './simulation/road-ride';
import { clamp, type Track, type TrackPoint } from './simulation/track';
import { FINISH_COAST_SECONDS, type Controls, type Race } from './simulation/race';
import type { RivalPose } from './simulation/opponents';
import { blendBikeTrick } from './simulation/mountain-bike';
import { longboardPoseKeys, type LongboardPose } from './simulation/longboard-motion';

const STEP = 1 / 60;
const YAW_RESPONSE = 1 - Math.exp(-STEP * 7);
const HEIGHT_DECAY = Math.exp(-8 * STEP);
type VehicleMotion = Pick<Race, 'position' | 'heading' | 'travelHeading' | 'driftAngle' | 'steerVisual' | 'speed' | 'elapsed' | 'distance'>
  & { ride?: RidePose; suspension?: { roll: number; travel: number[] }; pitch: number; airHeight: number; airborne: boolean; crashRoll: number; flightRoll: number; longboardPose: LongboardPose;
    bikeTrick?: Race['bikeTrick']; trickAmount: number };
export type VehiclePose = VehicleMotion & { roadHeading: number; cameraHeight: number; rivals: RivalPose[] };
const scalarKeys = ['driftAngle', 'steerVisual', 'speed', 'elapsed', 'distance', 'pitch', 'airHeight', 'flightRoll', 'crashRoll'] as const;
const angleKeys = ['heading', 'travelHeading'] as const;
const motionKeys = [...scalarKeys, ...angleKeys] as const;
const viewAngles = [...angleKeys, 'roadHeading'] as const;
const axes = ['x', 'y', 'z'] as const;
const rivalMotion = ['heading', 'speed', 'steering', 'pitch', 'airHeight', 'driftAngle'] as const;
const rivalFlags = ['airborne', 'drifting', 'boosting'] as const;

/** The viewing direction spans several road samples to avoid polyline corner snaps. */
export function roadViewHeading(track: Track, distance: number) {
  return track.headingBetween(distance - 10, distance + 24);
}
const viewHeading = (race: Race) => race.isFree ? race.heading : roadViewHeading(race.track, race.distance);
function captureRide(ride?: RidePose) {
  return ride && { height: ride.height, pitch: ride.pitch, roll: ride.roll, travel: [...ride.travel] };
}

function copyPoint(target: TrackPoint, source: TrackPoint) {
  target.x = source.x; target.y = source.y; target.z = source.z;
}

function copyRide(target?: RidePose, source?: RidePose) {
  if (!target || !source) return;
  target.height = source.height; target.pitch = source.pitch; target.roll = source.roll;
  for (let i = 0; i < target.travel.length; i++) target.travel[i] = source.travel[i];
}

function blendRide(target: RidePose | undefined, from: RidePose | undefined, to: RidePose | undefined, t: number) {
  if (!target || !from || !to) return;
  target.height = from.height + (to.height - from.height) * t;
  target.pitch = from.pitch + (to.pitch - from.pitch) * t;
  target.roll = from.roll + (to.roll - from.roll) * t;
  for (let i = 0; i < target.travel.length; i++) {
    target.travel[i] = from.travel[i] + (to.travel[i] - from.travel[i]) * t;
  }
}

// Finished bikes roll out beyond the narrow gate. Keep timing, map progress
// and collision bodies fixed at the line, and stop earlier finishers farther down.
function coastBikes(poses: RivalPose[], race: Race) {
  if (!race.isMTB || race.isMixed) return;
  const now = race.elapsed + (race.phase === 'finished' && !race.spectating ? FINISH_COAST_SECONDS - race.finishCoastRemaining : 0);
  const riders = race.opponents.cars;
  for (let i = 0; i < riders.length; i++) {
    const { finishTime, lapSpeed, lane } = riders[i];
    if (finishTime === null) continue;
    let runout = 34;
    for (const other of riders) if (other.finishTime !== null && other.finishTime < finishTime) runout -= 3;
    const remaining = Math.exp(-lapSpeed * Math.max(0, now - finishTime) / runout);
    const pose = poses[i];
    pose.speed = lapSpeed * remaining;
    pose.pitch *= remaining;
    pose.steering *= remaining;
    pose.heading = race.track.positionInto(pose.position, race.track.length + runout * (1 - remaining), lane);
  }
}

export function capturePose(race: Race): VehiclePose {
  const pose = { position: { ...race.position }, heading: race.heading, travelHeading: race.travelHeading,
    driftAngle: race.driftAngle, steerVisual: race.steerVisual, speed: race.speed, elapsed: race.elapsed,
    distance: race.distance, roadHeading: viewHeading(race), cameraHeight: race.position.y,
    ride: captureRide(race.ride),
    bikeTrick: race.bikeTrick, trickAmount: race.trickAmount,
    suspension: race.suspension && { roll: race.suspension.roll, travel: [...race.suspension.travel] },
    pitch: race.pitch, airHeight: race.airHeight, airborne: race.airborne, flightRoll: race.flightRoll, crashRoll: race.crashRoll, longboardPose: { ...race.longboardPose },
    rivals: race.opponents.cars.map(car => ({ ride: captureRide(car.ride), position: { ...car.position }, heading: car.heading, speed: car.speed,
      steering: car.steering, pitch: car.pitch, airHeight: car.airHeight, airborne: car.airborne,
      bikeTrick: car.bikeTrick, trickAmount: car.trickAmount,
      driftAngle: car.driftAngle, drifting: car.drifting, boosting: car.boosting, bikeAction: car.bikeAction })) };
  coastBikes(pose.rivals, race);
  return pose;
}
function copyRivals(target: RivalPose[], source: RivalPose[]) {
  for (let i = 0; i < source.length; i++) {
    const car = source[i];
    copyPoint(target[i].position, car.position);
    copyRide(target[i].ride, car.ride);
    for (const key of rivalMotion) target[i][key] = car[key];
    for (const key of rivalFlags) target[i][key] = car[key];
    target[i].bikeAction = car.bikeAction;
    target[i].bikeTrick = car.bikeTrick;
    target[i].trickAmount = car.trickAmount;
  }
}
function copy(target: VehiclePose, source: Race) {
  copyPoint(target.position, source.position);
  copyRide(target.ride, source.ride);
  for (const key of motionKeys) target[key] = source[key];
  if (source.suspension && target.suspension) {
    target.suspension.roll = source.suspension.roll;
    for (let i = 0; i < source.suspension.travel.length; i++) target.suspension.travel[i] = source.suspension.travel[i];
  }
  target.airborne = source.airborne;
  target.bikeTrick = source.bikeTrick;
  target.trickAmount = source.trickAmount;
  if (source.isBoard) Object.assign(target.longboardPose, source.longboardPose);
  copyRivals(target.rivals, source.opponents.cars);
  coastBikes(target.rivals, source);
}

/** One shared, interpolated pose for the car, camera, and tyre effects. */
export class RaceTimeline {
  private readonly displayed: VehiclePose;
  private needsInterpolation = false;
  private previous: VehiclePose;
  private current: VehiclePose;
  private accumulator = 0;
  private smoothHeight: number;
  private heightVelocity = 0;

  constructor(private readonly race: Race) {
    this.displayed = capturePose(race); this.previous = capturePose(race); this.current = capturePose(race);
    this.smoothHeight = race.position.y;
  }
  reset() {
    this.needsInterpolation = false;
    this.accumulator = 0;
    this.smoothHeight = this.race.position.y; this.heightVelocity = 0;
    const heading = viewHeading(this.race);
    for (const pose of [this.previous, this.current, this.pose]) {
      // A new mixed grid can change a slot between two wheels, four wheels and flight.
      if (this.race.isMixed) pose.rivals.forEach((rival, i) => {
        rival.ride = captureRide(this.race.opponents.cars[i].ride);
      });
      copy(pose, this.race); pose.roadHeading = heading; pose.cameraHeight = this.race.position.y;
    }
  }
  advance(dt: number, controls: Controls) {
    // Preserve the exact displayed pose and fractional tick while paused.
    if (this.race.phase !== 'racing' && this.race.phase !== 'countdown'
      && !(this.race.phase === 'finished' && this.race.finishCoastRemaining > 0)) return;
    this.accumulator += clamp(dt, 0, 0.1);
    while (this.accumulator + 1e-10 >= STEP) {
      // Refill the older buffer. The previous tick stays intact for interpolation.
      const spare = this.previous;
      this.previous = this.current;
      this.current = spare;
      this.current.roadHeading = this.previous.roadHeading;
      const wasFinished = this.race.phase === 'finished';
      const wasRolling = this.race.feedback.overturned;
      this.race.update(STEP, controls);
      // The car was placed on the centre line before this tick's input.
      // Drop the old position and unwrapped roll without losing fractional time.
      if (wasRolling && !this.race.feedback.overturned) {
        copy(this.previous, this.race);
        this.previous.roadHeading = this.current.roadHeading = viewHeading(this.race);
        this.previous.cameraHeight = this.smoothHeight = this.race.position.y;
        this.heightVelocity = 0;
      }
      // During catch-up only the final two snapshots can be interpolated.
      // Physics and camera damping still advance on every fixed tick.
      if (this.accumulator < 3 * STEP) copy(this.current, this.race);
      // Camera yaw is presentation-only. Its fixed-step damping never changes
      // the player's heading or movement and stays identical across paint rates.
      if (this.race.phase !== 'finished') {
        const desired = viewHeading(this.race);
        const error = Math.atan2(Math.sin(desired - this.current.roadHeading), Math.cos(desired - this.current.roadHeading));
        this.current.roadHeading += clamp(error * YAW_RESPONSE, -STEP * 1.4, STEP * 1.4);
      }
      if (this.race.track.hasJumps || this.race.isMTB || (this.race.isFree && !this.race.isFlying)) {
        // A critically damped height anchor softens landing without adding a bounce.
        // Rise with the car so the low view cannot sink through the road or bonnet.
        const delta = this.smoothHeight - this.race.position.y;
        const spring = this.heightVelocity + 8 * delta;
        this.smoothHeight = this.race.position.y + (delta + spring * STEP) * HEIGHT_DECAY;
        this.heightVelocity = (this.heightVelocity - 8 * spring * STEP) * HEIGHT_DECAY;
        this.current.cameraHeight = Math.max(this.smoothHeight, this.race.position.y - 0.15);
        if (this.race.isMTB) this.current.cameraHeight = Math.min(this.current.cameraHeight, this.race.position.y + .5);
        if (this.race.isFree && !this.race.suspension) this.current.cameraHeight = Math.min(this.current.cameraHeight, this.race.position.y + 0.9);
      } else this.current.cameraHeight = this.race.position.y;
      this.accumulator = Math.max(0, this.accumulator - STEP);
      if (!wasFinished && (this.race.phase as string) === 'finished') {
        const roadHeading = this.current.roadHeading;
        const cameraHeight = this.current.cameraHeight;
        this.reset();
        for (const pose of [this.previous, this.current, this.pose]) { pose.roadHeading = roadHeading; pose.cameraHeight = cameraHeight; }
        return;
      }
    }
    this.needsInterpolation = true;
  }

  // A display may tick several times between paints. Interpolate once on demand.
  get pose(): VehiclePose {
    const pose = this.displayed;
    if (!this.needsInterpolation) return pose;
    this.needsInterpolation = false;
    const alpha = this.accumulator / STEP;
    for (const axis of axes) {
      pose.position[axis] = this.previous.position[axis] + (this.current.position[axis] - this.previous.position[axis]) * alpha;
    }
    for (const key of scalarKeys) pose[key] = this.previous[key] + (this.current[key] - this.previous[key]) * alpha;
    pose.cameraHeight = this.previous.cameraHeight + (this.current.cameraHeight - this.previous.cameraHeight) * alpha;
    blendRide(pose.ride, this.previous.ride, this.current.ride, alpha);
    const before = this.previous.suspension, after = this.current.suspension, chassis = pose.suspension;
    if (before && after && chassis) {
      chassis.roll = before.roll + (after.roll - before.roll) * alpha;
      for (let i = 0; i < chassis.travel.length; i++) chassis.travel[i] = before.travel[i] + (after.travel[i] - before.travel[i]) * alpha;
    }
    pose.airborne = this.previous.airborne || this.current.airborne;
    pose.bikeTrick = this.current.bikeTrick ?? this.previous.bikeTrick;
    pose.trickAmount = blendBikeTrick(this.previous, this.current, alpha);
    if (this.race.isBoard) {
      for (const key of longboardPoseKeys) pose.longboardPose[key] = this.previous.longboardPose[key] + (this.current.longboardPose[key] - this.previous.longboardPose[key]) * alpha;
    }
    for (const key of viewAngles) {
      const difference = this.current[key] - this.previous[key];
      pose[key] = this.previous[key] + Math.atan2(Math.sin(difference), Math.cos(difference)) * alpha;
    }
    for (let i = 0; i < pose.rivals.length; i++) {
      const car = pose.rivals[i];
      const before = this.previous.rivals[i]; const after = this.current.rivals[i];
      blendRide(car.ride, before.ride, after.ride, alpha);
      for (const axis of axes) car.position[axis] = before.position[axis] + (after.position[axis] - before.position[axis]) * alpha;
      const angle = after.heading - before.heading;
      car.heading = before.heading + Math.atan2(Math.sin(angle), Math.cos(angle)) * alpha;
      car.speed = before.speed + (after.speed - before.speed) * alpha;
      car.steering = before.steering + (after.steering - before.steering) * alpha;
      car.pitch = before.pitch + (after.pitch - before.pitch) * alpha;
      car.airHeight = before.airHeight + (after.airHeight - before.airHeight) * alpha;
      car.driftAngle = before.driftAngle + (after.driftAngle - before.driftAngle) * alpha;
      car.drifting = after.drifting; car.boosting = after.boosting; car.bikeAction = after.bikeAction;
      car.airborne = before.airborne || after.airborne;
      car.bikeTrick = after.bikeTrick ?? before.bikeTrick;
      car.trickAmount = blendBikeTrick(before, after, alpha);
    }
    return pose;
  }
}

/** Preserve the paint deadline remainder instead of drifting down to 48/45 fps. */
export class PaintClock {
  private next = 0;
  private interval = 0;
  ready(now: number, interval: number, force = false) {
    if (force || this.interval !== interval) {
      this.interval = interval; this.next = now + interval; return true;
    }
    if (now + 1e-6 < this.next) return false;
    this.next += (Math.floor((now - this.next + 1e-6) / interval) + 1) * interval;
    return true;
  }
}
