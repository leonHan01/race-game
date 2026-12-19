import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { getStage, STAGES } from '../src/content/stages.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { raceSelection, eventSelection } from '../src/content/modes.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track, clamp } from '../src/simulation/track.ts';
import { flightGates, flightGateCrossing, flightTurnRate, FLIGHT_CLIMB_SPEED, FLIGHT_MISSED_GATE_PENALTY, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH } from '../src/simulation/flight.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { validGhost, ghostTrackSignature } from '../src/simulation/ghost.ts';
import { bestTime, saveRecord, settings } from '../src/settings.ts';
import { buildWorld } from '../src/render/world.ts';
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
    steering: clamp(-turn * 3 / flightTurnRate(race.speed, race.vehicle.steering), -1, 1),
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
  for (const vehicle of AIRCRAFT) {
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

test('flight boost drains and recharges, braking wins, and the ceiling stays finite', () => {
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
});

test('every aircraft reaches its advertised cruise and boost limits independently of the ground speed cap', () => {
  const stage = { ...FLIGHT_STAGES[0], points: [{ x: 0, y: 40, z: 0 }, { x: 0, y: 40, z: -50000 }] };
  for (const aircraft of AIRCRAFT) {
    const race = flying(stage, aircraft);
    for (let tick = 0; tick < 1800; tick++) race.update(STEP, { ...idleControls(), throttle: true });
    const limit = aircraft.topSpeed * FLIGHT_SPEED_MULTIPLIER;
    assert.equal(race.phase, 'racing');
    assert.ok(Math.abs(race.speed * 3.6 - limit) < 0.001, `${aircraft.id}: advertised cruise speed`);
    for (let tick = 0; tick < 230; tick++) race.update(STEP, { ...idleControls(), throttle: true, nitro: true });
    assert.ok(Math.abs(race.speed * 3.6 - limit - FLIGHT_NITRO_SPEED_BONUS_KMH) < 0.001, `${aircraft.id}: advertised boost speed`);
    assert.equal(race.crashed, false);
  }
});

test('every fighter can make tighter turns at cruise and boost speeds with symmetric analog control', () => {
  for (const vehicle of AIRCRAFT) {
    for (const [speed, minimumDegrees, maximumDegrees] of [[45, 55, 80], [200, 35, 50], [350, 26, 38]]) {
      const turn = (steering: number) => {
        const race = flying(undefined, vehicle); race.speed = speed;
        const initial = race.heading;
        for (let tick = 0; tick < 60; tick++) race.update(STEP, { ...idleControls(), steering });
        assert.equal(race.crashed, false); assert.equal(race.phase, 'racing');
        return Math.atan2(Math.sin(race.heading - initial), Math.cos(race.heading - initial));
      };
      const right = turn(1); const left = turn(-1); const fine = turn(0.25);
      const degrees = -right * 180 / Math.PI / vehicle.steering;
      assert.ok(degrees > minimumDegrees && degrees < maximumDegrees, `${vehicle.id}/${speed}: ${degrees} degrees per handling unit`);
      assert.ok(Math.abs(right + left) < 1e-9, 'left and right have equal authority');
      assert.ok(Math.abs(fine - right * 0.25) < 1e-9, 'small analog corrections remain proportional');
    }
  }
});

test('flight steering engages quickly, reverses promptly and stops turning after release', () => {
  const race = flying(); race.speed = 200;
  for (let tick = 0; tick < 12; tick++) race.update(STEP, { ...idleControls(), steering: 1 });
  assert.ok(race.steerVisual > 0.93, 'reach over 93% steering within 200 ms');
  for (let tick = 0; tick < 6; tick++) race.update(STEP, { ...idleControls(), steering: -1 });
  assert.ok(race.steerVisual < -0.6, 'reverse direction within 100 ms');
  for (let tick = 0; tick < 12; tick++) race.update(STEP, idleControls());
  assert.ok(Math.abs(race.steerVisual) < 0.01, 'release should quickly level the wings');
  for (let tick = 0; tick < 12; tick++) race.update(STEP, idleControls());
  const heading = race.heading; assert.equal(race.steerVisual, 0);
  for (let tick = 0; tick < 30; tick++) race.update(STEP, idleControls());
  assert.equal(race.heading, heading, 'no residual heading drift after release');
});

test('flight gate misses add one penalty and advance the target without requiring a retry', () => {
  const race = flying(); const gate = flightGates(race.track)[0]; const radius = race.track.definition.flight!.radius;
  const before = { x: gate.x - gate.tx, y: gate.y, z: gate.z - gate.tz };
  const after = { x: gate.x + gate.tx, y: gate.y, z: gate.z + gate.tz };
  assert.equal(flightGateCrossing(before, after, gate, radius), 0.5);
  assert.equal(flightGateCrossing(after, before, gate, radius), null);
  assert.equal(flightGateCrossing({ ...before, y: gate.y + radius + 1 }, { ...after, y: gate.y + radius + 1 }, gate, radius), null);
  for (const [height, lane] of [[radius + 1, 0], [0, radius + 1]]) {
    race.start(); race.phase = 'racing';
    race.placeOnTrack(gate.distance - 0.3, lane); race.position.y = gate.y + height; race.speed = 60;
    race.update(STEP, idleControls()); assert.equal(race.splits.length, 1); assert.equal(race.progress, 1 / race.checkpointCount);
    assert.equal(race.splits[0].missed, true); assert.equal(race.missedFlightGates, 1);
    assert.equal(race.penalty, FLIGHT_MISSED_GATE_PENALTY); assert.equal(race.missedCheckpoint, false);
    for (let i = 0; i < 120; i++) race.update(STEP, idleControls());
    assert.equal(race.penalty, FLIGHT_MISSED_GATE_PENALTY);
    // Returning to the old ring neither charges again nor cancels the penalty.
    race.placeOnTrack(gate.distance + 0.3, 0, gate.heading + Math.PI); race.speed = 60;
    race.update(STEP, idleControls()); assert.equal(race.splits.length, 1);
    race.placeOnTrack(gate.distance - 0.3); race.speed = 60;
    race.update(STEP, idleControls()); assert.equal(race.penalty, FLIGHT_MISSED_GATE_PENALTY);
    const next = flightGates(race.track)[1];
    race.placeOnTrack(next.distance - 0.3); race.speed = 60; race.update(STEP, idleControls());
    assert.equal(race.splits.length, 2); assert.equal(race.splits[1].missed, false);
    race.recover(); assert.equal(race.penalty, FLIGHT_MISSED_GATE_PENALTY + 5);
  }
  race.start(); race.phase = 'racing';
  race.placeOnTrack(gate.distance + 0.3, 0, gate.heading + Math.PI); race.speed = 60;
  race.update(STEP, idleControls());
  assert.equal(race.splits.length, 0); assert.equal(race.penalty, 0);
});

test('consecutive and final missed gates finish every flight route with complete penalized split totals', () => {
  for (const stage of FLIGHT_STAGES) {
    const race = flying(stage);
    for (const gate of flightGates(race.track)) {
      race.placeOnTrack(gate.distance - 0.3); race.position.y = stage.flight!.ceiling - 2; race.speed = 60;
      race.update(STEP, idleControls());
    }
    assert.equal(race.phase, 'finished', stage.id); assert.equal(race.progress, 1);
    assert.equal(race.missedFlightGates, race.checkpointCount);
    assert.equal(race.penalty, race.checkpointCount * FLIGHT_MISSED_GATE_PENALTY);
    assert.equal(race.splits.at(-1)!.total, race.totalTime);
    assert.ok(race.splits.every(split => split.missed && split.time >= FLIGHT_MISSED_GATE_PENALTY));
    const run = race.ghost.finish(race); assert.ok(run && validGhost(run, race));
    assert.equal(run.totalTime - run.duration, race.penalty);
    race.start(); assert.equal(race.missedFlightGates, 0); assert.equal(race.penalty, 0); assert.equal(race.splits.length, 0);
  }
});

test('forward flight beyond a missed bend resolves all earlier gates without counting backward travel', () => {
  const race = flying(); const gate = flightGates(race.track)[2];
  race.placeOnTrack(gate.distance + 20, 35); race.speed = 60;
  race.update(STEP, idleControls());
  assert.equal(race.splits.length, 3); assert.equal(race.penalty, 3 * FLIGHT_MISSED_GATE_PENALTY);
  assert.ok(race.splits.every(split => split.missed));
  race.placeOnTrack(gate.distance + 30, 0, gate.heading + Math.PI); race.speed = 60;
  race.update(STEP, idleControls());
  assert.equal(race.splits.length, 3); assert.equal(race.penalty, 3 * FLIGHT_MISSED_GATE_PENALTY);
});

test('all air routes can be flown through every gate using normal controls and produce valid independent ghost records', () => {
  for (const stage of FLIGHT_STAGES) {
    const race = flying(stage);
    for (let tick = 0; tick < 24000 && race.phase === 'racing'; tick++) race.update(STEP, pilot(race));
    assert.equal(race.phase, 'finished', stage.id); assert.equal(race.splits.length, stage.flight!.gates);
    assert.equal(race.progress, 1); assert.equal(race.integrity, 100); assert.equal(race.missedFlightGates, 0);
    const run = race.ghost.finish(race); assert.ok(run && validGhost(run, race));
    assert.ok(run.frames.every(frame => frame.airborne && frame.airHeight >= 8));
    race.ghost.setReplays([run]); const halfway = race.ghost.sample(run.duration / 2)!;
    assert.ok(halfway.airborne && halfway.airHeight > 8 && halfway.airHeight < 55);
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

test('switching modes preserves a flight-only aircraft and independent ground choices', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track(getStage('depot')); const race = new Race(track, getVehicle('trail'));
  const ui = { setSelection() {}, closeDialog() {}, toast() {} };
  const context = vm.createContext({ Track, Race, RaceTimeline, getVehicle, AIRCRAFT, raceSelection, eventSelection, track, race, timeline: new RaceTimeline(race), ui,
    settings: { ...settings, mode: 'classic', stageId: 'depot', vehicleId: 'trail' }, saveSettings() {},
    view: { contextAvailable: true, setStage() {}, setVehicle() {}, reset() {} },
    input: { clear() {} }, audio: { reset() {} }, performance: { now: () => 1000 }, dirty: false, lastFrame: 0 });
  vm.runInContext(ts.transpile(source.slice(source.indexOf('function setRaceMode('), source.indexOf('ui.onAction =')), { target: ts.ScriptTarget.ES2022 }), context);
  vm.runInContext(ts.transpile(source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onCommand =')), { target: ts.ScriptTarget.ES2022 }), context);
  context.setRaceMode('flight'); assert.equal(context.race.isFlying, true);
  context.ui.onSelect('stage', 'canyon-wings'); context.ui.onSelect('vehicle', 'lancer');
  assert.equal(context.settings.flightStageId, 'canyon-wings'); assert.equal(context.settings.flightVehicleId, 'lancer');
  context.setRaceMode('classic'); assert.equal(context.race.stageId, 'depot'); assert.equal(context.race.vehicleId, 'trail');
  context.setRaceMode('downhill'); assert.equal(context.race.isLongboard, true);
  context.setRaceMode('flight'); assert.equal(context.race.stageId, 'canyon-wings'); assert.equal(context.race.vehicleId, 'lancer');
  const active = context.race; active.start(); context.setRaceMode('classic'); assert.equal(context.race, active);
});

test('flight menus show fighter aircraft, explain automatic penalties, and keep records separate', () => {
  const race = flying(); race.phase = 'menu';
  const content = { innerHTML: '' };
  const grid = { insertAdjacentHTML(_where: string, html: string) { content.innerHTML += html; } };
  const ui = { stageFilter: 'all', get: () => content, dialog: { dataset: {}, open: true, querySelectorAll: () => [],
    querySelector: (selector: string) => selector === '.catalog-grid' ? grid : null } };
  UI.prototype.openDialog.call(ui as unknown as UI, 'stage', race);
  assert.deepEqual([...content.innerHTML.matchAll(/data-stage="([^"]+)"/g)].map(match => match[1]), FLIGHT_STAGES.map(stage => stage.id));
  assert.match(content.innerHTML, /飞行高度/); assert.doesNotMatch(content.innerHTML, /NaN|undefined/);
  UI.prototype.openDialog.call(ui as unknown as UI, 'garage', race);
  assert.deepEqual([...content.innerHTML.matchAll(/data-vehicle="([^"]+)"/g)].map(match => match[1]), AIRCRAFT.map(vehicle => vehicle.id));
  assert.deepEqual([...content.innerHTML.matchAll(/<img [^>]*src="([^"]+)"/g)].map(match => match[1]),
    AIRCRAFT.map(vehicle => `/aircraft/${vehicle.id}.webp`));
  assert.match(content.innerHTML, /FALCON F4/);
  assert.match(content.innerHTML, /aria-label="海雾蓝灰"/);
  assert.doesNotMatch(content.innerHTML, /飞行汽车|小钢炮|皮卡|车轮|car-falcon/);
  UI.prototype.openDialog.call(ui as unknown as UI, 'controls', race);
  assert.match(content.innerHTML, /SPACE/); assert.match(content.innerHTML, /下降/); assert.match(content.innerHTML, /每漏过一门自动罚时 5 秒/);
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
      scene.getObjectByName('flight-course')!.traverse(object => { if (object instanceof THREE.Mesh) { meshes++; triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3 * (object instanceof THREE.InstancedMesh ? object.count : 1); } });
      assert.ok(meshes <= 3 && triangles < 14000, `${stage.id}: gate/guide budget grew`);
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
});
