import { clamp, type Track } from './track';
import { vehicleBody } from './vehicle-collision';
import type { Rival, Traffic } from './opponents';

export type DriftPhase = 'grip' | 'entry' | 'hold' | 'transition' | 'exit';

// Both drivers need space to correct their line during an overtake (metres).
const LATERAL_MARGIN_PER_VEHICLE = 0.4;

/** Reserve space for the rotated body, including vehicles converging within the next 0.6 seconds. */
function slideRoom(car: Rival, track: Track, traffic: readonly Traffic[]) {
  const body = vehicleBody(car.vehicle, track.vehicleScale);
  const laneMin = Math.min(car.lane, car.targetLane);
  const laneMax = Math.max(car.lane, car.targetLane);
  let room = track.roadWidth / 2 - Math.max(Math.abs(laneMin), Math.abs(laneMax)) - 0.25;
  if (room <= body.halfWidth) return 0;
  for (const other of traffic) {
    if (other.id === car.id) continue;
    const gap = other.distance - car.distance;
    const futureGap = gap + (other.speed - car.speed) * 0.6;
    const reach = body.radius + other.radius + 3;
    if (Math.min(gap, futureGap) > reach || Math.max(gap, futureGap) < -reach) continue;
    const separation = Math.max(0, Math.min(other.lane, other.targetLane) - laneMax,
      laneMin - Math.max(other.lane, other.targetLane));
    room = Math.min(room, separation - other.lateralExtent - 2 * LATERAL_MARGIN_PER_VEHICLE);
    if (room <= body.halfWidth) return 0;
  }
  const turningYaw = Math.atan2(Math.abs(car.laneVelocity), Math.max(1, car.speed));
  return Math.max(0, Math.asin(clamp((room - body.halfWidth) / body.halfLength, 0, 1)) - turningYaw);
}

/** Predict, sustain, link and release a slide. Returns actual cornering intensity eligible for nitro. */
export function updateRivalDrift(car: Rival, track: Track, traffic: readonly Traffic[], skill: number, emergencyBrake: boolean,
  dt: number, current: number) {
  car.driftCooldown = Math.max(0, car.driftCooldown - dt);
  if (car.airborne || Math.hypot(car.collisionVelocity.x, car.collisionVelocity.z) > 1) {
    car.driftCooldown = Math.max(car.driftCooldown, 0.25);
  }
  const enabled = skill > 0 && car.vehicle.mode !== 'longboard' && !car.airborne
    && car.driftCooldown === 0 && !emergencyBrake && car.speed > (car.drifting ? 11 : 16);
  const room = enabled || car.driftAngle !== 0 ? slideRoom(car, track, traffic) : 0;
  let angle = 0;
  car.driftPhase = Math.abs(car.driftAngle) > 0.001 ? 'exit' : 'grip';
  if (enabled && room > 0.1) {
    const near = track.curvature(car.distance + clamp(car.speed * 0.45, 8, 26));
    const far = track.curvature(car.distance + clamp(car.speed * 0.8, 14, 46));
    const currentBend = Math.abs(current) > (car.drifting ? 0.0018 : 0.0032);
    const approaching = Math.abs(near) > 0.0032 && Math.abs(far) > 0.0032 && Math.sign(near) === Math.sign(far);
    const switching = currentBend && approaching && Math.sign(current) !== Math.sign(near);
    const exiting = currentBend && Math.abs(near) < Math.abs(current) * 0.65 && Math.abs(far) < 0.0016;
    if ((currentBend || approaching) && !exiting) {
      car.driftPhase = switching ? 'transition' : currentBend ? 'hold' : 'entry';
      const bend = switching || !currentBend ? near : current;
      const load = clamp(car.speed ** 2 * Math.abs(bend) / (15 * track.definition.grip * car.vehicle.grip), 0, 1.35);
      const amplitude = clamp(0.16 + Math.abs(bend) * 22 + load * 0.14, 0.18, 0.72)
        * Math.sqrt(car.vehicle.drift) * skill * (car.vehicle.mode === 'motorcycle' ? 0.45 : 1);
      // Unwind the first slide before rotating into the opposite bend.
      angle = switching ? 0 : Math.sign(bend) * Math.min(0.75, amplitude);
    }
  }
  const response = car.driftPhase === 'exit' ? 11 : car.driftPhase === 'transition' ? 9 : 6.5;
  const step = (angle - car.driftAngle) * (1 - Math.exp(-response * dt));
  car.driftAngle += clamp(step, -2.8 * dt, 2.8 * dt);
  // A suddenly occupied lane or road edge takes precedence over smooth yaw.
  car.driftAngle = clamp(car.driftAngle, -room, room);
  if (Math.abs(car.driftAngle) < 0.001) {
    car.driftAngle = 0;
    if (car.driftPhase === 'exit') car.driftPhase = 'grip';
  }
  car.drifting = enabled && car.driftPhase !== 'grip' && car.driftPhase !== 'exit' && Math.abs(car.driftAngle) > 0.02;
  // Predictive entry and straightening do not farm charge on a straight or in the wrong direction.
  return car.drifting && Math.abs(current) > 0.0018 && Math.sign(current) === Math.sign(car.driftAngle)
    ? Math.min(1, Math.abs(car.driftAngle) / 0.65) : 0;
}
