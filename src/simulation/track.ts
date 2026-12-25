import { GRAVITY } from './vertical-motion';
import { DESK_VEHICLE_SCALE } from '../content/mini';
import { cityHeight } from '../content/city-maps';
import { trailRelief } from './road-profile';
import { roadCurve } from '../content/road-curve';
import { marshSurface, terrainSurface } from './free-roam';
import { shoulderBlend, terrainOffset } from './ground';
import { getStage, isMountainPass, type StageDefinition } from '../content/stages';
import { SegmentIndex, type SegmentHit } from './segment-index';

export interface TrackPoint { x: number; y: number; z: number }
export interface TrackFrame extends TrackPoint { tx: number; tz: number; rx: number; rz: number; heading: number }
export interface TrackProjection extends TrackFrame { distance: number; lane: number }
export interface PaceNote { distance: number; direction: 'left' | 'right' | 'straight'; severity: number; label: string }
export interface VenueBounds { minX: number; maxX: number; minZ: number; maxZ: number; floor: number; height: number }
export const ROAD_WIDTH = 21.6;
export const SECTORS = 5;
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// Bake the longer undulations into the shared centreline once. Keep the grid,
// jump approaches, landings and finish clear of secondary crests.
function shapeTrail(curve: ReturnType<typeof roadCurve>, stage: StageDefinition) {
  const scale = stage.trailRoughness;
  if (!scale) return;
  for (let i = 0; i < curve.points.length; i++) {
    const d = curve.distances[i];
    let clearance = Math.min(d, curve.length - d);
    for (const jump of stage.jumps ?? []) {
      clearance = Math.min(clearance, Math.abs(d - jump.distance));
    }
    const t = clamp((clearance - 36) / 48, 0, 1);
    const fade = t * t * (3 - 2 * t);
    const hill = .92 * Math.sin(.082 * d + 1.4 * Math.sin(.018 * d));
    const bumps = .23 * Math.sin(.207 * d + .8 * Math.cos(.061 * d)) + .065 * Math.sin(.35 * d);
    curve.points[i].y += scale * fade * (hill + bumps);
  }
}

function emptyProjection(): TrackProjection {
  return { x: 0, y: 0, z: 0, tx: 0, tz: 0, rx: 0, rz: 0, heading: 0, distance: 0, lane: 0 };
}

/** Open rally stage or closed circuit, sampled by arc length. Units: metres. */
export class Track {
  cityStart = 0;
  readonly points: TrackPoint[];
  readonly distances: number[];
  readonly length: number;
  readonly notes: PaceNote[] = [];
  readonly venueBounds: VenueBounds | null;
  private readonly headings: Float64Array;
  private readonly tangentX: Float64Array;
  private readonly tangentZ: Float64Array;
  private readonly segmentStarts: Uint32Array;
  private readonly bucketsPerMetre: number;
  private projectionIndex?: SegmentIndex;
  private readonly crossingBranches: { distance: number; first: number; index: SegmentIndex }[] = [];
  private readonly projectedSegment: SegmentHit = { index: 0, fraction: 0, distanceSquared: Infinity };
  private readonly surfaceProjection = emptyProjection();
  private readonly headingPoint: TrackPoint = { x: 0, y: 0, z: 0 };

  // Scale the toy around its own origin, never the route or grid positions.
  get vehicleScale() { return this.definition.id === 'desktop' ? DESK_VEHICLE_SCALE : this.definition.id === 'mini-home' ? 1.5 : 1; }
  get roadWidth() { return this.definition.roadWidth; }
  get sectorLength() { return this.length / SECTORS; }
  get closed() { return Boolean(this.definition.closed); }
  get mountainPass() { return isMountainPass(this.definition); }
  get shoulderEdge() { return this.roadWidth / 2 + (this.mountainPass || this.definition.bikeTrail ? 1.35 : 2.5); }
  /** Inner face of the continuous course barriers, measured from the centre line. */
  get boundaryEdge() { return this.venueBounds ? this.roadWidth / 2 + 0.5 : this.shoulderEdge; }
  get hasJumps() { return Boolean(this.definition.jumps?.length); }
  get roadStep() { return this.definition.venue || this.definition.bikeTrail || this.hasJumps ? 2 : 5; }

  // Ballistic range grows with speed squared. Keep fast desktop jumps
  // inside the short ruler runouts without changing horizontal speed.
  jumpGravity(speed: number) {
    return this.definition.id === 'desktop' ? GRAVITY * Math.max(1, (speed / 35) ** 2) : GRAVITY;
  }

  // Open ribbons end 130 m behind the start and 100 m past the finish.
  private beyondRunout(distance: number) {
    return this.closed ? 0 : Math.max(0, -130 - distance, distance - this.length - 100);
  }

  outsideCourse(x: number, z: number, road: TrackProjection) {
    if (Math.abs(road.lane) <= this.boundaryEdge && !this.beyondRunout(road.distance)) return false;
    // Kirisame's practice circle connects to the start straight on the left.
    const pad = this.definition.driftPad;
    if (pad && ((x >= pad.x && x <= 0 && Math.abs(z) <= this.roadWidth / 2)
      || Math.hypot(x - pad.x, z) <= pad.radius)) return false;
    return true;
  }

  constructor(readonly definition: StageDefinition = getStage('pine')) {
    const controls = definition.points;
    const curve = roadCurve(controls, this.closed);
    if (definition.bikeTrail) shapeTrail(curve, definition);
    this.points = curve.points;
    this.distances = curve.distances;
    this.length = curve.length;
    // AI looks ahead many times per tick. Index by distance, then refine
    // against the exact arc lengths so short bends and seams stay intact.
    const segments = this.points.length - 1;
    this.headings = new Float64Array(segments);
    this.tangentX = new Float64Array(segments);
    this.tangentZ = new Float64Array(segments);
    this.segmentStarts = new Uint32Array(segments);
    this.bucketsPerMetre = segments / this.length;
    let segment = 0;
    for (let i = 0; i < segments; i++) {
      const p = this.points[i], q = this.points[i + 1];
      const dx = q.x - p.x, dz = q.z - p.z;
      const len = Math.hypot(dx, dz);
      this.tangentX[i] = dx / len;
      this.tangentZ[i] = dz / len;
      this.headings[i] = Math.atan2(-this.tangentX[i], -this.tangentZ[i]);
      while (segment + 1 < segments && this.distances[segment + 1] <= i / this.bucketsPerMetre) segment++;
      this.segmentStarts[i] = segment;
    }
    // Near a crossing, the previous station identifies which road the wheels
    // are on even when both centrelines occupy exactly the same X/Z position.
    const bridge = definition.overpass;
    if (bridge) for (const distance of [bridge.distance, bridge.under]) {
      const first = this.segmentAt(distance - 100), last = this.segmentAt(distance + 100);
      this.crossingBranches.push({ distance, first, index: new SegmentIndex(this.points.slice(first, last + 2)) });
    }
    const venue = definition.venue;
    if (venue) {
      const footprint = this.closed ? this.points : [...this.points, this.position(-32), this.position(this.length + 40)];
      const padding = venue.margin + this.roadWidth / 2;
      this.venueBounds = { minX: Math.min(...footprint.map(p => p.x)) - padding, maxX: Math.max(...footprint.map(p => p.x)) + padding,
        minZ: Math.min(...footprint.map(p => p.z)) - padding, maxZ: Math.max(...footprint.map(p => p.z)) + padding,
        floor: controls[0].y, height: venue.height };
    } else this.venueBounds = null;
    let lastNote = -150;
    for (let distance = 100; distance < this.length - 80; distance += 20) {
      const curvature = this.curvature(distance);
      // The extended courses include wider bends that still need a fast-corner callout.
      if (Math.abs(curvature) < 0.0014 || distance - lastNote < 145) continue;
      let peak = curvature;
      let apex = distance;
      for (let offset = 20; offset <= 100; offset += 20) {
        const next = this.curvature(distance + offset);
        if (Math.sign(next) === Math.sign(curvature) && Math.abs(next) > Math.abs(peak)) { peak = next; apex = distance + offset; }
      }
      const severity = Math.abs(peak) > 0.013 ? 2 : Math.abs(peak) > 0.008 ? 3 : Math.abs(peak) > 0.0045 ? 4 : 5;
      const direction = peak < 0 ? 'right' : 'left';
      this.notes.push({ distance: apex, direction, severity, label: `${direction === 'left' ? '左' : '右'} ${severity}` });
      lastNote = apex;
    }
  }

  private localDistance(distance: number) {
    return this.closed ? ((distance % this.length) + this.length) % this.length : clamp(distance, 0, this.length - 0.00001);
  }

  private segmentAt(d: number) {
    const last = this.segmentStarts.length - 1;
    let i = this.segmentStarts[Math.min(last, Math.floor(d * this.bucketsPerMetre))];
    // Multiplication can round up at a bucket boundary.
    while (i > 0 && this.distances[i] > d) i--;
    while (i < last && this.distances[i + 1] <= d) i++;
    return i;
  }

  private elevationAt(distance: number, d: number, i: number, f: number) {
    // Rendered ribbons, tyres, AI and collision height read the same crest profile.
    const y = this.points[i].y;
    let elevation = y + (this.points[i + 1].y - y) * f;
    const bridge = this.definition.overpass;
    if (bridge) {
      const run = Math.max(0, Math.abs(d - bridge.distance) - bridge.halfSpan);
      if (run < bridge.ramp) elevation += bridge.height * (1 + Math.cos(Math.PI * run / bridge.ramp)) / 2;
    }
    if (!this.definition.jumps) return elevation;
    for (const crest of this.definition.jumps) {
      const offset = (this.closed ? d : distance) - crest.distance;
      const span = offset < 0 ? crest.approach : crest.landing;
      if (Math.abs(offset) < span) elevation += crest.height * (1 + Math.cos(Math.PI * offset / span)) / 2;
    }
    return elevation;
  }

  elevation(distance: number) {
    const d = this.localDistance(distance), i = this.segmentAt(d);
    const f = (d - this.distances[i]) / (this.distances[i + 1] - this.distances[i]);
    return this.elevationAt(distance, d, i, f);
  }

  headingAt(distance: number) {
    return this.headings[this.segmentAt(this.localDistance(distance))];
  }

  /** Horizontal chord for a smoothed view, including lap seams and runouts. */
  headingBetween(start: number, end: number) {
    const point = this.headingPoint;
    this.writeCenter(point, start, false);
    const x = point.x, z = point.z;
    this.writeCenter(point, end, false);
    return Math.atan2(-(point.x - x), -(point.z - z));
  }

  private writeCenter(point: TrackPoint, distance: number, withHeight = true) {
    const d = this.localDistance(distance), i = this.segmentAt(d);
    const p = this.points[i], q = this.points[i + 1];
    const f = (d - this.distances[i]) / (this.distances[i + 1] - this.distances[i]);
    const extension = this.closed ? 0 : distance < 0 ? distance : distance > this.length ? distance - this.length : 0;
    point.x = p.x + (q.x - p.x) * f + this.tangentX[i] * extension;
    if (withHeight) point.y = this.elevationAt(distance, d, i, f);
    point.z = p.z + (q.z - p.z) * f + this.tangentZ[i] * extension;
    return i;
  }

  sample(distance: number, target?: TrackFrame): TrackFrame {
    return this.writeFrame(target ?? { x: 0, y: 0, z: 0, tx: 0, tz: 0, rx: 0, rz: 0, heading: 0 }, distance);
  }

  private writeFrame(frame: TrackFrame, distance: number) {
    const i = this.writeCenter(frame, distance);
    frame.tx = this.tangentX[i]; frame.tz = this.tangentZ[i];
    frame.rx = -frame.tz; frame.rz = frame.tx; frame.heading = this.headings[i];
    return frame;
  }

  grade(distance: number, span = 5): number {
    const start = this.closed ? distance - span : clamp(distance - span, 0, this.length - 0.01);
    const end = this.closed ? distance + span : clamp(distance + span, start + 0.01, this.length);
    return (this.elevation(end) - this.elevation(start)) / (end - start);
  }

  curvature(distance: number): number {
    const a = this.segmentAt(this.localDistance(distance - 9));
    const b = this.segmentAt(this.localDistance(distance + 9));
    let delta = this.headings[b] - this.headings[a];
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    return delta / 18;
  }

  position(distance: number, lane = 0): TrackPoint {
    const point = { x: 0, y: 0, z: 0 };
    this.positionInto(point, distance, lane);
    return point;
  }

  /** Write the lane position and return the road heading from the same lookup. */
  positionInto(point: TrackPoint, distance: number, lane = 0) {
    const i = this.writeCenter(point, distance);
    point.x -= this.tangentZ[i] * lane;
    point.z += this.tangentX[i] * lane;
    return this.headings[i];
  }

  /** Read the nearest road coordinates without moving or steering the vehicle. */
  project(x: number, z: number, referenceDistance?: number): TrackProjection {
    return this.projectInto(emptyProjection(), x, z, referenceDistance);
  }

  private projectInto(frame: TrackProjection, x: number, z: number, referenceDistance?: number) {
    // Build lazily: catalogue previews only sample the track and need no index.
    let index = this.projectionIndex ??= new SegmentIndex(this.points);
    let start = 0;
    if (this.definition.overpass && referenceDistance !== undefined) {
      const ref = this.localDistance(referenceDistance);
      for (const branch of this.crossingBranches) if (Math.abs(ref - branch.distance) < 52) {
        index = branch.index;
        start = branch.first;
        break;
      }
    }
    const hit = index.nearest(x, z, this.projectedSegment);
    let nearest = hit.distanceSquared; let segment = start + hit.index; let fraction = hit.fraction;
    if (!this.closed) {
      // An infinite endpoint ray can cut across a winding course. Prefer its real
      // road corridor, while still supporting runouts and explicit off-stage poses.
      const roadSegment = segment;
      const nearRoad = nearest <= (this.shoulderEdge + 4) ** 2;
      const outsideReference = referenceDistance !== undefined && (referenceDistance < 0 || referenceDistance > this.length);
      for (let end = 0; end < 2; end++) {
        const i = end === 0 ? 0 : this.points.length - 2;
        if (nearRoad && !outsideReference && roadSegment !== i) continue;
        const a = this.points[i]; const b = this.points[i + 1];
        const dx = b.x - a.x; const dz = b.z - a.z;
        const raw = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
        if (i === 0 ? raw >= 0 : raw <= 1) continue;
        const squared = (x - a.x - dx * raw) ** 2 + (z - a.z - dz * raw) ** 2;
        if (squared < nearest) { nearest = squared; segment = i; fraction = raw; }
      }
    }
    let distance = this.distances[segment] + (this.distances[segment + 1] - this.distances[segment]) * fraction;
    // Keep race progress continuous when crossing the shared start/finish in either direction.
    if (this.closed && referenceDistance !== undefined) distance += Math.round((referenceDistance - distance) / this.length) * this.length;
    this.writeFrame(frame, distance);
    frame.distance = distance;
    frame.lane = (x - frame.x) * frame.rx + (z - frame.z) * frame.rz;
    return frame;
  }

  /** Fine relief under the off-road tyre, separate from the terrain triangle. */
  wheelRelief(x: number, z: number) {
    return this.definition.offroad ? trailRelief(x, z, this.definition.offroad) : 0;
  }

  // Free courses sample the same terrain triangles as the scenery, including
  // the banks around downhill roads. The driving surface stays on top.
  courseGround?: (x: number, z: number) => number;

  surfaceHeight(x: number, z: number, projection?: TrackProjection | number): number {
    if (this.definition.city) return cityHeight(this.definition.city, x);
    if (this.definition.offroad === 'mud') return marshSurface(x, z);
    if (this.definition.freeRoam && !this.definition.freeCourse) return terrainSurface(x, z, Boolean(this.definition.flight), this.definition.offroad === 'granite');
    if (this.definition.flight) return this.definition.flight.floor;
    if (this.venueBounds && !this.hasJumps && !this.definition.overpass) return this.venueBounds.floor;
    if (typeof projection === 'number') projection = this.projectInto(this.surfaceProjection, x, z, projection);
    // Height-only queries never expose this scratch frame to callers.
    projection ??= this.projectInto(this.surfaceProjection, x, z);
    if (this.venueBounds) return Math.abs(projection.lane) <= this.shoulderEdge ? projection.y : this.venueBounds.floor;
    // Blend down to the heightfield instead of dropping 1.1 m at the shoulder edge.
    if (this.definition.freeCourse) {
      const beyond = this.beyondRunout(projection.distance);
      const blend = shoulderBlend(Math.max(Math.abs(projection.lane), this.shoulderEdge + beyond), this.shoulderEdge);
      if (!blend) return projection.y;
      const ground = this.courseGround?.(x, z) ?? projection.y + terrainOffset(x, z, Math.min(80, Math.abs(projection.lane)));
      return projection.y + (ground - projection.y) * blend;
    }
    const blend = shoulderBlend(projection.lane, this.shoulderEdge);
    return blend === 0 ? projection.y : projection.y + terrainOffset(x, z, projection.lane) * blend;
  }

  /** Solid outer walls stop translation, without steering or bouncing the car. */
  confine(position: TrackPoint, clearance: number): boolean {
    const bounds = this.venueBounds;
    if (!bounds || this.definition.freeRoam) return false;
    const x = clamp(position.x, bounds.minX + clearance, bounds.maxX - clearance);
    const z = clamp(position.z, bounds.minZ + clearance, bounds.maxZ - clearance);
    const blocked = x !== position.x || z !== position.z;
    position.x = x; position.z = z;
    return blocked;
  }
}
