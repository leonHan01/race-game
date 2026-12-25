import { roadSpec, vehicleClearance, type VehicleDefinition } from '../content/vehicles';
import type { Track, TrackPoint } from './track';

interface RailBody { vehicle: VehicleDefinition; heading: number; driftAngle: number }

// The enclosing circle is only for skipping distant rails and sizing sweep steps.
const dimensions = new WeakMap<VehicleDefinition, { halfWidth: number; nose: number; tail: number; radius: number }>();

export function railBounds(vehicle: VehicleDefinition) {
  let bounds = dimensions.get(vehicle);
  if (!bounds) {
    const spec = roadSpec(vehicle), trail = vehicle.suspension;
    // Use the door skin below the mirrors, or the outer tyres on trail trucks.
    // Procedural bodies share the same shell dimensions before scaling.
    const halfWidth = spec ? spec.bodyWidth / 2 : trail ? trail.halfTrack + trail.width / 2 : 1.12 * vehicle.scale[0];
    const nose = (spec ?? trail)?.nose ?? 2.25 * vehicle.scale[2];
    const tail = (spec ?? trail)?.tail ?? 2.25 * vehicle.scale[2];
    const radius = vehicle.mode === 'car' ? Math.hypot(halfWidth, Math.max(nose, tail)) : vehicleClearance(vehicle);
    bounds = { halfWidth, nose, tail, radius };
    dimensions.set(vehicle, bounds);
  }
  return bounds;
}

/** Project the body onto the rail normal and locate the touching end along
 * the rail. Yaw is the visible body angle relative to the road, even in reverse. */
export function railFootprint(vehicle: VehicleDefinition, yaw = 0, lane = 1, scale = 1) {
  const { halfWidth, nose, tail, radius } = railBounds(vehicle);
  if (vehicle.mode !== 'car') return { extent: radius * scale, along: 0 };
  const outward = -Math.sin(yaw) * (lane < 0 ? -1 : 1), forward = Math.cos(yaw);
  const length = outward > 0 ? nose : tail;
  const extent = Math.abs(forward) * halfWidth + Math.abs(outward) * length;
  // A flush door or bumper touches along a face, not just at one corner.
  const along = Math.abs(outward) < .001 || Math.abs(forward) < .001 ? 0
    : Math.sign(outward) * length * forward - Math.sign(forward) * halfWidth * outward;
  return { extent: extent * scale, along: along * scale };
}

export function railLimit(track: Track, body: RailBody, road: { heading: number; lane: number }) {
  const yaw = body.heading + body.driftAngle - road.heading;
  return Math.max(0, track.boundaryEdge - railFootprint(body.vehicle, yaw, road.lane, track.vehicleScale).extent);
}

/** Re-evaluate the car's projected width at each swept step on a bend.
 * Aircraft and explicit circular sweeps can still pass a fixed radius. */
export function moveWithinTrack(track: Track, position: TrackPoint, vx: number, vz: number, dt: number,
  body: RailBody | number, referenceDistance: number, previousHeading?: number) {
  const radius = typeof body === 'number' ? body : railBounds(body.vehicle).radius * track.vehicleScale;
  const safe = Math.max(0, track.boundaryEdge - radius);
  const frame = track.sample(referenceDistance);
  // A point inside this known road cross-section is already safe; avoid another
  // full centre-line search on every ordinary fixed tick.
  let road = { ...frame, distance: referenceDistance, lane: (position.x - frame.x) * frame.rx + (position.z - frame.z) * frame.rz };
  if (Math.hypot(position.x - frame.x, position.z - frame.z) > safe) road = track.project(position.x, position.z, referenceDistance);
  let blocked = false;
  let impactSpeed = 0;
  const constrain = () => {
    const dx = position.x - road.x; const dz = position.z - road.z;
    const offset = Math.hypot(dx, dz);
    if (offset <= safe) return false;
    const limit = typeof body === 'number' ? safe : railLimit(track, body, road);
    if (offset <= limit + 1e-8) return false;
    const nx = dx / offset; const nz = dz / offset;
    impactSpeed = Math.max(impactSpeed, vx * nx + vz * nz);
    // Resolve only penetration. Heading stays under player control and the
    // remaining movement can slide along the barrier or move back into the road.
    const inset = Math.max(0, limit - 1e-6);
    position.x = road.x + nx * inset; position.z = road.z + nz * inset;
    road = track.project(position.x, position.z, road.distance);
    blocked = true;
    return true;
  };
  // Only discard progress for an already invalid placement. Steering a corner
  // into the rail this tick is a real contact and can coincide with a gate.
  const startRoad = road;
  const correctedStart = constrain() && (typeof body === 'number' || previousHeading === undefined ||
    Math.abs(startRoad.lane) + railFootprint(body.vehicle, previousHeading - startRoad.heading, startRoad.lane, track.vehicleScale).extent
      > track.boundaryEdge + 1e-8);
  const startX = position.x; const startZ = position.z;
  // A long update must not tunnel through the outside of a bend and land on a
  // different part of the circuit. Normal fixed ticks usually need one step.
  const steps = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / Math.max(0.5, safe / 2)));
  for (let i = 0; i < steps; i++) {
    position.x += vx * dt / steps; position.z += vz * dt / steps;
    road = track.project(position.x, position.z, road.distance);
    constrain();
  }
  return { road, blocked, impactSpeed, correctedStart,
    vx: blocked ? (position.x - startX) / dt : vx,
    vz: blocked ? (position.z - startZ) / dt : vz };
}
