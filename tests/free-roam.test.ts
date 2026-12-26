import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { getVehicle, LONGBOARDS, MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES } from '../src/content/vehicles.ts';
import { parseEvent } from '../src/content/events.ts';
import { settings } from '../src/settings.ts';
import { updateFlightHUD } from '../src/ui/flight-ui.ts';
import { eventSelection } from '../src/content/modes.ts';
import { FREE_MAPS, getFreeMap } from '../src/content/free-maps.ts';
import { STAGES, DOWNHILL_STAGES, MTB_STAGES, getStage } from '../src/content/stages.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { FREE_STAGES, freeStage } from '../src/content/free-roam.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { courseEdge } from '../src/render/course-edge.ts';
import { buildIndoorVenue } from '../src/render/venue.ts';
import { buildTrackBarriers } from '../src/render/track-barriers.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { terrainHeight, terrainSurface, marshSurface } from '../src/simulation/free-roam.ts';
import { marshHeight } from '../src/simulation/mud-flats.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';
import { bindFreeGarage, bindFreeMaps, freeHeading } from '../src/ui/free-ui.ts';
import { saveEventRecord } from '../src/event-records.ts';

function explore(flying: boolean, vehicle: string) {
  const choice = eventSelection('free', flying ? 'flight' : 'classic', flying ? 'open-sky' : 'open-range', vehicle);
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

test('free riders can cross both sides of the road without rail contact or race penalties', () => {
  for (const mode of ['mtb', 'downhill'] as const) for (const direction of [-1, 1]) {
    const choice = eventSelection('free', mode, undefined, undefined);
    const race = new Race(new Track(choice.stage), choice.vehicle, 'free');
    assert.equal(race.mode, mode);
    assert.equal(race.stageId, 'open-range');
    assert.equal(race.downhillTraffic, undefined);
    const guide = competitionDialog('controls', race, String)!;
    assert.match(guide, mode === 'mtb' ? /站姿蹬车/ : /蹬地起步/);
    assert.doesNotMatch(guide, /罚时|名次|倒计时|undefined/);
    race.start();
    race.heading = race.travelHeading = -direction * Math.PI / 2;
    const drive = { ...idleControls(), throttle: true, nitro: true };
    for (let i = 0; i < 480; i++) {
      race.update(1 / 60, drive);
      assert.equal(race.scrapes.size, 0);
    }
    assert.ok(race.position.x * direction > 100);
    assert.equal(race.integrity, 100);
    assert.equal(race.phase, 'racing');
    const distance = race.distance;
    race.recover();
    assert.equal(race.position.x, 0);
    assert.equal(race.distance, distance);
    assert.equal(race.penalty, 0);
  }
});

function selectionContext() {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track();
  const context = vm.createContext({
    Track, Race, RaceTimeline, eventSelection, getVehicle, AIRCRAFT, parseEvent, race: new Race(track), track,
    settings: { ...settings, stageId: 'dome', flightStageId: 'canyon-wings' },
    ui: {
      dialog: { open: false, dataset: { page: '' } },
      openDialog(page: string) { this.dialog.open = true; this.dialog.dataset.page = page; },
      closeDialog() { this.dialog.open = false; }, setSelection() {}, toast() {},
    },
    view: { contextAvailable: true, setStage() {}, setVehicle() {}, reset() {} },
    saveSettings() {}, audio: { reset() {}, unlock() {}, silence() {} }, input: { clear() {} },
    performance: { now: () => 1000 }, generation: 0, lastFrame: 0, dirty: false, wasPausedForDialog: false,
    recording: { paused: false, setPaused(value: boolean) { this.paused = value; }, stop() {} },
    ghostRecords: { load() { assert.fail('free exploration should skip ghost loading'); } },
  });
  vm.runInContext(ts.transpile(source.slice(source.indexOf('function closeDialog('), source.indexOf('input.onResetView =')), { target: ts.ScriptTarget.ES2022 }), context);
  return context;
}

test('free ground courses roll and return on both sides while flight routes stay open', () => {
  const courses = [...STAGES, ...MTB_STAGES, ...DOWNHILL_STAGES, ...FLIGHT_STAGES];
  assert.equal(new Set(FREE_MAPS.map(map => map.id)).size, courses.length + FREE_STAGES.length);
  const vehicle = getVehicle('falcon');
  for (const original of courses) {
    const stage = getFreeMap(original.id);
    assert.equal(stage.id, original.id);
    assert.equal(stage.freeCourse, true);
    assert.equal(stage.points, original.points);
    assert.equal(getStage(stage.id), original);
    assert.ok(!original.freeRoam);
    const track = new Track(stage);
    const guards = new THREE.Group();
    buildTrackBarriers(guards, track);
    assert.equal(guards.children.length, 0);
    const race = new Race(track, vehicle, 'free');
    assert.equal(race.vehicle, vehicle);
    assert.equal(race.opponents.cars.length, 0);
    assert.equal(race.checkpointCount, 0);
    assert.equal(race.downhillTraffic, undefined);
    for (const side of [-1, 1]) {
      race.start();
      const start = { ...race.position };
      race.placeOnTrack(60, 0, track.headingAt(60) + side * Math.PI / 2);
      race.speed = 22;
      const drive = { ...idleControls(), throttle: true };
      for (let i = 0; i < 120 && !race.feedback.overturned; i++) race.update(1 / 60, drive);
      assert.equal(race.feedback.overturned, !stage.flight, stage.id);
      if (!stage.flight) {
        const exit = track.project(race.position.x, race.position.z);
        assert.ok(Math.abs(exit.lane) > track.boundaryEdge, stage.id);
        for (let i = 0; i < 240 && race.feedback.overturned; i++) race.update(1 / 60, idleControls());
        assert.ok(race.feedback.respawnHidden && !race.feedback.overturned, stage.id);
        const road = track.project(race.position.x, race.position.z);
        assert.ok(Math.abs(road.lane) < .001 && Math.abs(road.distance - exit.distance) < .01, stage.id);
        assert.ok(Math.cos(race.heading - track.headingAt(exit.distance)) > .999999, stage.id);
      }
      assert.ok(Number.isFinite(race.position.y));
      assert.equal(race.integrity, 100);
      assert.equal(race.phase, 'racing');
      assert.equal(race.scrapes.size, 0);
      assert.equal(race.railImpact, 0);
      assert.equal(race.penalty, 0);
      race.recover();
      assert.deepEqual(race.position, start);
    }
    if (track.venueBounds) {
      const outside = { x: track.venueBounds.maxX + 100, z: track.venueBounds.minZ - 100, y: 0 };
      assert.equal(track.confine(outside, 1), false);
      assert.equal(track.surfaceHeight(outside.x, outside.z), track.venueBounds.floor);
    }
    const flight = new Race(track, AIRCRAFT[0], 'free');
    assert.ok(flight.isFlying && flight.airHeight >= 129.99);
    assert.equal(flight.flightCeiling, 900);
    flight.start();
    flight.placeOnTrack(60, track.boundaryEdge + 100);
    flight.update(1 / 60, { ...idleControls(), throttle: true });
    assert.ok(flight.airHeight >= 18 && !flight.crashed && !flight.feedback.overturned);
  }
});

test('airborne exits roll every ground vehicle and preserve the trip on recovery', () => {
  const track = new Track(getFreeMap('monza'));
  for (const vehicle of [getVehicle('falcon'), VEHICLES.find(v => v.mode === 'motorcycle')!,
    OFFROAD_VEHICLES[0], MOUNTAIN_BIKES[0], LONGBOARDS[0]]) {
    const race = new Race(track, vehicle, 'free');
    race.start();
    race.placeOnTrack(100, track.boundaryEdge - .2, track.headingAt(100) - Math.PI / 2);
    race.distance = 5100;
    race.speed = 32;
    race.nitro = 100;
    race.vertical.launch(9);
    race.update(1 / 60, idleControls());
    assert.ok(race.feedback.overturned, vehicle.id);
    const drive = { ...idleControls(), throttle: true, steering: 1, nitro: true };
    race.update(1 / 60, drive);
    assert.ok(race.crashRoll && !race.boosting && !race.steerVisual);
    assert.ok(!race.jumpBike() && !race.switchLongboardStance());
    race.pause();
    const roll = race.crashRoll;
    race.update(1, drive);
    assert.equal(race.crashRoll, roll);
    race.resume();
    for (let i = 0; i < 180 && race.feedback.overturned; i++) race.update(1 / 60, idleControls());
    assert.ok(race.feedback.respawnHidden && !race.airborne && !race.crashRoll, vehicle.id);
    assert.ok(Math.abs(track.project(race.position.x, race.position.z).lane) < .001);
    assert.ok(race.distance > 5100 && race.distance < 5150);
    assert.equal(race.nitro, 100);
    assert.equal(race.penalty, 0);
  }
});

test('an on-course jump stays playable and a fast diagonal exit returns to the departure point', () => {
  const track = new Track(getFreeMap('meadow'));
  const race = new Race(track, getVehicle('falcon'), 'free');
  race.start();
  race.placeOnTrack(100, 0, track.headingAt(100) - Math.PI / 4);
  race.speed = 80;
  race.vertical.launch(8);
  const timeline = new RaceTimeline(race);
  timeline.advance(.1, idleControls());
  assert.ok(race.airborne && !race.feedback.overturned);
  for (let i = 0; i < 30 && !race.feedback.overturned; i++) timeline.advance(1 / 60, idleControls());
  assert.ok(race.airborne && race.feedback.overturned);
  const exit = track.project(race.position.x, race.position.z);
  for (let i = 0; i < 240 && race.feedback.overturned; i++) timeline.advance(1 / 60, idleControls());
  const pose = timeline.pose;
  assert.ok(race.feedback.respawnHidden && !pose.crashRoll && !pose.airborne);
  const returned = track.project(pose.position.x, pose.position.z);
  assert.ok(Math.abs(returned.lane) < .001 && Math.abs(returned.distance - exit.distance) < .01);
});

test('free courses allow the shoulder, paved runouts and the Kirisame practice pad entrance', () => {
  const track = new Track(getFreeMap('meadow'));
  const race = new Race(track, getVehicle('falcon'), 'free');
  race.start();
  for (const d of [-129, 60, track.length + 99]) {
    race.placeOnTrack(d, track.boundaryEdge - .1);
    race.update(1 / 60, idleControls());
    assert.ok(!race.feedback.overturned);
  }
  for (const d of [-131, track.length + 101]) {
    race.placeOnTrack(d);
    race.update(1 / 60, idleControls());
    assert.ok(race.feedback.overturned);
    for (let i = 0; i < 60 && race.feedback.overturned; i++) race.update(1 / 60, idleControls());
    assert.ok(race.feedback.respawnHidden);
    assert.ok(Math.abs(track.project(race.position.x, race.position.z).distance - (d < 0 ? 0 : track.length)) < .01);
  }
  const pad = new Race(new Track(getFreeMap('kirisame')), getVehicle('falcon'), 'free');
  pad.start();
  pad.heading = pad.travelHeading = Math.PI / 2;
  pad.speed = 20;
  for (let i = 0; i < 180; i++) pad.update(1 / 60, { ...idleControls(), throttle: true });
  assert.ok(pad.position.x < -50 && !pad.feedback.overturned);
});

test('free map search combines categories with names and numbers without changing the selected map', () => {
  function field() {
    return { value: '', update() {}, addEventListener(_: string, fn: () => void) { this.update = fn; } };
  }
  function visibility() {
    return { hidden: false, toggle(_: string, hide: boolean) { this.hidden = hide; } };
  }
  const group = field(), search = field(), empty = { classList: visibility() };
  const cards = [
    { dataset: { group: '公路', stage: 'pine' }, textContent: '02 / Pine', classList: visibility() },
    { dataset: { group: '山地车', stage: 'fir-trail' }, textContent: 'MTB01 / 杉岭林道', classList: visibility() },
  ];
  const grid = { scrollTop: 10, querySelectorAll: () => cards };
  const nodes: Record<string, unknown> = { '[data-map-group]': group, '[data-map-search]': search, '.free-map-grid': grid, '[data-map-empty]': empty };
  bindFreeMaps({ querySelector: (s: string) => nodes[s] } as unknown as HTMLDialogElement);
  search.value = ' mtb01 '; search.update();
  assert.deepEqual(cards.map(c => c.classList.hidden), [true, false]);
  assert.equal(grid.scrollTop, 0);
  group.value = '公路'; group.update();
  assert.equal(empty.classList.hidden, false);
  search.value = 'PINE'; search.update();
  assert.deepEqual(cards.map(c => c.classList.hidden), [false, true]);
  assert.equal(empty.classList.hidden, true);
});

test('free halls retain the route and roof but remove the course barriers and wall panels', () => {
  for (const stage of STAGES.filter(map => map.venue)) {
    const track = new Track(getFreeMap(stage.id));
    const root = buildIndoorVenue(new THREE.Group(), track);
    try {
      assert.ok(root.getObjectByName('indoor-road') && root.getObjectByName('venue-roof'));
      root.traverse(object => assert.doesNotMatch(object.name, /course-barriers|wall-|venue-windows|closed-shutters|shutter-ribs/));
    } finally { disposeObject(root); }
  }
});

test('the free terrain perimeter continues each slope through distant sides and corners', () => {
  const root = new THREE.Group();
  const terrain = new THREE.BufferGeometry();
  terrain.setAttribute('position', new THREE.Float32BufferAttribute([-1, 1, 1, 1, 3, 1, -1, 5, -1, 1, 7, -1], 3));
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const extend = courseEdge(root, terrain, 1, 1);
  try {
    extend(-42000, 50000);
    const ray = new THREE.Raycaster();
    for (const [x, z, y] of [[0, 50000, 2], [0, -50000, 6], [-42000, 0, 3], [100, 0, 5], [-42000, 50000, 1], [99, -99, 7]]) {
      ray.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
      assert.ok(Math.abs(ray.intersectObject(root)[0].point.y - y) < 1e-6);
    }
  } finally { disposeObject(root); terrain.dispose(); }
});

test('switching between free exploration and racing on the same route restores course rules', () => {
  const context = selectionContext();
  const { onAction, onSelect } = context.ui;
  onAction('event-free', 'classic');
  onSelect('stage', 'dome');
  const free = context.race.track;
  assert.equal(free.definition.freeCourse, true);
  onAction('event-race', 'classic');
  assert.notEqual(context.race.track, free);
  assert.equal(context.race.track.definition, getStage('dome'));
  assert.ok(context.race.opponents.cars.length > 0);
  onAction('event-free', 'downhill');
  assert.equal(context.race.track.definition, getFreeMap('dome'));
  onSelect('stage', 'mist-descent');
  assert.equal(context.race.downhillTraffic, undefined);
  onSelect('vehicle', 'falcon', 'flight');
  assert.equal(context.race.stageId, 'mist-descent');
  assert.equal(context.race.isFlying, true);
  onSelect('stage', 'fir-trail');
  assert.equal(context.race.isFlying, true);
  onSelect('vehicle', 'falcon', 'classic');
  assert.equal(context.race.vehicle, getVehicle('falcon'));
  assert.equal(context.race.stageId, 'fir-trail');
  assert.equal(context.settings.stageId, 'dome');
});

test('live free vehicle changes preserve the current course, position, heading and trip across all categories', () => {
  const context = selectionContext();
  const { onAction, onSelect, dialog } = context.ui;
  onAction('event-free', 'classic');
  onSelect('stage', 'mist-descent');
  onSelect('vehicle', 'falcon', 'classic');
  onAction('start');
  const { track } = context;
  context.view.setStage = () => assert.fail('switching vehicles must keep the loaded world');
  const x = 134.2, z = -56.7, heading = 1.42;
  const floor = track.surfaceHeight(x, z);
  Object.assign(context.race, { position: { x, y: floor, z }, heading, speed: 7, distance: 4832, elapsed: 270 });
  context.race.orbitCamera(82, 11);
  context.race.zoomCamera(30);
  const { cameraOrbit, cameraDistanceScale } = context.race;
  for (const [mode, vehicle] of [
    ['flight', AIRCRAFT.find(v => v.id === 'falcon')!], ['flight', AIRCRAFT.find(v => v.id === 'tomcat')!],
    ['mtb', MOUNTAIN_BIKES[0]], ['mountain', OFFROAD_VEHICLES[0]], ['downhill', LONGBOARDS[0]],
    ['classic', VEHICLES.find(v => v.mode === 'motorcycle')!], ['classic', getVehicle('falcon')],
  ] as const) {
    context.input.onCommand('KeyB');
    assert.equal(dialog.dataset.page, 'garage');
    assert.equal(context.race.phase, 'paused');
    assert.equal(context.recording.paused, true);
    const garage = competitionDialog('garage', context.race, String)!;
    assert.match(garage, /原地切换载具/);
    assert.doesNotMatch(garage, /disabled/);
    onSelect('stage', 'open-range');
    assert.equal(context.race.stageId, 'mist-descent');
    onSelect('vehicle', vehicle.id, mode);
    const current: Race = context.race;
    assert.equal(current.track, track);
    assert.equal(current.vehicle, vehicle);
    assert.equal(current.phase, 'racing');
    assert.equal(dialog.open, false);
    assert.equal(context.recording.paused, false);
    assert.equal(current.position.x, x);
    assert.equal(current.position.z, z);
    assert.equal(current.heading, heading);
    assert.deepEqual(current.cameraOrbit, cameraOrbit);
    assert.equal(current.cameraDistanceScale, cameraDistanceScale);
    assert.equal(current.speed, 7);
    assert.equal(current.distance, 4832);
    assert.equal(current.elapsed, 270);
    assert.deepEqual(context.timeline.pose.position, current.position);
    assert.equal(context.timeline.pose.heading, heading);
    if (mode === 'flight') {
      assert.equal(current.position.y, floor + (vehicle.id === 'falcon' ? 18 : 105));
      current.position.y = floor + 105;
    } else assert.equal(current.position.y, current.suspension?.height ?? floor);
  }
});

test('live free garage cancels to the originating screen and resumes after a selection from pause', () => {
  const context = selectionContext();
  const { onAction, onSelect, dialog } = context.ui;
  onAction('event-free', 'classic');
  onAction('start');
  const original = context.race;
  onAction('garage');
  context.input.onCommand('Escape');
  assert.equal(original.phase, 'racing');
  assert.equal(dialog.open, false);
  onAction('pause');
  assert.match(competitionDialog('pause', original, String)!, /data-action="garage"/);
  onAction('garage');
  onAction('close');
  assert.equal(original.phase, 'paused');
  assert.equal(dialog.dataset.page, 'pause');
  onAction('garage');
  onSelect('vehicle', original.vehicleId, 'classic');
  assert.equal(context.race, original);
  assert.equal(context.race.phase, 'racing');
  onAction('pause');
  onAction('garage');
  onSelect('vehicle', MOUNTAIN_BIKES[0].id, 'mtb');
  assert.equal(context.race.isMTB, true);
  assert.equal(context.race.phase, 'racing');
  assert.equal(dialog.open, false);
});

test('live free map switches keep every vehicle category, trip totals and the recording across worlds and courses', () => {
  const context = selectionContext();
  const { onAction, onSelect, dialog } = context.ui;
  onAction('event-free', 'classic');
  onSelect('stage', 'open-range');
  onAction('start');
  const stages: Track[] = [];
  context.view.setStage = (track: Track) => stages.push(track);
  context.recording.stop = () => assert.fail('changing maps must not stop the recording');
  for (const [mode, vehicle, destination] of [
    ['classic', getVehicle('falcon'), 'open-sky'],
    ['flight', AIRCRAFT.find(v => v.id === 'falcon')!, 'mist-descent'],
    ['mtb', MOUNTAIN_BIKES[0], 'canyon-wings'],
    ['mountain', OFFROAD_VEHICLES[0], 'mud-flats'],
    ['downhill', LONGBOARDS[0], 'fir-trail'],
    ['classic', VEHICLES.find(v => v.mode === 'motorcycle')!, 'dome'],
  ] as const) {
    onAction('garage');
    onSelect('vehicle', vehicle.id, mode);
    Object.assign(context.race, { speed: 11, elapsed: 42, distance: 395, nitro: 7 });
    context.input.onCommand('KeyM');
    assert.equal(dialog.dataset.page, 'stage');
    assert.equal(context.race.phase, 'paused');
    assert.equal(context.recording.paused, true);
    const picker = competitionDialog('stage', context.race, String)!;
    assert.doesNotMatch(picker, /disabled/);
    assert.deepEqual([...picker.matchAll(/data-stage="([^"]+)"/g)].map(m => m[1]), FREE_MAPS.map(m => m.id));
    const before = stages.length;
    context.view.setVehicle = () => assert.fail('a map change must keep the existing vehicle model');
    onSelect('stage', destination);
    context.view.setVehicle = () => {};
    const current: Race = context.race;
    assert.equal(stages.length, before + 1);
    assert.equal(stages.at(-1), current.track);
    assert.equal(current.track.definition, getFreeMap(destination));
    assert.equal(current.isFree, true);
    assert.equal(current.vehicle, vehicle);
    assert.equal(current.mode, mode);
    assert.equal(current.phase, 'racing');
    assert.equal(current.speed, 0);
    assert.equal(current.elapsed, 42);
    assert.equal(current.distance, 395);
    assert.equal(current.nitro, 7);
    const spawn = new Race(current.track, vehicle, 'free');
    assert.deepEqual(current.position, spawn.position);
    assert.equal(current.heading, spawn.heading);
    assert.deepEqual(context.timeline.pose.position, spawn.position);
    assert.equal(context.settings.freeStageId, destination);
    assert.equal(context.settings.stageId, 'dome');
    assert.equal(context.settings.flightStageId, 'canyon-wings');
    assert.equal(dialog.open, false);
    assert.equal(context.recording.paused, false);
  }
});

test('live free map picker handles cancel, same map and selections from pause', () => {
  const context = selectionContext();
  const { onAction, onSelect, dialog } = context.ui;
  onAction('event-free', 'mtb');
  onSelect('stage', 'fir-trail');
  onAction('start');
  const original = context.race;
  original.speed = 9;
  original.position.x = 67;
  onAction('stage');
  context.input.onCommand('Escape');
  assert.equal(dialog.open, false);
  assert.equal(original.phase, 'racing');
  onAction('stage');
  onSelect('stage', 'fir-trail');
  assert.equal(context.race, original);
  assert.equal(original.speed, 9);
  assert.equal(original.position.x, 67);
  assert.equal(original.phase, 'racing');
  onAction('pause');
  assert.match(competitionDialog('pause', original, String)!, /data-action="stage"/);
  onAction('stage');
  onAction('close');
  assert.equal(original.phase, 'paused');
  assert.equal(dialog.dataset.page, 'pause');
  onAction('stage');
  onSelect('stage', 'granite-pass');
  assert.equal(context.race.stageId, 'granite-pass');
  assert.equal(context.race.vehicle, original.vehicle);
  assert.equal(context.race.phase, 'racing');
  assert.equal(dialog.open, false);
});

test('menu shortcuts open one picker at a time and only confirmed choices focus start', () => {
  const { ui, input } = selectionContext();
  const { dialog } = ui;
  const focus: (string | undefined)[] = [];
  ui.closeDialog = (target?: string) => { dialog.open = false; focus.push(target); };
  input.onCommand('KeyE');
  assert.equal(dialog.dataset.page, 'events');
  input.onCommand('KeyB');
  assert.equal(dialog.dataset.page, 'events');
  input.onCommand('Escape');
  assert.deepEqual(focus, [undefined]);
  input.onCommand('KeyE');
  ui.onAction('event-race', 'classic');
  input.onCommand('KeyM');
  assert.equal(dialog.dataset.page, 'stage');
  input.onCommand('KeyE');
  assert.equal(dialog.dataset.page, 'stage');
  ui.onSelect('stage', 'pine');
  input.onCommand('KeyB');
  assert.equal(dialog.dataset.page, 'garage');
  ui.onSelect('vehicle', 'gtr');
  assert.equal(dialog.open, false);
  assert.deepEqual(focus, [undefined, 'start', 'start', 'start']);
});

test('live free garage and map shortcuts leave competitive races and existing dialogs alone', () => {
  const context = selectionContext();
  const { onAction, onSelect, dialog } = context.ui;
  onAction('event-race', 'classic');
  context.race.phase = 'racing';
  const original = context.race;
  context.input.onCommand('KeyB');
  context.input.onCommand('KeyM');
  assert.equal(dialog.open, false);
  assert.equal(original.phase, 'racing');
  onAction('pause');
  context.input.onCommand('KeyB');
  context.input.onCommand('KeyM');
  assert.equal(dialog.dataset.page, 'pause');
  onSelect('stage', 'open-sky');
  onSelect('vehicle', MOUNTAIN_BIKES[0].id, 'mtb');
  assert.equal(context.race, original);
});

test('live free vehicle changes preserve a jump and limit speed for the new vehicle', () => {
  const car = explore(false, 'falcon');
  car.start();
  car.speed = 90;
  car.vertical.launch(3);
  car.position.y += 5;
  car.vertical.height = car.position.y;
  const bike = new Race(car.track, MOUNTAIN_BIKES[0], 'free');
  bike.continueFreeRoam(car);
  assert.deepEqual(bike.position, car.position);
  assert.equal(bike.airborne, true);
  assert.equal(bike.vertical.velocity, 3);
  assert.equal(bike.speed, bike.vehicle.topSpeed / 3.6);
  bike.update(1 / 60, idleControls());
  assert.ok(bike.position.y > car.position.y);
});

test('one free garage selects every catalog model on the four open worlds, including shared aircraft and car IDs', () => {
  const context = selectionContext();
  const { onAction, onSelect } = context.ui;
  onAction('event-free', 'mountain');
  onSelect('stage', 'mud-flats');
  const race = context.race;
  const html = competitionDialog('garage', race, String)!;
  const tabs = [...html.matchAll(/data-free-category="/g)].map(() => ({
    click() {}, setAttribute() {},
    addEventListener(_: string, fn: () => void) { this.click = fn; },
  }));
  const grid = { innerHTML: '' };
  bindFreeGarage({ querySelectorAll: () => tabs, querySelector: (selector: string) => selector === '.catalog-grid' ? grid : null } as unknown as HTMLDialogElement, race);
  const catalogs = [VEHICLES.filter(v => v.mode === 'car'), VEHICLES.filter(v => v.mode === 'motorcycle'),
    MOUNTAIN_BIKES, LONGBOARDS, OFFROAD_VEHICLES, AIRCRAFT];
  assert.equal(tabs.length, catalogs.length);
  tabs.forEach((tab, i) => {
    tab.click();
    const cards = [...grid.innerHTML.matchAll(/data-vehicle="([^"]+)" data-mode="([^"]+)"/g)];
    assert.deepEqual(cards.map(m => m[1]).sort(), catalogs[i].map(v => v.id).sort());
    for (const [, id, mode] of cards) {
      const previousMap = context.race.stageId;
      onSelect('vehicle', id, mode);
      assert.equal(context.race.stageId, previousMap);
      const maps = competitionDialog('stage', context.race, String)!;
      assert.deepEqual([...maps.matchAll(/data-stage="([^"]+)"/g)].map(m => m[1]), FREE_MAPS.map(s => s.id));
      assert.equal(maps.match(/aria-pressed="true"/g)?.length, 1);
      assert.doesNotMatch(maps, /undefined|NaN| disabled/);
      for (const map of FREE_MAPS) {
        const choice = eventSelection('free', mode as Race['mode'], map.id, id);
        assert.equal(choice.stage, map);
        assert.equal(choice.vehicle, context.race.vehicle);
      }
      for (const map of FREE_STAGES) {
        onSelect('stage', map.id);
        const selected: Race = context.race;
        assert.equal(selected.stageId, map.id);
        assert.equal(context.settings.freeStageId, map.id);
        assert.equal(selected.vehicle, catalogs[i].find(v => v.id === id));
        assert.equal(selected.isFree, true);
        assert.equal(selected.isFlying, mode === 'flight');
        assert.equal(selected.isMountain, mode === 'mountain');
        assert.equal(selected.opponents.cars.length, 0);
        assert.equal(selected.checkpointCount, 0);
        const start = { ...selected.position };
        if (selected.isFlying) assert.equal(selected.airHeight, 130);
        else if (map.id === 'open-sky') assert.ok(start.y > 0);
        selected.phase = 'racing';
        const drive = { ...idleControls(), throttle: true, nitro: true, lift: -1 };
        for (let n = 0; n < 12; n++) selected.update(1 / 60, drive);
        assert.ok(selected.distance > 0 && Object.values(selected.position).every(Number.isFinite), map.id + ' ' + id);
        if (selected.isFlying) assert.ok(selected.airHeight >= 18);
        selected.recover();
        assert.deepEqual(selected.position, start);
        selected.phase = 'menu';
      }
    }
  });
  onSelect('vehicle', 'falcon', 'classic');
  assert.equal(context.race.vehicle, getVehicle('falcon'));
  for (const [mode, stage] of [['mtb', settings.mtbStageId], ['downhill', settings.downhillStageId]]) {
    onAction('event-race', mode);
    assert.equal(context.race.stageId, stage);
  }
});

test('off-road vehicles keep suspension without invisible rocks, winch anchors or trial gates on other maps', () => {
  for (const map of FREE_STAGES.filter(stage => !stage.offroad)) {
    const { stage, vehicle } = eventSelection('free', 'mountain', map.id, 'bison');
    const race = new Race(new Track(stage), vehicle, 'free');
    race.start();
    assert.ok(race.suspension);
    race.suspension.rocks.collide = () => assert.fail('no rock field on ' + map.id);
    assert.equal(race.mountainAction('climb-trail'), undefined);
    assert.equal(race.mountainAction('winch'), undefined);
    assert.equal(race.lowRange, false);
    assert.equal(race.mudLevel, 0);
    assert.equal(race.waterDepth, 0);
    race.update(1 / 60, { ...idleControls(), throttle: true });
  }
});

test('free mode switches between air and ground while keeping both race routes, and never loads ghosts', () => {
  const context = selectionContext();
  const { onAction, onSelect } = context.ui;
  onAction('event-free'); onSelect('vehicle', 'apex');
  assert.equal(context.race.stageId, 'open-range');
  onAction('mode-flight'); onSelect('vehicle', 'tomcat');
  assert.equal(context.race.stageId, 'open-range');
  onSelect('stage', 'open-sky');
  assert.equal(context.race.stageId, 'open-sky');
  onAction('spectate'); assert.equal(context.race.phase, 'menu');
  onAction('start'); assert.equal(context.race.phase, 'racing');
  onAction('home'); onAction('event-race');
  assert.equal(context.race.stageId, 'canyon-wings'); assert.equal(context.race.vehicleId, 'tomcat');
  onAction('mode-classic');
  assert.equal(context.race.stageId, 'dome'); assert.equal(context.race.vehicleId, 'apex');
  onAction('mode-mountain'); onSelect('vehicle', 'bison');
  assert.equal(context.race.stageId, 'open-sky');
  onSelect('stage', 'granite-pass');
  assert.equal(context.race.stageId, 'granite-pass');
  assert.equal(context.settings.mountainVehicleId, 'bison');
  assert.equal(context.settings.vehicleId, 'apex');
  onAction('event-race');
  assert.equal(context.race.stageId, 'dome'); assert.equal(context.race.vehicleId, 'apex');
  onAction('mode-mountain');
  assert.equal(context.race.vehicleId, 'bison');
  onAction('event-free'); onAction('mode-downhill');
  assert.equal(context.race.isLongboard, true); assert.equal(context.race.eventId, 'free');
  assert.equal(context.race.stageId, 'granite-pass');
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
    for (const map of FREE_STAGES) {
      const { stage, vehicle } = eventSelection('free', 'flight', map.id, 'tomcat');
      const race = new Race(new Track(stage), vehicle, 'free');
      race.start(); updateFlightHUD(race);
      assert.match(instrument.textContent, /离地 130 m/);
      assert.ok(controls.every(button => !button.disabled));
      const descend = { ...idleControls(), lift: -1 };
      for (let i = 0; i < 600; i++) race.update(1 / 60, descend);
      updateFlightHUD(race);
      assert.match(instrument.textContent, /低空保护/);
      assert.equal(race.crashed, false);
      race.pause(); updateFlightHUD(race);
      assert.ok(controls.every(button => button.disabled));
    }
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
