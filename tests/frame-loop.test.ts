import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { PaintClock, RaceTimeline } from '../src/presentation.ts';
import { DOWNHILL_STAGE, getStage } from '../src/content/stages.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';

test('catch-up frames keep the last two complete snapshots and all camera damping steps', () => {
  const controls = { ...idleControls(), throttle: true, steering: .35 };
  for (const board of [false, true]) {
    const track = new Track(board ? DOWNHILL_STAGE : getStage('pine'));
    const start = () => {
      const race = new Race(track, board ? LONGBOARD : undefined);
      race.phase = 'racing'; race.speed = 22;
      return new RaceTimeline(race);
    };
    const batch = start(), single = start();
    let remainder = .093;
    batch.advance(remainder, controls);
    while (remainder >= 1 / 60) {
      single.advance(1 / 60, controls);
      remainder -= 1 / 60;
    }
    single.advance(remainder, controls);
    assert.deepEqual(batch.pose, single.pose);
    batch.advance(1 / 60, controls); single.advance(1 / 60, controls);
    assert.deepEqual(batch.pose, single.pose);
  }
});

test('skipped paints keep the same final interpolated driver, camera and opponent poses', () => {
  const track = new Track();
  const race = new Race(track);
  race.phase = 'racing';
  race.speed = 28;
  const timeline = new RaceTimeline(race);
  const displayed = timeline.pose;
  const controls = { ...idleControls(), throttle: true, steering: .25 };
  for (let i = 0; i < 5; i++) timeline.advance(1 / 120, controls);
  assert.equal(displayed.elapsed, 0, 'skipped paints leave the output buffer untouched');
  const final = timeline.pose;
  assert.equal(final, displayed);
  assert.ok(final.elapsed > 0);
  const other = new Race(track);
  other.phase = 'racing';
  other.speed = 28;
  const everyFrame = new RaceTimeline(other);
  for (let i = 0; i < 5; i++) {
    everyFrame.advance(1 / 120, controls);
    void everyFrame.pose;
  }
  assert.deepEqual(final, everyFrame.pose);
});

test('visibility and page cache restoration share one frame request', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callbacks = main.slice(main.indexOf('function stopFrames()'), main.indexOf("document.addEventListener('visibilitychange'"));
  let requests = 0;
  const context = vm.createContext({
    view: undefined, document: { hidden: false }, animationFrame: 0, performance, lastFrame: 0, dirty: false,
    frame() {}, requestAnimationFrame() { return ++requests; }, cancelAnimationFrame() {},
  });
  vm.runInContext(ts.transpile(callbacks, { target: ts.ScriptTarget.ES2022 }), context);
  context.resumeFrames();
  assert.equal(requests, 0);
  context.view = {};
  context.resumeFrames(); context.resumeFrames();
  assert.equal(requests, 1);
  context.stopFrames(); context.document.hidden = true; context.resumeFrames();
  assert.equal(requests, 1);
  context.document.hidden = false; context.resumeFrames();
  assert.equal(requests, 2);
});

// Run the real frame callback with DOM/GPU/audio sinks replaced. No app is booted.
function runFrames(hz: number, quality = 'standard') {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = main.slice(main.indexOf('function frame(now:'), main.indexOf('// Let the lightweight'));
  const race = new Race(new Track()); race.phase = 'racing';
  // Hold a constant speed under throttle so acceleration cannot mask interpolation jitter.
  race.speed = race.topSpeedKmh / 3.6;
  race.placeOnTrack(-2000);
  let now = 1000;
  const paints: { time: number; z: number }[] = [];
  const context = vm.createContext({
    race, track: race.track, input: { advance() {}, read: () => ({ ...idleControls(), throttle: true }), clear() {} },
    cameraInput: { setEnabled() {}, read() { return {}; } },
    settings: { quality }, document: { hidden: false },
    requestAnimationFrame() { return 1; }, animationFrame: 0, lastFrame: now, lastPaint: now,
    timeline: new RaceTimeline(race), paintClock: new PaintClock(), dirty: false,
    ui: { dialog: { open: false }, update() {}, toast() {} }, audio: { update() {}, silence() {} }, recordResult() {},
    view: { contextAvailable: true, freeCamera: { active: false, update() { return false; } },
      render: (state: Race, _controls: unknown, _dt: number, pose = state) => paints.push({ time: now, z: pose.position.z }) },
  });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  for (let i = 0; i < hz * 3; i++) {
    now = 1000 + (i + 1) * 1000 / hz;
    context.frame(now);
  }
  return paints;
}

test('the actual frame loop sustains the intended paint rate across display refresh rates', () => {
  for (const hz of [60, 90, 120, 144, 165]) for (const quality of ['standard', 'low']) {
    const paints = runFrames(hz, quality);
    const expected = quality === 'standard' ? 180 : 90;
    assert.ok(Math.abs(paints.length - expected) <= 1, `${hz} Hz / ${quality}: ${paints.length} paints in three seconds`);
  }
});

test('rendered position advances continuously instead of alternating physical tick sizes', () => {
  for (const hz of [60, 90, 120, 144, 165]) for (const quality of ['standard', 'low']) {
    const paints = runFrames(hz, quality).filter(paint => paint.time > 1100);
    const speeds = paints.slice(1).map((paint, i) => -(paint.z - paints[i].z) / ((paint.time - paints[i].time) / 1000));
    const variation = Math.max(...speeds) - Math.min(...speeds);
    assert.ok(variation < 0.01, `${hz} Hz / ${quality}: motion varies by ${variation.toFixed(3)} m/s`);
  }
});

test('a crash skips record saving, reveals a failure promptly and keeps only the visual effect animating', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = main.slice(main.indexOf('function frame(now:'), main.indexOf('// Let the lightweight'));
  const race = new Race(new Track(getStage('cloud-gates'))); race.start(); race.phase = 'racing';
  race.position.y = 0; race.speed = 100;
  let resultCalls = 0; let paints = 0; let delay = 0; let reveal: (() => void) | undefined;
  const context = vm.createContext({
    race, track: race.track, input: { advance() {}, read: () => ({ ...idleControls(), lift: -1 }), clear() {} },
    cameraInput: { setEnabled() {}, read() { return {}; } },
    settings: { quality: 'standard' }, document: { hidden: false },
    window: { setTimeout(callback: () => void, ms: number) { reveal = callback; delay = ms; return 1; } },
    requestAnimationFrame() { return 1; }, animationFrame: 0, lastFrame: 1000, lastPaint: 1000,
    timeline: new RaceTimeline(race), paintClock: new PaintClock(), dirty: false,
    ui: { dialog: { open: false }, update() {}, toast() {} }, audio: { update() {}, silence() {} },
    ghostRecords: { save() { assert.fail('a crash must not save a record'); } },
    recordResult(newRecord: boolean) { assert.equal(newRecord, false); resultCalls++; },
    view: { contextAvailable: true, animating: true, freeCamera: { active: false, update() { return false; } }, render() { paints++; } }, generation: 0,
  });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  context.frame(1020); assert.equal(race.crashed, true); assert.equal(delay, 1200);
  const elapsed = race.elapsed; const position = { ...race.position };
  for (let i = 0; i < 60; i++) context.frame(1040 + i * 20);
  assert.ok(paints > 50); assert.equal(race.elapsed, elapsed); assert.deepEqual(race.position, position);
  assert.equal(resultCalls, 0); reveal!(); assert.equal(resultCalls, 1);
});

for (const event of ['race', 'mixed'] as const) test('result screen waits three seconds after the finish transition in ' + event, () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = main.slice(main.indexOf('function frame(now:'), main.indexOf('// Let the lightweight'));
  const race = new Race(new Track(getStage('pine')), undefined, event); race.phase = 'racing';
  race.placeOnTrack(race.track.length - .1); race.speed = 65; race.elapsed = 5;
  race.splits = [1, 2, 3, 4].map(total => ({ time: 1, total, delta: 0 }));
  let now = 1000; let resultCalls = 0; let recordCalls = 0; let scheduledDelay = 0; let reveal: (() => void) | undefined;
  const context = vm.createContext({
    race, track: race.track, input: { advance() {}, read: () => idleControls(), clear() {} },
    cameraInput: { setEnabled() {}, read() { return {}; } },
    settings: { quality: 'standard' }, document: { hidden: false },
    window: { setTimeout(callback: () => void, delay: number) { reveal = callback; scheduledDelay = delay; return 1; } },
    requestAnimationFrame() { return 1; }, animationFrame: 0, lastFrame: now, lastPaint: now,
    timeline: new RaceTimeline(race), paintClock: new PaintClock(), dirty: false,
    ui: { dialog: { open: false }, update() {}, toast() {} }, audio: { update() {}, silence() {} },
    ghostRecords: { save(saved: Race) { assert.equal(event, 'race'); assert.equal(saved, race); recordCalls++; return true; } },
    saveEventRecord(saved: Race) { assert.equal(event, 'mixed'); assert.equal(saved, race); recordCalls++; return true; },
    recordResult(newRecord: boolean) { assert.equal(newRecord, true); resultCalls++; },
    view: { contextAvailable: true, freeCamera: { active: false, update() { return false; } }, render() {} }, generation: 0,
  });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  context.frame(1020);
  assert.ok(race.finishCoastRemaining > 0);
  assert.equal(recordCalls, 1, 'the PB and trajectory are saved at the finish, before the dialog delay');
  assert.equal(resultCalls, 0);
  assert.equal(scheduledDelay, 3000);
  reveal!();
  assert.equal(resultCalls, 1);
});
