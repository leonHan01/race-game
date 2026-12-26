import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { Track } from '../src/simulation/track.ts';
import { Race } from '../src/simulation/race.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { DOWNHILL_STAGE, getStage } from '../src/content/stages.ts';
import { DEFAULT_CAR, LONGBOARD, getVehicle } from '../src/content/vehicles.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { settings } from '../src/settings.ts';
import { raceSelection, eventSelection } from '../src/content/modes.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { UI } from '../src/ui/ui.ts';
import { longboardDriveState } from '../src/ui/longboard-ui.ts';

test('route path keeps the exact sampling and packed markers update after rivals leave and return', () => {
  const previous = globalThis.document;
  const track = new Track(), race = new Race(track);
  let reads = 0;
  const element = () => ({
    style: { display: '' }, attrs: new Map<string, string>(), removed: false,
    getAttribute(k: string) { reads++; return this.attrs.get(k); },
    setAttribute(k: string, v: string) { this.attrs.set(k, v); },
    remove() { this.removed = true; }, append() {}, prepend() {},
  });
  const layer = element();
  const ui = Object.assign(Object.create(UI.prototype), {
    track, mapMarkers: new Map(), markerPositions: [], markerPoint: { x: 0, y: 0 },
    get() { return { querySelector: () => layer }; },
  });
  try {
    globalThis.document = { createElementNS: element } as unknown as Document;
    ui.buildMap();
    const expected = track.points.map(p => ui.mapPosition(p)).filter((_, i) => i % 6 === 0 || i === track.points.length - 1)
      .map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ') + (track.closed ? ' Z' : '');
    assert.equal(ui.routePath, expected);
    for (const car of race.opponents.cars) Object.assign(car.position, race.position);
    ui.updateMap(race);
    const [a, b] = race.opponents.cars;
    const first = ui.mapMarkers.get(a.id), second = ui.mapMarkers.get(b.id);
    assert.equal(ui.mapMarkers.size, 6);
    assert.notEqual(first.dot.attrs.get('cy'), second.dot.attrs.get('cy'));
    const y = first.dot.attrs.get('cy');
    reads = 0;
    ui.updateMap(race);
    assert.equal(reads, 0);
    a.active = false; ui.updateMap(race);
    assert.ok(first.dot.removed && first.line.removed);
    assert.equal(second.dot.attrs.get('cy'), y);
    a.active = true; ui.updateMap(race);
    assert.equal(ui.mapMarkers.size, 6);
    assert.notEqual(second.dot.attrs.get('cy'), y);
  } finally { globalThis.document = previous; }
});

test('ghost legend changes at individual finish times, rewind and replay replacement', () => {
  let html = '', writes = 0;
  const ui = Object.assign(Object.create(UI.prototype), {
    ghostTimes: [], finishedGhosts: 0, ghostHTML: '',
    get() { return { set innerHTML(value: string) { html = value; writes++; } }; },
  });
  const runs = [{ totalTime: 8, duration: 8 }, { totalTime: 10, duration: 5 }];
  ui.updateGhostLegend(runs, 0); ui.updateGhostLegend(runs, 5);
  assert.equal(writes, 1);
  ui.updateGhostLegend(runs, 5.01);
  assert.match(html, /历史第 2 名 · 00:10\.00 · 已完赛/);
  ui.updateGhostLegend(runs, 2); assert.doesNotMatch(html, /已完赛/);
  ui.updateGhostLegend([{ totalTime: 7, duration: 7 }, runs[1]], 2);
  assert.match(html, /00:07\.00/);
  ui.updateGhostLegend([], 2); assert.equal(html, '');
});

test('spectator standings reuse unchanged markup and skip hidden driving instruments', () => {
  const previous = globalThis.document;
  const race = new Race(new Track());
  race.spectating = true;
  race.phase = 'racing';
  let writes = 0;
  const element = {
    classList: { toggle() {} }, getAttribute() {}, setAttribute() {},
    set innerHTML(_value: string) { writes++; },
  };
  const ui = Object.assign(Object.create(UI.prototype), {
    phase: 'racing', nextLeaderboardUpdate: 0,
    get(id: string) { assert.notEqual(id, 'race-map'); return element; },
    updateMap() { assert.fail('hidden map was updated'); },
  });
  try {
    globalThis.document = { body: element } as unknown as Document;
    ui.update(race);
    race.elapsed = .2;
    ui.update(race);
    assert.equal(writes, 1);
    race.opponents.cars[0].distance = race.track.length / 2;
    race.elapsed = .25;
    ui.update(race);
    assert.equal(writes, 1);
    race.elapsed = .4;
    ui.update(race);
    assert.equal(writes, 2);
  } finally { globalThis.document = previous; }
});

test('downhill status yields to course warnings and only samples grade for slope labels', () => {
  const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  race.track.grade = () => -.125;
  assert.equal(longboardDriveState(race), '重力滑行 · 下坡 12.5%');
  race.track.grade = () => assert.fail('unused slope was sampled');
  race.pushing = true;
  assert.equal(longboardDriveState(race), '蹬地起步');
  race.lane = race.track.roadWidth;
  assert.equal(longboardDriveState(race), undefined);
});

test('menu focus moves to Start after closing a confirmed picker but not on cancel', () => {
  const actions: string[] = [];
  const ui = Object.assign(Object.create(UI.prototype), {
    dialog: { close() { actions.push('close'); } },
    get(id: string) { return { focus() { actions.push(id); } }; },
  });
  ui.closeDialog();
  assert.deepEqual(actions, ['close']);
  ui.closeDialog('start');
  assert.deepEqual(actions, ['close', 'close', 'start-button']);
});

test('menu selections update the real race, timeline, renderer and HUD together; active runs reject swaps', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onCommand ='));
  const track = new Track(); const race = new Race(track);
  let saved = 0; let resets = 0;
  const view = {
    contextAvailable: true, track, vehicle: race.vehicle,
    setStage(next: Track) { this.track = next; }, setVehicle(next: ReturnType<typeof getVehicle>) { this.vehicle = next; }, reset() { resets++; },
  };
  const ui = { race, track, setSelection(next: Race) { this.race = next; this.track = next.track; }, closeDialog() {}, toast() {} };
  const context = vm.createContext({
    Track, Race, RaceTimeline, getStage, getVehicle, AIRCRAFT, raceSelection, eventSelection, track, race, timeline: new RaceTimeline(race), view, ui,
    settings: { ...settings, stageId: 'pine', vehicleId: 'm4' }, saveSettings() { saved++; },
    input: { clear() {} }, audio: { reset() {} }, performance: { now: () => 1000 }, dirty: false, lastFrame: 0,
  });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  context.ui.onSelect('stage', 'alpine'); context.ui.onSelect('vehicle', 'gtr');
  assert.equal(context.race.stageId, 'alpine'); assert.equal(context.race.vehicleId, 'gtr');
  assert.equal(ui.track, view.track); assert.equal(ui.track, context.race.track);
  assert.equal(ui.race, context.race); assert.equal(view.vehicle, context.race.vehicle);
  assert.deepEqual(context.timeline.pose.position, context.race.position);
  assert.equal(context.settings.stageId, 'alpine'); assert.equal(context.settings.vehicleId, 'gtr');
  assert.equal(saved, 2); assert.equal(resets, 2); assert.equal(context.dirty, true);
  context.ui.onSelect('stage', 'dome');
  assert.equal(context.race.stageId, 'dome'); assert.ok(context.race.track.venueBounds);
  assert.equal(context.race.opponents.cars.length, 5); assert.equal(ui.track, view.track);
  assert.equal(context.settings.stageId, 'dome');
  const additions = ['relay', 'm4', 'p911', 'a7', 'r35nismo', 'f458', 'apex'];
  for (const id of additions) {
    context.ui.onSelect('vehicle', id);
    assert.equal(context.race.vehicleId, id); assert.equal(context.settings.vehicleId, id);
    assert.equal(view.vehicle, getVehicle(id)); assert.equal(ui.race, context.race);
    assert.equal(context.race.stageId, 'dome');
    assert.deepEqual(context.timeline.pose.position, context.race.position);
  }
  const active = context.race; active.start();
  context.ui.onSelect('stage', 'valley'); active.pause(); context.ui.onSelect('vehicle', 'relay');
  assert.equal(context.race, active);
  assert.equal(saved, 3 + additions.length); assert.equal(resets, saved);
});

test('replaced scenes release instance buffers and shared geometry, materials and textures exactly once', () => {
  const root = new THREE.Group(); const geometry = new THREE.BoxGeometry();
  const texture = new THREE.Texture(); const material = new THREE.MeshBasicMaterial({ map: texture });
  const instances = new THREE.InstancedMesh(geometry, material, 2);
  root.add(instances, new THREE.Mesh(geometry, material));
  const counts = { geometry: 0, material: 0, texture: 0, instances: 0 };
  geometry.addEventListener('dispose', () => counts.geometry++);
  material.addEventListener('dispose', () => counts.material++);
  texture.addEventListener('dispose', () => counts.texture++);
  instances.addEventListener('dispose', () => counts.instances++);
  disposeObject(root);
  assert.deepEqual(counts, { geometry: 1, material: 1, texture: 1, instances: 1 });
});

test('shared starting-grid lines release their geometry and material exactly once', () => {
  const root = new THREE.Group(); const geometry = new THREE.BufferGeometry(); const material = new THREE.LineBasicMaterial();
  for (let i = 0; i < 6; i++) root.add(new THREE.LineSegments(geometry, material));
  let geometries = 0; let materials = 0;
  geometry.addEventListener('dispose', () => geometries++); material.addEventListener('dispose', () => materials++);
  disposeObject(root);
  assert.equal(geometries, 1); assert.equal(materials, 1);
});

test('garage switches motorcycle classes and cars while preserving race rules and saved selection', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onCommand ='));
  const track = new Track(); const race = new Race(track); race.mode = 'classic';
  let reopened = 0;
  const ui = {
    dialog: { open: true, dataset: { page: 'garage' } },
    setSelection() {}, closeDialog() { this.dialog.open = false; }, toast() {},
    openDialog(page: string, selected: Race) {
      assert.equal(page, 'garage'); assert.equal(selected.vehicleMode, 'motorcycle');
      this.dialog.open = true; reopened++;
    },
  };
  const context = vm.createContext({
    Track, Race, RaceTimeline, getStage, getVehicle, AIRCRAFT, raceSelection, eventSelection, track, race, timeline: new RaceTimeline(race), ui,
    view: { contextAvailable: true, setVehicle() {}, setStage() {}, reset() {} },
    settings: { ...settings, stageId: 'pine', vehicleId: DEFAULT_CAR, mode: 'classic' }, saveSettings() {},
    input: { clear() {} }, audio: { reset() {} }, performance: { now: () => 1000 }, dirty: false, lastFrame: 0,
  });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  context.ui.onSelect('vehicle', 'apex');
  assert.equal(reopened, 1); assert.equal(ui.dialog.open, true);
  for (const id of ['apex', 'trail', 'ember', 'iron', 'north', DEFAULT_CAR]) {
    context.ui.onSelect('vehicle', id);
    assert.equal(context.settings.vehicleId, id); assert.equal(context.race.vehicleId, id);
    assert.equal(context.race.mode, 'classic'); assert.equal(context.race.stageId, 'pine');
    assert.ok(context.race.opponents.cars.every((car: { vehicle: { mode: string } }) => car.vehicle.mode === getVehicle(id).mode));
    assert.deepEqual(context.timeline.pose.position, context.race.position);
  }
  context.ui.onSelect('vehicle', 'trail');
  const active = context.race; active.start(); active.pause();
  context.ui.onSelect('vehicle', DEFAULT_CAR);
  assert.equal(context.race, active); assert.equal(context.settings.vehicleId, 'trail');
  active.start(); assert.equal(active.vehicleMode, 'motorcycle'); assert.equal(active.mode, 'classic');
});
