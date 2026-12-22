import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { getStage, stageDrop } from '../src/content/stages.ts';
import { eventSelection } from '../src/content/modes.ts';
import { getFreeMap } from '../src/content/free-maps.ts';
import { Track } from '../src/simulation/track.ts';
import { buildGunmaScenery, buildLookout } from '../src/render/gunma-scenery.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { passRouteSigns } from '../src/render/pass-route-signs.ts';

const stage = getStage('myogi');
const track = new Track(stage);

test('Myogi is a selectable open descent with the same road in free roam', () => {
  assert.equal(stage.number, '25');
  assert.ok(track.mountainPass && !track.closed && !stage.downhill);
  for (const vehicle of ['falcon', 'apex']) {
    const selection = eventSelection('race', 'classic', 'myogi', vehicle);
    assert.equal(selection.stage, stage);
    assert.equal(selection.vehicle.id, vehicle);
  }
  assert.equal(eventSelection('mixed', 'classic', 'myogi', 'falcon').stage, stage);
  const free = getFreeMap('myogi');
  assert.equal(eventSelection('free', 'classic', 'myogi', 'falcon').stage, free);
  assert.ok(free.freeCourse && free.freeRoam && free.points === stage.points);
});

test('Myogi keeps a continuous grade and unique projection across both shoulders', () => {
  assert.ok(Math.abs(track.length - 5200) < 1e-6);
  assert.equal(stageDrop(stage), 280);
  for (let d = 5; d < track.length; d += 5) {
    const grade = track.grade(d, 2);
    assert.ok(grade < -.04 && grade > -.08, 'grade at ' + d);
    assert.ok(Math.abs(track.curvature(d)) * track.shoulderEdge < .25, 'rail at ' + d);
    for (const lane of [-track.shoulderEdge, 0, track.shoulderEdge]) {
      const p = track.position(d, lane);
      assert.ok(Math.abs(track.project(p.x, p.z).distance - d) < .5, 'projection at ' + d);
    }
  }
});

test('Route 196 warns of the right and left hairpins with time to brake before the tunnel', () => {
  const sites = passSites(track);
  const signs = passRouteSigns(track, sites);
  assert.ok(signs.filter(s => s.route).every(s => s.badge === '196'));
  assert.ok(signs.every(s => Math.abs(s.distance - sites.tunnel) > 42 && Math.abs(s.distance - sites.bridge) > 26));
  assert.ok(signs.some(s => s.title.includes('出口') && s.distance < sites.tunnel - 100));
  const turns = signs.filter(s => !s.route);
  assert.deepEqual(turns.map(s => s.title), ['右急カーブ', '左急カーブ']);
  assert.ok(turns[0].distance > sites.bridge && turns[1].distance > sites.tunnel + 42 + 80);
  for (const [i, sign] of turns.entries()) {
    const bend = sites.warnings.find(w => w.start === sign.distance + 80)!;
    const side = i ? 1 : -1;
    let angle = 0;
    for (let d = bend.start; d < bend.end; d++) angle += track.curvature(d);
    assert.ok(angle * side > 2.5);
    assert.ok(track.notes.some(n => n.distance > bend.start && n.distance < bend.end
      && n.severity === 2 && n.direction === (i ? 'left' : 'right')));
  }
});

// CPU geometry only. Sample a level verge at road elevation and leave the
// bridge, tunnel and lookout footprints empty, as in the terrain builder.
for (const [id, names] of [
  ['akina', ['akina-roadside']], ['akagi', ['akagi-lookout', 'akagi-azaleas']], ['myogi', ['myogi-crags']],
] as const) test(id + ' landmarks frame the finish and stay outside the rails', () => {
  const road = new Track(getStage(id));
  const root = new THREE.Group();
  const sites = passSites(road);
  const terrain = (x: number, z: number) => road.project(x, z).y;
  const clearance = (x: number, z: number) => Math.abs(road.project(x, z).lane);
  let seed = 196;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  try {
    const hut = id === 'akagi' ? buildLookout(root, road, terrain) : undefined;
    const ground = (x: number, z: number) => sites.reserved(x, z) || hut?.(x, z) ? NaN : terrain(x, z);
    buildGunmaScenery(root, road, ground, clearance, random);
    root.updateMatrixWorld();
    assert.deepEqual(root.children.map(child => child.name), names);
    for (const mesh of root.children as THREE.Mesh[]) {
      const p = new THREE.Vector3();
      const position = mesh.geometry.attributes.position;
      let atFinish = false;
      function check() {
        const projection = road.project(p.x, p.z);
        assert.ok(Number.isFinite(p.y) && Math.abs(projection.lane) > road.shoulderEdge, mesh.name);
        if (projection.distance > road.length - 100 && p.y > projection.y + .5) atFinish = true;
      }
      if (mesh instanceof THREE.InstancedMesh) {
        const matrix = new THREE.Matrix4();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          p.setFromMatrixPosition(matrix);
          assert.ok(!hut?.(p.x, p.z));
          p.y += 1;
          check();
        }
      } else {
        for (let i = 0; i < position.count; i++) {
          p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
          check();
        }
      }
      assert.ok(atFinish, mesh.name);
    }
  } finally { disposeObject(root); }
});
