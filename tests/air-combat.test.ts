import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { eventSelection } from '../src/content/modes.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { MISSILE_DELAY, TOTAL_DRONES } from '../src/simulation/air-combat.ts';
import { Race, idleControls, type Controls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { capturePose, RaceTimeline } from '../src/presentation.ts';
import { FlightCue, FlightView } from '../src/render/flight-view.ts';
import { AirCombatView } from '../src/render/air-combat-view.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';
import { saveEventRecord, bestEventRecord } from '../src/event-records.ts';

function arena(id = 'rafale') {
  const selection = eventSelection('air-combat', 'classic', 'pine', id);
  const race = new Race(new Track(selection.stage), selection.vehicle, 'air-combat');
  race.start(); race.phase = 'racing';
  return race;
}
function ticks(race: Race, count: number, buttons: Partial<Controls> = {}) {
  for (let i = 0; i < count; i++) race.update(1 / 60, { ...idleControls(), ...buttons });
}

test('every aircraft enters the open sky without gates or traffic, other modes ignore fire', () => {
  for (const jet of AIRCRAFT) {
    const race = arena(jet.id);
    assert.equal(race.stageId, 'open-sky');
    assert.equal(race.vehicleId, jet.id);
    assert.equal(race.checkpointCount, 0);
    assert.equal(race.opponents.cars.length, 0);
    assert.equal(race.progress, 0);
    race.start(); ticks(race, 180, { fire: true, missile: true });
    assert.equal(race.challenge.combat!.shots, 0);
    ticks(race, 50); assert.equal(race.speed, 90);
    assert.equal(race.splits.length, 0);
  }
  for (const event of ['race', 'free', 'air-obstacles'] as const) {
    const choice = eventSelection(event, 'flight', 'cloud-gates', 'f35a');
    const race = new Race(new Track(choice.stage), choice.vehicle, event);
    race.phase = 'racing'; ticks(race, 30, { fire: true, missile: true });
    assert.equal(race.challenge.combat, undefined);
  }
});

test('pulses hit after travelling, misses do no damage and a kill scores just once', () => {
  const race = arena(), c = race.challenge.combat!;
  ticks(race, 1, { fire: true });
  assert.equal(c.drones[0].hp, 100); assert.equal(c.bolts.length, 1);
  ticks(race, 10); assert.equal(c.drones[0].hp, 80);
  ticks(race, 43, { fire: true }); assert.equal(c.kills, 1); assert.equal(c.score, 1000);
  race.heading = Math.PI;
  ticks(race, 35, { fire: true, missile: true });
  assert.equal(c.target, -1); assert.equal(c.launches, 0);
  assert.deepEqual(c.drones.map(d => d.hp), [0, 100, 100]);
});

test('missile requires a lock, follows a turning target, observes cooldown, freezes and resets', () => {
  const race = arena(), c = race.challenge.combat!;
  ticks(race, 10, { missile: true }); assert.equal(c.launches, 0);
  ticks(race, 15); assert.equal(c.locked, true);
  ticks(race, 1, { missile: true }); assert.equal(c.missileDelay, MISSILE_DELAY);
  const end = { ...c.bolts[0].end };
  ticks(race, 10, { steering: 1 });
  assert.notDeepEqual(c.bolts[0].end, end);
  race.pause(); const before = JSON.stringify(c);
  const pause = competitionDialog('pause', race, String)!;
  assert.match(pause, /空战已暂停/);
  assert.ok(pause.includes(`剩余 ${race.challenge.remaining.toFixed(1)} 秒`));
  assert.match(pause, /data-action="resume"/);
  ticks(race, 120, { missile: true }); assert.equal(JSON.stringify(c), before);
  race.resume(); ticks(race, 55, { missile: true });
  assert.equal(c.drones[0].hp, 0); assert.equal(c.launches, 1);
  race.start(); assert.notEqual(race.challenge.combat, c);
  assert.equal(race.challenge.combat!.missileDelay, 0);
  assert.equal(race.challenge.combat!.bolts.length, 0);
});

test('incoming warning can be evaded, damage and time losses finish without records', () => {
  const race = arena(), c = race.challenge.combat!;
  ticks(race, 215); assert.ok(c.warning);
  race.rollFlight(); ticks(race, 1);
  assert.equal(c.warning, null); assert.equal(c.score, 100);
  ticks(race, 3000);
  assert.equal(race.integrity, 0); assert.equal(c.damage, 5);
  assert.equal(race.phase, 'finished'); assert.equal(race.challenge.outcome, 'lost');
  assert.equal(saveEventRecord(race), false);
  const timeout = arena(); timeout.challenge.remaining = 0.01; ticks(timeout, 1);
  assert.equal(timeout.challenge.outcome, 'lost');
  assert.match(timeout.challenge.reason, /倒计时/);
});

test('all three waves can be cleared via controls, and results use combat scores', () => {
  const race = arena('f35a'), c = race.challenge.combat!;
  for (let i = 0; i < 5400 && race.phase === 'racing'; i++) {
    if (c.warning) race.rollFlight();
    ticks(race, 1, { fire: c.aligned, missile: !c.aligned });
    assert.ok(c.bolts.length <= 3);
  }
  assert.equal(race.challenge.outcome, 'won');
  assert.equal(c.kills, TOTAL_DRONES);
  assert.equal(race.progress, 1);
  assert.ok(c.shots > 0 && c.launches > 0);
  assert.ok(race.challenge.score > TOTAL_DRONES * 1000);
  const ui = competitionDialog('results', race, String)!;
  assert.match(ui, /击落无人机/); assert.doesNotMatch(ui, /漏门|NaN|Infinity/);
  const previous = globalThis.localStorage, data = new Map<string, string>();
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } as Storage;
  try {
    assert.ok(saveEventRecord(race)); assert.equal(bestEventRecord(race)?.score, race.challenge.score);
    assert.equal(bestEventRecord(arena('rafale')), null);
  } finally { if (previous) globalThis.localStorage = previous; else delete (globalThis as { localStorage?: Storage }).localStorage; }
});

test('fixed-step combat is identical across display rates', () => {
  const runs = [30, 60, 144].map(hz => {
    const race = arena(), timeline = new RaceTimeline(race);
    for (let i = 0; i < 6 * hz; i++) timeline.advance(1 / hz, { ...idleControls(), fire: true, missile: true, throttle: true });
    return race.challenge.combat;
  });
  assert.deepEqual(runs[0], runs[1]); assert.deepEqual(runs[0], runs[2]);
});

test('projected tags stay on the drones across world rebasing, and effects reuse buffers', () => {
  const race = arena(), view = new AirCombatView();
  try {
    race.position.x += 16384; race.position.z -= 12288;
    ticks(race, 2, { fire: true });
    const pose = capturePose(race);
    pose.position.x -= 16384; pose.position.z += 12288;
    const camera = new THREE.PerspectiveCamera(64, 1.6, 2, 6500);
    const cue = new FlightCue();
    const particles = view.group.getObjectByName('combat-trails') as THREE.InstancedMesh;
    const buffer = particles.instanceMatrix;
    for (const low of [true, false]) {
      const look = new THREE.Vector3();
      new FlightView().frame(pose, camera.position, look, low, camera.aspect, 0, 1/60, false);
      camera.lookAt(look); camera.updateMatrixWorld();
      view.update(race.challenge.combat!, race.position, pose.position, false);
      cue.update(camera, pose, race);
      assert.ok(!cue.visible && Math.abs(cue.point.x) < 1 && Math.abs(cue.point.y) < 1);
      cue.drones.forEach((p, i) => {
        const v = view.group.children[i].getWorldPosition(new THREE.Vector3()).project(camera);
        assert.ok(p.distanceTo(v) < 1e-6);
      });
      assert.equal(particles.instanceMatrix, buffer); assert.ok(particles.count > 0);
      assert.deepEqual(buffer.updateRanges, [{ start: 0, count: particles.count * 16 }]);
      assert.deepEqual(particles.instanceColor!.updateRanges, [{ start: 0, count: particles.count * 3 }]);
    }
    const version = buffer.version;
    race.challenge.combat!.bolts.length = 0;
    view.update(race.challenge.combat!, race.position, pose.position, false);
    assert.equal(particles.visible, false);
    assert.equal(buffer.version, version);
  } finally { disposeObject(view.group); }
});
