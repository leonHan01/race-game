import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, DOWNHILL_STAGES } from '../src/content/stages.ts';
import { Track, clamp } from '../src/simulation/track.ts';
import { SegmentIndex } from '../src/simulation/segment-index.ts';

// Independent linear oracle preserves the pre-index projection, including its
// endpoint extensions and first-segment tie break at crossings.
function linearProject(track: Track, x: number, z: number, referenceDistance?: number) {
  let nearest = Infinity; let segment = 0; let fraction = 0;
  for (let i = 0; i < track.points.length - 1; i++) {
    const a = track.points[i]; const b = track.points[i + 1];
    const dx = b.x - a.x; const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const squared = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
    if (squared < nearest) { nearest = squared; segment = i; fraction = t; }
  }
  if (!track.closed) {
    const roadSegment = segment;
    const nearRoad = nearest <= (track.shoulderEdge + 4) ** 2;
    const outside = referenceDistance !== undefined && (referenceDistance < 0 || referenceDistance > track.length);
    for (const i of [0, track.points.length - 2]) {
      if (nearRoad && !outside && roadSegment !== i) continue;
      const a = track.points[i]; const b = track.points[i + 1];
      const dx = b.x - a.x; const dz = b.z - a.z;
      const raw = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
      if (i === 0 ? raw >= 0 : raw <= 1) continue;
      const squared = (x - a.x - dx * raw) ** 2 + (z - a.z - dz * raw) ** 2;
      if (squared < nearest) { nearest = squared; segment = i; fraction = raw; }
    }
  }
  let distance = track.distances[segment] + (track.distances[segment + 1] - track.distances[segment]) * fraction;
  if (track.closed && referenceDistance !== undefined) distance += Math.round((referenceDistance - distance) / track.length) * track.length;
  const frame = track.sample(distance);
  return { ...frame, distance, lane: (x - frame.x) * frame.rx + (z - frame.z) * frame.rz };
}

test('indexed projection matches the linear oracle on every course, including distant queries and lap seams', () => {
  let seed = 5347;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (const stage of [...STAGES, ...DOWNHILL_STAGES]) {
    const track = new Track(stage);
    const distances = [-2000, -130, -0.001, 0, 0.001, track.length - 0.001, track.length, track.length + 0.001, track.length + 2000,
      ...Array.from({ length: 90 }, () => random() * track.length)];
    for (const distance of distances) for (const lane of [0, track.boundaryEdge, -track.boundaryEdge, (random() - 0.5) * 3000]) {
      const p = track.position(distance, lane);
      for (const reference of [undefined, distance]) {
        assert.deepEqual(track.project(p.x, p.z, reference), linearProject(track, p.x, p.z, reference), `${stage.id}/${distance}/${lane}`);
      }
    }
  }
});

test('crossing segments keep the earliest tie, even after a query near a later branch', () => {
  const index = new SegmentIndex([{ x: -10, z: -10 }, { x: 10, z: 10 }, { x: -10, z: 10 }, { x: 10, z: -10 }]);
  assert.equal(index.nearest(8, -8).index, 2);
  assert.deepEqual(index.nearest(0, 0), { index: 0, fraction: 0.5, distanceSquared: 0 });
  const duplicates = new SegmentIndex([{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 10, z: 0 }]);
  assert.deepEqual(duplicates.nearest(5, 2), { index: 1, fraction: 0.5, distanceSquared: 4 });
});
