import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { getVehicle } from '../src/content/vehicles.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { MIXED_GRID, MIXED_JET, mixedClass } from '../src/content/mixed.ts';
import { eventSelection } from '../src/content/modes.ts';
import { parseEvent } from '../src/content/events.ts';
import { getStage } from '../src/content/stages.ts';
import { capturePose, RaceTimeline } from '../src/presentation.ts';
import { settings } from '../src/settings.ts';
import { Track } from '../src/simulation/track.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { updateFlightHUD } from '../src/ui/flight-ui.ts';
import { competitionCourses, competitionDialog, updateCompetitionHUD } from '../src/ui/competition-ui.ts';

const straight = new Track({ ...getStage('pine'), points: [{ x: 0, y: 30, z: 0 }, { x: 0, y: 30, z: -360 }] });
const throttle = { ...idleControls(), throttle: true };
for (const vehicle of MIXED_GRID) test('mixed grid completes all checkpoints with ' + vehicle.name, () => {
  const race = new Race(straight, vehicle, 'mixed');
  const cars = race.opponents.cars;
  assert.equal(race.vehicleId, vehicle.id);
  const grid = [race.vehicle, ...cars.map(car => car.vehicle)];
  assert.equal(new Set(grid.map(v => v.id)).size, 6);
  assert.equal(new Set(grid.map(mixedClass)).size, 4);
  assert.ok(cars.every(car => car.active));
  const pilot = race.isMixedJet ? race : cars.find(c => c.vehicle.id === MIXED_JET)!;
  assert.ok(pilot.airborne && pilot.airHeight >= 9);
  race.phase = 'racing';
  for (let i = 0; i < 60 * 28 && race.phase === 'racing'; i++) {
    race.update(1 / 60, throttle);
    assert.ok(pilot.position.y >= 38.99 && pilot.position.y <= 48.01, String(pilot.position.y));
  }
  assert.equal(race.phase, 'finished');
  assert.equal(race.splits.length, race.checkpointCount);
  assert.ok(cars.every(car => car.distance > 140));
  assert.equal(race.standings.length, 6);
  assert.equal(race.rank, 1 + cars.filter(c => c.finishTime !== null && c.finishTime < race.elapsed).length);
  assert.equal(race.challenge.outcome, race.rank === 1 ? 'won' : 'complete');
  assert.equal(race.celebrating, race.isLongboard);
  assert.equal(race.finishCoastRemaining > 0, race.isLongboard);
  const results = competitionDialog('results', race, String)!;
  for (const entry of grid) assert.ok(results.includes(entry.name));
});

test('only the longboard has unlimited nitro in mixed races', () => {
  for (const vehicle of MIXED_GRID) {
    const race = new Race(straight, vehicle, 'mixed');
    race.phase = 'racing';
    race.update(1 / 60, { ...throttle, nitro: true });
    assert.ok(race.boosting, vehicle.id);
    assert.equal(race.nitro === 100, vehicle.mode === 'longboard', vehicle.id);
  }
});

test('AI ground and air entrants can all finish ahead of a stationary player', () => {
  const race = new Race(straight, getVehicle('apex'), 'mixed');
  race.phase = 'racing'; race.autoThrottle = false;
  for (let i = 0; i < 1200; i++) {
    race.update(1 / 60, idleControls());
    if (race.opponents.cars.every(car => car.finishTime !== null)) break;
  }
  assert.ok(race.opponents.cars.every(car => car.finishTime !== null));
  assert.equal(race.rank, 6);
});

test('mixed jet can climb, turn, roll and recover without road contact or shortcuts', () => {
  const meet = eventSelection('mixed', 'flight', 'cloud-gates', MIXED_JET);
  const race = new Race(new Track(meet.stage), meet.vehicle, 'mixed');
  assert.equal(meet.mode, 'classic');
  assert.equal(race.track.definition.flight, undefined);
  assert.ok(competitionCourses(race).every(s => !s.venue && !s.flight && !s.downhill && !s.jumps?.length));
  race.phase = 'racing';
  const heading = race.heading;
  assert.ok(race.rollFlight());
  for (let i = 0; i < 100; i++) race.update(1 / 60, { ...throttle, steering: .2, lift: 1 });
  assert.ok(race.airHeight > 12 && race.airHeight <= 18.01);
  assert.notEqual(race.heading, heading);
  assert.ok(Math.abs(race.flightRoll) > 6);
  race.recover();
  assert.equal(race.flightRoll, 0);
  assert.equal(race.penalty, 5);
  assert.ok(Math.abs(race.airHeight - 9) < .01);
});

test('rival models follow the chosen seats and the jet stays above the road', t => {
  const race = new Race(straight, getVehicle('falcon'), 'mixed');
  race.phase = 'racing';
  const view = new RivalCars(race.vehicleMode, false, false, race.vehicleId);
  t.after(() => disposeObject(view.group));
  race.update(1 / 60, throttle);
  view.update(race, capturePose(race).rivals, 1 / 60);
  assert.equal(view.group.children.length, 5);
  const jet = view.group.children[race.opponents.cars.findIndex(c => c.vehicle.id === MIXED_JET)];
  assert.ok(jet.getObjectByName('fighter-airframe'));
  assert.ok(jet.position.y > 38);
  assert.ok(view.group.getObjectByName('downhill-athlete'));
});

test('mixed garage swaps all classes and remembers them separately from normal events', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track();
  const context = vm.createContext({
    Track, Race, RaceTimeline, eventSelection, getVehicle, AIRCRAFT, parseEvent, race: new Race(track), track,
    settings: { ...settings, stageId: 'depot', vehicleId: 'apex', flightVehicleId: 'tomcat' },
    ui: { closeDialog() {}, setSelection() {}, toast() {}, dialog: {open: true, dataset: {page:'garage'}} },
    view: { contextAvailable: true, setStage() {}, setVehicle() {}, reset() {} },
    saveSettings() {}, audio: { reset() {} }, input: { clear() {} },
    performance: { now: () => 1000 }, lastFrame: 0, dirty: false,
  });
  vm.runInContext(ts.transpile(source.slice(source.indexOf('function setRaceMode('), source.indexOf('input.onCommand =')), { target: ts.ScriptTarget.ES2022 }), context);
  const { onAction, onSelect } = context.ui;
  onAction('event-mixed');
  assert.equal(context.race.eventId, 'mixed');
  const garage = competitionDialog('garage', context.race, String)!;
  for (const id of ['apex', 'longboard', 'falcon', MIXED_JET]) {
    assert.ok(garage.includes(`data-vehicle="${id}"`));
    onSelect('vehicle', id);
    assert.equal(context.race.vehicleId, id);
  }
  onSelect('stage', 'valley');
  onAction('event-race', 'classic');
  assert.equal(context.race.stageId, 'depot');
  assert.equal(context.race.vehicleId, 'apex');
  onAction('event-race', 'flight');
  assert.equal(context.race.vehicleId, 'tomcat');
  onAction('event-mixed');
  assert.equal(context.race.vehicleId, MIXED_JET);
  assert.equal(context.race.stageId, 'valley');
});

test('mixed aircraft can pass directly over a car without a ground impact', () => {
  const race = new Race(straight, MIXED_GRID.find(v => v.id === MIXED_JET), 'mixed');
  race.phase = 'racing';
  const car = race.opponents.cars[0];
  car.lane = car.targetLane = 0;
  race.placeOnTrack(car.distance - 2);
  race.speed = 48;
  for (let i = 0; i < 12; i++) race.update(1 / 60, throttle);
  assert.ok(race.distance > car.distance + 4);
  assert.equal(race.integrity, 100);
  assert.ok(race.speed >= 48 && car.speed < 3);
});

test('mixed jet instruments show road checkpoints and lift, without any flight gates or time limit', t => {
  const previous = globalThis.document;
  const labels = new Map(['#event-title', '#event-detail', '#drive-state'].map(key => [key, {textContent: ''}]));
  const buttons = [{ disabled: true }, { disabled: true }];
  globalThis.document = {
    querySelector(selector: string) { return labels.get(selector) ?? null; },
    querySelectorAll() { return buttons; },
  } as unknown as Document;
  t.after(() => {
    if (previous) globalThis.document = previous;
    else Reflect.deleteProperty(globalThis, 'document');
  });
  const race = new Race(straight, MIXED_GRID.find(v => v.id === MIXED_JET), 'mixed');
  race.phase = 'racing';
  updateFlightHUD(race); updateCompetitionHUD(race);
  assert.match(labels.get('#event-title')!.textContent, /混合竞速 · 第 .* 名/);
  assert.match(labels.get('#event-detail')!.textContent, /飞机 · 检查点/);
  assert.match(labels.get('#drive-state')!.textContent, /离地 9.0 m/);
  assert.ok(buttons.every(button => !button.disabled));
  race.pause(); updateFlightHUD(race);
  assert.ok(buttons.every(button => button.disabled));
});
