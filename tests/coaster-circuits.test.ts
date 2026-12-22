import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COASTER_CIRCUITS } from '../src/content/coaster-circuits.ts';
import { STAGES, getStage } from '../src/content/stages.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Track } from '../src/simulation/track.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { buildCoasterPark } from '../src/render/coaster-park.ts';
import { buildWorld } from '../src/render/world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { UI } from '../src/ui/ui.ts';
import { stageElevation } from '../src/ui/stage-elevation.ts';

const STEP = 1 / 60;

test('coaster circuits have substantial elevation changes, bounded slopes and a calm entry straight', () => {
  for (const stage of COASTER_CIRCUITS) {
    assert.equal(getStage(stage.id).id, 'pine');
    const track = new Track(stage); const base = new Track({ ...stage, jumps: [] });
    const heights = base.points.map(p => p.y);
    assert.ok(Math.max(...heights) - Math.min(...heights) > (stage.id === 'candy-wave' ? 90 : 290));
    assert.ok(track.length > 8000 && track.length < 14000);
    for (let d = 0; d < track.length; d += 5) assert.ok(Math.abs(base.grade(d)) < 0.46, `${stage.id}: undriveable slope at ${d}`);
    for (let d = -30; d <= 240; d += 5) assert.ok(Math.abs(track.grade(d)) < 0.015, `${stage.id}: slope through entry hoops`);
    assert.match(stageElevation(track), /过山车乐园 · \d 处跳台/);
  }
});

test('cars and motorcycles land inside every coaster jump corridor even at boosted top speed', () => {
  for (const stage of COASTER_CIRCUITS) for (const crest of stage.jumps!) for (const vehicle of ['falcon', 'apex']) {
    const race = new Race(new Track(stage), getVehicle(vehicle)); race.phase = 'racing';
    race.opponents.cars.forEach(car => { car.finishTime = 0; });
    race.placeOnTrack(crest.distance - crest.approach - 15); race.nitro = 100;
    race.speed = (race.vehicle.topSpeed + 70) / 3.6;
    let tookOff = false; let landed = false;
    for (let i = 0; i < 15 / STEP; i++) {
      race.update(STEP, { ...idleControls(), throttle: true, nitro: true });
      tookOff ||= race.airborne;
      assert.ok(Math.abs(race.lane) < race.track.roadWidth / 2 - 1, `${stage.id}/${crest.distance}/${vehicle}: flight leaves road`);
      if (tookOff && !race.airborne) { landed = true; break; }
    }
    assert.ok(tookOff && landed, `${stage.id}/${crest.distance}/${vehicle}: incomplete flight`);
    assert.equal(race.integrity, 100, `${stage.id}/${vehicle}: barrier strike`);
  }
});

test('the long plunge remains driveable at boosted speed through its descent and valley', () => {
  const track = new Track(COASTER_CIRCUITS.find(stage => stage.id === 'sky-plunge')!); const start = track.distances[13 * 70]; const end = track.distances[17 * 70];
  for (const vehicle of ['falcon', 'apex']) {
    const race = new Race(track, getVehicle(vehicle)); race.phase = 'racing';
    race.opponents.cars.forEach(car => { car.finishTime = 0; });
    race.placeOnTrack(start); race.speed = (race.vehicle.topSpeed + 70) / 3.6;
    for (let tick = 0; tick < 30 / STEP && race.distance < end; tick++) {
      race.nitro = 100;
      race.update(STEP, { ...idleControls(), throttle: true, nitro: true });
      assert.ok(Number.isFinite(race.position.y) && Math.abs(race.pitch) < 0.48);
      assert.ok(Math.abs(race.lane) < 1 && race.airHeight < 35, `${vehicle}: unsafe descent`);
    }
    assert.ok(race.distance >= end); assert.equal(race.integrity, 100);
  }
});

test('coaster decorations use three reusable instanced batches and stay outside the driving corridor', () => {
  for (const stage of COASTER_CIRCUITS) {
    const scene = new THREE.Group(); const track = new Track(stage); buildCoasterPark(scene, track);
    const park = scene.getObjectByName('coaster-park')!; assert.equal(park.children.length, 3);
    const geometries = new Set<THREE.BufferGeometry>(); const materials = new Set<THREE.Material>();
    for (const object of park.children) {
      assert.ok(object instanceof THREE.InstancedMesh && object.count <= 200);
      geometries.add(object.geometry); materials.add(object.material as THREE.Material);
      const matrix = new THREE.Matrix4(); const position = new THREE.Vector3();
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix); assert.ok(matrix.determinant() > 0);
        position.setFromMatrixPosition(matrix);
        if (object.name !== 'coaster-entry-hoops') {
          assert.ok(Math.abs(track.project(position.x, position.z).lane) > track.boundaryEdge + 2.4);
        }
      }
    }
    let disposedGeometry = 0; let disposedMaterial = 0;
    geometries.forEach(geometry => geometry.addEventListener('dispose', () => disposedGeometry++));
    materials.forEach(material => material.addEventListener('dispose', () => disposedMaterial++));
    disposeObject(scene); assert.equal(disposedGeometry, 3); assert.equal(disposedMaterial, 2);
  }
  const scene = new THREE.Group(); buildCoasterPark(scene, new Track(getStage('pine'))); assert.equal(scene.children.length, 0);
});

test('coaster roads remain above terrain on steep hills, valleys and jumps without WebGL', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } as unknown as Document;
  try {
    for (const stage of COASTER_CIRCUITS) {
      const track = new Track(stage); const scene = new THREE.Group(); buildWorld(scene, track); scene.updateMatrixWorld(true);
      try {
        assert.ok(scene.getObjectByName('coaster-park'));
        const road = scene.getObjectByName('rally-road')!; const terrain = scene.getObjectByName('rally-terrain')!;
        for (let d = 0; d < track.length; d += 45) for (const lane of [-track.roadWidth / 2 + 0.8, 0, track.roadWidth / 2 - 0.8]) {
          const p = track.position(d, lane);
          const ray = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + 200, p.z), new THREE.Vector3(0, -1, 0));
          const roadHit = ray.intersectObject(road)[0]; const groundHit = ray.intersectObject(terrain)[0];
          assert.ok(roadHit && groundHit, `${stage.id}/${d}: missing road or terrain`);
          assert.ok(Math.abs(roadHit.point.y - p.y - 0.04) < 0.12, `${stage.id}/${d}: incorrect road height`);
          assert.ok(roadHit.point.y > groundHit.point.y, `${stage.id}/${d}/${lane}: terrain hides the road`);
        }
      } finally { disposeObject(scene); }
    }
  } finally { globalThis.document = original; }
});

test('retired coaster routes and their filter are absent from the stage picker', () => {
  const race = { phase: 'menu', eventId: 'race', mode: 'classic', stageId: STAGES[0].id,
    track: new Track(STAGES[0]), vehicleId: 'falcon', difficulty: 'medium' } as unknown as Race;
  for (const filter of ['all', 'adventure', 'circuit', 'jumps', 'endurance']) {
    const content = { innerHTML: '' };
    const ui = { stageFilter: filter, get: () => content, dialog: { dataset: {}, open: true, querySelector: () => null, querySelectorAll: () => [] } };
    UI.prototype.openDialog.call(ui as unknown as UI, 'stage', race);
    const ids = [...content.innerHTML.matchAll(/data-stage="([^"]+)"/g)].map(match => match[1]);
    assert.ok(ids.length > 0);
    for (const stage of COASTER_CIRCUITS) assert.ok(!ids.includes(stage.id));
    assert.doesNotMatch(content.innerHTML, /data-stage-filter="coaster"|过山车乐园/);
    assert.doesNotMatch(content.innerHTML, /NaN|undefined/);
  }
});
