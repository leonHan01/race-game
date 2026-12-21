import { offroadStage } from '../src/content/free-roam.ts';
import { mixedVehicle } from '../src/content/mixed.ts';
import { isPantsColor } from '../src/content/rider-kits.ts';
import { defaultHelmet, readHelmet } from '../src/content/helmets.ts';
import test from 'node:test';
import { parseLandscape } from '../src/content/landscapes.ts';
import { parseDifficulty } from '../src/content/difficulties.ts';
import { eventStageAllowed, parseEvent } from '../src/content/events.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { DOWNHILL_STAGES, DOWNHILL_STAGE, getStage, getMountainBikeStage, MTB_STAGE, stageDrop } from '../src/content/stages.ts';
import { LONGBOARDS, LONGBOARD, MTB, getMountainBike, getVehicle } from '../src/content/vehicles.ts';
import { AIRCRAFT, getAircraft } from '../src/content/aircraft.ts';
import { raceSelection, eventSelection } from '../src/content/modes.ts';
import { Track, SECTORS } from '../src/simulation/track.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { settings, saveRecord, bestTime } from '../src/settings.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { longboardCatalog } from '../src/ui/longboard-catalog.ts';
import { downhillStylePicker, longboardDialog } from '../src/ui/longboard-ui.ts';
import { vehicleThumbnail } from '../src/ui/vehicle-thumbnail.ts';

test('all downhill courses descend continuously and every board can cross their five gates', () => {
  assert.ok(DOWNHILL_STAGES.length >= 6 && LONGBOARDS.length >= 6);
  assert.equal(new Set(DOWNHILL_STAGES.map(stage => stage.id)).size, DOWNHILL_STAGES.length);
  for (const stage of DOWNHILL_STAGES) {
    const track = new Track(stage);
    assert.equal(getStage(stage.id), stage);
    assert.ok(stage.downhill && !stage.venue && !track.hasJumps);
    assert.ok(stageDrop(stage) >= 150 && track.length > 3800 && track.length < 18000);
    assert.ok(track.notes.length >= 1, stage.id);
    for (let i = 1; i < track.points.length; i++) assert.ok(track.points[i].y < track.points[i - 1].y, stage.id);
    for (let d = 0; d < track.length; d += 31) {
      assert.ok(track.grade(d) < -.02 && track.grade(d) > -.125, `${stage.id}: unreasonable slope`);
      const p = track.position(d);
      assert.ok(Math.abs(track.project(p.x, p.z).distance - d) < .01, `${stage.id}: overlapping road`);
    }
    for (const vehicle of LONGBOARDS) {
      const race = new Race(track, vehicle); race.phase = 'racing';
      for (let gate = 1; gate <= SECTORS; gate++) {
        race.placeOnTrack(track.length * gate / SECTORS - .1); race.speed = 20;
        race.update(1 / 60, { ...idleControls(), tuck: true });
        assert.equal(race.splits.length, gate, `${stage.id}/${vehicle.id}`);
      }
      assert.equal(race.phase, 'finished'); assert.equal(race.mode, 'downhill');
    }
  }
});

test('mixed board opponents can finish every descent under their own speed limits', () => {
  for (const stage of DOWNHILL_STAGES) {
    const race = new Race(new Track(stage), LONGBOARD); race.lane = 30;
    assert.ok(new Set(race.opponents.cars.map(car => car.vehicle.id)).size > 1);
    const timeLimit = Math.max(450, race.targetTime * 1.5);
    for (let tick = 0; tick < timeLimit * 30 && race.opponents.cars.some(car => car.finishTime === null); tick++) {
      race.opponents.update(1 / 30, race, tick / 30);
      assert.ok(race.opponents.cars.every(car => car.speed * 3.6 <= car.vehicle.topSpeed + 1e-8));
    }
    assert.ok(race.opponents.cars.every(car => car.finishTime !== null), stage.id);
  }
});

test('every board can reach 297 km/h while tucked and needs nitro to exceed it', () => {
  const track = new Track({ ...DOWNHILL_STAGE, points: [
    { x: 0, z: 0, y: 500 }, { x: 0, z: -1500, y: 275 }, { x: 0, z: -3000, y: 50 },
  ] });
  for (const vehicle of LONGBOARDS) {
    const race = new Race(track, vehicle); race.phase = 'racing'; race.placeOnTrack(50);
    race.speed = 296 / 3.6;
    for (let tick = 0; tick < 120; tick++) {
      race.update(1 / 60, { ...idleControls(), tuck: true });
      assert.ok(race.speed * 3.6 <= 297 + 1e-8, vehicle.id);
    }
    assert.equal(race.speed * 3.6, 297, vehicle.id);
    assert.equal(race.boosting, false, 'tucking cannot bypass the downhill limit');
    // Hold beyond the four-second capacity of a conventional tank.
    for (let tick = 0; tick < 360; tick++) {
      race.update(1 / 60, { ...idleControls(), tuck: true, nitro: true });
      assert.ok(race.boosting, vehicle.id);
      assert.equal(race.nitro, 100);
    }
    assert.ok(race.tucking && race.boosting);
    assert.ok(Math.abs(race.speed * 3.6 - 367) < 1e-8);
    race.update(1 / 60, { ...idleControls(), tuck: true });
    assert.ok(!race.boosting && race.speed * 3.6 > 365 && race.speed * 3.6 < 367);
    assert.equal(race.nitro, 100);
  }
});

test('board choices change live handling, physical deck geometry and catalogue artwork', () => {
  const previews = new Set<string>();
  for (const vehicle of LONGBOARDS) {
    assert.equal(getVehicle(vehicle.id), vehicle);
    const model = createPlayerVehicle(vehicle);
    assert.equal(model.vehicle, vehicle);
    assert.equal(model.wheels.length, 4);
    const deck = model.group.getObjectByName(`${vehicle.board!.shape}-deck`)!;
    assert.ok(deck);
    const size = new THREE.Box3().setFromObject(deck).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - vehicle.board!.width) < 1e-6);
    assert.ok(Math.abs(size.z - vehicle.board!.length) < 1e-6);
    previews.add(vehicleThumbnail(vehicle)); disposeObject(model.group);
  }
  assert.equal(previews.size, LONGBOARDS.length);
  const ride = (id: string, controls: ReturnType<typeof idleControls>, speed: number) => {
    const race = new Race(new Track(DOWNHILL_STAGE), getVehicle(id)); race.phase = 'racing'; race.speed = speed;
    for (let i = 0; i < 30; i++) race.update(1 / 60, controls);
    return race;
  };
  assert.ok(ride('needle', { ...idleControls(), throttle: true }, 0).speed > ride('endurance', { ...idleControls(), throttle: true }, 0).speed);
  assert.ok(ride('endurance', { ...idleControls(), brake: true }, 20).speed < ride('carbon', { ...idleControls(), brake: true }, 20).speed);
  assert.ok(Math.abs(ride('needle', { ...idleControls(), steering: 1 }, 15).heading) > Math.abs(ride('carbon', { ...idleControls(), steering: 1 }, 15).heading));
  assert.ok(ride('switchblade', { ...idleControls(), drift: true, steering: .2 }, 20).speed < ride('breeze', { ...idleControls(), drift: true, steering: .2 }, 20).speed);
  for (const vehicle of LONGBOARDS) {
    assert.ok(ride(vehicle.id, { ...idleControls(), tuck: true }, 40).speed * 3.6 <= vehicle.topSpeed + 1e-8);
  }
});

test('downhill selection survives mode changes and does not overwrite the motor vehicle preferences', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track(); const race = new Race(track);
  const ui = { setSelection() {}, closeDialog() {}, toast() {} };
  const view = { contextAvailable: true, track, vehicle: race.vehicle, setStage(next: Track) { this.track = next; }, setVehicle(next: typeof LONGBOARD) { this.vehicle = next; }, reset() {} };
  const context = vm.createContext({ Track, Race, RaceTimeline, getVehicle, AIRCRAFT, raceSelection, eventSelection, track, race, timeline: new RaceTimeline(race), ui, view,
    settings: { ...settings, mode: 'classic', stageId: 'pine', vehicleId: 'falcon' }, input: { clear() {} }, audio: { reset() {} },
    saveSettings() {}, performance: { now: () => 1 }, lastFrame: 0, dirty: false });
  const callback = source.slice(source.indexOf('function setRaceMode('), source.indexOf('ui.onAction ='))
    + source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onCommand ='));
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  context.setRaceMode('downhill');
  context.ui.onSelect('stage', 'mist-descent'); context.ui.onSelect('vehicle', 'carbon');
  assert.equal(context.race.stageId, 'mist-descent'); assert.equal(context.race.vehicleId, 'carbon');
  assert.equal(view.track, context.race.track); assert.equal(view.vehicle, context.race.vehicle);
  assert.deepEqual(context.timeline.pose.position, context.race.position);
  assert.equal(context.settings.stageId, 'pine'); assert.equal(context.settings.vehicleId, 'falcon');
  context.setRaceMode('classic'); assert.equal(context.race.stageId, 'pine'); assert.equal(context.race.vehicleId, 'falcon');
  context.ui.onSelect('stage', 'depot'); context.ui.onSelect('vehicle', 'trail');
  context.setRaceMode('downhill'); assert.equal(context.race.stageId, 'mist-descent'); assert.equal(context.race.vehicleId, 'carbon');
  const active = context.race; active.start(); context.ui.onSelect('stage', 'bamboo-descent');
  active.pause(); context.ui.onSelect('vehicle', 'breeze'); assert.equal(context.race, active);
  active.phase = 'menu'; context.setRaceMode('classic');
  assert.equal(context.race.stageId, 'depot'); assert.equal(context.race.vehicleId, 'trail');
  const invalid = raceSelection('downhill', 'bad-save', 'falcon');
  assert.equal(invalid.stage, DOWNHILL_STAGE); assert.equal(invalid.vehicle, LONGBOARD);
});

test('settings reload both selections and records remain isolated by map and board', () => {
  const values = new Map<string, string>();
  const localStorage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) };
  values.set('dustline-settings', JSON.stringify({ mode: 'downhill', stageId: 'depot', vehicleId: 'trail', downhillStageId: 'maple-descent', downhillVehicleId: 'needle', landscape: 'mountains', riderPantsLength: 'long', riderPantsColor: 'purple', speedFire: false, showGhosts: false }));
  const source = readFileSync(new URL('../src/settings.ts', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  const script = new vm.Script(ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }));
  const load = () => {
    const context = vm.createContext({ exports: {}, localStorage, offroadStage, mixedVehicle, isPantsColor, defaultHelmet, readHelmet, getStage, getVehicle, getAircraft, DOWNHILL_STAGE, FLIGHT_STAGES, LONGBOARD, MTB, MTB_STAGE, getMountainBikeStage, getMountainBike, parseDifficulty, parseEvent, parseLandscape, eventStageAllowed });
    script.runInContext(context);
    return context;
  };
  const context = load();
  assert.equal(context.exports.settings.landscape, 'mountains');
  assert.equal(context.exports.settings.riderPantsLength, 'long');
  assert.equal(context.exports.settings.riderPantsColor, 'purple');
  assert.equal(context.exports.settings.speedFire, false);
  assert.equal(context.exports.settings.showGhosts, false);
  assert.equal(context.exports.settings.longboardCamera, 'follow');
  assert.equal(context.exports.settings.vehicleCamera, 'follow');
  context.exports.settings.vehicleCamera = 'near';
  context.exports.settings.longboardCamera = 'close';
  assert.equal(context.exports.settings.voice, true);
  assert.equal(context.exports.settings.downhillPaceNotes, false);
  assert.equal(context.exports.settings.downhillVoice, false);
  context.exports.settings.downhillPaceNotes = true;
  context.exports.saveSettings();
  const saved = load().exports;
  assert.equal(saved.settings.downhillPaceNotes, true);
  assert.equal(saved.settings.downhillVoice, false);
  saved.settings.mode = 'mtb';
  saved.settings.eventId = 'free';
  saved.settings.freeStageId = 'mist-descent';
  saved.settings.mtbVehicleId = 'mtb-reign';
  saved.settings.downhillVoice = true;
  saved.settings.voice = false;
  saved.saveSettings();
  const reloaded = load().exports.settings;
  assert.equal(reloaded.mode, 'mtb');
  assert.equal(reloaded.eventId, 'free');
  assert.equal(reloaded.freeStageId, 'mist-descent');
  assert.equal(reloaded.mtbVehicleId, 'mtb-reign');
  assert.equal(reloaded.longboardCamera, 'close');
  assert.equal(reloaded.vehicleCamera, 'near');
  values.set('dustline-settings', JSON.stringify({ camera: 1, vehicleCamera: 'invalid' }));
  assert.equal(load().exports.settings.vehicleCamera, 'low');
  assert.equal(reloaded.camera, 0);
  assert.equal(reloaded.downhillVoice, true);
  assert.equal(reloaded.voice, false);
  assert.equal(context.exports.settings.downhillStageId, 'maple-descent'); assert.equal(context.exports.settings.downhillVehicleId, 'needle');
  assert.equal(context.exports.settings.stageId, 'depot'); assert.equal(context.exports.settings.vehicleId, 'trail');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localStorage });
  try {
    let score = 100;
    for (const stage of DOWNHILL_STAGES) for (const vehicle of LONGBOARDS) {
      const category = { ...settings, mode: 'downhill' as const, stageId: stage.id, vehicleId: vehicle.id };
      assert.equal(bestTime(category), null); assert.equal(saveRecord(score, category), true); assert.equal(bestTime(category), score++);
    }
    assert.equal(values.size, DOWNHILL_STAGES.length * LONGBOARDS.length + 1);
  } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
});

test('downhill style picker marks only the saved style as selected', () => {
  const previous = settings.downhillStyle;
  try {
    for (const style of ['original', 'comic', 'manga'] as const) {
      settings.downhillStyle = style;
      const html = downhillStylePicker();
      assert.equal(html.match(/data-style-choice=/g)?.length, 3);
      assert.match(html, /黑白日漫/);
      assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
      assert.ok(html.includes(`data-style-choice="${style}" aria-pressed="true"`));
    }
  } finally { settings.downhillStyle = previous; }
});

test('downhill menus list selectable models and routes, then disable selection during a race', () => {
  const race = new Race(new Track(getStage('mist-descent')), getVehicle('carbon'));
  const formatTime = (time: number | null) => time === null ? '—' : time.toFixed(2);
  const stages = longboardCatalog('stage', race, formatTime); const garage = longboardCatalog('garage', race, formatTime);
  for (const stage of DOWNHILL_STAGES) assert.ok(stages.includes(`data-stage="${stage.id}"`));
  for (const vehicle of LONGBOARDS) assert.ok(garage.includes(`data-vehicle="${vehicle.id}"`));
  assert.match(stages, /落差 480 M/); assert.match(stages, /海拔剖面/); assert.match(garage, /上限 297 KM\/H/);
  assert.doesNotMatch(stages + garage, / disabled/);
  const controls = longboardDialog('controls', race, formatTime)!;
  assert.match(controls, /速度上限 297 km\/h/);
  assert.match(controls, /无限氮气/);
  assert.doesNotMatch(controls, /刹滑补充|满槽/);
  race.start(); race.pause();
  for (const [type, count] of [['stage', DOWNHILL_STAGES.length], ['garage', LONGBOARDS.length]] as const) {
    const content = longboardCatalog(type, race, formatTime);
    assert.equal((content.match(/ disabled /g) ?? []).length, count);
  }
});
