import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import { scenicLandmark } from './scenic-landmarks';
import { scenicMaterial } from './scenic-model';
import { scenicRoute, stageMoods } from './stage-moods';

type Ground = (x: number, z: number) => number;
type Occupied = (x: number, z: number) => boolean | undefined;

function footprint(geometry: THREE.BufferGeometry) {
  const { position, movement } = geometry.attributes;
  let radius = 0;
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i);
    if (movement.getZ(i)) {
      const pivot = movement.getX(i);
      x = Math.abs(pivot) + Math.hypot(x - pivot, position.getY(i) - movement.getY(i));
    }
    radius = Math.max(radius, Math.hypot(x, position.getZ(i)));
  }
  return radius;
}

// Search both verges. A point far from the chosen station can still land
// on another hairpin, so use the nearest segment of the entire course.
function roadSite(track: Track, station: number, offset: number, radius: number, ground: Ground, occupied?: Occupied) {
  const clear = track.shoulderEdge + radius + 3;
  // The volcano extends past the edge of the sampled terrain. Its base
  // descends below the ground plane, so grade only matters near the summit.
  const probe = Math.min(radius * .65, 24);
  let best: { x: number; y: number; z: number; yaw: number; approach: { x: number; z: number } } | undefined;
  let score = Infinity;
  for (let i = 0; i <= 32; i++) {
    const shift = Math.ceil(i / 2) * (i % 2 ? 18 : -18);
    if (Math.abs(shift) * .013 >= score) break;
    const d = station + shift;
    if (d < 25 || d > track.length - 24) continue;
    for (const side of [Math.sign(offset), -Math.sign(offset)]) {
      for (const extra of [0, 16, 36]) {
        const penalty = Math.abs(shift) * .013 + extra * .06 + (side * offset < 0 ? 2 : 0);
        if (penalty >= score) continue;
        const lane = side * (Math.max(Math.abs(offset), clear + 4) + extra);
        const { x, y: road, z } = track.position(d, lane);
        const nearest = track.project(x, z);
        if (Math.hypot(x - nearest.x, z - nearest.z) < clear || occupied?.(x, z)) continue;
        const y = ground(x, z);
        if (!Number.isFinite(y)) continue;
        let grade = 0;
        for (let j = 0; j < 8; j++) {
          const a = j * Math.PI / 4;
          const dx = Math.cos(a), dz = Math.sin(a);
          if (occupied?.(x + dx * radius, z + dz * radius)) { grade = Infinity; break; }
          grade = Math.max(grade, Math.abs(ground(x + dx * probe, z + dz * probe) - y));
        }
        const cost = penalty + grade + Math.abs(y - road) * .17;
        if (cost < score) {
          score = cost;
          best = { x, y, z, yaw: track.headingAt(d) - side * .51, approach: track.position(d - Math.min(90, Math.abs(lane) * 1.8)) };
        }
      }
    }
  }
  return best;
}

export function planSight(track: Track, stage: StageDefinition, ground?: Ground, occupied?: Occupied) {
  const id = scenicRoute(stage);
  if (!id) return;
  const { station, offset } = stageMoods[id];
  const geometry = scenicLandmark(id);
  const radius = footprint(geometry);
  let site;
  if (stage.city || (stage.freeRoam && !stage.freeCourse)) {
    const x = offset, z = -station;
    site = { x, z, y: track.surfaceHeight(x, z), yaw: stage.city ? -Math.PI / 2 : 0 };
  } else if (stage.venue || stage.flight) {
    const { x, z } = track.position(station, offset);
    site = { x, z, y: stage.flight ? stage.flight.floor + .08 : track.venueBounds!.floor, yaw: track.headingAt(station) };
  } else if (ground) {
    site = roadSite(track, station, offset, radius, ground, occupied);
  }
  if (!site) { geometry.dispose(); return; }
  const { x, y, z, yaw } = site;
  const clearing = radius + 3;
  // Thin trees along the sightline, tapering to a few metres near the road.
  const approach = 'approach' in site ? site.approach : site;
  const dx = approach.x - x, dz = approach.z - z;
  const span = dx * dx + dz * dz;
  function reserved(px: number, pz: number) {
    const u = px - x, v = pz - z;
    if (u * u + v * v < clearing * clearing) return true;
    if (!span || radius > 100) return false;
    const t = (u * dx + v * dz) / span;
    if (t <= 0 || t >= 1) return false;
    const width = 3 + Math.min(10, radius) * (1 - t);
    return (u - t * dx) ** 2 + (v - t * dz) ** 2 < width * width;
  }
  return {
    id, x, y, z, yaw, radius, reserved,
    mesh(sky: Record<string, THREE.IUniform>) {
      const mesh = new THREE.Mesh(geometry, scenicMaterial(sky));
      mesh.name = 'sight-' + id;
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      return mesh;
    },
  };
}
