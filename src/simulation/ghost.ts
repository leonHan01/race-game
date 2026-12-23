import type { Race } from './race';
import { BIKE_TRICKS, blendBikeTrick, type BikeTrickPose } from './mountain-bike';
import type { LongboardAppearance } from '../settings';
import type { Track, TrackPoint } from './track';
import { longboardPoseKeys, type LongboardPose } from './longboard-motion';
import { MAX_GHOSTS } from '../content/ghosts';
import { MAX_ROLLOVER_TURNS } from './driving-feedback';

const SAMPLE_INTERVAL = 1 / 20;
export const MAX_GHOST_FRAMES = 12000;
const scalarKeys = ['time', 'speed', 'steering', 'driftAngle', 'pitch', 'airHeight', 'distance'] as const;
const axes = ['x', 'y', 'z'] as const;

export interface GhostFrame extends BikeTrickPose {
  time: number; position: TrackPoint; yaw: number; speed: number; steering: number;
  driftAngle: number; pitch: number; airHeight: number; distance: number;
  airborne: boolean; braking: boolean; handbrake: boolean; cut: boolean;
  /** Version 1 trajectories predate boost recording. */
  boosting?: boolean;
  pedalling?: boolean; tucked?: boolean; standingPedal?: boolean;
  /** Optional for older recordings; unwrapped so full rolls survive interpolation. */
  flightRoll?: number;
  crashRoll?: number;
  respawnHidden?: boolean;
  longboardPose?: LongboardPose;
}
export interface GhostRun {
  version: 1 | 2; id?: string; track: string; vehicleId: string;
  rider?: LongboardAppearance;
  totalTime: number; duration: number; frames: GhostFrame[];
}

/** A changed layout must never replay a trajectory from the old road. */
export function ghostTrackSignature(track: Track) {
  return JSON.stringify([track.definition.id, track.length, track.roadWidth, track.closed,
    track.definition.points, track.definition.jumps ?? [], ...(track.definition.overpass ? [track.definition.overpass] : []), ...(track.definition.flight ? [track.definition.flight] : []),
    ...(track.definition.trailRoughness ? [track.definition.trailRoughness] : [])]);
}

function capture(race: Race, braking: boolean, cut: boolean): GhostFrame {
  return { time: race.elapsed, position: { ...race.position },
    yaw: race.isFlyingRider ? race.heading : race.heading + race.driftAngle + (race.isLongboard ? race.longboardPose.stanceYaw : 0),
    speed: race.speed, steering: race.steerVisual, driftAngle: race.driftAngle,
    pitch: race.pitch, airHeight: race.airHeight, distance: race.distance,
    airborne: race.airborne, braking, handbrake: race.handbrake, cut, boosting: race.boosting,
    ...(race.isMTB ? { pedalling: race.pushing, tucked: race.tucking, standingPedal: race.standingPedal } : {}),
    ...(race.airborne && race.bikeTrick ? { bikeTrick: race.bikeTrick, trickAmount: race.trickAmount } : {}),
    ...(race.crashRoll ? { crashRoll: race.crashRoll } : {}),
    ...(race.feedback.respawnHidden ? { respawnHidden: true } : {}),
    ...(race.isFlying ? { flightRoll: race.flightRoll } : {}),
    ...(race.isBoard ? { longboardPose: { ...race.longboardPose } } : {}) };
}

/** Fixed-step recording and time-based playback, independent of opponents and WebGL. */
export class RaceGhost {
  replays: GhostRun[] = [];
  loading = false;
  loadError = false;
  private frames: GhostFrame[] = [];
  private interval = SAMPLE_INTERVAL;
  private valid = true;
  private poses: GhostFrame[] = [];
  private readonly cursors = new Uint16Array(MAX_GHOSTS);
  private readonly sampledAt = new Float64Array(MAX_GHOSTS);
  private runId?: string;

  reset(race: Race) {
    this.replays = []; this.loading = false; this.loadError = false; this.poses = []; this.runId = undefined;
    this.frames = [capture(race, false, false)];
    this.interval = SAMPLE_INTERVAL; this.valid = true;
  }

  record(race: Race, braking = false, force = false, cut = false) {
    if (!this.valid) return;
    const last = this.frames.at(-1);
    if (!force && race.phase !== 'finished' && last && Boolean(last.boosting) === race.boosting
      && Boolean(last.respawnHidden) === race.feedback.respawnHidden
      && race.elapsed - last.time < this.interval - 1e-8) return;
    const frame = capture(race, braking, cut);
    if (last && last.time === frame.time && !cut) {
      frame.cut = last.cut; this.frames[this.frames.length - 1] = frame;
    } else this.frames.push(frame);
    // Long endurance runs retain their entire route at a lower sample rate.
    // Preserve both sides of rescue teleports so they never become swept motion.
    if (this.frames.length >= MAX_GHOST_FRAMES) {
      this.frames = this.frames.filter((frame, i, frames) => i % 2 === 0 || i === frames.length - 1 || frame.cut || frames[i + 1]?.cut
        || frame.respawnHidden !== frames[i - 1]?.respawnHidden || frame.respawnHidden !== frames[i + 1]?.respawnHidden
        || frame.boosting !== frames[i - 1]?.boosting || frame.boosting !== frames[i + 1]?.boosting);
      this.interval *= 2;
      if (this.frames.length >= MAX_GHOST_FRAMES) { this.valid = false; this.frames = []; }
    }
  }

  finish(race: Race): GhostRun | null {
    if (!this.valid || race.crashed || race.phase !== 'finished' || race.elapsed <= 0 || this.frames.length < 2) return null;
    this.runId ??= globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    return { version: 2, id: this.runId, track: ghostTrackSignature(race.track), vehicleId: race.vehicleId,
      totalTime: race.totalTime, duration: race.elapsed, frames: this.frames.slice() };
  }

  setReplays(runs: readonly GhostRun[]) {
    this.replays = rankGhosts(runs); this.loading = false;
    this.cursors.fill(0);
    this.sampledAt.fill(NaN);
    this.poses = this.replays.map(run => {
      const first = run.frames[0];
      return { ...first, position: { ...first.position },
        ...(first.longboardPose ? { longboardPose: { ...first.longboardPose } } : {}) };
    });
  }

  /** Each replay has one borrowed pose shared by the model, camera and HUD. */
  sample(time: number, index = 0): GhostFrame | null {
    const run = this.replays[index]; const pose = this.poses[index];
    if (!run || !pose || !Number.isFinite(time) || time < 0 || time > run.duration) return null;
    if (this.sampledAt[index] === time) return pose;
    const frames = run.frames;
    let low = this.cursors[index];
    // Most paints stay on the same interval or advance by one sample.
    // Seek on larger jumps and resolve equal-time rescue cuts to the last frame.
    if (low + 1 < frames.length && frames[low + 1].time <= time) low++;
    if (frames[low].time > time || (low + 1 < frames.length && frames[low + 1].time <= time)) {
      low = 0;
      let high = frames.length;
      while (low + 1 < high) {
        const mid = (low + high) >> 1;
        if (frames[mid].time <= time) low = mid; else high = mid;
      }
    }
    this.cursors[index] = low;
    this.sampledAt[index] = time;
    const a = frames[low], b = frames[low + 1] ?? a;
    const alpha = b.time > a.time && !b.cut ? (time - a.time) / (b.time - a.time) : 0;
    for (const axis of axes) pose.position[axis] = a.position[axis] + (b.position[axis] - a.position[axis]) * alpha;
    for (const key of scalarKeys) pose[key] = a[key] + (b[key] - a[key]) * alpha;
    const angle = b.yaw - a.yaw;
    pose.yaw = a.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * alpha;
    pose.airborne = a.airborne || (alpha > 0 && b.airborne);
    pose.bikeTrick = a.bikeTrick ?? (alpha > 0 ? b.bikeTrick : undefined);
    pose.trickAmount = blendBikeTrick(a, b, alpha);
    pose.braking = a.braking; pose.handbrake = a.handbrake; pose.cut = a.cut;
    pose.boosting = a.boosting ?? false;
    if (a.pedalling !== undefined) { pose.pedalling = a.pedalling; pose.tucked = a.tucked; pose.standingPedal = a.standingPedal; }
    pose.respawnHidden = a.respawnHidden;
    pose.crashRoll = a.respawnHidden ? a.crashRoll ?? 0
      : (a.crashRoll ?? 0) + ((b.crashRoll ?? 0) - (a.crashRoll ?? 0)) * alpha;
    pose.flightRoll = (a.flightRoll ?? 0) + ((b.flightRoll ?? 0) - (a.flightRoll ?? 0)) * alpha;
    if (pose.longboardPose && a.longboardPose && b.longboardPose) {
      for (const key of longboardPoseKeys) {
        const start = a.longboardPose[key] ?? 0;
        pose.longboardPose[key] = start + ((b.longboardPose[key] ?? 0) - start) * alpha;
      }
    }
    return pose;
  }
}

/** Browser records are optional and untrusted; reject partial or stale trajectories. */
export function validGhostRun(value: unknown): value is GhostRun {
  if (!value || typeof value !== 'object') return false;
  const run = value as Partial<GhostRun>;
  if ((run.version !== 1 && run.version !== 2) || typeof run.track !== 'string' || typeof run.vehicleId !== 'string'
    || ((run.version === 2 || run.id !== undefined) && (typeof run.id !== 'string' || !run.id || run.id.length > 128))
    || !Number.isFinite(run.totalTime) || run.totalTime! <= 0
    || !Number.isFinite(run.duration) || run.duration! <= 0 || run.duration! > run.totalTime!
    || !Array.isArray(run.frames) || run.frames.length < 2 || run.frames.length > MAX_GHOST_FRAMES) return false;
  let previousTime = -1;
  for (const frame of run.frames) {
    if (!frame || !frame.position || !Number.isFinite(frame.yaw)
      || typeof frame.airborne !== 'boolean' || typeof frame.braking !== 'boolean'
      || typeof frame.handbrake !== 'boolean' || typeof frame.cut !== 'boolean'
      || ((run.version === 2 || frame.boosting !== undefined) && typeof frame.boosting !== 'boolean')
      || (frame.pedalling !== undefined && typeof frame.pedalling !== 'boolean')
      || (frame.standingPedal !== undefined && typeof frame.standingPedal !== 'boolean')
      || (frame.bikeTrick !== undefined && !BIKE_TRICKS.includes(frame.bikeTrick))
      || (frame.trickAmount !== undefined && (!Number.isFinite(frame.trickAmount) || frame.trickAmount < 0 || frame.trickAmount > 1))
      || (frame.tucked !== undefined && typeof frame.tucked !== 'boolean')
      || (frame.crashRoll !== undefined && (!Number.isFinite(frame.crashRoll) || Math.abs(frame.crashRoll) > MAX_ROLLOVER_TURNS * 2 * Math.PI))
      || (frame.respawnHidden !== undefined && typeof frame.respawnHidden !== 'boolean')
      || (frame.flightRoll !== undefined && !Number.isFinite(frame.flightRoll))
      || frame.time < previousTime || frame.time < 0 || frame.time > run.duration!) return false;
    for (const key of scalarKeys) if (!Number.isFinite(frame[key])) return false;
    for (const axis of axes) if (!Number.isFinite(frame.position[axis])) return false;
    if (run.frames[0].longboardPose) {
      if (!frame.longboardPose) return false;
      for (const key of longboardPoseKeys) {
        // Older runs predate the scrape response and dive channels.
        if ((key === 'railSway' || key === 'railBrace' || key === 'dive') && frame.longboardPose[key] === undefined) continue;
        if (!Number.isFinite(frame.longboardPose[key])) return false;
      }
    }
    previousTime = frame.time;
  }
  return run.frames[0].time === 0 && run.frames.at(-1)!.time === run.duration;
}

export function matchesGhostFinish(run: GhostRun, track: Track, isLongboard: boolean) {
  return (!isLongboard || Boolean(run.frames[0].longboardPose))
    && Math.abs(run.frames.at(-1)!.distance - track.length) < 0.01;
}

export function validGhost(value: unknown, race: Pick<Race, 'track' | 'vehicleId' | 'isLongboard'>, time?: number): value is GhostRun {
  return validGhostRun(value) && value.track === ghostTrackSignature(race.track) && value.vehicleId === race.vehicleId
    && (time === undefined || value.totalTime === time) && matchesGhostFinish(value, race.track, race.isLongboard);
}

export const ghostRunId = (run: GhostRun) => run.id ?? `legacy:${run.track}:${run.vehicleId}:${run.totalTime}:${run.duration}`;

/** Different races with tied scores remain separate; saving the same finish is idempotent. */
export function rankGhosts(runs: readonly GhostRun[]): GhostRun[] {
  const unique = new Map(runs.map(run => [ghostRunId(run), run]));
  return [...unique.values()].sort((a, b) => a.totalTime - b.totalTime || a.duration - b.duration
    || ghostRunId(a).localeCompare(ghostRunId(b))).slice(0, MAX_GHOSTS);
}
