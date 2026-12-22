import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage, stageDrop } from '../src/content/stages.ts';
import { eventSelection } from '../src/content/modes.ts';
import { getFreeMap } from '../src/content/free-maps.ts';
import { USUI_CURVES } from '../src/content/usui.ts';
import { Track } from '../src/simulation/track.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { passRouteSigns } from '../src/render/pass-route-signs.ts';
import { buildPassSigns } from '../src/render/pass-furniture.ts';
import { usuiValley } from '../src/render/usui-scenery.ts';
import { disposeObject } from '../src/render/dispose.ts';

const stage = getStage('usui');
const track = new Track(stage);
const sites = passSites(track);

test('Usui shares its open road between classic, mixed and free driving', () => {
  assert.equal(stage.number, '26');
  assert.ok(track.mountainPass && !track.closed && !stage.downhill);
  for (const id of ['falcon','apex']) {
    const choice = eventSelection('race', 'classic', 'usui', id);
    assert.equal(choice.stage, stage);
    assert.equal(choice.vehicle.id, id);
  }
  assert.equal(eventSelection('mixed', 'classic', 'usui', 'falcon').stage, stage);
  const free = getFreeMap('usui');
  assert.equal(eventSelection('free', 'classic', 'usui', 'falcon').stage, free);
  assert.ok(free.freeCourse && free.freeRoam && free.points === stage.points);
});

test('the Usui descent stays continuous and the shoulders never project to another bend', () => {
  assert.equal(stageDrop(stage), 370);
  assert.ok(Math.abs(track.length - 6600) < 1e-6);
  for (let d = 5; d < track.length; d += 5) {
    const grade = track.grade(d,2);
    assert.ok(grade < -.04 && grade > -.085, 'grade at ' + d);
    assert.ok(Math.abs(track.curvature(d)) * track.shoulderEdge < .25, 'rail at ' + d);
    for (const lane of [-track.shoulderEdge, 0, track.shoulderEdge]) {
      const { x,z } = track.position(d,lane);
      assert.ok(Math.abs(track.project(x,z).distance - d) < .5, 'projection at ' + d);
    }
  }
});

test('Usui counts bends down from 184 to 1 and warns of both hairpins before the tunnel', () => {
  const signs = passRouteSigns(track, sites);
  assert.ok(signs.filter(s => s.route).every(s => s.badge === '18'));
  assert.equal(USUI_CURVES[0][1], 184);
  assert.equal(USUI_CURVES.at(-1)![1], 1);
  for (const [i,[d,n]] of USUI_CURVES.entries()) {
    if (i) assert.ok(USUI_CURVES[i-1][1] > n && USUI_CURVES[i-1][0] < d);
    assert.ok(signs.every(s => Math.abs(s.distance - d) >= 40));
    assert.ok(Math.abs(d - sites.bridge) > 26 && Math.abs(d - sites.tunnel) > 42);
  }
  const turns = signs.filter(s => !s.route);
  assert.deepEqual(turns.map(s => s.title), ['左急カーブ','右急カーブ']);
  for (const [i, sign] of turns.entries()) {
    const bend = sites.warnings.find(w => w.start === sign.distance + 80)!;
    assert.ok(bend.end < sites.tunnel - 42);
    assert.ok(track.notes.some(n => n.distance >= bend.start && n.distance <= bend.end
      && n.direction === (i ? 'right' : 'left') && n.severity === 2));
  }
});

test('Usui packs national shields and curve numbers into one atlas beyond the left rail', () => {
  const original = globalThis.document;
  const root = new THREE.Group();
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  try {
    buildPassSigns(root, track, sites);
    const boards = root.getObjectByName('usui-route-signs') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    assert.equal(boards.material.map!.image.height, 11 * 128);
    const { position, uv } = boards.geometry.attributes;
    assert.equal(position.count, (8 + USUI_CURVES.length) * 4);
    for (let i = 0; i < position.count; i++) {
      assert.ok(track.project(position.getX(i), position.getZ(i)).lane < -track.boundaryEdge);
      if (i < 32) continue;
      const index = Math.floor(i / 4) - 8;
      assert.equal(uv.getX(i), (index % 4 + i % 2) / 4);
      assert.ok(Math.abs(uv.getY(i) - (1 - (8 + Math.floor(index / 4) + Number(i % 4 > 1)) / 11)) < 1e-6);
    }
  } finally {
    globalThis.document = original;
    disposeObject(root);
  }
});

test('four open brick arches face the road and the red footbridge spans the lake with dry landings', () => {
  const valley = usuiValley(track);
  const root = new THREE.Group();
  const clearance = (x: number, z: number) => Math.abs(track.project(x,z).lane);
  const ground = (x: number, z: number) => valley.sculpt(x,z,track.project(x,z).y - 12,clearance);
  try {
    valley.build(root,ground);
    root.updateMatrixWorld();
    const bridge = root.getObjectByName('usui-megane-bridge') as THREE.Mesh;
    const water = root.getObjectByName('usui-lake') as THREE.Mesh;
    const walkway = root.getObjectByName('usui-hohoemi-bridge') as THREE.Mesh;
    const ray = new THREE.Raycaster();
    const towards = new THREE.Vector3(0,0,-1).applyQuaternion(bridge.quaternion);
    for (const x of [-33,-22,-11,0,11,22,33]) {
      ray.set(bridge.localToWorld(new THREE.Vector3(x,6,15)), towards);
      assert.equal(ray.intersectObject(bridge,false).length > 0, x % 22 === 0);
    }
    assert.ok(water.position.y > ground(water.position.x,water.position.z));
    assert.ok(valley.reserved(water.position.x,water.position.z));
    assert.ok(ground(walkway.position.x,walkway.position.z) < water.position.y);
    for (const side of [-1,1]) assert.ok(ground(walkway.position.x + side * 34,walkway.position.z) > water.position.y);
    for (let d = 5000; d <= 6600; d += 10) {
      const {x,y,z} = track.position(d, -track.shoulderEdge);
      assert.equal(valley.sculpt(x,z,y,clearance), y);
    }
    root.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      const p = new THREE.Vector3(), attr = obj.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        p.fromBufferAttribute(attr,i).applyMatrix4(obj.matrixWorld);
        assert.ok(Number.isFinite(p.y) && clearance(p.x,p.z) > track.shoulderEdge, obj.name);
      }
    });
  } finally { disposeObject(root); }
});
