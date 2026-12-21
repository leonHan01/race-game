import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { getStage, MTB_STAGES } from '../src/content/stages.ts';
import { roadProfile } from '../src/simulation/road-profile.ts';
import { rootLine, TrailFeatures } from '../src/simulation/trail-features.ts';
import { Track } from '../src/simulation/track.ts';
import { ribbonGeometry } from '../src/render/road.ts';
import { wheelWear } from '../src/render/road-surface.ts';
import { buildTrailFeatures } from '../src/render/trail-features.ts';

test('only MTB routes add trail obstacles', () => {
  assert.equal(roadProfile(new Track(getStage('pine'))).features, undefined);
  assert.equal(roadProfile(new Track(getStage('ridge-descent'))).features, undefined);
});

for (const stage of MTB_STAGES) test(stage.id + ' has repeatable, rideable obstacles and continuous road geometry', () => {
  const track = new Track(stage);
  const profile = roadProfile(track), features = profile.features!;
  assert.deepEqual(features.sections, new TrailFeatures(track).sections);
  const counts = { roots: 0, rocks: 0, pit: 0 };
  const half = track.roadWidth / 2;
  for (const section of features.sections) {
    const d = section.distance;
    counts[section.kind]++;
    assert.ok(Math.abs(d - Math.round(d / track.sectorLength) * track.sectorLength) >= 10);
    assert.ok(d > 40 && d < track.length - 40);
    for (const jump of stage.jumps!) {
      assert.ok(d <= jump.distance - jump.approach - 20 || d >= jump.distance + jump.landing + 26);
    }
    if (section.kind === 'rocks') {
      const stone = section.stones[0];
      assert.ok(features.height(stone.x, d) >= stone.height);
    } else if (section.kind === 'roots') {
      const root = section.roots[0];
      assert.ok(features.height((root.start + root.end) / 2, d + rootLine(root, .5)) > .04);
    } else {
      assert.equal(features.height(section.pit.x, d), -section.pit.depth);
      assert.ok(features.height(section.pit.x + section.pit.width * .85, d) > 0);
    }
    // A bike can pass the whole section on at least one side.
    assert.ok([-1, 1].some(side => {
      for (let offset = -.95; offset < 1; offset += .05) {
        if (features.height(side * (half - .55), d + offset)) return false;
      }
      return true;
    }));
  }
  assert.ok(Math.min(counts.rocks, counts.pit, counts.roots) >= 10);

  const geometry = ribbonGeometry(track, [-half, half], .04);
  wheelWear(track, geometry);
  const road = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  const details = buildTrailFeatures(road, features, stage.theme.rock);
  try {
    for (const g of [road.geometry, details.geometry]) {
      const p = g.attributes.position, ix = g.index!;
      for (const attr of Object.values(g.attributes)) {
        assert.equal(attr.count, p.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      for (let i = 0; i < ix.count; i += 3) {
        const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2);
        const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a))
          - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
        assert.ok(up > 0, 'nondegenerate upward-facing triangles');
      }
    }
    // The UV area of the road stays unchanged when the hollows replace flat quads.
    const uv = geometry.attributes.uv, ix = geometry.index!;
    let area = 0;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2);
      area += (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a))
        - (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a));
    }
    assert.ok(Math.abs(area * 12.5 - (track.length + 230) * track.roadWidth) < .01);
  } finally {
    geometry.dispose(); road.material.dispose(); details.geometry.dispose(); details.material.dispose();
  }
});
