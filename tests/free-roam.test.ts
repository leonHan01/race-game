import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { parseEvent } from '../src/content/events.ts';
import { settings } from '../src/settings.ts';
import { updateFlightHUD } from '../src/ui/flight-ui.ts';
import { eventSelection } from '../src/content/modes.ts';
import { freeStage } from '../src/content/free-roam.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { terrainHeight, terrainSurface, marshSurface } from '../src/simulation/free-roam.ts';
import { marshHeight } from '../src/simulation/mud-flats.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';
import { freeHeading } from '../src/ui/free-ui.ts';
import { saveEventRecord } from '../src/event-records.ts';

function explore(flying: boolean, vehicle: string) {
  const choice = eventSelection('free', flying ? 'flight' : 'classic', flying ? 'cloud-gates' : 'hangar', vehicle);
  return new Race(new Track(choice.stage), choice.vehicle, 'free');
}

for (const vehicle of ['falcon', 'trail', 'ember', 'iron', 'north', 'lancer']) {
  const flying = vehicle === 'lancer';
  test(`${vehicle} explores beyond the course in any direction without deadlines, gates or opponents`, () => {
    const race = explore(flying, vehicle);
    assert.equal(race.vehicleId, vehicle);
    assert.equal(race.isFlying, flying);
    assert.equal(race.opponents.cars.length, 0);
    assert.equal(race.checkpointCount, 0);
    assert.equal(race.track.venueBounds, null);
    const initial = { ...race.position };
    race.start();
    assert.equal(race.phase, 'racing');
    race.heading = race.travelHeading = -Math.PI / 2;
    const drive = { ...idleControls(), throttle: true, lift: -1 };
    for (let n = 0; n < 60 * 180; n++) {
      race.update(1 / 60, drive);
      if (flying) assert.ok(race.airHeight >= 18 - 1e-6);
    }
    assert.ok(race.position.x > 8200);
    assert.equal(race.phase, 'racing');
    assert.equal(race.splits.length, 0);
    assert.equal(race.wrongWay || race.missedCheckpoint || race.crashed, false);
    assert.equal(race.integrity, 100);
    assert.equal(race.progress, 0);
    assert.equal(race.penalty, 0);
    assert.equal(race.challenge.remaining, Infinity);
    assert.equal(race.ghost.finish(race), null);
    assert.equal(saveEventRecord(race), false);
    const after = { ...race.position }, distance = race.distance;
    race.pause(); race.update(5, drive);
    assert.deepEqual(race.position, after);
    race.resume(); race.recover();
    assert.deepEqual(race.position, initial);
    assert.equal(race.distance, distance);
    assert.equal(race.penalty, 0);
    race.start(); assert.equal(race.distance, 0);
  });
}

test('free camera heading follows turns and preserves ground reverse, drift and flight rolls', () => {
  const race = explore(false, 'falcon'); race.start();
  const timeline = new RaceTimeline(race);
  for (let i = 0; i < 90; i++) timeline.advance(0.1, { ...idleControls(), throttle: true, steering: 0.55 });
  assert.ok(Math.abs(timeline.pose.roadHeading - race.heading) < 0.15);
  assert.ok(Math.abs(race.position.x) > 50);
  for (let i = 0; i < 6; i++) timeline.advance(0.1, { ...idleControls(), drift: true, steering: 1 });
  assert.ok(race.nitro > 0);
  for (let i = 0; i < 30; i++) timeline.advance(0.1, { ...idleControls(), brake: true });
  assert.ok(race.speed < 0);
  const jet = explore(true, 'lancer'); jet.start();
  assert.equal(jet.rollFlight(), true);
  for (let i = 0; i < 60; i++) jet.update(1 / 60, { ...idleControls(), lift: 1 });
  assert.ok(jet.position.y > 130);
  assert.equal(Math.abs(jet.flightRoll), Math.PI * 2);
});

test('free menus explain recovery without competition rules and display the compass', () => {
  for (const flying of [false, true]) {
    const race = explore(flying, flying ? 'tomcat' : 'apex');
    const name = flying ? '自由飞行' : '自由驰骋';
    assert.ok(competitionDialog('events', race, String)!.includes(name));
    for (const page of ['controls', 'pause', 'stage']) {
      const html = competitionDialog(page, race, String)!;
      assert.doesNotMatch(html, /罚时|个人最佳|名次|倒计时|NaN|undefined/);
    }
    assert.match(competitionDialog('controls', race, String)!, /保留里程/);
    assert.match(competitionDialog('pause', race, String)!, /data-action="home"/);
  }
  assert.equal(freeHeading(0), '北 · 000°');
  assert.equal(freeHeading(-Math.PI / 2), '东 · 090°');
  assert.equal(freeHeading(Math.PI), '南 · 180°');
});

test('height cache keeps colliding cells and terrain types independent at large coordinates', () => {
  const slope = new THREE.Vector2();
  for (const i of [0, -8, 8, 2 ** 32, 0]) {
    for (const step of [8, 24, 3]) {
      const x = i * step, z = -i * step;
      const height = (x: number, z: number) => step === 3 ? marshHeight(x, z) : terrainHeight(x, z, step === 24);
      const a = height(x + step, z), b = height(x, z + step);
      for (const t of [.25, .75]) {
        const c = t < .5 ? height(x, z) : height(x + step, z + step);
        const expected = a * .25 + b * .25 + c * .5;
        const px = x + t * step, pz = z + t * step;
        const value = step === 3 ? marshSurface(px, pz, slope) : terrainSurface(px, pz, step === 24, false, slope);
        const submerged = step === 24 && expected < 0;
        assert.equal(value, submerged ? 0 : expected);
        assert.equal(slope.x, submerged ? 0 : 0 + (t < .5 ? a - c : c - b) / step);
        assert.equal(slope.y, submerged ? 0 : 0 + (t < .5 ? b - c : c - a) / step);
      }
    }
  }
});

test('terrain buffers are bounded, deterministic and match physics across tile seams', () => {
  for (const flying of [false, true]) {
    const stage = freeStage(flying), track = new Track(stage);
    const root = new THREE.Group(), world = buildFreeWorld(root, stage);
    try {
      world.update(0, 0, false);
      const tiles = root.children.filter(o => o.name === 'free-terrain') as THREE.Mesh<THREE.PlaneGeometry>[];
      const buffers = tiles.map(t => t.geometry.getAttribute('position'));
      const first = buffers[0].array.slice();
      const size = tiles[0].geometry.parameters.width;
      assert.equal(tiles.length, 25);
      for (const [x, z] of [[size, 0], [-0.1, -size], [10000000, -5000000], [0, 0]]) {
        world.update(x, z, x < 0);
        root.updateMatrixWorld();
        assert.equal(root.children.filter(o => o.name === 'free-terrain').length, 25);
        const origins = new Set(tiles.map(t => [t.position.x, t.position.z].join(',')));
        assert.equal(origins.size, 25);
        tiles.forEach((tile, i) => assert.equal(tile.geometry.getAttribute('position'), buffers[i]));
        const seam = Math.floor(x / size) * size;
        for (const px of [seam - 0.01, seam + 0.01, x + 13.41]) {
          const ray = new THREE.Raycaster(new THREE.Vector3(px, 1000, z + 4.3), new THREE.Vector3(0, -1, 0));
          const point = ray.intersectObjects(tiles)[0].point;
          assert.ok(Math.abs((flying ? Math.max(0, point.y) : point.y) - track.surfaceHeight(px, z + 4.3)) < 0.00005);
        }
      }
      assert.deepEqual(buffers[0].array, first);
    } finally { disposeObject(root); }
  }
});

test('free mode switches between air and ground while keeping both race routes, and never loads ghosts', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track();
  const context = vm.createContext({
    Track, Race, RaceTimeline, eventSelection, getVehicle, AIRCRAFT, parseEvent, race: new Race(track), track,
    settings: { ...settings, stageId: 'depot', flightStageId: 'canyon-wings' },
    ui: { closeDialog() {}, setSelection() {}, toast() {} },
    view: { contextAvailable: true, setStage() {}, setVehicle() {}, reset() {} },
    saveSettings() {}, audio: { reset() {}, unlock() {} }, input: { clear() {} },
    performance: { now: () => 1000 }, generation: 0, lastFrame: 0, dirty: false, wasPausedForDialog: false,
    recording: { stop() {} },
    ghostRecords: { load() { assert.fail('free exploration should skip ghost loading'); } },
  });
  vm.runInContext(ts.transpile(source.slice(source.indexOf('function start('), source.indexOf('input.onCommand =')), { target: ts.ScriptTarget.ES2022 }), context);
  const { onAction, onSelect } = context.ui;
  onAction('event-free'); onSelect('vehicle', 'apex');
  assert.equal(context.race.stageId, 'open-range');
  onAction('mode-flight'); onSelect('vehicle', 'tomcat');
  assert.equal(context.race.stageId, 'open-sky');
  onAction('spectate'); assert.equal(context.race.phase, 'menu');
  onAction('start'); assert.equal(context.race.phase, 'racing');
  onAction('home'); onAction('event-race');
  assert.equal(context.race.stageId, 'canyon-wings'); assert.equal(context.race.vehicleId, 'tomcat');
  onAction('mode-classic');
  assert.equal(context.race.stageId, 'depot'); assert.equal(context.race.vehicleId, 'apex');
  onAction('mode-mountain'); onSelect('vehicle', 'bison');
  assert.equal(context.race.stageId, 'granite-pass');
  assert.equal(context.settings.mountainVehicleId, 'bison');
  assert.equal(context.settings.vehicleId, 'apex');
  onAction('event-race');
  assert.equal(context.race.stageId, 'depot'); assert.equal(context.race.vehicleId, 'apex');
  onAction('mode-mountain');
  assert.equal(context.race.vehicleId, 'bison');
  onAction('event-free'); onAction('mode-downhill');
  assert.equal(context.race.isLongboard, true); assert.equal(context.race.eventId, 'race');
});

test('free flight updates instruments and touch controls without looking up a target gate', () => {
  const previous = globalThis.document;
  const controls = [{ disabled: true }, { disabled: true }];
  const instrument = { textContent: '' };
  globalThis.document = {
    querySelector(selector: string) { return selector === '#drive-state' ? instrument : null; },
    querySelectorAll() { return controls; },
  } as unknown as Document;
  try {
    const race = explore(true, 'tomcat');
    race.start(); updateFlightHUD(race);
    assert.match(instrument.textContent, /离地 130 m/);
    assert.ok(controls.every(button => !button.disabled));
    race.pause(); updateFlightHUD(race);
    assert.ok(controls.every(button => button.disabled));
  } finally {
    if (previous) globalThis.document = previous;
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('the first open-range crest launches cars and bikes from a standing start and lands without bouncing', () => {
  for (const vehicle of ['falcon', 'summit', 'apex', 'trail']) {
    const race = explore(false, vehicle);
    race.start();
    const drive = { ...idleControls(), throttle: true };
    let takeoff = 0, peak = 0;
    for (let tick = 0; tick < 900 && race.distance < 360; tick++) {
      const wasAirborne = race.airborne;
      race.update(1 / 60, drive);
      const floor = race.track.surfaceHeight(race.position.x, race.position.z);
      assert.ok(Math.abs(race.position.y - floor - race.airHeight) < 1e-7);
      if (!wasAirborne && race.airborne) {
        takeoff = race.distance;
        assert.ok(race.vertical.velocity > 0);
      }
      peak = Math.max(peak, race.airHeight);
    }
    assert.ok(takeoff > 120 && takeoff < 170, vehicle);
    assert.ok(peak > 5 && race.vertical.lastAirTime > 1.5, vehicle);
    assert.equal(race.vertical.jumpCount, 1);
    assert.equal(race.airborne, false);
    assert.equal(race.phase, 'racing');
    assert.equal(race.penalty, 0);
  }
});

test('open-range takeoff depends on approach speed and works across the terrain in multiple directions', () => {
  for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 4]) {
    for (const speed of [10, 45]) {
      const race = explore(false, 'falcon');
      race.start();
      race.heading = race.travelHeading = heading;
      const idle = idleControls();
      let peak = 0;
      for (let tick = 0; tick < 2400 && race.distance < 360; tick++) {
        if (!race.airborne) race.speed = speed + 5 / 60; // offset coasting drag
        race.update(1 / 60, idle);
        peak = Math.max(peak, race.airHeight);
      }
      if (speed === 10) assert.equal(race.vertical.jumpCount, 0);
      else assert.ok(peak > 1, String(heading));
    }
  }
});

test('free jumps preserve momentum, pause midair and reset cleanly on recovery', () => {
  const race = explore(false, 'falcon');
  race.start();
  for (let i = 0; i < 600 && race.airHeight < 2; i++) race.update(1 / 60, { ...idleControls(), throttle: true });
  assert.ok(race.airborne);
  const { heading, speed, position } = race;
  const y = position.y;
  race.pause(); race.update(1, idleControls());
  assert.equal(race.position.y, y);
  race.resume();
  race.nitro = 100;
  race.update(1 / 60, { ...idleControls(), steering: 1, drift: true, nitro: true });
  assert.equal(race.heading, heading);
  assert.ok(race.speed < speed && race.speed > speed * 0.99);
  assert.equal(race.nitro, 100);
  assert.equal(race.drifting, false);
  race.recover();
  assert.equal(race.airborne, false);
  assert.equal(race.airHeight, 0);
  assert.equal(race.vertical.velocity, 0);
  assert.equal(race.position.y, race.track.surfaceHeight(0, 0));
});
