import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';
import { pantsColors, riderKits, rivalPants, rivalShirts, type ShirtId } from '../src/content/rider-kits.ts';
import { raceSelection, eventSelection } from '../src/content/modes.ts';
import { Track, SECTORS } from '../src/simulation/track.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { longboardAcceleration } from '../src/simulation/longboard.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { rivalDrivers } from '../src/simulation/opponents.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { bestTime, saveRecord, settings } from '../src/settings.ts';

const step = 1 / 60;
const boardRace = () => new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
const riding = () => { const race = boardRace(); race.phase = 'racing'; return race; };

test('longboards gain another 10% acceleration without changing coasting losses or braking', () => {
  const grade = -.1;
  const gravity = -9.81 * grade / Math.sqrt(1 + grade * grade);
  const accelerating = longboardAcceleration(0, grade, true, false, false, false);
  const previousStart = 1.1 * (gravity * 5 + LONGBOARD.acceleration * 5 - .13);
  assert.ok(Math.abs(accelerating - previousStart * 1.1) < 1e-12);
  for (const tuck of [false, true]) {
    const rolling = longboardAcceleration(22, grade, false, tuck, false, false);
    const air = 20 ** 2 * (tuck ? .00105 : .0025);
    const previousRolling = 1.1 * (gravity * 5 - .13 - air);
    assert.ok(Math.abs(rolling - previousRolling * 1.1) < 1e-12);
    const flat = longboardAcceleration(22, 0, false, tuck, false, false);
    assert.ok(Math.abs(flat - 1.1 * (-.13 - air)) < 1e-12);
  }
  const coast = -.13 - 20 ** 2 * .0025;
  const footbrake = longboardAcceleration(20, 0, false, false, true, false);
  const slide = longboardAcceleration(20, 0, false, false, false, true);
  assert.ok(Math.abs(footbrake - (coast - LONGBOARD.braking * .8)) < 1e-12);
  assert.ok(Math.abs(slide - (coast - 8 * .8)) < 1e-12);
  assert.equal(longboardAcceleration(20, -1, false, false, true, false), -.8);
});

test('downhill is continuous, entirely descending, and has a 260 m drop with physical gates', () => {
  const track = new Track(DOWNHILL_STAGE);
  assert.ok(track.length > 4800 && track.length < 6000);
  assert.equal(track.points[0].y - track.points.at(-1)!.y, 260);
  for (let i = 1; i < track.points.length; i++) assert.ok(track.points[i].y < track.points[i - 1].y);
  for (let distance = 0; distance < track.length; distance += 20) {
    assert.ok(track.grade(distance) < 0);
    const p = track.position(distance);
    assert.ok(Math.abs(track.project(p.x, p.z).distance - distance) < 0.01);
  }
  assert.ok(track.notes.length >= 4);
});

test('gravity rolls downhill without throttle, opposes uphill travel, and tuck reduces drag', () => {
  const coast = riding(); const tuck = riding(); const uphill = riding();
  for (const race of [coast, tuck, uphill]) { race.placeOnTrack(25); race.speed = 18; }
  uphill.heading += Math.PI; uphill.travelHeading += Math.PI;
  for (let i = 0; i < 60; i++) {
    coast.update(step, idleControls()); tuck.update(step, { ...idleControls(), tuck: true }); uphill.update(step, idleControls());
  }
  assert.ok(tuck.speed > coast.speed + 0.3);
  assert.ok(uphill.speed < 18);
  assert.equal(tuck.boosting, false); assert.equal(tuck.nitro, 100); assert.equal(tuck.tucking, true);
  const start = riding();
  for (let i = 0; i < 60; i++) start.update(step, idleControls());
  assert.ok(start.speed > 0.5); assert.ok(start.distance > 0);
  const flat = new Race(new Track({ ...DOWNHILL_STAGE, points: DOWNHILL_STAGE.points.map(p => ({ ...p, y: 0 })) }), LONGBOARD);
  flat.phase = 'racing'; flat.update(1, { ...idleControls(), tuck: true });
  assert.equal(flat.speed, 0, 'tucking alone is not a motor on flat ground');
  flat.update(step, { ...idleControls(), throttle: true }); assert.ok(flat.speed > 0, 'pushing can start on flat ground');
});

test('unlimited downhill nitro works without tucking and yields to slides and stance switches', () => {
  const race = riding();
  const boost = { ...idleControls(), nitro: true };
  race.speed = 22;
  race.update(step, boost);
  assert.ok(race.boosting && !race.tucking && race.speed > 22.5);
  assert.equal(race.nitro, 100);
  race.update(step, idleControls());
  assert.equal(race.boosting, false);
  race.nitro = 0;
  race.update(step, boost);
  assert.ok(race.boosting);
  assert.equal(race.nitro, 100);
  assert.ok(race.switchLongboardStance());
  for (let i = 0; i < 30; i++) race.update(step, boost);
  assert.ok(race.longboard.switching && !race.boosting);
  for (let i = 0; i < 30; i++) race.update(step, idleControls());
  assert.equal(race.nitro, 100);
  for (const slide of [{ drift: true }, { standupSlide: true }]) {
    for (let i = 0; i < 24; i++) race.update(step, { ...boost, ...slide });
    assert.ok(!race.boosting && !race.nitroCharging);
    assert.equal(race.nitro, 100);
  }
  race.update(step, boost);
  assert.ok(race.boosting);
  race.start();
  assert.equal(race.nitro, 100);
  assert.equal(race.boosting, false);
});

test('brakes override push, automatic push, tuck and nitro', () => {
  for (const sliding of [false, true]) {
    const race = riding(); race.speed = 18; race.autoThrottle = true;
    for (let i = 0; i < 300; i++) race.update(step, { throttle: true, nitro: true, tuck: true, steering: sliding ? 0.3 : 0, brake: !sliding, drift: sliding });
    assert.equal(race.speed, 0); assert.equal(race.tucking, false); assert.equal(race.pushing, false);
    assert.equal(race.nitro, 100); assert.equal(race.nitroCharging, false);
  }
  const race = riding(); race.speed = 18;
  race.update(step, { ...idleControls(), steering: 1, drift: true });
  assert.ok(race.driftAngle < 0); assert.equal(race.drifting, true);
  const angle = Math.abs(race.driftAngle);
  race.update(step, idleControls()); assert.ok(Math.abs(race.driftAngle) < angle);
});

test('downhill keeps manual heading on the shoulder, including recovery and lifecycle resets', () => {
  const race = riding(); race.placeOnTrack(400, race.track.roadWidth / 2 + .3); race.speed = 20;
  const heading = race.heading;
  race.update(step, { ...idleControls(), tuck: true });
  assert.ok(Math.abs(race.heading - heading) < 1e-12); assert.equal(race.integrity, 100); assert.ok(race.speed > 20);
  const timeline = new RaceTimeline(race); const time = race.elapsed;
  race.pause(); timeline.advance(0.1, { ...idleControls(), throttle: true });
  assert.equal(race.elapsed, time); assert.equal(race.tucking, false);
  race.resume(); race.recover(); timeline.reset();
  assert.equal(race.penalty, 5); assert.equal(race.lane, 0); assert.deepEqual(timeline.pose.position, race.position);
  race.start(); assert.equal(race.mode, 'downhill'); assert.equal(race.penalty, 0); assert.equal(race.speed, 0);
  assert.ok(race.opponents.cars.every(rival => rival.vehicle.mode === 'longboard' && rival.speed === 0));
});

test('all five ordered gates award a downhill finish; missed gates require recovery', () => {
  const race = riding();
  race.placeOnTrack(race.nextCheckpointDistance + 20); race.update(step, idleControls());
  assert.equal(race.splits.length, 0); assert.equal(race.missedCheckpoint, true);
  race.recover(); assert.ok(race.distance < race.nextCheckpointDistance);
  for (let gate = 1; gate <= SECTORS; gate++) {
    race.placeOnTrack(race.track.length * gate / SECTORS - 0.1); race.speed = 20;
    race.update(step, { ...idleControls(), tuck: true });
    assert.equal(race.splits.length, gate);
  }
  assert.equal(race.phase, 'finished'); assert.equal(race.progress, 1); assert.equal(race.tucking, false);
});

test('five longboard opponents finish the full descent within the board speed limit', () => {
  const race = boardRace(); race.lane = 30;
  for (let tick = 0; tick < 400 / step && race.opponents.cars.some(car => car.finishTime === null); tick++) {
    race.opponents.update(step, race, tick * step);
    assert.ok(race.opponents.cars.every(car => car.speed * 3.6 <= car.vehicle.topSpeed + 1e-8));
  }
  assert.ok(race.opponents.cars.every(car => car.finishTime !== null));
});

test('mode switch updates track, rider, opponents and timeline and restores the saved motorcycle', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = source.slice(source.indexOf('function setRaceMode('), source.indexOf('ui.onAction ='));
  const selection = raceSelection('classic', 'depot', 'trail'); const track = new Track(selection.stage); const race = new Race(track, selection.vehicle);
  const view = { contextAvailable: true, track, vehicle: race.vehicle, setStage(next: Track) { this.track = next; }, setVehicle(next: typeof LONGBOARD) { this.vehicle = next; }, reset() {} };
  const ui = { race, setSelection(next: Race) { this.race = next; } };
  const context = vm.createContext({ Track, Race, RaceTimeline, raceSelection, eventSelection, track, race, timeline: new RaceTimeline(race), view, ui,
    settings: { stageId: 'depot', vehicleId: 'trail', mode: 'classic', difficulty: 'medium', autoThrottle: false },
    input: { clear() {} }, audio: { reset() {} }, saveSettings() {}, performance: { now: () => 1 }, lastFrame: 0, dirty: false });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  context.setRaceMode('downhill');
  assert.equal(context.race.vehicleId, 'longboard'); assert.equal(context.race.stageId, 'ridge-descent');
  assert.equal(view.vehicle, context.race.vehicle); assert.equal(view.track, context.race.track); assert.equal(ui.race, context.race);
  assert.deepEqual(context.timeline.pose.position, context.race.position);
  assert.ok(context.race.opponents.cars.every((car: { vehicle: typeof LONGBOARD }) => car.vehicle.mode === 'longboard'));
  assert.equal(context.settings.stageId, 'depot'); assert.equal(context.settings.vehicleId, 'trail');
  const active = context.race; active.start(); context.setRaceMode('classic'); assert.equal(context.race, active);
  active.phase = 'menu'; context.setRaceMode('classic');
  assert.equal(context.race.stageId, 'depot'); assert.equal(context.race.vehicleId, 'trail'); assert.equal(context.race.mode, 'classic');
  assert.ok(context.race.opponents.cars.every((car: { vehicle: typeof LONGBOARD }) => car.vehicle.mode === 'motorcycle'));
});

test('downhill records cannot read or overwrite classic or legacy records', () => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } });
  try {
    const race = boardRace(); assert.ok(saveRecord(150, race)); assert.equal(bestTime(race), 150);
    assert.equal(bestTime({ ...race, mode: 'classic', stageId: race.stageId, vehicleId: race.vehicleId }), null);
    assert.equal(saveRecord(151, race), false); assert.equal(saveRecord(149, race), true);
    assert.equal(values.size, 1); assert.ok([...values.keys()][0].endsWith('-downhill'));
  } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
});

test('rivals draw every available shirt once before repeating, without matching the player', () => {
  const shirts = Object.keys(riderKits) as ShirtId[];
  for (const player of [...shirts, 'leathers', undefined] as const) {
    const pool = shirts.filter(id => id !== player);
    const draw = rivalShirts(pool.length + 1, player, () => 0);
    assert.deepEqual(draw.slice(0, -1), pool);
    assert.equal(draw.at(-1), pool[0]);
    assert.deepEqual(rivalShirts(pool.length, player, () => .999), [...pool].reverse());
  }
});

test('rival pants mix cuts and use each explicit color before repeating', () => {
  const colors = Object.keys(pantsColors).filter(c => c !== 'auto');
  for (const sample of [0, .33, .8, .999]) {
    const draw = rivalPants(colors.length + 1, () => sample);
    assert.deepEqual(new Set(draw.slice(0, -1).map(p => p.color)), new Set(colors));
    const pack = rivalPants(5, () => sample);
    assert.equal(pack.filter(p => p.length === 'long').length, sample < .5 ? 3 : 2);
  }
  assert.notDeepEqual(rivalPants(5, () => 0), rivalPants(5, () => .999));
});

test('compact rivals wear distinct kits while sharing equipment without sharing poses or livery changes', () => {
  const fleet = new RivalCars('longboard');
  const [first, second] = fleet.group.children;
  const mesh = (parent: THREE.Object3D, name: string) => parent.getObjectByName(name) as THREE.Mesh;
  const outfits = [...fleet.outfits];
  const pairings = fleet.pants.map(p => ({ ...p! }));
  assert.equal(new Set(pairings.map(p => p.length)).size, 2);
  assert.equal(new Set(pairings.map(p => p.color)).size, fleet.group.children.length);
  assert.equal(new Set(outfits).size, fleet.group.children.length);
  assert.ok(outfits.every(id => id !== settings.riderOutfit));
  const race = riding();
  const color = new THREE.Color();
  for (const [i, board] of fleet.group.children.entries()) {
    const kit = riderKits[outfits[i]];
    const dye = (name: string) => '#' + color.fromBufferAttribute(mesh(board, name).geometry.getAttribute('color'), 0).getHexString();
    assert.equal(dye('left-sleeve'), kit.sleeve);
    const pants = pantsColors[fleet.pants[i]!.color].color;
    assert.equal(dye('right-thigh'), pants);
    assert.equal(dye('rider-pelvis'), pants);
    assert.equal(dye('left-shin'), pairings[i].length === 'long' ? pants : '#cd8966');
    const cloth = mesh(board, 'rider-torso').geometry.attributes.position;
    assert.equal(cloth.usage, THREE.StaticDrawUsage);
  }
  fleet.update(race, race.opponents.cars, step);
  race.recover();
  fleet.update(race, race.opponents.cars, step);
  assert.deepEqual(fleet.outfits, outfits);
  assert.deepEqual(fleet.pants, pairings);
  const a = mesh(first, 'helmet-shell'), b = mesh(second, 'helmet-shell');
  assert.notEqual(a, b);
  assert.equal(a.geometry.index, b.geometry.index);
  assert.equal(a.geometry.attributes.position, b.geometry.attributes.position);
  assert.equal(a.geometry.attributes.normal, b.geometry.attributes.normal);
  assert.notEqual(a.geometry.attributes.color, b.geometry.attributes.color);
  assert.notDeepEqual(a.geometry.attributes.color.array, b.geometry.attributes.color.array);
  const visor = mesh(first, 'smoked-wraparound-visor');
  assert.equal(visor.geometry, mesh(second, visor.name).geometry);
  const driver = rivalDrivers('longboard')[1];
  const reference = new LongboardRider(driver.color, driver.vehicle, outfits[1], 'compact', undefined, fleet.pants[1]!.length, fleet.helmets[1]);
  reference.setPantsColor(fleet.pants[1]!.color);
  reference.group.getObjectByName('downhill-athlete')!.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const shared = mesh(second, node.name);
    assert.deepEqual(shared.geometry.index!.array, node.geometry.index!.array);
    for (const key of ['position', 'normal', 'color']) {
      assert.deepEqual(shared.geometry.attributes[key].array, node.geometry.attributes[key].array, node.name);
    }
  });
  const saved = a.geometry.attributes.color.array.slice();
  const previous = b.position.clone();
  a.position.x++;
  assert.ok(b.position.equals(previous));
  b.geometry.attributes.color.setX(0, 0);
  assert.deepEqual(a.geometry.attributes.color.array, saved);
  let disposed = 0;
  visor.geometry.addEventListener('dispose', () => disposed++);
  disposeObject(reference.group);
  disposeObject(fleet.group);
  assert.equal(disposed, 1);
});

test('rider geometry supports tuck, footbrake and colored opponents without a browser or WebGL', () => {
  const rider = new LongboardRider();
  assert.equal(rider.wheels.length, 4); assert.ok(rider.group.getObjectByName('full-face-helmet'));
  rider.group.updateMatrixWorld(true); const standing = new THREE.Box3().setFromObject(rider.group, true);
  for (let i = 0; i < 30; i++) rider.update(20, 0, 0, false, false, step, true);
  rider.group.updateMatrixWorld(true); const tucked = new THREE.Box3().setFromObject(rider.group, true);
  assert.ok(tucked.max.y < standing.max.y - 0.3); assert.ok(tucked.min.y >= -0.01);
  const rivals = new RivalCars('longboard'); assert.equal(rivals.group.children.length, 5);
  assert.ok(rivals.group.children.every(child => child.name === 'longboard-rider'));
  disposeObject(rider.group); disposeObject(rivals.group);
});
