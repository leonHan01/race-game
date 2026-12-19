import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { FlightMotion, flightGroundClearance, flightBank } from '../src/simulation/flight.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { GhostRecords } from '../src/ghost-records.ts';
import { saveEventRecord } from '../src/event-records.ts';
import { flightDialog } from '../src/ui/flight-ui.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';
import { FlightCrashEffect } from '../src/render/flight-crash.ts';
import { disposeObject } from '../src/render/dispose.ts';

const STEP = 1 / 60;
const flight = (stage = FLIGHT_STAGES[0], event: 'race' | 'survival' | 'air-obstacles' | 'elimination' = 'race') => {
  const race = new Race(new Track(stage), undefined, event); race.start(); race.phase = 'racing'; return race;
};

test('aircraft can fly below eight metres but contact immediately crashes every air route', () => {
  for (const stage of FLIGHT_STAGES) {
    const race = flight(stage); race.position.y = stage.flight!.floor + 4; race.speed = 100;
    for (let i = 0; i < 30; i++) race.update(STEP, idleControls());
    assert.equal(race.crashed, false); assert.equal(race.position.y, stage.flight!.floor + 4);
    for (let i = 0; i < 180 && !race.crashed; i++) race.update(STEP, { ...idleControls(), lift: -1, nitro: true });
    assert.equal(race.crashed, true, stage.id); assert.equal(race.phase, 'finished'); assert.equal(race.challenge.outcome, 'lost');
    assert.equal(race.integrity, 0); assert.equal(race.speed, 0); assert.equal(race.boosting, false);
    assert.equal(race.airborne, false); assert.equal(race.flight.verticalSpeed, 0); assert.equal(race.finishCoastRemaining, 0);
    assert.ok(race.position.y >= stage.flight!.floor && race.position.y < stage.flight!.floor + 2);
    assert.equal(race.standings.find(row => row.player)!.finishTime, null);
    const snapshot = JSON.stringify([race.position, race.elapsed, race.penalty, race.splits, race.opponents.cars]);
    race.update(5, { ...idleControls(), lift: 1, throttle: true, nitro: true }); race.recover(); race.resume();
    assert.equal(JSON.stringify([race.position, race.elapsed, race.penalty, race.splits, race.opponents.cars]), snapshot);
    race.start(); assert.equal(race.crashed, false); assert.equal(race.integrity, 100); assert.equal(race.airborne, true);
    assert.equal(race.challenge.outcome, 'playing'); assert.equal(race.position.y, race.track.sample(0).y);
  }
});

test('nose and banked wingtips contact the surface above the level-flight belly and cannot tunnel', () => {
  assert.ok(flightGroundClearance(-0.4) > flightGroundClearance(0) + 1);
  assert.ok(flightGroundClearance(0, 0.32) > flightGroundClearance(0) + 0.4);
  assert.equal(flightGroundClearance(0, 0.32), flightGroundClearance(0, -0.32));
  const motion = new FlightMotion(); motion.verticalSpeed = -22;
  const position = { x: 0, y: 1.5, z: 0 };
  const fraction = motion.update(0.1, position, 150, -1, 0, 90);
  assert.ok(fraction !== null && fraction >= 0 && fraction < 1);
  assert.equal(position.y, flightGroundClearance(motion.pitch));
  const grounded = new FlightMotion(); const point = { x: 0, y: 0, z: 0 };
  assert.equal(grounded.update(STEP, point, 0, 1, 0, 90), 0, 'throttle/lift cannot escape an existing contact');
});

test('the steeper turn bank crashes a low wingtip even when the belly remains clear', () => {
  const level = flight(); level.position.y = 1.2; level.speed = 180;
  for (let tick = 0; tick < 30; tick++) level.update(STEP, idleControls());
  assert.equal(level.crashed, false);
  for (const steering of [-1, 1]) {
    const race = flight(); race.position.y = 1.2; race.speed = 180;
    for (let tick = 0; tick < 30 && !race.crashed; tick++) race.update(STEP, { ...idleControls(), steering });
    assert.equal(race.crashed, true);
    assert.ok(race.position.y > 1 && race.position.y < 1.8);
    assert.equal(race.position.y, flightGroundClearance(race.pitch, flightBank(race.steerVisual)));
  }
});

test('crash outcomes never save race or challenge records or present a successful finish', () => {
  const previous = globalThis.localStorage; const data = new Map<string, string>();
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } as Storage;
  try {
    const records = new GhostRecords();
    for (const event of ['race', 'survival', 'air-obstacles', 'elimination'] as const) {
      const race = flight(event === 'elimination' ? FLIGHT_STAGES[2] : FLIGHT_STAGES[0], event);
      race.position.y = 2; race.speed = 120;
      for (let i = 0; i < 180 && !race.crashed; i++) race.update(STEP, { ...idleControls(), lift: -1 });
      assert.equal(race.crashed, true, event); assert.equal(race.challenge.outcome, 'lost');
      assert.equal(race.ghost.finish(race), null); assert.equal(records.save(race), false); assert.equal(saveEventRecord(race), false);
      assert.equal(competitionDialog('results', race, String), null);
      const result = flightDialog('results', race, String)!;
      assert.match(result, /飞机坠毁/); assert.match(result, /重新起飞/); assert.doesNotMatch(result, /金牌|新的个人最佳|挑战完成/);
    }
    assert.equal(data.size, 0);
  } finally { if (previous) globalThis.localStorage = previous; else delete (globalThis as { localStorage?: Storage }).localStorage; }
});

test('ground contact is deterministic across display rates and respects countdown and pause', () => {
  const runs = [30, 60, 144].map(fps => {
    const race = flight(); race.position.y = 4; race.speed = 120; const timeline = new RaceTimeline(race);
    race.pause(); const position = { ...race.position };
    timeline.advance(1, { ...idleControls(), lift: -1 }); assert.deepEqual(race.position, position); assert.equal(race.crashed, false);
    race.resume();
    for (let frame = 0; frame < fps * 3; frame++) timeline.advance(1 / fps, { ...idleControls(), lift: -1 });
    assert.equal(race.crashed, true);
    return [race.elapsed, race.position, race.pitch];
  });
  assert.deepEqual(runs[0], runs[1]); assert.deepEqual(runs[1], runs[2]);
  const race = flight(); race.start(); race.position.y = 0;
  race.update(STEP, { ...idleControls(), lift: -1 }); assert.equal(race.crashed, false);
});

test('a crash beside the final checkpoint cannot become a finish or start another elimination lap', () => {
  for (const event of ['race', 'elimination'] as const) {
    const race = flight(FLIGHT_STAGES[2], event);
    race.splits = Array.from({ length: race.checkpointCount - 1 }, (_, i) => ({ time: 1, total: i + 1, delta: 0 }));
    race.elapsed = 20; race.placeOnTrack(race.track.length - 0.01); race.position.y = 0; race.speed = 250;
    race.update(STEP, { ...idleControls(), lift: -1, nitro: true });
    assert.equal(race.crashed, true); assert.equal(race.phase, 'finished'); assert.equal(race.challenge.outcome, 'lost');
    assert.equal(race.splits.length, race.checkpointCount - 1); assert.equal(race.challenge.laps, 0);
    assert.equal(race.ghost.finish(race), null);
  }
});

test('crash effect is bounded, finishes without advancing race time and resets for another flight', () => {
  const effect = new FlightCrashEffect();
  try {
    assert.equal(effect.active, false);
    for (let i = 0; i < 120; i++) effect.update({ x: 4, y: 0, z: -8 }, 0, STEP);
    assert.equal(effect.active, false); assert.equal(effect.group.visible, true);
    assert.equal(effect.group.children.length, 2);
    for (const object of effect.group.children) {
      const mesh = object as THREE.InstancedMesh;
      assert.ok(mesh.count <= 24);
      for (const value of mesh.instanceMatrix.array) assert.ok(Number.isFinite(value));
    }
    effect.reset(); assert.equal(effect.group.visible, false); assert.equal(effect.active, false);
    effect.update({ x: 10, y: 0, z: 15 }, 0, STEP); assert.equal(effect.active, true);
    assert.equal(effect.group.position.x, 10);
  } finally { disposeObject(effect.group); }
});
