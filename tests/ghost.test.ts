import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { getStage } from '../src/content/stages.ts';
import { getVehicle, LONGBOARD, VEHICLES } from '../src/content/vehicles.ts';
import { getAircraft } from '../src/content/aircraft.ts';
import { MAX_GHOST_FRAMES, validGhost, validGhostRun, rankGhosts } from '../src/simulation/ghost.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { GhostFleet, GhostVehicle, legacyRiderLooks } from '../src/render/ghost.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { GhostRecords, IndexedGhostStorage, type GhostStorage } from '../src/ghost-records.ts';
import { bestTime, longboardAppearance, recordKey, settings } from '../src/settings.ts';
import type { GhostRun } from '../src/simulation/ghost.ts';
import { GHOST_COLORS, MAX_GHOSTS } from '../src/content/ghosts.ts';
import { ghostLegend } from '../src/ui/ui.ts';
import { CAR_EXHAUST_PORTS } from '../src/render/vehicle-model.ts';
import { motorcycleExhaustPort } from '../src/render/motorcycle.ts';

// CPU-only fixtures. No browser, server, canvas or WebGL context is started.
const shortTrack = () => new Track({ ...getStage('pine'), points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -120 }] });
function finishRun(race: Race, duration = 4, penalty = 0) {
  race.start(); race.phase = 'racing';
  for (let i = 1; i <= 4; i++) {
    race.elapsed = duration * i / 4; race.placeOnTrack(race.track.length * i / 4);
    race.speed = race.track.length / duration;
    if (i === 4) { race.phase = 'finished'; race.penalty = penalty; }
    race.ghost.record(race, false, true);
  }
  const run = race.ghost.finish(race); assert.ok(run); return run;
}

test('a real fixed-step finish records the full route and exact finish crossing', () => {
  const race = new Race(shortTrack()); race.start();
  assert.deepEqual(race.ghost.replays, []); assert.equal(race.ghost.finish(race), null);
  for (const car of race.opponents.cars) car.finishTime = 0;
  for (let step = 0; step < 3000 && race.phase !== 'finished'; step++) race.update(1 / 60, { ...idleControls(), throttle: true });
  assert.equal(race.phase, 'finished');
  const run = race.ghost.finish(race); assert.ok(run);
  assert.ok(validGhost(run, race, race.totalTime));
  assert.equal(run.frames[0].time, 0); assert.equal(run.frames[0].distance, 0);
  assert.equal(run.frames.at(-1)!.time, race.elapsed);
  assert.deepEqual(run.frames.at(-1)!.position, race.position);
  assert.ok(run.frames.length < race.elapsed * 21 + 2, 'recording is independent of paint rate');
  assert.equal(race.standings.length, 6); assert.equal(race.opponents.cars.length, 5);
});

test('playback interpolates world position and takes the short path across wrapped headings', () => {
  const race = new Race(shortTrack()); const run = finishRun(race);
  run.frames[1].yaw = Math.PI * 179 / 180; run.frames[2].yaw = -Math.PI * 179 / 180;
  run.frames[1].position.y = 2; run.frames[2].position.y = 4;
  run.frames[1].airborne = true; run.frames[2].airborne = true;
  race.ghost.setReplays([run]);
  const pose = race.ghost.sample(1.5)!;
  assert.ok(Math.abs(Math.abs(pose.yaw) - Math.PI) < 1e-9);
  assert.equal(pose.position.y, 3); assert.equal(pose.position.z, -45); assert.equal(pose.airborne, true);
  assert.equal(race.ghost.sample(run.duration + 0.001), null);
  assert.equal(race.ghost.sample(-1), null); assert.equal(race.ghost.sample(NaN), null);
  assert.equal(race.ghost.sample(0)!.position.z, 0, 'rewinding must not retain the last cursor');
});

test('replay cursors survive seeks, duplicate rescue times and a new run at the same timestamp', () => {
  const race = new Race(shortTrack());
  const run = finishRun(race);
  const rescue = { ...run.frames[2], cut: true, position: { x: 9, y: 0, z: -60 } };
  run.frames.splice(3, 0, rescue);
  race.ghost.setReplays([run]);
  for (const t of [0, .2, 1.99, 2, 2, 3.5, 4, 2, .5, 2]) {
    const pose = race.ghost.sample(t)!;
    // The open road clamps the very last sample just inside the finish.
    assert.ok(Math.abs(pose.position.z + 30 * t) < .00002);
    if (t === 2) assert.equal(pose.position.x, 9);
    if (t < 2) assert.equal(pose.position.x, 0);
  }
  race.ghost.setReplays([finishRun(new Race(shortTrack()), 8)]);
  assert.equal(race.ghost.sample(2)!.position.z, -30);
});

test('six rolls cut directly to the blinking centreline car in live and recorded poses', () => {
  const race = new Race(shortTrack(), getVehicle('falcon'));
  race.phase = 'racing';
  for (const rival of race.opponents.cars) rival.finishTime = 0;
  race.placeOnTrack(5, 4);
  race.speed = 100;
  const timeline = new RaceTimeline(race);
  const controls = idleControls();
  race.feedback.impact(race.vehicle, 60, 1, race.speed);
  timeline.advance(1 / 120, controls);
  for (let i = 0; i < 270; i++) {
    timeline.advance(1 / 60, controls);
    if (race.feedback.overturned) continue;
    assert.equal(timeline.pose.crashRoll, 0);
    assert.equal(timeline.pose.position.x, 0);
    assert.equal(timeline.pose.heading, 0);
  }
  assert.ok(!race.feedback.overturned && race.penalty === 0);
  race.phase = 'finished';
  race.ghost.record(race);
  const run = race.ghost.finish(race)!;
  assert.ok(validGhostRun(run));
  const cut = run.frames.find(frame => frame.cut)!;
  assert.ok(cut.respawnHidden && !cut.crashRoll);
  race.ghost.setReplays([run]);
  const before = race.ghost.sample(cut.time - .001)!;
  assert.equal(before.position.x, 4);
  assert.ok(before.distance > 90 && Math.abs(before.distance - cut.distance) < .1);
  assert.ok(Math.abs(before.crashRoll! - 12 * Math.PI) < .05);
  let hidden = false, blinks = 0;
  for (let i = 0; i < 120; i++) {
    const pose = race.ghost.sample(cut.time + i / 120)!;
    if (pose.respawnHidden && !hidden) blinks++;
    hidden = !!pose.respawnHidden;
    assert.equal(pose.crashRoll, 0);
    assert.equal(pose.position.x, 0);
  }
  assert.equal(blinks, 3);
  assert.ok(!hidden);
  const ghost = new GhostVehicle(race.vehicle);
  try {
    const hop = run.frames.find(frame => (frame.crashRoll ?? 0) > Math.PI / 2)!;
    ghost.update(race, hop.time, race.position);
    const lifted = ghost.group.position.y;
    ghost.update(race, hop.time, race.position, true);
    const bounce = lifted - ghost.group.position.y;
    assert.ok(bounce > 0 && bounce <= .09);
    ghost.update(race, hop.time, race.position);
    assert.equal(ghost.group.position.y, lifted);
  } finally { disposeObject(ghost.group); }
  run.frames[1].crashRoll = 13 * Math.PI;
  assert.ok(!validGhostRun(run));
});

test('flight ghosts preserve a full roll while older flight recordings remain upright and valid', () => {
  const stage = getStage('cloud-gates');
  const track = new Track({ ...stage, points: [{ x: 0, y: 30, z: 0 }, { x: 0, y: 30, z: -400 }],
    flight: { ...stage.flight!, gates: 2 } });
  const race = new Race(track); race.start(); race.phase = 'racing'; race.speed = 180;
  race.rollFlight();
  for (let tick = 0; tick < 300 && race.phase === 'racing'; tick++) race.update(1 / 60, idleControls());
  const run = race.ghost.finish(race); assert.ok(run && validGhost(run, race));
  assert.equal(run.frames[0].flightRoll, 0); assert.equal(run.frames.at(-1)!.flightRoll, -Math.PI * 2);
  assert.ok(run.frames.some(frame => (frame.flightRoll ?? 0) < -3 && (frame.flightRoll ?? 0) > -3.3));
  race.ghost.setReplays([run]);
  assert.ok(Math.abs(race.ghost.sample(0.45)!.flightRoll! + Math.PI) < 1e-9);
  race.phase = 'racing'; race.spectating = true;
  const view = new GhostVehicle(race.vehicle, 0, true);
  try {
    view.update(race, 0.45, race.position); assert.ok(Math.abs(view.group.rotation.z + Math.PI) < 1e-9);
    view.update(race, 1, race.position); assert.equal(view.group.rotation.z, -Math.PI * 2);
    const invalid = structuredClone(run); invalid.frames[1].flightRoll = NaN;
    assert.equal(validGhost(invalid, race), false);
    const legacy = structuredClone(run); legacy.frames.forEach(frame => { delete frame.flightRoll; });
    assert.equal(validGhost(legacy, race), true);
    race.ghost.setReplays([legacy]); view.update(race, 0.45, race.position);
    assert.equal(view.group.rotation.z, 0); assert.equal(race.ghost.sample(0.45)!.flightRoll, 0);
  } finally { disposeObject(view.group); }
});

test('countdown and pause freeze the race clock; restart drops the aborted recording', () => {
  const race = new Race(shortTrack()); const run = finishRun(race);
  race.start(); race.ghost.setReplays([run]);
  const timeline = new RaceTimeline(race);
  timeline.advance(0.1, idleControls());
  assert.equal(race.ghost.sample(timeline.pose.elapsed)!.time, 0);
  race.pause(); const before = JSON.stringify(race.ghost.sample(timeline.pose.elapsed));
  for (let i = 0; i < 10; i++) timeline.advance(0.1, idleControls());
  assert.equal(JSON.stringify(race.ghost.sample(timeline.pose.elapsed)), before);
  race.resume(); race.countdown = 0.001;
  for (let i = 0; i < 6; i++) timeline.advance(0.1, { ...idleControls(), throttle: true });
  race.pause(); const pausedElapsed = timeline.pose.elapsed;
  timeline.advance(0.1, idleControls()); assert.equal(timeline.pose.elapsed, pausedElapsed);
  assert.equal(race.ghost.finish(race), null);
  race.start(); timeline.reset(); race.ghost.setReplays([run]);
  assert.equal(race.ghost.sample(timeline.pose.elapsed)!.time, 0);
  assert.equal(race.elapsed, 0); assert.equal(race.ghost.finish(race), null);
});

test('rescue replays snap at the recorded instant and penalties only select the best total time', () => {
  const race = new Race(shortTrack()); race.start(); race.phase = 'racing';
  race.elapsed = 1; race.placeOnTrack(15); race.position.x = 180; race.ghost.record(race, false, true);
  race.elapsed = 1.5; race.position.x = 200;
  const beforeRescue = { ...race.position };
  race.recover(); const rescued = { ...race.position };
  race.elapsed = 3; race.placeOnTrack(race.track.length); race.phase = 'finished'; race.ghost.record(race);
  const run = race.ghost.finish(race)!;
  assert.equal(run.duration, 3); assert.equal(run.totalTime, 8);
  race.ghost.setReplays([run]);
  assert.ok(Math.abs(race.ghost.sample(1.5 - 1e-6)!.position.x - beforeRescue.x) < 0.001);
  assert.deepEqual(race.ghost.sample(1.5)!.position, rescued);
  assert.ok(validGhost(run, race, 8));
});

test('longboard pose samples are independent snapshots and replay stance transitions', () => {
  const race = new Race(shortTrack(), LONGBOARD); const run = finishRun(race);
  run.frames[1].longboardPose!.stanceYaw = 0; run.frames[2].longboardPose!.stanceYaw = Math.PI;
  run.frames[1].longboardPose!.tuck = 0; run.frames[2].longboardPose!.tuck = 1;
  race.longboard.pose.tuck = 0.9;
  assert.equal(run.frames[2].longboardPose!.tuck, 1);
  race.ghost.setReplays([run]);
  assert.equal(race.ghost.sample(1.5)!.longboardPose!.stanceYaw, Math.PI / 2);
  assert.equal(race.ghost.sample(1.5)!.longboardPose!.tuck, 0.5);
});

test('longboard replay interpolates rail recovery and dive and accepts older recordings', () => {
  const race = new Race(shortTrack(), LONGBOARD);
  const run = finishRun(race);
  run.frames[2].longboardPose!.railSway = -.8;
  run.frames[2].longboardPose!.dive = 1;
  race.ghost.setReplays([run]);
  assert.equal(race.ghost.sample(1.5)!.longboardPose!.railSway, -.4);
  assert.equal(race.ghost.sample(1.5)!.longboardPose!.dive, .5);
  for (const frame of run.frames) {
    Reflect.deleteProperty(frame.longboardPose!, 'dive');
    Reflect.deleteProperty(frame.longboardPose!, 'railSway');
    Reflect.deleteProperty(frame.longboardPose!, 'railBrace');
  }
  assert.ok(validGhost(run, race));
  race.ghost.setReplays([run]);
  assert.equal(race.ghost.sample(1.5)!.longboardPose!.railSway, 0);
  assert.equal(race.ghost.sample(1.5)!.longboardPose!.dive, 0);
});

test('endurance recordings stay bounded while preserving the start, finish and rescue cuts', () => {
  const race = new Race(shortTrack()); race.start(); race.phase = 'racing';
  for (let i = 1; i <= 40000; i++) {
    race.elapsed = i / 20; race.distance = race.track.length * i / 40000;
    race.boosting = i === 1000;
    race.ghost.record(race);
    if (i === 19999) { race.position.x = 150; race.recover(); }
  }
  race.phase = 'finished'; race.ghost.record(race);
  const run = race.ghost.finish(race)!;
  assert.ok(run.frames.length < MAX_GHOST_FRAMES);
  assert.ok(validGhost(run, race, race.totalTime));
  assert.equal(run.frames[0].time, 0); assert.equal(run.frames.at(-1)!.time, 2000);
  const cut = run.frames.findIndex(frame => frame.cut);
  assert.ok(cut > 0); assert.equal(run.frames[cut - 1].position.x, 150);
  assert.equal(run.frames[cut].time, run.frames[cut - 1].time);
  assert.ok(run.frames.some(frame => frame.boosting), 'downsampling retains short boost events');
});

test('offscreen car ghosts skip poses and reappear at the current replay time', () => {
  const race = new Race(shortTrack(), getVehicle('relay'));
  const run = finishRun(race);
  race.start(); race.phase = 'racing'; race.ghost.setReplays([run]);
  const view = new GhostVehicle(race.vehicle);
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 200);
  const front = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const behind = new THREE.Frustum().setFromProjectionMatrix(
    camera.projectionMatrix.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  try {
    view.update(race, 1, race.position, false, front);
    assert.equal(view.group.position.z, -30);
    view.update(race, 1.5, race.position, false, behind);
    assert.equal(view.group.visible, false);
    assert.equal(view.group.position.z, -30);
    view.update(race, 2, race.position, false, front);
    assert.equal(view.group.visible, true);
    assert.equal(view.group.position.z, -60);
  } finally { disposeObject(view.group); }
});

test('car and bike ghosts use translucent isolated materials and follow recorded poses', () => {
  const bikes = VEHICLES.filter(vehicle => vehicle.mode === 'motorcycle');
  for (const vehicle of [getVehicle('relay'), ...bikes]) {
    const race = new Race(shortTrack(), vehicle); const run = finishRun(race);
    assert.equal(run.vehicleId, vehicle.id);
    race.start(); race.phase = 'racing'; race.ghost.setReplays([run]);
    const view = new GhostVehicle(vehicle);
    try {
      view.update(race, 1.5, race.position);
      assert.equal(view.group.visible, true); assert.equal(view.group.position.z, -45);
      let meshes = 0;
      view.group.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        meshes++; assert.ok(object.material instanceof THREE.MeshBasicMaterial);
        assert.deepEqual(Object.keys(object.geometry.attributes), ['position']);
        assert.equal(object.geometry.morphAttributes.normal, undefined);
        assert.equal(object.material.transparent, true); assert.equal(object.material.depthWrite, false);
        assert.ok(object.material.opacity < 0.5); assert.equal(object.castShadow, false);
      });
      assert.ok(meshes > 0); assert.equal(view.group.getObjectByName('motorcycle-shadow'), undefined);
      if (vehicle.mode === 'motorcycle') {
        const trim = view.group.getObjectsByProperty('name', 'motorcycle-trim');
        assert.ok(trim.some(part => part instanceof THREE.Mesh && part.geometry.morphAttributes.position?.length === 2));
      }
      view.update(race, run.duration + 0.01, race.position); assert.equal(view.group.visible, false);
      view.update(race, 1.5, { x: 1000, y: 0, z: 0 }); assert.equal(view.group.visible, false);
      view.reset(); assert.equal(view.group.visible, false);
      race.phase = 'menu'; view.update(race, 0, race.position); assert.equal(view.group.visible, false);
    } finally { disposeObject(view.group); }
  }
});

test('legacy longboard riders draw different shirts, pants and helmets and keep them through a recovery', t => {
  const looks = legacyRiderLooks(MAX_GHOSTS, () => .1);
  assert.notDeepEqual(looks, legacyRiderLooks(MAX_GHOSTS, () => .9));
  assert.equal(new Set(looks.map(l => l.outfit)).size, MAX_GHOSTS);
  assert.equal(new Set(looks.map(l => l.pantsColor)).size, MAX_GHOSTS);
  assert.equal(new Set(looks.map(l => l.helmet.style)).size, MAX_GHOSTS);
  assert.ok(looks.every(l => l.outfit !== settings.riderOutfit && l.helmet.style !== settings.helmets.longboard.style));
  const race = new Race(shortTrack(), LONGBOARD), run = finishRun(race);
  const fleet = new GhostFleet();
  t.after(() => disposeObject(fleet.group));
  race.start(); race.phase = 'racing'; race.ghost.setReplays([run]);
  fleet.update(race, 1, race.position);
  const model = fleet.group.children[0];
  assert.ok(model.getObjectByName('left-sleeve'));
  fleet.reset(true);
  race.ghost.setReplays([structuredClone(run)]);
  fleet.update(race, 1.5, race.position);
  assert.equal(fleet.group.children[0], model);
  assert.equal(run.rider, undefined);
  race.ghost.setReplays([{ ...run, rider: { ...longboardAppearance(), outfit: 'leathers' } }]);
  fleet.update(race, 1.5, race.position);
  assert.notEqual(fleet.group.children[0], model);
  assert.equal(fleet.group.children[0].getObjectByName('left-sleeve'), undefined);
});

test('longboard replays retain player equipment and lighting, fade on overlap and show the rank colour', t => {
  const race = new Race(shortTrack(), LONGBOARD), run = finishRun(race);
  const look = { ...longboardAppearance(), outfit: 'varsity' as const, pantsColor: 'purple' as const };
  const player = LongboardRider.player(LONGBOARD, look);
  const view = new GhostVehicle(LONGBOARD, 1, false, look);
  t.after(() => { disposeObject(view.group); disposeObject(player.group); });
  race.start(); race.phase = 'racing'; race.ghost.setReplays([run, { ...run, id: 'second' }]);
  view.update(race, 1.5, race.position);
  assert.equal(view.group.visible, true);
  assert.equal(view.group.position.z, -45);
  const marker = view.group.getObjectByName('ghost-rank') as THREE.Mesh;
  assert.ok(marker.material instanceof THREE.MeshBasicMaterial && marker.material.color.equals(new THREE.Color(GHOST_COLORS[1])));
  for (const name of ['helmet-shell', 'left-slide-glove', 'rider-torso', 'left-thigh']) {
    const mesh = view.group.getObjectByName(name) as THREE.Mesh;
    const original = player.group.getObjectByName(name) as THREE.Mesh;
    assert.ok(mesh.material instanceof THREE.MeshStandardMaterial && mesh.material.vertexColors);
    assert.ok(mesh.geometry.hasAttribute('normal'));
    assert.deepEqual(mesh.geometry.getAttribute('color').array, original.geometry.getAttribute('color').array);
    assert.notEqual(mesh.material, original.material);
    assert.equal(mesh.material.opacity, 1);
  }
  const torso = view.group.getObjectByName('rider-torso') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  view.update(race, 1.5, { x: 1, y: 0, z: -45 });
  assert.ok(torso.material.alphaHash && torso.material.opacity > 0 && torso.material.opacity < 1);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4());
  view.update(race, 1.5, race.position, false, frustum);
  assert.equal(view.group.visible, false);
  const position = race.ghost.sample(1.5, 1)!.position;
  view.update(race, 1.5, position);
  assert.equal(view.group.visible, false);
  race.spectating = true;
  view.update(race, 1.5, position);
  assert.ok(view.group.visible && torso.material.opacity === 1);
  race.spectating = false;
  view.update(race, 5, race.position);
  assert.equal(view.group.visible, false);
});

function localScores(t: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); const scores = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => scores.get(key) ?? null,
    setItem: (key: string, value: string) => scores.set(key, value),
  } });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'localStorage', original); else Reflect.deleteProperty(globalThis, 'localStorage'); });
  return scores;
}
class MemoryGhostStorage implements GhostStorage {
  readonly values = new Map<string, GhostRun[] | GhostRun>();
  async load(key: string) { return structuredClone(this.values.get(key)); }
  async loadAll() { return structuredClone([...this.values.values()].flat()); }
  async save(key: string, run: GhostRun) {
    const value = this.values.get(key);
    const retained = rankGhosts([...(Array.isArray(value) ? value : value ? [value] : []), run]);
    this.values.set(key, structuredClone(retained)); return retained;
  }
}

test('new longboard records keep finish-time clothing after the player changes outfits', async t => {
  localScores(t);
  const storage = new MemoryGhostStorage(), records = new GhostRecords(storage);
  const race = new Race(shortTrack(), LONGBOARD);
  const appearance = longboardAppearance();
  t.after(() => { settings.riderOutfit = appearance.outfit; });
  finishRun(race);
  records.save(race);
  settings.riderOutfit = 'leathers';
  await new Promise(resolve => setImmediate(resolve));
  const [saved] = await new GhostRecords(storage).load(race);
  assert.deepEqual(saved.rider, appearance);
});

test('all finishes compete for the five fastest total times, including penalties and non-PBs', async t => {
  localScores(t); const records = new GhostRecords(new MemoryGhostStorage()); const race = new Race(shortTrack());
  assert.deepEqual(await records.load(race), []);
  finishRun(race, 4); assert.equal(records.save(race), true);
  assert.equal(bestTime(race), 4); assert.equal((await records.load(race))[0].duration, 4);
  finishRun(race, 3, 5); assert.equal(records.save(race), false);
  assert.deepEqual((await records.load(race)).map(run => run.totalTime), [4, 8]);
  finishRun(race, 2); assert.equal(records.save(race), true);
  for (const duration of [7, 6, 5, 9]) { finishRun(race, duration); assert.equal(records.save(race), false); }
  assert.deepEqual((await records.load(race)).map(run => run.totalTime), [2, 4, 5, 6, 7]);
  race.start(); race.elapsed = 1; assert.equal(records.save(race), false);
  assert.deepEqual((await records.load(race)).map(run => run.totalTime), [2, 4, 5, 6, 7], 'aborted attempts preserve history');
  assert.equal(bestTime(race), 2);
});

test('persisted scores stay separate while replays are shared across vehicles and settings', async t => {
  localScores(t); const storage = new MemoryGhostStorage(); const records = new GhostRecords(storage);
  const races = [new Race(shortTrack()), new Race(shortTrack()), new Race(shortTrack()),
    new Race(shortTrack()), new Race(shortTrack(), getVehicle('apex')), new Race(shortTrack(), LONGBOARD),
    new Race(new Track({ ...shortTrack().definition, id: 'valley' }))];
  races[1].difficulty = 'hard'; races[2].autoThrottle = true; races[3].mode = 'downhill';
  for (let i = 0; i < races.length; i++) { finishRun(races[i], i + 2); assert.equal(records.save(races[i]), true); }
  await new Promise(resolve => setImmediate(resolve));
  const reloaded = new GhostRecords(storage);
  for (let i = 0; i < races.length; i++) {
    assert.equal(bestTime(races[i]), i + 2);
    const ghosts = await reloaded.load(races[i]);
    assert.deepEqual(ghosts.map(run => run.totalTime), i === 6 ? [8] : [2, 3, 4, 5, 6]);
  }
  assert.equal(storage.values.size, races.length);
});

test('legacy scores remain unchanged while new trajectories accumulate; invalid and stale runs are ignored', async t => {
  const scores = localScores(t); const storage = new MemoryGhostStorage(); const records = new GhostRecords(storage);
  const race = new Race(shortTrack()); scores.set('dustline-best-v2-club-manual', '4');
  assert.deepEqual(await records.load(race), []);
  finishRun(race, 5); assert.equal(records.save(race), false); assert.equal((await records.load(race))[0].duration, 5);
  const run = finishRun(race, 4); assert.equal(records.save(race), false);
  assert.deepEqual((await records.load(race)).map(run => run.duration), [4, 5]);
  const changed = new Race(new Track({ ...race.track.definition, roadWidth: race.track.roadWidth + 1 }));
  assert.deepEqual(await records.load(changed), []);
  const corrupt: unknown[] = [null, {}, { ...run, version: 99 }, { ...run, totalTime: NaN }, { ...run, id: 7 },
    { ...run, vehicleId: 'apex' }, { ...run, frames: run.frames.slice(0, -1) },
    { ...run, frames: [run.frames[1], run.frames[0], ...run.frames.slice(2)] },
    { ...run, frames: [{ ...run.frames[0], position: { x: NaN, y: 0, z: 0 } }, ...run.frames.slice(1)] }];
  for (const value of corrupt) {
    const invalid = new GhostRecords({ load: async () => value, save: async () => {} });
    assert.deepEqual(await invalid.load(race), []);
  }
  assert.equal(scores.get('dustline-best-v2-club-manual'), '4');
});

test('storage failures keep the session best available and late reads cannot replace a newer ghost', async t => {
  localScores(t); const race = new Race(shortTrack());
  const broken = new GhostRecords({ load: async () => { throw new Error('disabled'); }, save: async () => { throw new Error('quota'); } });
  finishRun(race, 4); broken.save(race);
  assert.equal((await broken.load(race))[0].duration, 4);
  finishRun(race, 5); assert.equal(broken.save(race), false);
  assert.deepEqual((await broken.load(race)).map(run => run.duration), [4, 5]);
  const old = finishRun(race, 4); let resolveRead!: (run: GhostRun) => void;
  const records = new GhostRecords({ load: () => new Promise(resolve => { resolveRead = resolve; }), save: async () => {} });
  const pending = records.load(race);
  finishRun(race, 2); records.save(race); resolveRead(old);
  assert.deepEqual((await pending).map(run => run.duration), [2, 4]);
  assert.equal(bestTime(race), 2); assert.ok(recordKey(race).includes(race.vehicleId));
});

test('matching scores from separate races survive, but saving the same finish cannot duplicate it', async t => {
  localScores(t); const records = new GhostRecords(new MemoryGhostStorage()); const race = new Race(shortTrack());
  const first = finishRun(race, 4); records.save(race); records.save(race);
  assert.equal(race.ghost.finish(race)!.id, first.id);
  assert.equal((await records.load(race)).length, 1);
  const second = finishRun(race, 4); records.save(race);
  assert.notEqual(first.id, second.id);
  const history = await records.load(race);
  assert.equal(history.length, 2); assert.deepEqual(history.map(run => run.totalTime), [4, 4]);
});

test('single-ghost saves migrate into history, including a finish saved before the first read completes', async t => {
  const scores = localScores(t); const storage = new MemoryGhostStorage(); const race = new Race(shortTrack());
  const legacy = finishRun(race, 4); legacy.version = 1; delete legacy.id;
  legacy.frames.forEach(frame => { delete frame.boosting; });
  storage.values.set(recordKey(race), legacy); scores.set(recordKey(race), '4');
  const records = new GhostRecords(storage);
  finishRun(race, 5); assert.equal(records.save(race), false);
  await new Promise(resolve => setImmediate(resolve));
  const reloaded = new GhostRecords(storage);
  const runs = await reloaded.load(race);
  assert.deepEqual(runs.map(run => run.duration), [4, 5]);
  assert.equal(runs[0].version, 1); assert.equal(runs[1].version, 2);
  race.ghost.setReplays(runs);
  assert.equal(race.ghost.sample(1)!.boosting, false, 'legacy boost state is unknown and must not be invented');
  for (const duration of [6, 7, 8, 9, 3]) { finishRun(race, duration); reloaded.save(race); }
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual((await new GhostRecords(storage).load(race)).map(run => run.duration), [3, 4, 5, 6, 7]);
});

test('delayed persistence keeps the completed race category after next-race settings change', async t => {
  localScores(t); const storage = new MemoryGhostStorage(); const records = new GhostRecords(storage); const race = new Race(shortTrack());
  const key = recordKey(race); finishRun(race, 4); records.save(race);
  race.start(); race.difficulty = 'hard'; race.autoThrottle = true; race.mode = 'downhill';
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(storage.values.has(key), true); assert.equal(storage.values.has(recordKey(race)), false);
  assert.deepEqual((await records.load(race)).map(run => run.duration), [4]);
  assert.equal(bestTime(race), null);
});

test('five replays retain independent interpolated poses and finish at their own times', () => {
  const race = new Race(shortTrack()); const runs = [8, 6, 4, 7, 5, 9].map(duration => finishRun(race, duration));
  race.start(); race.ghost.setReplays(runs);
  assert.deepEqual(race.ghost.replays.map(run => run.duration), [4, 5, 6, 7, 8]);
  const poses = race.ghost.replays.map((run, index) => {
    const pose = race.ghost.sample(1, index)!;
    assert.ok(Math.abs(pose.position.z + 120 / run.duration) < 1e-8); return pose;
  });
  assert.equal(new Set(poses).size, MAX_GHOSTS);
  assert.equal(poses[0].position.z, -30, 'sampling later ghosts does not mutate the fastest pose');
  assert.equal(race.ghost.sample(4.1, 0), null); assert.ok(race.ghost.sample(4.1, 1));
  assert.equal(race.ghost.sample(9, 4), null);
  race.start(); assert.deepEqual(race.ghost.replays, []);
  race.ghost.setReplays(runs);
  for (let i = 0; i < MAX_GHOSTS; i++) assert.equal(race.ghost.sample(0, i)!.time, 0);
});

test('a one-tick nitro pulse is recorded even between regular samples and replays only during that interval', () => {
  const race = new Race(shortTrack()); race.start(); race.phase = 'racing'; race.speed = 20; race.nitro = 10;
  for (const car of race.opponents.cars) car.finishTime = 0;
  const step = 1 / 60;
  race.update(step, { ...idleControls(), throttle: true, nitro: true });
  race.update(step, { ...idleControls(), throttle: true });
  for (let i = 0; i < 1200 && race.phase !== 'finished'; i++) race.update(step, { ...idleControls(), throttle: true });
  const run = race.ghost.finish(race)!; assert.ok(run);
  assert.ok(run.frames.some(frame => frame.time === step && frame.boosting));
  race.ghost.setReplays([run]);
  assert.equal(race.ghost.sample(step * 0.9)!.boosting, false);
  assert.equal(race.ghost.sample(step * 1.5)!.boosting, true);
  assert.equal(race.ghost.sample(step * 2)!.boosting, false);
});

function flameMaterials(root: THREE.Object3D) {
  const materials = new Set<THREE.ShaderMaterial>();
  root.traverse(object => { if (object instanceof THREE.Mesh && object.material instanceof THREE.ShaderMaterial) materials.add(object.material); });
  return [...materials];
}

test('five coloured ghosts replay their own jets, freeze on pause and release excess models on a new start', () => {
  const race = new Race(shortTrack()); const runs = [4, 5, 6, 7, 8].map(duration => {
    const run = finishRun(race, duration); run.frames.forEach(frame => { frame.boosting = true; }); return run;
  });
  race.start(); race.ghost.setReplays(runs); const fleet = new GhostFleet();
  try {
    fleet.update(race, 0, race.position);
    assert.equal(fleet.group.children.length, MAX_GHOSTS);
    assert.equal(flameMaterials(fleet.group).length, 0, 'countdown does not allocate idle jets');
    race.phase = 'racing'; race.boosting = false;
    for (let i = 1; i <= 60; i++) fleet.update(race, i / 60, race.position);
    const legend = ghostLegend(race.ghost.replays, 0);
    for (const [index, model] of fleet.group.children.entries()) {
      const jets = model.getObjectByName('nitro-exhaust-flames')!; assert.ok(jets?.visible);
      jets.children.forEach((jet, i) => assert.deepEqual(jet.position.toArray(), CAR_EXHAUST_PORTS[i]));
      const color = new THREE.Color(GHOST_COLORS[index]);
      assert.ok(flameMaterials(model)[0].uniforms.base.value.equals(color));
      model.traverse(object => { if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial) assert.ok(object.material.color.equals(color)); });
      assert.ok(legend.includes(`color:${GHOST_COLORS[index]}`)); assert.ok(legend.includes(`历史第 ${index + 1} 名`));
    }
    const clocks = flameMaterials(fleet.group).map(material => material.uniforms.time.value);
    race.pause(); for (let i = 0; i < 10; i++) fleet.update(race, 1, race.position);
    assert.deepEqual(flameMaterials(fleet.group).map(material => material.uniforms.time.value), clocks);
    assert.ok(fleet.group.children.every(model => model.getObjectByName('nitro-exhaust-flames')!.visible));
    race.resume(); fleet.update(race, 1.1, race.position);
    assert.ok(flameMaterials(fleet.group)[0].uniforms.time.value > clocks[0]);
    fleet.update(race, 1.2, { x: 1000, y: 0, z: 0 });
    assert.ok(fleet.group.children.every(model => !model.visible && !model.getObjectByName('nitro-exhaust-flames')!.visible));
    let released = 0;
    for (const model of fleet.group.children.slice(1)) flameMaterials(model)[0].addEventListener('dispose', () => released++);
    race.start(); race.ghost.setReplays([runs[0]]); fleet.reset(); fleet.update(race, 0, race.position);
    assert.equal(fleet.group.children.length, 1); assert.equal(released, 4);
    assert.equal(fleet.group.children[0].getObjectByName('nitro-exhaust-flames')!.visible, false);
    assert.equal(race.opponents.cars.length, 5); assert.equal(race.standings.length, 6);
  } finally { disposeObject(fleet.group); }
});

test('motorcycle jets attach to the leaning silencer and never use the current player boost state', () => {
  const race = new Race(shortTrack(), getVehicle('trail')); const run = finishRun(race, 4);
  run.frames[1].boosting = true; run.frames[1].steering = 0.6;
  race.start(); race.phase = 'racing'; race.boosting = true; race.ghost.setReplays([run]);
  const view = new GhostVehicle(race.vehicle);
  try {
    view.update(race, 0.5, race.position);
    assert.equal(view.group.getObjectByName('nitro-exhaust-flames'), undefined);
    race.boosting = false; view.update(race, 1.2, race.position);
    const jets = view.group.getObjectByName('nitro-exhaust-flames')!; assert.ok(jets.visible);
    assert.notEqual(jets.parent, view.group); assert.notEqual(jets.parent!.rotation.z, 0);
    assert.deepEqual(jets.children[0].position.toArray(), motorcycleExhaustPort(race.vehicle));
    run.frames[2].airborne = true; view.update(race, 2, race.position); assert.equal(jets.visible, false);
    run.frames[2].airborne = false;
    for (let i = 0; i < 60; i++) view.update(race, 2 + i / 60, race.position);
    assert.equal(jets.visible, false);
    view.update(race, 4.01, race.position); assert.equal(view.group.visible, false);
  } finally { disposeObject(view.group); }
});

test('spectator start loads track-wide top five across vehicles and driving settings', async () => {
  const runs = [12, 9, 15, 10, 14, 11].map((duration, i) => {
    const recorded = new Race(shortTrack(), getVehicle(i % 2 ? 'vortex' : 'swift'));
    recorded.difficulty = i % 2 ? 'hard' : 'easy'; recorded.autoThrottle = true;
    return { key: recordKey(recorded), run: finishRun(recorded, duration) };
  });
  const data = new Map<string, GhostRun[]>();
  runs.forEach(({key, run}) => data.set(key, [...(data.get(key) ?? []), run]));
  const records = new GhostRecords({
    async load(key) { return data.get(key); },
    async save() { throw new Error('read-only fixture'); },
    ...{ async loadAll() { return [...data.values()]; } },
  });
  const watching = new Race(shortTrack(), getVehicle('falcon')); watching.spectating = true;
  const history = await records.load(watching);
  assert.deepEqual(history.map(run => run.totalTime), [9, 10, 11, 12, 14]);
  watching.spectating = false;
  assert.deepEqual(await records.load(watching), history, 'switching to driving preserves history from other vehicles');
});

test('driving fleet uses original vehicle models and replaces them when the top five changes', t => {
  const race = new Race(shortTrack());
  const swift = finishRun(new Race(shortTrack(), getVehicle('swift')), 9);
  const vortex = finishRun(new Race(shortTrack(), getVehicle('vortex')), 10);
  race.start(); race.phase = 'racing'; race.ghost.setReplays([swift, vortex]);
  const fleet = new GhostFleet(); t.after(() => disposeObject(fleet.group));
  fleet.update(race, 1, race.position);
  assert.equal(fleet.group.children.length, 2);
  assert.deepEqual(fleet.group.getObjectByName('history-ghost-1')!.scale.toArray(), getVehicle('swift').scale);
  assert.deepEqual(fleet.group.getObjectByName('history-ghost-2')!.scale.toArray(), getVehicle('vortex').scale);
  const old = fleet.group.getObjectByName('history-ghost-1');
  race.ghost.setReplays([vortex]); fleet.update(race, 1, race.position);
  assert.equal(fleet.group.children.length, 1);
  assert.notEqual(fleet.group.children[0], old);
  assert.deepEqual(fleet.group.children[0].scale.toArray(), getVehicle('vortex').scale);
  assert.equal(fleet.group.children[0].visible, true);
});

for (const ids of [
  ['manta', 'kestrel', 'specter', 'lancer', 'tomcat'],
  ['j20', 'su35', 'rafale', 'f35a', 'skyboard'],
  ['carpet', 'cloud', 'sword'],
]) test(`aircraft records reload their chosen models and stay out of ground replays (${ids.join(', ')})`, async t => {
  localScores(t);
  const stage = getStage('cloud-gates');
  const track = new Track({ ...stage, points: [{ x: 0, y: 40, z: 0 }, { x: 0, y: 40, z: -120 }] });
  const storage = new MemoryGhostStorage(); const records = new GhostRecords(storage);
  for (const [i, id] of ids.entries()) {
    const race = new Race(track, getAircraft(id));
    finishRun(race, 4 + i); assert.equal(records.save(race), true);
    assert.equal(bestTime(race), 4 + i);
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(storage.values.size, ids.length);
  const watching = new Race(track); watching.spectating = true;
  const runs = await new GhostRecords(storage).load(watching);
  assert.deepEqual(runs.map(run => run.vehicleId), ids);
  watching.start(); watching.phase = 'racing'; watching.ghost.setReplays(runs);
  const fleet = new GhostFleet(); t.after(() => disposeObject(fleet.group));
  fleet.update(watching, 1, watching.position);
  assert.deepEqual(fleet.group.children.map(model => model.getObjectByName('fighter-airframe')!.userData.airframeId), ids);
  assert.ok(fleet.group.children.every(model => model.visible));

  const groundRun = finishRun(new Race(shortTrack()));
  const rejected = ids.map(id => ({ ...groundRun, id, vehicleId: id }));
  const groundRecords = new GhostRecords({ async load() { return []; }, async save() { return []; }, async loadAll() { return rejected; } });
  assert.deepEqual(await groundRecords.load(new Race(shortTrack())), []);
  storage.values.set('unknown-flight-aircraft', { ...runs[0], id: 'unknown', vehicleId: 'missing' });
  assert.deepEqual((await new GhostRecords(storage).load(watching)).map(run => run.vehicleId), ids);
});

test('indexed history skips unrelated frame data and checks legacy keys and exact layouts', async () => {
  const race = new Race(shortTrack());
  const run = finishRun(race, 5), legacy = finishRun(new Race(shortTrack()), 7);
  const current = recordKey(race);
  const unrelated = recordKey({ ...race, stageId: 'alpine', vehicleId: race.vehicleId });
  const rows = new Map<string, unknown>([
    [unrelated, [run]], [current, [run, { ...run, track: run.track + '-old', id: 'stale' }]], ['legacy', legacy],
  ]);
  const reads: string[] = [];
  const keys = rows.keys();
  const store = {
    openKeyCursor() {
      const request = { result: null as null | { primaryKey: string; continue(): void }, onsuccess() {} };
      function next() {
        const { value, done } = keys.next();
        request.result = done ? null : { primaryKey: value, continue() { queueMicrotask(next); } };
        request.onsuccess();
        if (done) transaction.oncomplete();
      }
      queueMicrotask(next);
      return request;
    },
    get(key: string) {
      reads.push(key);
      const request = { result: rows.get(key), onsuccess() {} };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  };
  const transaction = { objectStore: () => store, oncomplete() {} };
  const storage = new IndexedGhostStorage();
  Object.assign(storage, { database: Promise.resolve({ transaction: () => transaction }) });
  assert.deepEqual(await new GhostRecords(storage).load(race), [run, legacy]);
  assert.deepEqual(reads, [current, 'legacy']);
});

test('spectator loading rejects stale layouts and reports unavailable storage instead of an empty history', async () => {
  const watching = new Race(shortTrack()); watching.spectating = true;
  const good = finishRun(new Race(shortTrack()), 15);
  const stale = { ...good, id: 'stale', track: good.track + '-old', totalTime: 5 };
  const unknown = { ...good, id: 'unknown', vehicleId: 'missing' };
  const data = { async load() { return []; }, async save() { return []; }, async loadAll() { return [good, stale, unknown]; } };
  assert.deepEqual(await new GhostRecords(data).load(watching), [good]);
  data.loadAll = async () => { throw new Error('unavailable'); };
  await assert.rejects(new GhostRecords(data).load(watching), /storage unavailable/);
});


test('switching vehicles retains session history when persistent storage is unavailable', async t => {
  localScores(t);
  const records = new GhostRecords({
    async load() { throw new Error('disabled'); },
    async loadAll() { throw new Error('disabled'); },
    async save() { throw new Error('disabled'); },
  });
  const first = new Race(shortTrack(), getVehicle('swift'));
  finishRun(first, 4); records.save(first);
  const next = new Race(shortTrack(), getVehicle('vortex'));
  assert.deepEqual((await records.load(next)).map(run => run.vehicleId), ['swift']);
  finishRun(next, 6); assert.equal(records.save(next), true);
  assert.equal(bestTime(first), 4); assert.equal(bestTime(next), 6);
  assert.deepEqual((await records.load(next)).map(run => run.vehicleId), ['swift', 'vortex']);
});

test('legacy replays with equal times from different vehicles are both retained', async () => {
  const storage = new MemoryGhostStorage();
  for (const vehicleId of ['swift', 'vortex']) {
    const race = new Race(shortTrack(), getVehicle(vehicleId));
    const run = finishRun(race, 4); run.version = 1; delete run.id;
    storage.values.set(recordKey(race), run);
  }
  const runs = await new GhostRecords(storage).load(new Race(shortTrack()));
  assert.deepEqual(runs.map(run => run.vehicleId).sort(), ['swift', 'vortex']);
});
