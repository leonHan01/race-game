import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { EVENT_IDS, eventStageAllowed, parseEvent } from '../src/content/events.ts';
import { eventSelection } from '../src/content/modes.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { competitionDialog, competitionCourses } from '../src/ui/competition-ui.ts';
import { settings } from '../src/settings.ts';
import { selectShowroomVehicle, showroomFinish, showroomModels } from '../src/ui/showroom-catalog.ts';
import { bestEventRecord, eventRecordKey, saveEventRecord } from '../src/event-records.ts';

test('all event types match compatible courses, keep standard driving disciplines, and reject invalid IDs', () => {
  assert.deepEqual(EVENT_IDS, ['race', 'mixed', 'free']); assert.equal(parseEvent('__proto__'), 'race'); assert.equal(parseEvent(null), 'race');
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

test('real menu actions select each event and block changes during play', () => {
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
  const previous = { stage: context.settings.stageId, vehicle: context.settings.vehicleId };
  context.ui.onAction('event-race', 'mini');
  assert.equal(context.race.stageId, 'desktop');
  assert.equal(context.race.mode, 'mini');
  vm.runInContext(ts.transpile(source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onDoubleSpace =')),
    { target: ts.ScriptTarget.ES2022 }), context);
  context.ui.onSelect('stage', 'mini-home');
  context.ui.onSelect('vehicle', 'g63');
  assert.equal(context.settings.miniStageId, 'mini-home');
  assert.equal(context.track.definition.id, 'mini-home');
  assert.equal(context.settings.stageId, previous.stage);
  context.ui.onAction('event-race', 'classic');
  assert.equal(context.race.stageId, previous.stage);
  assert.equal(context.race.vehicleId, previous.vehicle);
  context.ui.onAction('event-race', 'mini');
  assert.equal(context.race.vehicleId, 'g63');
  assert.equal(context.race.stageId, 'mini-home');
  const active = context.race; active.start(); context.ui.onAction('event-race'); assert.equal(context.race, active);
  active.pause(); context.ui.onAction('event-mixed'); assert.equal(context.race, active);
});

test('using a showroom preview returns from the garage to the menu with the chosen race vehicle and paint', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const track = new Track();
  let saved = 0;
  const context = vm.createContext({
    Track, Race, RaceTimeline, eventSelection, selectShowroomVehicle, track, race: new Race(track),
    settings: { ...settings, stageId: 'alpine', vehicleId: 'falcon' }, saveSettings() { saved++; },
    input: { clear() {} }, audio: { reset() {} }, performance, returnToGarage: false,
    ui: {
      dialog: { open: true, dataset: { page: 'garage' }, removeAttribute() {} },
      openShowroom() { this.dialog.dataset.page = 'showroom'; },
      closeDialog() { this.dialog.open = false; }, toast() {}, setSelection(race: Race) { this.selected = race; },
    },
    view: {
      contextAvailable: true, openShowroom() {}, closeShowroom() { this.showroom = undefined; },
      setVehicle(vehicle: Race['vehicle']) { this.vehicle = vehicle; }, setStage() {}, reset() {},
    },
  });
  const handlers = source.slice(source.indexOf('function closeDialog('), source.indexOf('ui.onSetting ='));
  vm.runInContext(ts.transpile(handlers, { target: ts.ScriptTarget.ES2022 }), context);
  context.ui.onAction('showroom');
  assert.ok(context.returnToGarage);
  const finish = showroomFinish(showroomModels.findIndex(v => v.id === 'gt3rpinky'), 0);
  context.view.showroom = { selection: { finish, spray: 'team:swift', sprayPhoto: false } };
  context.ui.onAction('showroom-use');
  assert.equal(context.view.showroom, undefined);
  assert.equal(context.ui.dialog.open, false);
  assert.equal(context.ui.selected, context.race);
  assert.equal(context.view.vehicle, context.race.vehicle);
  assert.equal(context.race.phase, 'menu');
  assert.equal(context.race.stageId, 'alpine');
  assert.equal(context.race.vehicleId, 'gt3rpinky');
  assert.equal(context.settings.vehicleId, 'gt3rpinky');
  assert.equal(context.settings.spray, 'team:swift');
  assert.equal(context.settings.sprayPhoto, false);
  assert.equal(saved, 1);

  // Closing a second preview normally must leave the confirmed choice intact.
  context.ui.dialog.open = true;
  context.ui.dialog.dataset.page = 'showroom';
  context.view.showroom = { selection: { finish: showroomFinish(0, 0), spray: 'none', sprayPhoto: true } };
  context.ui.onAction('close');
  assert.equal(context.race.vehicleId, 'gt3rpinky');
  assert.equal(context.settings.spray, 'team:swift');
  assert.equal(saved, 1);

  // Resolve every choice through the same saved selection used by the menu.
  for (const eventId of EVENT_IDS) for (const [index, vehicle] of showroomModels.entries()) {
    const target = context.settings = { ...settings, eventId };
    const mode = selectShowroomVehicle(target, { finish: showroomFinish(index, 0), spray: 'none', sprayPhoto: true });
    const selection = context.savedSelection(mode);
    assert.equal(selection.vehicle.id, vehicle.id);
    assert.equal(target.eventId, eventId === 'mixed' || vehicle.suspension ? 'mixed' : 'race');
    assert.ok(eventStageAllowed(target.eventId, selection.stage));
  }
});

test('showroom paint choices distinguish team wraps, factory paint and solid colours', () => {
  const target = { ...settings, teamWrap: false };
  const index = showroomModels.findIndex(v => v.id === 'aventador');
  for (const paint of ['team', 0, 2] as const) {
    selectShowroomVehicle(target, { finish: showroomFinish(index, paint), spray: 'none', sprayPhoto: true });
    assert.equal(target.teamWrap, paint === 'team');
    assert.equal(target.livery, paint === 'team' ? 0 : paint);
  }
});

test('the menu groups racing and exploration presets', () => {
  const presets = { race: ['classic', 'mini', 'mtb', 'downhill', 'flight'], free: ['classic', 'mtb', 'downhill', 'mountain', 'flight'] };
  for (const [eventId, modes] of Object.entries(presets)) for (const mode of modes) {
    const menu = competitionDialog('events', { phase: 'menu', mode, eventId } as Race, String)!;
    assert.ok(menu.includes(`data-action="event-${eventId}" data-mode="${mode}" aria-pressed="true"`));
    assert.equal(menu.match(/aria-pressed="true"/g)?.length, 1);
    assert.equal(menu.includes('data-action="spectate"'), eventId === 'race');
    assert.equal(menu.includes('data-action="spectate-ai"'), eventId === 'race');
    assert.doesNotMatch(menu, / disabled|undefined|NaN/);
  }
  const mixed = competitionDialog('events', { phase: 'menu', eventId: 'mixed' } as Race, String)!;
  assert.match(mixed, /data-action="event-mixed" +aria-pressed="true"/);
  assert.equal(mixed.match(/aria-pressed="true"/g)?.length, 1);
  assert.doesNotMatch(mixed, /data-action="spectate(-ai)?"/);
  assert.equal(mixed.match(/data-action="event-/g)?.length, 11);
});

test('mixed race times remain compatible with previous records and only completed improvements replace them', t => {
  const previous = globalThis.localStorage;
  const values = new Map<string, string>();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } as Storage;
  t.after(() => {
    if (previous) globalThis.localStorage = previous;
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const race = { eventId: 'mixed', isMixed: true, phase: 'finished', totalTime: 75, checkpointCount: 1,
    splits: [{}], stageId: 'pine', vehicleId: 'falcon', difficulty: 'medium', autoThrottle: false } as Race;
  const key = 'dustline-event-v1-mixed-solo-dustline-best-v3-pine-falcon-medium-manual';
  values.set(key, JSON.stringify({ score: 0, time: 80 }));
  assert.equal(eventRecordKey(race), key);
  assert.equal(bestEventRecord(race)?.time, 80);
  assert.equal(saveEventRecord({ ...race, splits: [] } as Race), false);
  assert.equal(saveEventRecord(race), true);
  assert.equal(saveEventRecord(race), false);
  assert.equal(bestEventRecord(race)?.time, 75);
});
