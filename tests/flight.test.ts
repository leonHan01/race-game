import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { getStage, STAGES } from '../src/content/stages.ts';
import { getVehicle, VEHICLES } from '../src/content/vehicles.ts';
import { raceSelection, eventSelection } from '../src/content/modes.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track, clamp } from '../src/simulation/track.ts';
import { flightGates, flightGateCrossing, FLIGHT_CLIMB_SPEED } from '../src/simulation/flight.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { validGhost, ghostTrackSignature } from '../src/simulation/ghost.ts';
import { bestTime, saveRecord, settings } from '../src/settings.ts';
import { buildWorld } from '../src/render/world.ts';
import { updateFlightRig } from '../src/render/flight-rig.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { UI } from '../src/ui/ui.ts';

const STEP = 1 / 60;
const flying = (stage = FLIGHT_STAGES[0], vehicle = getVehicle('falcon')) => {
  const race = new Race(new Track(stage), vehicle); race.start(); race.phase = 'racing'; return race;
};
// Test pilot only: exercise the public controls, not a runtime autopilot or browser session.
function pilot(race: Race) {
  const target = race.track.sample(race.distance + 40);
  const heading = Math.atan2(-(target.x - race.position.x), -(target.z - race.position.z));
  const turn = Math.atan2(Math.sin(heading - race.heading), Math.cos(heading - race.heading));
  const heightError = race.track.sample(race.distance).y - race.position.y;
  return { ...idleControls(), throttle: race.speed < 48, brake: race.speed > 50,
    steering: clamp(-turn * 3 * (1 + race.speed * 0.012) / (0.95 * race.vehicle.steering), -1, 1),
    lift: clamp((race.track.grade(race.distance) * race.speed + heightError * 1.5) / FLIGHT_CLIMB_SPEED, -1, 1) };
}

test('flight courses and car-only selection remain separate from classic and longboard maps', () => {
  assert.equal(FLIGHT_STAGES.length, 3);
  for (const stage of FLIGHT_STAGES) {
    assert.equal(getStage(stage.id), stage); assert.ok(!STAGES.includes(stage));
    const track = new Track(stage); const race = new Race(track);
    assert.equal(race.mode, 'flight'); assert.equal(race.isFlying, true); assert.equal(race.airborne, true);
    assert.equal(race.position.y, track.sample(0).y); assert.equal(track.surfaceHeight(0, 0), stage.flight!.floor);
    assert.equal(flightGates(track).length, stage.flight!.gates);
    assert.equal(flightGates(track), flightGates(track));
    for (let d = 0; d < track.length; d += 10) {
      assert.ok(Math.abs(track.grade(d)) * 90 < FLIGHT_CLIMB_SPEED, `${stage.id}: altitude changes too quickly`);
      const point = track.position(d); assert.ok(Math.abs(track.project(point.x, point.z, d).distance - d) < 0.01);
    }
    assert.equal(raceSelection('flight', stage.id, 'apex').vehicle.mode, 'car');
    assert.equal(raceSelection('classic', stage.id, 'falcon').stage.id, 'pine');
    assert.equal(Boolean(raceSelection('downhill', stage.id, 'falcon').stage.downhill), true);
  }
  assert.equal(raceSelection('flight', 'pine', 'falcon').stage.id, 'cloud-gates');
});

test('flight inputs turn and change altitude without following the route automatically', () => {
  for (const vehicle of VEHICLES.filter(vehicle => vehicle.mode === 'car')) {
    const race = flying(undefined, vehicle); const startHeight = race.position.y; race.speed = 45;
    const initialHeading = race.heading;
    for (let i = 0; i < 120; i++) race.update(STEP, { ...idleControls(), throttle: true });
    assert.equal(race.heading, initialHeading); assert.equal(race.position.y, startHeight);
    for (let i = 0; i < 90; i++) race.update(STEP, { ...idleControls(), steering: 1, lift: 1 });
    assert.ok(race.heading < initialHeading - 0.2); assert.ok(race.position.y > startHeight + 20);
    for (let i = 0; i < 180; i++) race.update(STEP, idleControls());
    const hover = race.position.y;
    for (let i = 0; i < 60; i++) race.update(STEP, idleControls());
    assert.ok(Math.abs(race.position.y - hover) < 0.001);
    for (let i = 0; i < 90; i++) race.update(STEP, { ...idleControls(), lift: -1 });
    assert.ok(race.position.y < hover - 20); assert.equal(race.airborne, true);
    assert.equal(race.handbrake, false); assert.equal(race.drifting, false);
  }
});

test('flight boost drains and recharges, braking wins, and floor/ceiling limits stay finite', () => {
  const race = flying(); race.speed = 50;
  for (let i = 0; i < 60; i++) race.update(STEP, { ...idleControls(), nitro: true });
  assert.ok(race.nitro < 100 && race.speed > 65 && race.boosting);
  const charge = race.nitro; const speed = race.speed;
  race.update(STEP, { ...idleControls(), throttle: true, nitro: true, brake: true });
  assert.equal(race.boosting, false); assert.equal(race.nitro, charge); assert.ok(race.speed < speed);
  for (let i = 0; i < 600; i++) race.update(STEP, { ...idleControls(), brake: true });
  assert.equal(race.nitro, 100); assert.equal(race.speed, 0);
  race.position.y = race.track.definition.flight!.ceiling - 0.1;
  for (let i = 0; i < 60; i++) race.update(STEP, { ...idleControls(), lift: 1 });
  assert.equal(race.position.y, race.track.definition.flight!.ceiling);
  race.position.y = race.track.definition.flight!.floor + 8.1; race.flight.reset();
  for (let i = 0; i < 60; i++) race.update(STEP, { ...idleControls(), lift: -1 });
  assert.equal(race.airHeight, 8); assert.ok(race.integrity < 100); assert.equal(race.flight.verticalSpeed, 0);
});

test('air gates reject wrong height, outside wings, backward crossings and skipped gates; rescue permits a retry', () => {
  const race = flying(); const gate = flightGates(race.track)[0]; const radius = race.track.definition.flight!.radius;
  const before = { x: gate.x - gate.tx, y: gate.y, z: gate.z - gate.tz };
  const after = { x: gate.x + gate.tx, y: gate.y, z: gate.z + gate.tz };
  assert.equal(flightGateCrossing(before, after, gate, radius), 0.5);
  assert.equal(flightGateCrossing(after, before, gate, radius), null);
  assert.equal(flightGateCrossing({ ...before, y: gate.y + radius + 1 }, { ...after, y: gate.y + radius + 1 }, gate, radius), null);
  for (const [height, lane] of [[radius + 1, 0], [0, radius + 1]]) {
    race.placeOnTrack(gate.distance - 0.3, lane); race.position.y = gate.y + height; race.speed = 60;
    race.update(STEP, idleControls()); assert.equal(race.splits.length, 0); assert.equal(race.progress, 0);
  }
  race.placeOnTrack(race.track.length - 0.3); race.speed = 60; race.update(STEP, idleControls());
  assert.equal(race.phase, 'racing'); assert.equal(race.splits.length, 0);
  race.recover(); assert.equal(race.penalty, 5); assert.ok(race.distance < gate.distance - 70);
  race.placeOnTrack(gate.distance - 0.3); race.speed = 60; race.update(STEP, idleControls());
  assert.equal(race.splits.length, 1); assert.equal(race.progress, 1 / race.checkpointCount);
});

test('all air routes can be flown through every gate using normal controls and produce valid independent ghost records', () => {
  for (const stage of FLIGHT_STAGES) {
    const race = flying(stage);
    for (let tick = 0; tick < 24000 && race.phase === 'racing'; tick++) race.update(STEP, pilot(race));
    assert.equal(race.phase, 'finished', stage.id); assert.equal(race.splits.length, stage.flight!.gates);
    assert.equal(race.progress, 1); assert.equal(race.integrity, 100);
    const run = race.ghost.finish(race); assert.ok(run && validGhost(run, race));
    assert.ok(run.frames.every(frame => frame.airborne && frame.airHeight >= 8));
    race.ghost.setReplays([run]); const halfway = race.ghost.sample(run.duration / 2)!;
    assert.ok(halfway.airborne && halfway.position.y > stage.flight!.floor + 50);
    const changed = new Track({ ...stage, flight: { ...stage.flight!, radius: stage.flight!.radius - 1 } });
    assert.notEqual(ghostTrackSignature(changed), ghostTrackSignature(race.track));
    const y = race.position.y; const elapsed = race.elapsed;
    race.update(STEP, idleControls()); assert.equal(race.elapsed, elapsed); assert.ok(Math.abs(race.position.y - y) < 1);
  }
});

test('five flying opponents clear the real gates at every difficulty and finish during spectating', () => {
  for (const stage of FLIGHT_STAGES) {
    const times: number[] = [];
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const race = flying(stage); race.difficulty = difficulty; race.spectating = true;
      for (let tick = 0; tick < 24000 && race.phase === 'racing'; tick++) race.update(STEP, idleControls());
      assert.equal(race.phase, 'finished', `${stage.id}/${difficulty}`);
      assert.ok(race.opponents.cars.every(car => car.finishTime !== null && car.gatesPassed === stage.flight!.gates && car.airborne));
      times.push(race.elapsed);
    }
    assert.ok(times[0] > times[1] && times[1] > times[2], stage.id);
  }
});

test('flight pause, countdown, rescue and restart preserve a stable hover and clear held flight motion', () => {
  const race = flying(); race.update(0.1, { ...idleControls(), throttle: true, lift: 1 });
  race.pause(); const snapshot = JSON.stringify([race.position, race.flight, race.elapsed, race.nitro]);
  race.update(1, { ...idleControls(), lift: -1, nitro: true });
  assert.equal(JSON.stringify([race.position, race.flight, race.elapsed, race.nitro]), snapshot);
  race.resume(); race.recover(); assert.equal(race.flight.verticalSpeed, 0); assert.equal(race.airborne, true);
  race.start(); const start = { ...race.position }; race.update(STEP, { ...idleControls(), lift: -1 });
  assert.deepEqual(race.position, start); assert.equal(race.nitro, 100); assert.equal(race.penalty, 0);
  assert.equal(race.flight.verticalSpeed, 0); assert.ok(race.opponents.cars.every(car => car.airborne && car.gatesPassed === 0));
});

test('flight movement and interpolated attitude are deterministic at 30, 60 and 144 Hz', () => {
  const results = [30, 60, 144].map(fps => {
    const race = flying(); const timeline = new RaceTimeline(race);
    for (let frame = 0; frame < fps * 4; frame++) timeline.advance(1 / fps, { ...idleControls(), throttle: true, steering: 0.2, lift: 0.3 });
    return { position: race.position, heading: race.heading, energy: race.nitro, pose: timeline.pose.position, pitch: timeline.pose.pitch };
  });
  assert.deepEqual(results[0], results[1]); assert.deepEqual(results[1], results[2]);
});

test('switching modes and selecting flight cars/maps preserves independent saved choices', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track(getStage('depot')); const race = new Race(track, getVehicle('trail'));
  const ui = { setSelection() {}, closeDialog() {}, toast() {} };
  const context = vm.createContext({ Track, Race, RaceTimeline, getVehicle, raceSelection, eventSelection, track, race, timeline: new RaceTimeline(race), ui,
    settings: { ...settings, mode: 'classic', stageId: 'depot', vehicleId: 'trail' }, saveSettings() {},
    view: { contextAvailable: true, setStage() {}, setVehicle() {}, reset() {} },
    input: { clear() {} }, audio: { reset() {} }, performance: { now: () => 1000 }, dirty: false, lastFrame: 0 });
  vm.runInContext(ts.transpile(source.slice(source.indexOf('function setRaceMode('), source.indexOf('ui.onAction =')), { target: ts.ScriptTarget.ES2022 }), context);
  vm.runInContext(ts.transpile(source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onCommand =')), { target: ts.ScriptTarget.ES2022 }), context);
  context.setRaceMode('flight'); assert.equal(context.race.isFlying, true);
  context.ui.onSelect('stage', 'canyon-wings'); context.ui.onSelect('vehicle', 'vortex');
  assert.equal(context.settings.flightStageId, 'canyon-wings'); assert.equal(context.settings.flightVehicleId, 'vortex');
  context.setRaceMode('classic'); assert.equal(context.race.stageId, 'depot'); assert.equal(context.race.vehicleId, 'trail');
  context.setRaceMode('downhill'); assert.equal(context.race.isLongboard, true);
  context.setRaceMode('flight'); assert.equal(context.race.stageId, 'canyon-wings'); assert.equal(context.race.vehicleId, 'vortex');
  const active = context.race; active.start(); context.setRaceMode('classic'); assert.equal(context.race, active);
});

test('flight menus show only air courses and cars, explain lift controls, and keep records separate', () => {
  const race = flying(); race.phase = 'menu';
  const content = { innerHTML: '' };
  const ui = { stageFilter: 'all', get: () => content, dialog: { dataset: {}, open: true, querySelectorAll: () => [] } };
  UI.prototype.openDialog.call(ui as unknown as UI, 'stage', race);
  assert.deepEqual([...content.innerHTML.matchAll(/data-stage="([^"]+)"/g)].map(match => match[1]), FLIGHT_STAGES.map(stage => stage.id));
  assert.match(content.innerHTML, /飞行高度/); assert.doesNotMatch(content.innerHTML, /NaN|undefined/);
  UI.prototype.openDialog.call(ui as unknown as UI, 'garage', race);
  assert.deepEqual([...content.innerHTML.matchAll(/data-vehicle="([^"]+)"/g)].map(match => match[1]), VEHICLES.filter(vehicle => vehicle.mode === 'car').map(vehicle => vehicle.id));
  UI.prototype.openDialog.call(ui as unknown as UI, 'controls', race);
  assert.match(content.innerHTML, /SPACE/); assert.match(content.innerHTML, /下降/); assert.match(content.innerHTML, /高度都必须正确/);
  const previous = globalThis.localStorage; const data = new Map<string, string>();
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } as Storage;
  try { saveRecord(100, race); assert.equal(bestTime(race), 100); assert.equal(bestTime({ ...race, stageId: race.stageId, vehicleId: race.vehicleId, mode: 'classic' }), null); }
  finally { if (previous) globalThis.localStorage = previous; else delete (globalThis as { localStorage?: Storage }).localStorage; }
});

test('air scenery uses bounded shared geometry, open gate apertures and a movable next-gate marker without WebGL', () => {
  for (const stage of FLIGHT_STAGES) {
    const track = new Track(stage); const scene = new THREE.Group(); const scenery = buildWorld(scene, track);
    try {
      assert.equal(scene.getObjectByName('rally-road'), undefined); assert.equal(scene.getObjectByName('track-barriers'), undefined);
      const rings = scene.getObjectByName('flight-gates') as THREE.InstancedMesh;
      const target = scene.getObjectByName('flight-next-gate')!;
      assert.equal(rings.count, stage.flight!.gates);
      const matrix = new THREE.Matrix4(); const center = new THREE.Vector3();
      let meshes = 0; let triangles = 0;
      scene.traverse(object => { if (object instanceof THREE.Mesh) { meshes++; triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3 * (object instanceof THREE.InstancedMesh ? object.count : 1); } });
      assert.ok(meshes <= 5 && triangles < 25000, `${stage.id}: scene budget grew`);
      scene.updateMatrixWorld(true);
      flightGates(track).forEach((gate, i) => {
        rings.getMatrixAt(i, matrix); center.setFromMatrixPosition(matrix);
        assert.ok(center.distanceTo(new THREE.Vector3(gate.x, gate.y, gate.z)) < 0.001);
        const ray = new THREE.Raycaster(new THREE.Vector3(gate.x - gate.tx * 10, gate.y, gate.z - gate.tz * 10), new THREE.Vector3(gate.tx, 0, gate.tz), 0, 20);
        assert.equal(ray.intersectObject(rings).length, 0, 'the gate centre must stay open');
        scenery.flight!.update(i); assert.ok(target.position.distanceTo(center) < 0.001);
      });
      scenery.flight!.update(rings.count); assert.equal(target.visible, false);
      scenery.flight!.update(0); assert.equal(target.visible, true);
    } finally { disposeObject(scene); }
  }
  const car = new THREE.Group(); updateFlightRig(car, true, false); const rig = car.getObjectByName('flight-rig')!;
  assert.equal(rig.children.length, 3); updateFlightRig(car, true, true); assert.equal(car.children.length, 1);
  updateFlightRig(car, false, false); assert.equal(rig.visible, false); disposeObject(car);
});
