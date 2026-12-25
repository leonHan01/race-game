import { isMixedAircraft } from '../content/mixed';
import { vehicleClearance } from '../content/vehicles';
import { rainGrip, steeringRate, travelGrip } from './driving-feedback';
import { motorAcceleration } from './powertrain';
import type { Race } from './race';
import { clamp, type Track } from './track';
import { vehicleBody } from './vehicle-collision';

const bendThreshold = .0014;
const samples = 24;

export interface RouteSections {
  start: number;
  end: number;
  straightEnd: number;
  accelerate: boolean;
}

// Use fixed road stations so the warning stays on the bend as the player
// approaches. Stop at a straight or a reversal, even in a tight S bend.
function markBend(track: Track, at: number, sections: RouteSections) {
  const side = Math.sign(track.curvature(at));
  sections.start = sections.end = at;
  for (let d = Math.floor(at / 2) * 2; d >= at - 48; d -= 2) {
    if (track.curvature(d) * side <= bendThreshold) break;
    sections.start = d;
  }
  for (let d = Math.ceil(at / 2) * 2; d <= at + 24; d += 2) {
    if (track.curvature(d) * side <= bendThreshold) break;
    sections.end = d;
  }
}

// Compare the swept longitudinal gaps, so a fast oncoming vehicle cannot
// pass between two samples. Only predict a short part of an AI lane change.
function trafficInPath(race: Race, lane: number, ahead: number, time: number, dt: number, speed: number) {
  if (race.airborne) return false;
  const body = vehicleBody(race.vehicle, race.track.vehicleScale);
  for (const car of race.opponents.cars) {
    if (!car.active || car.finishTime !== null || car.fall || car.airborne || isMixedAircraft(car.vehicle)) continue;
    let gap = car.distance - race.distance;
    if (race.track.closed) gap -= Math.round(gap / race.track.length) * race.track.length;
    if (gap < 0) continue;
    const closing = speed - car.speed;
    const other = vehicleBody(car.vehicle, race.track.vehicleScale);
    const length = body.halfLength + other.halfLength;
    const separation = gap + car.speed * time - ahead;
    if (separation > length || separation + Math.max(0, closing) * dt < -length) continue;
    const otherLane = car.lane + car.laneVelocity * Math.min(time, .45);
    if (Math.abs(lane - otherLane) < body.halfWidth + other.halfWidth) return true;
  }
  const car = race.downhillTraffic?.car;
  if (!car) return false;
  const other = vehicleBody(car.vehicle);
  const separation = car.distanceAt(race.elapsed + time) - race.distance - ahead;
  const length = body.halfLength + other.halfLength;
  return separation <= length && separation + (speed + car.speed) * dt >= -length
    && Math.abs(lane - car.lane) < body.halfWidth + other.halfWidth;
}

/** Arrow colour codes: -1 accelerate, 0 neutral, 1 caution, 2 urgent. */
export function routeSignal(race: Race, reach: number, sections?: RouteSections) {
  if (sections) sections.accelerate = false;
  const { track, vehicle, speed, distance } = race;
  if (speed < 0 || reach <= 0 || race.countdown > 0 || race.downhillTraffic?.fall) return 0;
  let lane = race.lane, heading = race.heading, travel = race.travelHeading;
  const alignment = Math.cos(travel - track.headingAt(distance));
  if (alignment <= 0) return 0;
  const limit = track.boundaryEdge - vehicleClearance(vehicle) * track.vehicleScale;
  const wet = rainGrip(track.definition, race.motorized && race.rain, speed);
  const braking = vehicle.braking * Math.sqrt(track.definition.grip) * wet;
  // Reaction time plus the stopping distance expressed in seconds at current speed.
  const urgent = Math.max(.85, .45 + speed / (2 * braking));
  // Keep the short-range trajectory and traffic samples closely spaced.
  const dt = Math.min(2.25, Math.min(reach, 110) / Math.max(1, speed)) / samples;
  const maxTurn = steeringRate(speed, vehicle.steering, wet);
  const turn = maxTurn * (race.handbrake ? 1.08 : 1) * dt;
  const grip = 1 - Math.exp(-dt * travelGrip(race, wet));
  let lastBend = Math.abs(track.curvature(distance)) > bendThreshold ? distance : -Infinity;
  let clear = alignment > .995 && Math.abs(race.steerVisual) < .18 && !race.handbrake
    && !race.airborne && !race.drifting && Math.abs(lane) < track.roadWidth / 2;
  // Check room for one second of throttle and the subsequent braking distance.
  const acceleration = motorAcceleration(vehicle, speed, race.isMixed) * Math.max(0, 1 - speed * 3.6 / vehicle.topSpeed);
  const faster = speed + acceleration;
  for (let i = 1; i <= samples; i++) {
    const time = i * dt, ahead = time * speed;
    const road = track.headingAt(distance + ahead);
    if (Math.abs(track.curvature(distance + ahead)) > bendThreshold) lastBend = distance + ahead;
    const bending = distance + ahead - lastBend <= 12;
    // Hold the actual steering through the reaction window, then allow a
    // correction towards the road tangent within the vehicle's steering limit.
    if (!race.airborne) {
      const error = Math.atan2(Math.sin(road - heading), Math.cos(road - heading));
      heading += time <= .65 ? -race.steerVisual * turn : clamp(error, -turn, turn);
      travel += Math.atan2(Math.sin(heading - travel), Math.cos(heading - travel)) * grip;
    }
    lane += speed * dt * Math.sin(road - travel);
    if (Math.abs(lane) >= limit || (bending && trafficInPath(race, lane, ahead, time, dt, speed))) {
      if (!bending || speed < 3) return 0;
      if (sections) markBend(track, lastBend, sections);
      return time <= urgent ? 2 : 1;
    }
    if (clear && !bending) {
      const extra = acceleration * (time < 1 ? .5 * time * time : time - .5);
      if (trafficInPath(race, lane, ahead + extra, time, dt, faster)) clear = false;
    }
  }
  // On the finish apron only an actual projected contact warrants a warning.
  if (reach < 30) return 0;
  // Farther out, compare the turn rate the road demands with what the car
  // can deliver. Two consecutive samples reject isolated curvature spikes.
  const preview = Math.max(36, speed + .5 * acceleration + faster * faster / (2 * braking));
  const end = Math.min(preview, track.length - distance);
  let firstBend = Infinity, previousSide = 0, caution = 0;
  const scanEnd = distance + Math.max(reach, end);
  for (let d = Math.ceil(distance / 5) * 5; d <= scanEnd; d += 5) {
    const curvature = track.curvature(d);
    const bend = Math.abs(curvature) > bendThreshold;
    if (bend) firstBend = Math.min(firstBend, d - distance);
    if (d - distance > reach) {
      if (firstBend <= end) break;
      continue;
    }
    const side = bend && speed >= 3 && Math.abs(curvature) * speed > maxTurn ? Math.sign(curvature) : 0;
    if (side && side === previousSide) {
      if (sections) markBend(track, d, sections);
      caution = 1;
      break;
    }
    previousSide = side;
  }
  const accelerate = clear && lastBend === -Infinity && firstBend > end;
  if (sections && accelerate) {
    sections.accelerate = true;
    sections.straightEnd = distance + Math.min(reach, firstBend);
  }
  return caution || (accelerate ? -1 : 0);
}
