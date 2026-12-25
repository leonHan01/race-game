import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HOME_SCALE, HOME_STAGE } from '../src/content/mini-home.ts';
import { MINI_STAGE } from '../src/content/mini.ts';
import { eventSelection } from '../src/content/modes.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { buildMiniHome, homeCourse } from '../src/render/mini-home.ts';
import { recordKey } from '../src/settings.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';

const track = new Track(HOME_STAGE);
test('Home GP uses Mini rules and a separate course and record', () => {
  const selection = eventSelection('race', 'mini', 'mini-home', 'relay');
  assert.equal(selection.stage, HOME_STAGE);
  assert.equal(eventSelection('race', 'classic', 'mini-home', 'relay').stage.id, 'pine');
  const race = new Race(track, selection.vehicle);
  const desktop = new Race(new Track(MINI_STAGE), selection.vehicle);
  assert.ok(race.isMini && race.hasRoadAI && race.opponents.cars.length === 5);
  assert.equal(race.topSpeedKmh, desktop.topSpeedKmh);
  assert.notEqual(recordKey(race), recordKey(desktop));
  const menu = competitionDialog('stage', race, String)!;
  assert.match(menu, /data-stage="mini-home" aria-pressed="true"/);
  assert.match(menu, /data-stage="desktop" aria-pressed="false"/);
  assert.equal(track.roadWidth, 21.78);
  assert.ok(track.closed && track.length / HOME_SCALE > 48);
  assert.deepEqual(track.sample(track.length), track.sample(0));
  const tape = homeCourse(track);
  assert.ok(tape.geometry.index!.count / 3 < 40000);
  for (let d = 0; d < track.length; d += 2) {
    assert.ok(Math.abs(track.curvature(d)) < 1 / 26);
    for (const lane of [-track.boundaryEdge, 0, track.boundaryEdge]) {
      const p = track.position(d, lane);
      assert.ok(Math.abs(track.project(p.x, p.z, d).distance - d) < .55, 'route ambiguity at ' + d);
    }
  }
});

test('The actual house clears the whole course and has two drivable bed underpasses', async () => {
  const bytes = readFileSync(new URL('../public/scenery/mini-home.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  scene.updateMatrixWorld();
  const cell = (x: number, z: number) => Math.floor(x * 5) * 200 + Math.floor(z * 5);
  const samples = new Map<number, THREE.Vector3[]>();
  const clearance = (track.boundaryEdge + 2) / HOME_SCALE;
  for (let d = 0; d < track.length; d += 2) {
    const { x, z } = track.sample(d);
    const p = new THREE.Vector3(x / HOME_SCALE, 0, z / HOME_SCALE);
    const key = cell(p.x, p.z);
    if (!samples.has(key)) samples.set(key, []);
    samples.get(key)!.push(p);
  }
  // Check low furniture, skirting and door frames in nearby 20 cm tiles.
  const triangle = new THREE.Triangle(), box = new THREE.Box3(), nearest = new THREE.Vector3();
  let triangles = 0;
  for (const mesh of scene.children as THREE.Mesh[]) {
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index!.array;
    triangles += idx.length / 3;
    if (mesh.name === 'floor') continue;
    for (let i = 0; i < idx.length; i += 3) {
      triangle.setFromAttributeAndIndices(pos, idx[i], idx[i + 1], idx[i + 2]);
      box.makeEmpty().expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c);
      if (box.min.y > .084 || box.max.y < .001) continue;
      box.expandByScalar(clearance);
      triangle.a.y = triangle.b.y = triangle.c.y = 0;
      for (let u = Math.floor(box.min.x * 5); u <= Math.floor(box.max.x * 5); u++) {
        for (let v = Math.floor(box.min.z * 5); v <= Math.floor(box.max.z * 5); v++) {
          const nearby = samples.get(u * 200 + v);
          if (!nearby) continue;
          for (const p of nearby) {
            triangle.closestPointToPoint(p, nearest);
            if (nearest.distanceTo(p) < clearance) assert.fail(mesh.name + ' at ' + p.toArray());
          }
        }
      }
    }
  }
  assert.ok(triangles < 190000 && scene.children.length < 32);
  for (const [id, x, z] of [[165, -5.53, -3.159], [166, -2.245, -2.37]]) {
    const bed = scene.getObjectByName('bed-' + id)!;
    const { distance, lane } = track.project(x * HOME_SCALE, z * HOME_SCALE);
    assert.ok(Math.abs(lane) < track.boundaryEdge);
    for (const offset of [-40, 0, 40]) for (const side of [-track.boundaryEdge, 0, track.boundaryEdge]) {
      const p = track.position(distance + offset, side);
      const up = new THREE.Raycaster(new THREE.Vector3(p.x / HOME_SCALE, 0, p.z / HOME_SCALE), new THREE.Vector3(0, 1, 0));
      const roof = up.intersectObject(bed)[0];
      assert.ok(roof && roof.distance > .11 && roof.distance < .25, 'bed ' + id + ' opening');
    }
  }
});

test('Home GP loads only into its active stage and handles a failed load', async t => {
  const parent = new THREE.Group();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const loader = t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => {
    const scene = new THREE.Group();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    return { scene };
  });
  const state = buildMiniHome(parent, track);
  assert.equal(state.loading, true);
  await flush();
  assert.equal(state.loading, false);
  assert.ok(!state.failed && state.needsPaint);
  const { scene } = await loader.mock.calls[0].result;
  assert.equal(scene.scale.x, HOME_SCALE);
  assert.equal(scene.parent?.parent, parent);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  scene.children[0].material.onBeforeCompile(shader);
  state.follow({ x: 32, y: 0, z: 12 });
  assert.deepEqual(shader.uniforms.homeFocus.value.toArray(), [32, 1, 12]);
  assert.match(shader.fragmentShader, /homePosition - homeFocus/);
  assert.match(shader.vertexShader, /homePosition = \(modelMatrix/);
  assert.equal(state.needsPaint, false);
  disposeObject(parent); parent.clear();

  buildMiniHome(parent, track);
  disposeObject(parent); parent.clear();
  await flush();
  assert.equal((await loader.mock.calls[1].result).scene.parent, null);
  loader.mock.mockImplementation(async () => { throw new Error('missing file'); });
  t.mock.method(console, 'error', () => {});
  const failed = buildMiniHome(parent, track);
  await flush();
  assert.ok(failed.failed && !failed.loading);
  disposeObject(parent);
});
