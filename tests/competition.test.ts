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
  const active = context.race; active.start(); context.ui.onAction('event-race'); assert.equal(context.race, active);
  active.pause(); context.ui.onAction('event-mixed'); assert.equal(context.race, active);
});

test('the menu groups racing and exploration presets', () => {
  const presets = { race: ['classic', 'mtb', 'downhill', 'flight'], free: ['classic', 'mtb', 'downhill', 'mountain', 'flight'] };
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
  assert.equal(mixed.match(/data-action="event-/g)?.length, 10);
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
