import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARCHIVED_STAGES } from '../src/content/archived-stages.ts';
import { FESTIVAL_STAGES } from '../src/content/festival-stages.ts';
import { STAGES, getStage } from '../src/content/stages.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Track } from '../src/simulation/track.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { buildWorld } from '../src/render/world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { UI } from '../src/ui/ui.ts';

const STEP = 1 / 60;

test('Aurora remains searchable in the outdoor, circuit and challenge catalogues', () => {
  assert.deepEqual(FESTIVAL_STAGES.map(stage => stage.id), ['aurora-ring']);
  for (const stage of FESTIVAL_STAGES) {
    assert.equal(getStage(stage.id), stage); assert.ok(STAGES.includes(stage));
    assert.equal(Boolean(stage.downhill), false, 'these routes belong in the car and motorcycle catalogue');
    const track = new Track(stage);
    assert.ok(track.length > 6000 && track.length < 12000, stage.id);
    assert.ok(track.notes.length >= 20, `${stage.id}: needs corners beyond the feature sections`);
  }
  const race = { phase: 'menu', eventId: 'race', mode: 'classic', stageId: STAGES[0].id,
    track: new Track(STAGES[0]), vehicleId: 'falcon', difficulty: 'medium' } as unknown as Race;
  const expected: Record<string, string[]> = {
    all: FESTIVAL_STAGES.map(stage => stage.id), outdoor: FESTIVAL_STAGES.map(stage => stage.id),
    adventure: FESTIVAL_STAGES.map(stage => stage.id),
    circuit: ['aurora-ring'],
    jumps: [], indoor: [], endurance: [],
  };
  for (const [filter, stages] of Object.entries(expected)) {
    const content = { innerHTML: '' };
    const ui = { stageFilter: filter, get: () => content, dialog: { dataset: {}, open: true, querySelector: () => null, querySelectorAll: () => [] } };
    UI.prototype.openDialog.call(ui as unknown as UI, 'stage', race);
    const ids = [...content.innerHTML.matchAll(/data-stage="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(ids.filter(id => FESTIVAL_STAGES.some(stage => stage.id === id)), stages, filter);
    assert.doesNotMatch(content.innerHTML, /NaN|undefined/);
  }
});

test('cars and motorcycles can complete all four Comet jumps in sequence at boosted top speed', () => {
  for (const vehicle of ['falcon', 'apex']) {
    const race = new Race(new Track(ARCHIVED_STAGES.find(stage => stage.id === 'comet-ring')!), getVehicle(vehicle)); race.phase = 'racing';
    race.opponents.cars.forEach(car => { car.finishTime = 0; });
    const crests = race.track.definition.jumps!;
    race.placeOnTrack(crests[0].distance - crests[0].approach - 15);
    race.speed = (race.vehicle.topSpeed + 70) / 3.6;
    const end = crests.at(-1)!.distance + 400;
    for (let tick = 0; tick < 60 / STEP && race.distance < end; tick++) {
      race.nitro = 100;
      race.update(STEP, { ...idleControls(), throttle: true, nitro: true });
      assert.ok(Math.abs(race.lane) < race.track.roadWidth / 2 - 1, `${vehicle}: flight leaves the road`);
    }
    assert.ok(race.distance >= end, vehicle);
    assert.equal(race.vertical.jumpCount, 4, `${vehicle}: each crest needs a separate takeoff and landing`);
    assert.equal(race.airborne, false); assert.equal(race.integrity, 100);
  }
});

test('Cloudfall has a controllable long descent, a straight valley jump and braking room before the bends', () => {
  const stage = ARCHIVED_STAGES.find(stage => stage.id === 'cloudfall-run')!; const track = new Track(stage);
  const base = new Track({ ...stage, jumps: [] });
  assert.equal(stage.points[0].y - stage.points.at(-1)!.y, 412);
  for (let d = 0; d < track.length; d += 5) assert.ok(Math.abs(base.grade(d)) < 0.28, `excessive slope at ${d}`);
  for (const vehicle of ['falcon', 'apex']) {
    const race = new Race(track, getVehicle(vehicle)); race.phase = 'racing';
    race.opponents.cars.forEach(car => { car.finishTime = 0; });
    race.placeOnTrack(300); race.speed = (race.vehicle.topSpeed + 70) / 3.6;
    for (let tick = 0; tick < 60 / STEP && race.distance < 3200; tick++) {
      race.nitro = 100;
      race.update(STEP, { ...idleControls(), throttle: true, nitro: true });
      assert.ok(Math.abs(race.lane) < 1 && race.airHeight < 35, `${vehicle}: uncontrolled descent`);
      assert.ok(Number.isFinite(race.position.y) && Math.abs(race.pitch) < 0.5);
    }
    assert.ok(race.distance >= 3200);
    assert.ok(race.vertical.jumpCount >= 1, `${vehicle}: missed the valley jump`);
    assert.equal(race.airborne, false); assert.equal(race.integrity, 100);
  }
});

test('festival roads stay above terrain with continuous drivable edges and bounded scenery without WebGL', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } as unknown as Document;
  try {
    for (const stage of FESTIVAL_STAGES) {
      const track = new Track(stage); const scene = new THREE.Group();
      const scenery = buildWorld(scene, track); scene.updateMatrixWorld(true);
      try {
        assert.ok(scenery.chunks, 'new routes must retain spatial culling');
        const terrain = scene.getObjectByName('rally-terrain')!; const road = scene.getObjectByName('rally-road')!;
        let terrainIndices = 0;
        terrain.traverse(object => { if (object instanceof THREE.Mesh) terrainIndices += object.geometry.index!.count; });
        assert.ok(terrainIndices <= 140 * 282 * 6, `${stage.id}: terrain budget grew`);
        assert.equal(Boolean(scene.getObjectByName('coaster-park')), Boolean(stage.coaster));
        for (let d = 0; d < track.length; d += 45) for (const lane of [-track.roadWidth / 2 + 0.8, 0, track.roadWidth / 2 - 0.8]) {
          const p = track.position(d, lane);
          const ray = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + 200, p.z), new THREE.Vector3(0, -1, 0));
          const roadHit = ray.intersectObject(road)[0]; const terrainHit = ray.intersectObject(terrain)[0];
          assert.ok(roadHit && terrainHit, `${stage.id}/${d}: missing road or terrain`);
          assert.ok(Math.abs(roadHit.point.y - p.y - 0.04) < 0.12, `${stage.id}/${d}: incorrect road height`);
          assert.ok(roadHit.point.y > terrainHit.point.y, `${stage.id}/${d}/${lane}: terrain hides the road`);
        }
      } finally { disposeObject(scene); }
    }
  } finally { globalThis.document = original; }
});
