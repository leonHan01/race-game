import { MathUtils } from 'three';
import type { VehiclePose } from '../presentation';
import { sampleSwitch, type FinishTrick } from '../simulation/longboard-motion';
import type { TrackFrame } from '../simulation/track';

export interface FinishGesture {
  trick: FinishTrick;
  time: number;
  bank: number;
  riseUp: number;
  pump: number;
  cheer: number;
  pedalTurn: number;
  stand: number;
  crouch: number;
}

const { smoothstep, clamp } = MathUtils;

/** Sample the runout without moving the recorded finish or modifying the timeline's shared pose. */
export function sampleCelebration(source: VehiclePose, frame: TrackFrame, lane: number,
  trick: FinishTrick, t: number, reduced: boolean, bike = false) {
  const gesture: FinishGesture = { trick, time: t, bank: 0, riseUp: 0, pump: 0, cheer: 0, pedalTurn: 0, stand: 0, crouch: 0 };
  const pose = reduced || trick === 'victory' ? source : sampleRunout(source, frame, lane, gesture, bike);
  const free = 1 - pose.longboardPose.switchWeight;
  gesture.riseUp = smoothstep(gesture.time, .12, .84) * free;
  gesture.cheer = smoothstep(gesture.time, .28, .72) * free;
  if (!reduced && trick === 'victory') gesture.pump = smoothstep(t, 1.38, 1.68) - smoothstep(t, 1.68, 1.98);
  return { pose, gesture };
}

function sampleRunout(source: VehiclePose, frame: TrackFrame, lane: number, gesture: FinishGesture, bike: boolean) {
  const { trick, time: t } = gesture;
  const inward = lane > 0 ? -1 : 1;
  const rider = { ...source.longboardPose };
  const pose = { ...source, longboardPose: rider };
  if (trick === 'carve') {
    // Load the inside edge, unweight through centre, then catch the opposite
    // edge. The S stays between the finish lane and the open side of the road.
    const edge = inward * (smoothstep(t, .3, .76) - 2 * smoothstep(t, .76, 1.52) + smoothstep(t, 1.52, 1.98));
    const u = clamp((t - .55) / 1.18, 0, 1);
    const offset = inward * 1.2 * smoothstep(u, 0, 1);
    const lateralSpeed = inward * 1.2 * 6 * u * (1 - u) / 1.18;
    pose.position = { x: source.position.x + frame.rx * offset, y: source.position.y, z: source.position.z + frame.rz * offset };
    pose.heading -= Math.atan2(lateralSpeed, Math.max(4, pose.speed));
    const load = smoothstep(t, .3, .58) * (1 - rider.switchWeight);
    pose.steerVisual = MathUtils.lerp(source.steerVisual, edge, load);
    rider.carve = MathUtils.lerp(rider.carve, .71 * edge, load);
    gesture.bank = -.05 * edge * load * Math.cos(rider.stanceYaw);
    gesture.time = Math.max(0, t - 1.63) * 1.6;
  } else if (trick === 'switch') {
    // Leave time to finish a manual 180 already in progress at the line.
    if (t > .9) {
      const progress = Math.min(1, (t - .9) / .9);
      sampleSwitch(rider, progress, rider.stanceYaw, rider.stanceYaw - inward * Math.PI, -inward);
      rider.slide = .7 * rider.switchWeight;
      // On a bike the same half turn swaps the leading pedal, not the vehicle heading.
      if (bike) {
        gesture.pedalTurn = Math.abs(rider.stanceYaw);
        gesture.stand = rider.switchWeight;
      }
    }
    gesture.time = Math.max(0, t - 1.42) * 1.32;
  } else {
    // Squat before swinging the tail wide. Keep the knees loaded until the
    // wheels point down the road again, then spring up into a double flex.
    const crouch = smoothstep(t, .52, .9) - smoothstep(t, 1.39, 1.96);
    const skid = smoothstep(t, .76, 1.2) - smoothstep(t, 1.32, 1.85);
    rider.slide = Math.max(rider.slide, crouch);
    rider.handsDown = Math.max(rider.handsDown, crouch);
    if (crouch > 0) rider.supportSide = -inward;
    pose.driftAngle -= inward * (bike ? .32 : 1.18) * skid;
    if (bike) {
      gesture.crouch = crouch;
      // Countersteer as the locked rear wheel swings out.
      pose.steerVisual -= inward * .34 * skid;
    }
    gesture.time = Math.max(0, t - 1.65) * 1.65;
  }
  return pose;
}
