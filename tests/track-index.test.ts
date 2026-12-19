import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, DOWNHILL_STAGES } from '../src/content/stages.ts';
import { Track, clamp } from '../src/simulation/track.ts';
import { SegmentIndex } from '../src/simulation/segment-index.ts';

test('distance buckets reproduce exact segment headings, crest heights and lap boundaries', () => {
  for (const stage of [...STAGES, ...DOWNHILL_STAGES]) {
    const track = new Track(stage);
    const probes = [-30, 0, track.length, track.length + 20, ...(stage.jumps ?? []).map(crest => crest.distance)];
    for (let i = 0; i < track.distances.length; i += 37) {
      const d = track.distances[i];
      probes.push(d - 1e-8, d, d + 1e-8, i * track.length / (track.points.length - 1));
    }
    for (const distance of probes) {
      const d = track.closed ? ((distance % track.length) + track.length) % track.length : clamp(distance, 0, track.length - .00001);
      const end = track.distances.findIndex(value => value > d);
      const a = track.points[end - 1], b = track.points[end];
      const f = (d - track.distances[end - 1]) / (track.distances[end] - track.distances[end - 1]);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const heading = Math.atan2(-(b.x - a.x) / len, -(b.z - a.z) / len);
      let y = a.y + (b.y - a.y) * f;
      for (const crest of stage.jumps ?? []) {
        const offset = (track.closed ? d : distance) - crest.distance;
        const span = offset < 0 ? crest.approach : crest.landing;
        if (Math.abs(offset) < span) y += crest.height * (1 + Math.cos(Math.PI * offset / span)) / 2;
      }
      const frame = track.sample(distance);
      assert.equal(frame.heading, heading, stage.id);
      assert.equal(track.headingAt(distance), heading);
      const behind = track.sample(distance - 10), ahead = track.sample(distance + 24);
      assert.equal(track.headingBetween(distance - 10, distance + 24), Math.atan2(-(ahead.x - behind.x), -(ahead.z - behind.z)));
      const point = { x: NaN, y: NaN, z: NaN };
      const lane = distance < 0 ? -2.5 : 3.75;
      assert.equal(track.positionInto(point, distance, lane), heading);
      assert.deepEqual(point, { x: frame.x + lane * frame.rx, y, z: frame.z + lane * frame.rz });
      assert.deepEqual(track.position(distance, lane), point);
      assert.equal(frame.y, y, stage.id);
      assert.equal(track.elevation(distance), y, stage.id);
      const angle = track.sample(distance + 9).heading - track.sample(distance - 9).heading;
      assert.equal(track.curvature(distance), (angle > Math.PI ? angle - 2 * Math.PI : angle < -Math.PI ? angle + 2 * Math.PI : angle) / 18);
    }
  }
});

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

test('height probes leave saved road projections intact across shoulders and endpoints', () => {
  const track = new Track();
  const p = track.position(24, 2);
  const saved = track.project(p.x, p.z);
  const expected = { ...saved };
  for (const distance of [-10, 35, track.length + 5]) {
    for (const lane of [0, track.shoulderEdge, track.shoulderEdge + 5, -48]) {
      const { x, z } = track.position(distance, lane);
      assert.equal(track.surfaceHeight(x, z), track.surfaceHeight(x, z, linearProject(track, x, z)));
      assert.deepEqual(track.project(x, z), linearProject(track, x, z));
      assert.deepEqual(saved, expected);
    }
  }
});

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
