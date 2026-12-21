import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { getVehicle, VEHICLES, LONGBOARDS, MOUNTAIN_BIKES, OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { MIXED_SPEED, isMixedAircraft, mixedRivals, mixedVehicle } from '../src/content/mixed.ts';
import { eventRecordKey } from '../src/event-records.ts';
import { bindFreeGarage } from '../src/ui/free-ui.ts';
import { mountainBikeDialog } from '../src/ui/mountain-bike-ui.ts';
import { eventSelection } from '../src/content/modes.ts';
import { parseEvent } from '../src/content/events.ts';
import { getStage } from '../src/content/stages.ts';
import { capturePose, RaceTimeline } from '../src/presentation.ts';
import { settings } from '../src/settings.ts';
import { Track } from '../src/simulation/track.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Opponents } from '../src/simulation/opponents.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { updateFlightHUD } from '../src/ui/flight-ui.ts';
import { competitionCourses, competitionDialog, updateCompetitionHUD } from '../src/ui/competition-ui.ts';

const MIXED_JET = 'kestrel';
const originalStarters = ['falcon', 'apex', 'longboard', MIXED_JET, 'ember', 'vortex'].map(id => mixedVehicle(id));
const straight = new Track({ ...getStage('pine'), points: [{ x: 0, y: 30, z: 0 }, { x: 0, y: 30, z: -360 }] });
const throttle = { ...idleControls(), throttle: true };

// Keep the original handling and contact scenarios independent of the random draw.
function originalRace(vehicle: typeof originalStarters[number]) {
  const race = new Race(straight, vehicle, 'mixed');
  race.opponents = new Opponents(straight, vehicle.mode, originalStarters.filter(v => v !== vehicle));
  return race;
}

test('mixed draw can select every other vehicle, including shared car and aircraft IDs', () => {
  const all = [...VEHICLES, ...LONGBOARDS, ...MOUNTAIN_BIKES, ...OFFROAD_VEHICLES, ...AIRCRAFT]
    .map(v => mixedVehicle(v.id, AIRCRAFT.includes(v)));
  for (const player of all) {
    const pool = all.filter(v => v !== player);
    const seen = new Set();
    for (let i = 0; i < pool.length; i++) {
      const draw = mixedRivals(player.mixedId, 5, () => (i + .5) / pool.length);
      assert.equal(new Set(draw).size, 5);
      assert.ok(!draw.includes(player));
      seen.add(draw[0]);
    }
    assert.deepEqual(seen, new Set(pool));
  }
});

test('mixed grid separates multiple aircraft and refreshes wheel data on a new draw', () => {
  const race = new Race(straight, getVehicle('apex'), 'mixed');
  const timeline = new RaceTimeline(race);
  for (const ids of [['flight:falcon', 'sword', 'cloud', 'carpet', 'tomcat'], ['mtb', 'g63', 'falcon', 'longboard', 'mtb-xc']]) {
    const lineup = ids.map(id => mixedVehicle(id));
    race.opponents = new Opponents(straight, race.vehicleMode, lineup);
    timeline.reset();
    const pilots = race.opponents.cars.filter(c => isMixedAircraft(c.vehicle));
    assert.equal(new Set(pilots.map(c => c.airHeight)).size, pilots.length);
    for (const pilot of pilots) assert.ok(pilot.airborne && pilot.airHeight >= 9 && pilot.airHeight <= 18);
    for (const [i, car] of race.opponents.cars.entries()) {
      assert.equal(car.vehicle, lineup[i]);
      assert.equal(timeline.pose.rivals[i].ride?.travel.length, car.ride?.travel.length);
      assert.equal(Boolean(car.ride), !isMixedAircraft(car.vehicle));
    }
  }
});

for (const vehicle of originalStarters) test('mixed grid completes all checkpoints with ' + vehicle.name, () => {
  const race = originalRace(vehicle);
  const cars = race.opponents.cars;
  assert.equal(race.vehicleId, vehicle.id);
  const grid = [race.vehicle, ...cars.map(car => car.vehicle)];
  assert.equal(new Set(grid).size, 6);
  assert.ok(cars.every(car => car.active));
  const pilots = [race, ...cars].filter(driver => isMixedAircraft(driver.vehicle));
  for (const pilot of pilots) assert.ok(pilot.airborne && pilot.airHeight >= 9);
  race.phase = 'racing';
  for (let i = 0; i < 60 * 28 && race.phase === 'racing'; i++) {
    race.update(1 / 60, throttle);
    for (const pilot of pilots) assert.ok(pilot.position.y >= 38.99 && pilot.position.y <= 48.01, String(pilot.position.y));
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

test('only the longboard has unlimited nitro among the original six starters', () => {
  for (const vehicle of originalStarters) {
    const race = new Race(straight, vehicle, 'mixed');
    race.phase = 'racing';
    race.update(1 / 60, { ...throttle, nitro: true });
    assert.ok(race.boosting, vehicle.id);
    assert.equal(race.nitro === 100, vehicle.mode === 'longboard', vehicle.id);
  }
});

test('AI ground and air entrants can all finish ahead of a stationary player', () => {
  const race = originalRace(mixedVehicle('apex'));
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
  const race = originalRace(mixedVehicle('falcon'));
  race.phase = 'racing';
  const view = new RivalCars(race.vehicleMode, false, false, race.opponents.cars);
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
  const tabs = [...garage.matchAll(/data-free-category="/g)].map(() => ({
    click() {}, setAttribute() {},
    addEventListener(_: string, fn: () => void) { this.click = fn; },
  }));
  const grid = { innerHTML: '' };
  bindFreeGarage({ querySelectorAll: () => tabs, querySelector: (s: string) => s === '.catalog-grid' ? grid : null } as unknown as HTMLDialogElement, context.race);
  const catalogs = [VEHICLES.filter(v => v.mode === 'car'), VEHICLES.filter(v => v.mode === 'motorcycle'),
    MOUNTAIN_BIKES, LONGBOARDS, OFFROAD_VEHICLES, AIRCRAFT];
  const records = new Set<string>();
  assert.equal(tabs.length, catalogs.length);
  tabs.forEach((tab, i) => {
    tab.click();
    const cards = [...grid.innerHTML.matchAll(/data-vehicle="([^"]+)" data-mode="([^"]+)"/g)];
    assert.deepEqual(cards.map(m => m[1]).sort(), catalogs[i].map(v => v.id).sort());
    for (const [, id, mode] of cards) {
      onSelect('vehicle', id, mode);
      const race: Race = context.race;
      assert.equal(race.eventId, 'mixed');
      assert.equal(race.vehicle.name, catalogs[i].find(v => v.id === id)!.name);
      assert.equal(race.vehicle.topSpeed, MIXED_SPEED);
      assert.equal(race.isAircraft, mode === 'flight');
      assert.equal(mixedVehicle(context.settings.mixedVehicleId), race.vehicle);
      assert.equal(race.opponents.cars.length, 5);
      assert.ok(race.opponents.cars.every(c => c.vehicle !== race.vehicle));
      assert.equal(new Set(race.opponents.cars.map(c => c.vehicle)).size, 5);
      assert.ok(competitionCourses(race).includes(race.track.definition));
      assert.equal(mountainBikeDialog('garage', race, String), null);
      records.add(eventRecordKey(race));
    }
  });
  assert.equal(records.size, catalogs.flat().length);
  onSelect('vehicle', 'falcon', 'flight');
  onSelect('stage', 'valley');
  assert.equal(context.race.isAircraft, true);
  assert.match(competitionDialog('garage', context.race, String)!, /data-vehicle="falcon" data-mode="flight"\s+aria-pressed="true"/);
  onAction('event-race', 'classic');
  assert.equal(context.race.stageId, 'depot');
  assert.equal(context.race.vehicleId, 'apex');
  onAction('event-race', 'flight');
  assert.equal(context.race.vehicleId, 'tomcat');
  onAction('event-mixed');
  assert.equal(context.race.vehicleId, 'falcon');
  assert.equal(context.race.isAircraft, true);
  assert.equal(context.race.stageId, 'valley');
});

test('mixed aircraft can pass directly over a car without a ground impact', () => {
  const race = originalRace(mixedVehicle(MIXED_JET));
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
  const race = originalRace(mixedVehicle(MIXED_JET));
  race.phase = 'racing';
  updateFlightHUD(race); updateCompetitionHUD(race);
  assert.match(labels.get('#event-title')!.textContent, /混合竞速 · 第 .* 名/);
  assert.match(labels.get('#event-detail')!.textContent, /飞机 · 检查点/);
  assert.match(labels.get('#drive-state')!.textContent, /离地 9.0 m/);
  assert.ok(buttons.every(button => !button.disabled));
  race.pause(); updateFlightHUD(race);
  assert.ok(buttons.every(button => button.disabled));
});
