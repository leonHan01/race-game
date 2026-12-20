import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { getStage } from '../src/content/stages.ts';
import { GhostRecords } from '../src/ghost-records.ts';
import { spectatorEntries, spectatorFocus, spectatorStandings } from '../src/simulation/spectator.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';

const createRace = () => new Race(new Track({ ...getStage('pine'), points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -120 }] }));
function replay(duration: number) {
  const race = createRace(); race.start(); race.phase = 'racing';
  race.elapsed = duration; race.placeOnTrack(race.track.length); race.phase = 'finished';
  race.ghost.record(race, false, true);
  return race.ghost.finish(race)!;
}

function replayControls(showGhosts: boolean) {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const race = createRace();
  const loads: Race['spectatorMode'][] = [];
  const context = vm.createContext({
    race, settings: { mode: 'classic', difficulty: 'hard', autoThrottle: false, showGhosts },
    recording: { stop() {} },
    ui: { closeDialog() {}, setSelection() {} }, input: { clear() {} }, audio: { reset() {}, unlock() {} },
    view: { contextAvailable: true, reset() {} }, timeline: { reset() {} }, performance: { now: () => 0 },
    generation: 0, lastFrame: 0, dirty: false, wasPausedForDialog: false,
    ghostRecords: { async load() { loads.push(race.spectatorMode); return [replay(12)]; } },
  });
  const actions = source.slice(source.indexOf('function start('), source.indexOf('ui.onSelect ='));
  vm.runInContext(ts.transpile(actions, { target: ts.ScriptTarget.ES2022 }), context);
  return { race, loads, onAction: context.ui.onAction, toggle(enabled: boolean) {
    context.settings.showGhosts = enabled;
    context.ui.onSetting('showGhosts');
  } };
}

test('hidden ghosts skip loading, discard late reads and leave recording and spectator replays intact', async () => {
  const { race, loads, onAction, toggle } = replayControls(false);
  onAction('start');
  assert.deepEqual(loads, []);
  race.pause();
  toggle(true);
  assert.ok(race.ghost.loading);
  toggle(false);
  await Promise.resolve();
  assert.equal(race.ghost.loading, false);
  assert.equal(race.ghost.replays.length, 0);
  toggle(true);
  await Promise.resolve();
  assert.equal(race.ghost.replays.length, 1);
  toggle(false);
  assert.equal(race.ghost.replays.length, 0);
  race.elapsed = 10; race.placeOnTrack(race.track.length); race.phase = 'finished';
  race.ghost.record(race, false, true);
  assert.equal(race.ghost.finish(race)?.duration, 10);
  onAction('home'); onAction('spectate');
  await Promise.resolve();
  assert.deepEqual(loads, [null, null, 'history']);
  assert.equal(race.ghost.replays.length, 1);
});

test('AI viewing skips history on start and restart, and leaving restores normal race loading', async () => {
  const { race, loads, onAction } = replayControls(true);
  onAction('spectate'); onAction('home'); onAction('spectate-ai');
  await Promise.resolve(); // A pending historical load must not add a sixth entrant.
  assert.equal(race.spectatorMode, 'ai');
  assert.equal(race.spectating, true);
  assert.equal(race.difficulty, 'hard');
  assert.equal(race.ghost.loading, false);
  assert.equal(spectatorEntries(race).length, 5);
  race.spectatorTarget = 3;
  race.pause();
  assert.match(competitionDialog('pause', race, String)!, /继续观赛.*重新观赛/s);
  onAction('restart');
  assert.equal(race.spectatorMode, 'ai');
  assert.equal(race.spectatorTarget, -1);
  assert.equal(race.phase, 'countdown');
  assert.deepEqual(loads, ['history']);
  onAction('home');
  assert.equal(race.spectating, false);
  onAction('start');
  assert.deepEqual(loads, ['history', null]);
});

test('automatic AI coverage follows the unfinished leader, then the winner unless a target is pinned', () => {
  const race = createRace();
  race.spectatorMode = 'ai';
  race.phase = 'racing';
  race.opponents.cars.forEach((car, i) => { car.finishTime = [9, 8, 7, 6, null][i]; });
  assert.equal(spectatorFocus(race).index, 4);
  race.opponents.cars[4].finishTime = 10;
  race.update(1 / 60, idleControls());
  assert.equal(race.phase, 'finished');
  assert.equal(spectatorFocus(race).index, 3);
  assert.equal(new GhostRecords().save(race), false);
  race.spectatorTarget = 1;
  assert.equal(spectatorFocus(race).index, 1);
});

test('spectating ignores driving, waits for history, pauses, and finishes all AI without saving', () => {
  const race = createRace(); race.spectating = true; race.start(); race.phase = 'racing';
  race.ghost.loading = true; race.update(1 / 60, idleControls());
  assert.equal(race.elapsed, 0);
  race.ghost.setReplays([]);
  const position = { ...race.position };
  for (let i = 0; i < 120; i++) race.update(1 / 60, { ...idleControls(), throttle: true, steering: 1 });
  assert.deepEqual(race.position, position); assert.equal(race.speed, 0);
  assert.ok(race.opponents.cars.some(car => car.speed > 0));
  race.pause(); const elapsed = race.elapsed; race.update(1, idleControls()); assert.equal(race.elapsed, elapsed); race.resume();
  for (let i = 0; i < 6000 && race.phase !== 'finished'; i++) race.update(1 / 60, idleControls());
  assert.equal(race.phase, 'finished'); assert.ok(race.opponents.cars.every(car => car.finishTime !== null));
  assert.equal(new GhostRecords().save(race), false);
  race.start(); assert.equal(race.elapsed, 0); assert.ok(race.opponents.cars.every(car => car.finishTime === null));
});

test('manual focus only samples the selected entry and automatic focus preserves ties', () => {
  const race = createRace();
  race.ghost.setReplays([replay(8), replay(10)]);
  const sample = race.ghost.sample.bind(race.ghost);
  const calls: number[] = [];
  race.ghost.sample = (t, i = 0) => { calls.push(i); return sample(t, i); };
  race.spectatorTarget = 2;
  assert.equal(spectatorFocus(race).index, 2);
  assert.deepEqual(calls, []);
  race.spectatorTarget = 6;
  assert.equal(spectatorFocus(race).index, 6);
  assert.deepEqual(calls, [1]);
  race.spectatorTarget = -1;
  for (const car of race.opponents.cars) car.distance = 0;
  assert.equal(spectatorFocus(race).index, 0);
  for (const car of race.opponents.cars) car.finishTime = 2;
  assert.equal(spectatorFocus(race, 9).index, 6);
  assert.equal(spectatorFocus(race, 11).index, 0);
});

test('all five historical runs participate, remain at the finish, and can be selected', () => {
  const race = createRace(); race.spectating = true; race.start(); race.phase = 'racing';
  race.ghost.setReplays([10, 20, 30, 40, 50].map(replay));
  race.opponents.cars.forEach(car => { car.finishTime = 5; car.distance = race.track.length; });
  race.elapsed = 25; race.update(1 / 60, idleControls());
  assert.equal(race.phase, 'racing'); assert.equal(spectatorEntries(race).length, 10);
  assert.equal(spectatorStandings(race).filter(entry => entry.finishTime !== null).length, 7);
  assert.equal(spectatorFocus(race).index, 7);
  race.spectatorTarget = 5; assert.equal(spectatorFocus(race).distance, race.track.length);
  race.elapsed = 50; race.update(1 / 60, idleControls()); assert.equal(race.phase, 'finished');
});
