import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { EVENT_IDS, eventStageAllowed, parseEvent, type EventId, type PursuitRole } from '../src/content/events.ts';
import { eventSelection } from '../src/content/modes.ts';
import { getStage } from '../src/content/stages.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track, clamp } from '../src/simulation/track.ts';
import { movingFlightGate, airObstacles, hitsAirObstacle } from '../src/simulation/air-obstacles.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { flightTurnRate } from '../src/simulation/flight.ts';
import { buildFlightWorld } from '../src/render/flight-world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { competitionDialog, competitionCourses } from '../src/ui/competition-ui.ts';
import { settings, bestTime } from '../src/settings.ts';
import { saveEventRecord, bestEventRecord, eventRecordKey } from '../src/event-records.ts';
import { GhostRecords } from '../src/ghost-records.ts';

const STEP = 1 / 60;
function challenge(id: EventId, role: PursuitRole = 'escape', stageId = 'pine') {
  const choice = eventSelection(id, stageId === 'cloud-gates' ? 'flight' : 'classic', stageId, 'falcon');
  const race = new Race(new Track(choice.stage), choice.vehicle, id, role); race.start(); race.phase = 'racing'; return race;
}
const before = (race: Race) => ({ distance: race.distance, integrity: race.integrity, airborne: race.airborne, position: { ...race.position }, gates: race.splits.length });
function ruleStep(race: Race, dt: number, mutate: () => void = () => {}) {
  const snapshot = before(race); mutate(); race.elapsed += dt; race.challenge.update(race, dt, snapshot);
}
function crossGate(race: Race) {
  const gate = race.nextCheckpointDistance;
  race.placeOnTrack(gate - 0.2); race.speed = 40;
  race.update(STEP, { ...idleControls(), throttle: true });
}

test('missed flight gates penalize timed challenges without awarding points or survival time', () => {
  for (const event of ['air-obstacles', 'survival'] as const) {
    const race = challenge(event, 'escape', 'cloud-gates'); const time = race.challenge.remaining;
    race.placeOnTrack(race.nextCheckpointDistance - 0.2);
    race.position.y = race.track.definition.flight!.ceiling - 2; race.speed = 40;
    race.update(STEP, idleControls());
    assert.equal(race.splits.length, 1); assert.equal(race.missedFlightGates, 1);
    assert.equal(race.penalty, 5); assert.equal(race.challenge.score, 0);
    assert.ok(Math.abs(race.challenge.remaining - (time - STEP - 5)) < 1e-8);
    assert.match(race.challenge.notice, /漏过 1 座空门/);
    const remaining = race.challenge.remaining;
    crossGate(race); assert.equal(race.splits.length, 2); assert.equal(race.splits[1].missed, false);
    assert.equal(race.penalty, 5);
    if (event === 'survival') assert.ok(race.challenge.remaining > remaining);
    else assert.ok(race.challenge.score >= 100);
  }
});

test('all ten choices match compatible courses, keep standard driving disciplines, and reject invalid IDs', () => {
  assert.equal(EVENT_IDS.length, 10); assert.equal(parseEvent('__proto__'), 'race'); assert.equal(parseEvent(null), 'race');
  for (const event of EVENT_IDS) for (const mode of ['classic', 'downhill', 'flight'] as const) {
    const selection = eventSelection(event, mode, 'pine', 'apex');
    assert.ok(eventStageAllowed(event, selection.stage), `${event}/${mode}`);
    const race = new Race(new Track(selection.stage), selection.vehicle, event);
    assert.equal(race.eventId, event);
    assert.ok(competitionCourses(race).includes(selection.stage));
    assert.ok(competitionCourses(race).every(stage => eventStageAllowed(event, stage)));
    assert.equal(race.isFlying, selection.mode === 'flight');
  }
});

test('real menu actions select every challenge, pursue both roles, and block changes during play', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track(); const race = new Race(track);
  const ui = { setSelection() {}, closeDialog() {}, toast() {}, dialog: { open: false, dataset: {} } };
  const context = vm.createContext({ Track, Race, RaceTimeline, getVehicle, eventSelection, parseEvent, track, race, timeline: new RaceTimeline(race), ui,
    settings: { ...settings }, saveSettings() {}, input: { clear() {} }, audio: { reset() {} },
    view: { contextAvailable: true, setStage() {}, setVehicle() {}, reset() {} }, performance: { now: () => 1000 }, dirty: false, lastFrame: 0 });
  vm.runInContext(ts.transpile(source.slice(source.indexOf('function setRaceMode('), source.indexOf('ui.onSetting =')), { target: ts.ScriptTarget.ES2022 }), context);
  for (const id of EVENT_IDS) {
    context.ui.onAction(`event-${id}`); assert.equal(context.race.eventId, id); assert.equal(context.settings.eventId, id);
    assert.ok(eventStageAllowed(id, context.race.track.definition));
  }
  for (const role of ['chase', 'escape']) {
    context.ui.onAction(`pursuit-${role}`); assert.equal(context.race.eventId, 'pursuit'); assert.equal(context.race.challenge.role, role);
  }
  const active = context.race; active.start(); context.ui.onAction('event-drift'); assert.equal(context.race, active);
  active.pause(); context.ui.onAction('pursuit-chase'); assert.equal(active.challenge.role, 'escape');
});

test('elimination removes exactly the last car every 30 seconds and ends with either loss or one champion', () => {
  const loser = challenge('elimination');
  loser.elapsed = 30 - STEP / 2; loser.update(STEP, idleControls());
  assert.equal(loser.phase, 'finished'); assert.equal(loser.challenge.outcome, 'lost'); assert.equal(loser.elapsed, 30);
  assert.equal(loser.rank, 6);
  const winner = challenge('elimination'); winner.placeOnTrack(100);
  for (let round = 1; round <= 5; round++) {
    winner.elapsed = round * 30 - STEP;
    winner.update(STEP, idleControls());
    assert.equal(winner.challenge.eliminated.length, round);
    assert.equal(winner.opponents.cars.filter(car => car.active).length, 5 - round);
  }
  assert.equal(winner.phase, 'finished'); assert.equal(winner.challenge.outcome, 'won'); assert.equal(winner.rank, 1);
  winner.start(); assert.equal(winner.challenge.eliminated.length, 0); assert.ok(winner.opponents.cars.every(car => car.active));
});

test('closed-course challenges continue across a real finish, count laps, and retain momentum', () => {
  for (const mode of ['classic', 'flight'] as const) {
    const selection = eventSelection('elimination', mode, 'pine', 'falcon');
    const race = new Race(new Track(selection.stage), selection.vehicle, 'elimination'); race.phase = 'racing';
    for (let i = 0; i < race.checkpointCount; i++) crossGate(race);
    assert.equal(race.phase, 'racing'); assert.equal(race.challenge.laps, 1); assert.equal(race.splits.length, 0);
    assert.ok(race.speed > 38); assert.equal(race.distance, 0);
    race.update(STEP, idleControls()); assert.ok(race.distance > 0 && race.distance < 2);
    const rival = race.opponents.cars[0]; rival.finishTime = 1; rival.lapSpeed = 40; rival.speed = 0;
    race.update(STEP, idleControls()); assert.equal(rival.laps, 1); assert.equal(rival.finishTime, null); assert.equal(rival.speed, 40);
  }
});

test('survival awards each gate once, shrinks bonuses, enforces exact expiry, and can finish successfully', () => {
  const race = challenge('survival'); const bonuses: number[] = [];
  while (race.phase === 'racing') {
    const time = race.challenge.remaining; const elapsed = race.elapsed;
    crossGate(race); bonuses.push(race.challenge.remaining - time + race.elapsed - elapsed);
  }
  assert.equal(race.challenge.outcome, 'won'); assert.equal(race.splits.length, race.checkpointCount);
  assert.ok(bonuses.every((bonus, i) => i === 0 || bonus < bonuses[i - 1]));
  const expired = challenge('survival'); expired.challenge.remaining = STEP / 2;
  expired.update(STEP, { ...idleControls(), throttle: true });
  assert.equal(expired.phase, 'finished'); assert.equal(expired.challenge.outcome, 'lost'); assert.equal(expired.elapsed, STEP / 2);
  const repeated = challenge('survival'); crossGate(repeated); repeated.placeOnTrack(repeated.track.length / 5 - 0.2); repeated.speed = 40;
  const remaining = repeated.challenge.remaining; repeated.update(STEP, idleControls());
  assert.equal(repeated.splits.length, 1); assert.ok(repeated.challenge.remaining < remaining);
});

test('drift chains require forward movement, bank after release, and lose only the pending chain on impact', () => {
  const race = challenge('drift'); const c = race.challenge;
  race.speed = 25; race.drifting = true; race.driftAngle = 0.6;
  ruleStep(race, 3, () => { race.distance += 75; });
  assert.ok(c.combo > 0 && c.multiplier > 1); assert.equal(c.score, 0);
  race.drifting = false; ruleStep(race, 1.3); assert.ok(c.score > 0); assert.equal(c.combo, 0);
  const banked = c.score;
  race.drifting = true; ruleStep(race, 1, () => { race.distance += 25; });
  assert.ok(c.combo > 0); ruleStep(race, 0.1, () => { race.integrity--; });
  assert.equal(c.combo, 0); assert.equal(c.score, banked);
  ruleStep(race, 1); assert.equal(c.combo, 0, 'stationary projection cannot farm points');
  ruleStep(race, 1, () => { race.distance -= 25; }); assert.equal(c.combo, 0);
  c.remaining = STEP; race.update(STEP, idleControls());
  assert.equal(c.outcome, 'complete'); assert.equal(race.phase, 'finished'); assert.equal(c.score, banked);
});

test('normal driving inputs can earn drift points without a rules-only shortcut', () => {
  const stage = { ...getStage('kirisame'), roadWidth: 140 };
  const race = new Race(new Track(stage), getVehicle('falcon'), 'drift'); race.phase = 'racing'; race.placeOnTrack(100); race.speed = 50;
  for (let tick = 0; tick < 120; tick++) race.update(STEP, { ...idleControls(), throttle: true, drift: true, steering: 0.5 });
  assert.ok(race.challenge.combo > 100); assert.equal(race.integrity, 100);
});

test('three real jumps unlock stunt goals in order and repeating a completed ramp gives no extra credit', () => {
  const race = challenge('stunt'); const ramps = race.track.definition.jumps!;
  const fly = (index: number) => {
    const ramp = ramps[index]; race.placeOnTrack(ramp.distance - ramp.approach - 8); race.speed = 50;
    let airborne = false;
    for (let tick = 0; tick < 700 && race.phase === 'racing'; tick++) {
      race.update(STEP, { ...idleControls(), throttle: true });
      airborne ||= race.airborne;
      if (airborne && !race.airborne) break;
    }
    assert.ok(airborne, `ramp ${index} did not launch`);
  };
  fly(0); assert.equal(race.challenge.stage, 1, race.challenge.notice);
  const score = race.challenge.score; fly(0); assert.equal(race.challenge.stage, 1); assert.equal(race.challenge.score, score);
  fly(1); assert.equal(race.challenge.stage, 2, race.challenge.notice);
  fly(2); assert.equal(race.challenge.stage, 3, race.challenge.notice);
  assert.equal(race.challenge.outcome, 'won'); assert.equal(race.phase, 'finished');
});

test('air obstacles use the same moving gate centres and swept collision volume as scoring and geometry', () => {
  const race = challenge('air-obstacles'); const scene = new THREE.Group(); const world = buildFlightWorld(scene, race.track);
  try {
    world.flight!.update(0, 2, true);
    const rings = scene.getObjectByName('flight-gates') as THREE.InstancedMesh;
    const centres = scene.getObjectByName('air-bonus-centres') as THREE.InstancedMesh;
    assert.equal(centres.instanceMatrix, rings.instanceMatrix);
    const version = rings.instanceMatrix.version;
    world.flight!.update(0, 2, true);
    assert.equal(rings.instanceMatrix.version, version, 'paused motion skips both uploads');
    const matrix = new THREE.Matrix4(); rings.getMatrixAt(0, matrix);
    const gate = movingFlightGate(race.track, 0, 2); const centre = new THREE.Vector3().setFromMatrixPosition(matrix);
    assert.ok(centre.distanceTo(new THREE.Vector3(gate.x, gate.y, gate.z)) < 0.001);
    const blockers = scene.getObjectByName('air-obstacles') as THREE.InstancedMesh;
    assert.equal(blockers.count, race.checkpointCount - 1);
    const obstacle = airObstacles(race.track)[0]; blockers.getMatrixAt(0, matrix); centre.setFromMatrixPosition(matrix);
    assert.ok(centre.distanceTo(new THREE.Vector3(obstacle.x, obstacle.y, obstacle.z)) < 0.001);
    assert.ok(hitsAirObstacle({ ...obstacle, x: obstacle.x - obstacle.tx * 100, z: obstacle.z - obstacle.tz * 100 }, { ...obstacle, x: obstacle.x + obstacle.tx * 100, z: obstacle.z + obstacle.tz * 100 }, obstacle));
    assert.equal(hitsAirObstacle({ ...obstacle, y: obstacle.y + 30 }, { ...obstacle, y: obstacle.y + 30 }, obstacle), false);
    let meshes = 0; let triangles = 0;
    scene.getObjectByName('flight-course')!.traverse(object => { if (object instanceof THREE.Mesh) { meshes++; triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3 * (object instanceof THREE.InstancedMesh ? object.count : 1); } });
    assert.ok(meshes <= 5 && triangles < 18000);
    race.elapsed = 2; race.position = { x: gate.x - gate.tx * 0.2, y: gate.y, z: gate.z - gate.tz * 0.2 };
    race.distance = gate.distance - 0.2; race.heading = gate.heading; race.speed = 40;
    race.update(STEP, idleControls()); assert.equal(race.splits.length, 1); assert.equal(race.challenge.score, 300);
    race.placeOnTrack(obstacle.distance - 8); race.speed = 90;
    race.update(0.1, idleControls()); assert.equal(race.challenge.hits, 1); assert.equal(race.integrity, 80);
    const hits = race.challenge.hits; race.update(STEP, idleControls()); assert.equal(race.challenge.hits, hits);
    world.flight!.update(0, 0, false); assert.equal(blockers.visible, false); assert.equal(scene.getObjectByName('air-bonus-centres')!.visible, false);
    const restored = rings.instanceMatrix.version;
    world.flight!.update(1, 1, false);
    assert.equal(rings.instanceMatrix.version, restored, 'stationary gates only change tint and target');
    world.flight!.update(0, 3, true); assert.equal(scene.getObjectByName('air-obstacles'), blockers, 'switches reuse instance buffers');
    assert.equal(rings.instanceMatrix.version, restored + 1);
    centres.getMatrixAt(0, matrix);
    const next = movingFlightGate(race.track, 0, 3);
    assert.ok(centre.setFromMatrixPosition(matrix).distanceTo(new THREE.Vector3(next.x, next.y, next.z)) < .001);
  } finally { disposeObject(scene); }
});

test('every obstacle course can be flown with ordinary steering and lift controls without hitting a blocker', () => {
  for (const stage of FLIGHT_STAGES) {
    const race = new Race(new Track(stage), getVehicle('falcon'), 'air-obstacles'); race.phase = 'racing';
    const spacing = race.track.length / race.checkpointCount;
    const height = (distance: number) => race.track.sample(distance).y + 28 * Math.sin(Math.PI * distance / spacing) ** 2;
    for (let tick = 0; tick < 20000 && race.phase === 'racing'; tick++) {
      const target = race.track.sample(race.distance + 40);
      const desired = Math.atan2(-(target.x - race.position.x), -(target.z - race.position.z));
      const turn = Math.atan2(Math.sin(desired - race.heading), Math.cos(desired - race.heading));
      const grade = (height(race.distance + 1) - height(race.distance - 1)) / 2;
      race.update(STEP, { ...idleControls(), throttle: race.speed < 48, brake: race.speed > 50,
        steering: clamp(-turn * 3 / flightTurnRate(race.speed, race.vehicle.steering), -1, 1),
        lift: clamp((grade * race.speed + (height(race.distance) - race.position.y) * 1.5) / 22, -1, 1) });
    }
    assert.equal(race.challenge.outcome, 'won', `${stage.id}: ${race.challenge.reason}`);
    assert.equal(race.challenge.hits, 0, stage.id); assert.equal(race.splits.length, race.checkpointCount);
    assert.ok(race.challenge.score >= race.checkpointCount * 100);
  }
});

test('pursuit roles enforce different lock thresholds, decay out of range and retain lock through rescue', () => {
  for (const role of ['escape', 'chase'] as const) {
    const race = challenge('pursuit', role); const target = race.opponents.cars[0];
    assert.equal(race.opponents.cars.filter(car => car.active).length, role === 'escape' ? 5 : 1);
    target.position = { ...race.position, z: race.position.z + 10 };
    ruleStep(race, 2); assert.equal(race.challenge.lock, 2);
    target.position.z += 100; ruleStep(race, 1); assert.equal(race.challenge.lock, 1.2);
    race.recover(); assert.equal(race.challenge.lock, 1.2);
    target.position = { ...race.position, z: race.position.z + 10 };
    ruleStep(race, role === 'escape' ? 2.8 : 1.8);
    assert.equal(race.challenge.outcome, role === 'escape' ? 'lost' : 'won');
  }
  const caught = challenge('pursuit');
  for (let tick = 0; tick < 2400 && caught.phase === 'racing'; tick++) caught.update(STEP, idleControls());
  assert.equal(caught.challenge.outcome, 'lost', 'AI must catch a stationary escape car');
  assert.match(caught.challenge.reason, /锁定/);
  const escapedTarget = challenge('pursuit', 'chase'); escapedTarget.opponents.cars[0].finishTime = 20;
  ruleStep(escapedTarget, STEP); assert.equal(escapedTarget.challenge.outcome, 'lost');
  const escaped = challenge('pursuit');
  while (escaped.phase === 'racing') crossGate(escaped);
  assert.equal(escaped.challenge.outcome, 'won');
});

test('challenge clocks, locks and points freeze while paused, reset on restart, and match different display rates', () => {
  for (const id of EVENT_IDS.filter(id => id !== 'race')) {
    const race = challenge(id); race.update(STEP, { ...idleControls(), throttle: true }); race.pause();
    const snapshot = JSON.stringify([race.challenge, race.position, race.elapsed]);
    race.update(5, { ...idleControls(), nitro: true }); assert.equal(JSON.stringify([race.challenge, race.position, race.elapsed]), snapshot);
    race.resume(); race.recover(); race.start(); assert.equal(race.challenge.outcome, 'playing'); assert.equal(race.challenge.score, 0);
    assert.equal(race.challenge.hits, 0); assert.equal(race.challenge.lock, 0); assert.equal(race.penalty, 0);
  }
  const results = [30, 60, 144].map(hz => {
    const race = challenge('survival'); const timeline = new RaceTimeline(race);
    for (let i = 0; i < hz * 4; i++) timeline.advance(1 / hz, { ...idleControls(), throttle: true });
    return [race.position, race.elapsed, race.challenge.remaining];
  });
  assert.deepEqual(results[0], results[1]); assert.deepEqual(results[1], results[2]);
});

test('challenge records are isolated by rules and pursuit role, reject failures, and never enter standard ghost history', async () => {
  const previous = globalThis.localStorage; const data = new Map<string, string>();
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } as Storage;
  const ghosts = new GhostRecords({ load: async () => { throw new Error('Challenge should not access ghosts'); }, save: async () => { throw new Error('Must not save'); } });
  try {
    const drift = challenge('drift'); drift.phase = 'finished'; drift.elapsed = 90; drift.challenge.outcome = 'complete'; drift.challenge.score = 400;
    assert.equal(saveEventRecord(drift), true); assert.equal(bestEventRecord(drift)?.score, 400); assert.equal(bestTime(drift), null);
    drift.challenge.score = 200; assert.equal(saveEventRecord(drift), false);
    drift.challenge.score = 500; assert.equal(saveEventRecord(drift), true);
    drift.challenge.outcome = 'lost'; drift.challenge.score = 900; assert.equal(saveEventRecord(drift), false);
    assert.equal(ghosts.save(drift), false); assert.deepEqual(await ghosts.load(drift), []);
    const escape = challenge('pursuit'); const chase = challenge('pursuit', 'chase'); assert.notEqual(eventRecordKey(escape), eventRecordKey(chase));
    const standard = new Race(drift.track); assert.notEqual(eventRecordKey(standard), eventRecordKey(drift));
    data.set(eventRecordKey(drift), '{bad-json'); assert.equal(bestEventRecord(drift), null);
  } finally { if (previous) globalThis.localStorage = previous; else delete (globalThis as { localStorage?: Storage }).localStorage; }
});

test('the menu groups racing and exploration presets and offers one action per pursuit role', () => {
  const presets = { race: ['classic', 'mtb', 'downhill', 'flight'], free: ['classic', 'mtb', 'downhill', 'mountain', 'flight'] };
  for (const [eventId, modes] of Object.entries(presets)) for (const mode of modes) {
    const menu = competitionDialog('events', { phase: 'menu', mode, eventId } as Race, String)!;
    assert.ok(menu.includes(`data-action="event-${eventId}" data-mode="${mode}" aria-pressed="true"`));
    assert.equal(menu.match(/aria-pressed="true"/g)?.length, 1);
    assert.equal(menu.includes('data-action="spectate"'), eventId === 'race');
    assert.equal(menu.includes('data-action="spectate-ai"'), eventId === 'race');
    assert.doesNotMatch(menu, / disabled|undefined|NaN/);
  }
  for (const id of EVENT_IDS.filter(id => id !== 'race' && id !== 'free')) {
    for (const role of ['escape', 'chase']) {
      const menu = competitionDialog('events', { phase: 'menu', eventId: id, challenge: { role } } as Race, String)!;
      const action = id === 'pursuit' ? `pursuit-${role}` : `event-${id}`;
      assert.match(menu, new RegExp(`data-action="${action}" +aria-pressed="true"`));
      assert.equal(menu.match(/aria-pressed="true"/g)?.length, 1);
      assert.doesNotMatch(menu, /data-action="spectate(-ai)?"/);
    }
  }
});

test('challenge menus explain actual rules, restrict maps, and distinguish failed results from wins', () => {
  for (const id of EVENT_IDS.filter(id => id !== 'race' && id !== 'free')) {
    const race = challenge(id); race.phase = 'menu';
    assert.doesNotMatch(competitionDialog('controls', race, String)!, /undefined|NaN/);
    const menu = competitionDialog('stage', race, String)!;
    assert.equal([...menu.matchAll(/data-stage=/g)].length, competitionCourses(race).length);
    race.phase = 'paused'; assert.match(competitionDialog('stage', race, String)!, / disabled /);
    race.challenge.outcome = 'lost'; race.challenge.reason = '倒计时耗尽'; race.phase = 'finished';
    const lost = competitionDialog('results', race, String)!; assert.match(lost, /挑战未完成/); assert.doesNotMatch(lost, /金牌完赛/);
  }
});
