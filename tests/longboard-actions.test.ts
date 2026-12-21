import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { LONGBOARD, MTB, getVehicle } from '../src/content/vehicles.ts';
import { DOWNHILL_STAGE, MTB_STAGE } from '../src/content/stages.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishTricks, LongboardMotion, pickFinishTrick } from '../src/simulation/longboard-motion.ts';

const step = 1 / 60;
function raceAt(speed = 22) { const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD); race.phase = 'racing'; race.speed = speed; return race; }
function switchOnce(race: Race) {
  assert.equal(race.switchLongboardStance(), true);
  for (let i = 0; i < 60; i++) race.update(step, idleControls());
  assert.equal(race.longboard.switching, false);
}
function animate(rider: LongboardRider, race: Race, dt = step) {
  rider.group.rotation.y = race.heading + race.driftAngle + race.longboardPose.stanceYaw;
  rider.update(race.speed, race.steerVisual, race.driftAngle, race.footbraking, race.handbrake, dt, race.tucking, race.pushing, race.longboardPose);
  rider.group.updateMatrixWorld(true);
}
const point = (rider: LongboardRider, name: string) => rider.group.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());

for (const [stage, vehicle] of [[DOWNHILL_STAGE, LONGBOARD], [MTB_STAGE, MTB]] as const)
test(`each ${vehicle.mode} finish draws one trick and retries exclude the last one`, () => {
  for (const previous of [undefined, ...finishTricks]) {
    const pool = finishTricks.filter(trick => trick !== previous);
    assert.deepEqual(pool.map((_, i) => pickFinishTrick(previous, () => (i + .5) / pool.length)), pool);
  }
  const race = new Race(new Track(stage), vehicle);
  let previous;
  for (let i = 0; i < 5; i++) {
    race.start();
    assert.equal(race.finishTrick, undefined);
    race.phase = 'racing';
    race.placeOnTrack(race.track.length - .1);
    race.speed = 30;
    race.splits = [1, 2, 3, 4].map(total => ({ time: 1, total, delta: 0 }));
    race.elapsed = 5;
    race.update(step, idleControls());
    const selected = race.finishTrick;
    assert.ok(selected && finishTricks.includes(selected));
    assert.notEqual(selected, previous);
    const time = race.totalTime, splits = [...race.splits], rank = race.rank;
    for (let frame = 0; frame < 160; frame++) {
      race.update(step, idleControls());
      assert.equal(race.finishTrick, selected);
    }
    assert.equal(race.totalTime, time);
    assert.equal(race.rank, rank);
    assert.deepEqual(race.splits, splits);
    assert.ok(race.distance > race.track.length && race.distance < race.track.length + 36);
    race.spectating = true;
    assert.equal(race.celebrating, false);
    race.spectating = false;
    previous = selected;
  }
});

test('the dive is visual only and yields to braking, deep turns and stance changes', () => {
  const race = raceAt(35), coast = raceAt(35);
  const input = { ...idleControls(), dive: true };
  for (let i = 0; i < 60; i++) {
    race.update(step, input);
    coast.update(step, idleControls());
  }
  assert.ok(race.longboardPose.dive > .99);
  assert.equal(race.speed, coast.speed);
  assert.equal(race.tucking, false);
  assert.equal(race.boosting, false);

  const motion = race.longboard;
  const glide = { speed: 35, steering: 0, brake: false, slide: false, standup: false, push: false, tuck: false, dive: true };
  for (const action of [{ brake: true }, { slide: true }, { steering: 1 }, { push: true }, { dive: false }]) {
    for (let i = 0; i < 60; i++) motion.update(step, { ...glide, ...action });
    assert.ok(motion.pose.dive < .01);
    for (let i = 0; i < 90; i++) motion.update(step, glide);
    assert.ok(motion.pose.dive > .99);
  }
  motion.requestSwitch(35, 0);
  for (let i = 0; i < 40; i++) motion.update(step, glide);
  assert.ok(motion.pose.dive < .05);
});

test('ordinary turns build a speed-sensitive carve pose without engaging slide braking', () => {
  const input = { speed: 25, steering: 1, slide: false, standup: false, brake: false, tuck: false, push: false };
  const fast = new LongboardMotion(); const slow = new LongboardMotion(); const gentle = new LongboardMotion();
  for (let tick = 0; tick < 90; tick++) {
    fast.update(step, input); slow.update(step, { ...input, speed: 3 }); gentle.update(step, { ...input, steering: .25 });
  }
  assert.ok(fast.pose.carve > .99); assert.equal(slow.pose.carve, 0);
  assert.ok(gentle.pose.carve > 0 && gentle.pose.carve < .3);
  assert.equal(fast.style, 'none'); assert.equal(fast.angle, 0); assert.equal(fast.switching, false);
  const race = raceAt(25);
  for (let tick = 0; tick < 30; tick++) race.update(step, { ...idleControls(), steering: 1 });
  assert.ok(race.longboardPose.carve > .8); assert.equal(race.handbrake, false); assert.equal(race.footbraking, false);
  const frozen = { ...race.longboardPose }; race.pause(); race.update(step, idleControls());
  assert.deepEqual(race.longboardPose, frozen);
  race.start(); assert.equal(race.longboardPose.carve, 0);
});

test('holding Space through 100 km/h changes from a hand brake to a standing cross slide without reloading', () => {
  const motion = new LongboardMotion();
  const press = { speed: 100 / 3.6, steering: -1, slide: true, standup: false, brake: false, tuck: false, push: false };
  for (let i = 0; i < 60; i++) motion.update(step, press);
  assert.match(motion.label, /手刹 · 左手/);
  assert.equal(motion.crossBraking, false);
  assert.ok(motion.pose.handsDown > .99 && motion.angle < .41);
  const before = motion.angle;
  press.speed = 99.9 / 3.6;
  motion.update(step, { ...press, steering: 1 });
  assert.equal(motion.direction, -1);
  assert.ok(motion.heldTime > 1 && Math.abs(motion.angle - before) < .05);
  assert.equal(motion.style, 'standup');
  assert.equal(motion.crossBraking, true);
  assert.match(motion.label, /站立横刹/);
  for (let i = 0; i < 60; i++) motion.update(step, press);
  assert.ok(motion.pose.handsDown < .01 && Math.abs(motion.pose.carve) < .05);
  assert.ok(motion.angle > 1);
  motion.update(step, { ...press, slide: false });
  assert.equal(motion.crossBraking, false);
});

test('low-speed Space uses the standing pose with more yaw and braking than X', () => {
  const space = new LongboardMotion(), x = new LongboardMotion();
  const press = { speed: 9, steering: 0, slide: true, standup: false, brake: false, tuck: false, push: false };
  for (let i = 0; i < 60; i++) {
    space.update(step, press);
    x.update(step, { ...press, standup: true });
  }
  assert.equal(space.style, 'standup');
  assert.equal(space.pose.handsDown, 0);
  assert.equal(space.crossBraking, true);
  assert.equal(x.crossBraking, false);
  assert.ok(space.brakingStrength > x.brakingStrength);
  assert.ok(Math.abs(space.angle) > Math.abs(x.angle) * 1.5);
  space.update(step, { ...press, brake: true });
  assert.equal(space.style, 'none');
  assert.equal(space.crossBraking, false);
});

test('low and standing slides have distinct braking, angles and knee compression', () => {
  const crouch = raceAt(); const stand = raceAt();
  crouch.longboard.chooseBrake = () => 'cross';
  for (let i = 0; i < 45; i++) {
    crouch.update(step, { ...idleControls(), drift: true, steering: 0.5 });
    stand.update(step, { ...idleControls(), standupSlide: true, steering: 0.5 });
  }
  assert.equal(crouch.longboard.style, 'low'); assert.equal(stand.longboard.style, 'standup');
  assert.ok(crouch.speed < stand.speed - 0.6);
  assert.ok(Math.abs(crouch.driftAngle) > Math.abs(stand.driftAngle) * 1.5);
  const rider = new LongboardRider(); animate(rider, crouch);
  const low = Math.min(point(rider, 'left-slide-glove').y, point(rider, 'right-slide-glove').y);
  const high = Math.max(point(rider, 'left-slide-glove').y, point(rider, 'right-slide-glove').y);
  const hipHeight = point(rider, 'rider-pelvis').y;
  assert.ok(low > hipHeight - .10 && high - low > .23 && high - low < .38,
    'one arm rises for balance while the other stays near hip height');
  assert.ok(point(rider, 'right-slide-glove').distanceTo(point(rider, 'left-slide-glove')) > 1.05);
  animate(rider, stand);
  assert.ok(point(rider, 'rider-pelvis').y > hipHeight + .05, 'standup keeps the hips above the centred crouch');
  assert.ok(point(rider, 'left-slide-glove').y > 0.5 && point(rider, 'right-slide-glove').y > 0.5);
  disposeObject(rider.group);
});

test('heelside and toeside mirror and exchange relative to the leading foot in switch', () => {
  const heel = raceAt(); const toe = raceAt();
  heel.update(step, { ...idleControls(), drift: true, steering: 1 });
  toe.update(step, { ...idleControls(), drift: true, steering: -1 });
  assert.equal(heel.longboard.heelside, true); assert.equal(toe.longboard.heelside, false);
  assert.ok(Math.abs(heel.driftAngle + toe.driftAngle) < 1e-12);
  const switched = raceAt(); switchOnce(switched);
  switched.update(step, { ...idleControls(), drift: true, steering: 1 });
  assert.equal(switched.longboard.heelside, false);
  assert.match(switched.longboard.label, /脚尖侧/);
});

test('slide onset preloads, countersteer reduces the angle, and release restores grip smoothly', () => {
  const held = raceAt(); const counter = raceAt();
  held.update(step, { ...idleControls(), drift: true, steering: 0.6 });
  const first = Math.abs(held.driftAngle); assert.ok(first > 0 && first < 0.01);
  for (let i = 0; i < 40; i++) {
    held.update(step, { ...idleControls(), drift: true, steering: 0.6 });
    counter.update(step, { ...idleControls(), drift: true, steering: i < 20 ? 0.6 : -1 });
  }
  assert.ok(Math.abs(held.driftAngle) > Math.abs(counter.driftAngle));
  const before = Math.abs(held.driftAngle);
  held.update(step, idleControls());
  assert.ok(Math.abs(held.driftAngle) > 0 && Math.abs(held.driftAngle) < before);
  assert.match(held.longboard.label, /收板/);
});

test('180 slides keep world travel forward, swap the physical leading foot, and can return to regular', () => {
  const race = raceAt(); const heading = race.heading;
  assert.equal(race.switchLongboardStance(), true); assert.equal(race.switchLongboardStance(), false);
  for (let i = 0; i < 60; i++) race.update(step, { ...idleControls(), throttle: true, tuck: true });
  assert.equal(race.longboard.stance, 'switch'); assert.equal(race.heading, heading); assert.equal(race.wrongWay, false);
  assert.ok(Math.abs(Math.abs(race.longboardPose.stanceYaw) - Math.PI) < 1e-9);
  assert.ok(race.distance > 10); assert.equal(race.nitro, 100);
  const rider = new LongboardRider(); animate(rider, race);
  assert.ok(point(rider, 'right-foot').z < point(rider, 'left-foot').z, 'the opposite foot leads after the 180');
  switchOnce(race); animate(rider, race);
  assert.equal(race.longboard.stance, 'regular');
  assert.ok(point(rider, 'left-foot').z < point(rider, 'right-foot').z);
  disposeObject(rider.group);
});

test('switch from an existing slide preserves total board orientation at entry', () => {
  const race = raceAt();
  for (let i = 0; i < 30; i++) race.update(step, { ...idleControls(), drift: true, steering: 0.5 });
  const yaw = race.longboardPose.stanceYaw + race.driftAngle;
  assert.equal(race.switchLongboardStance(), true); race.update(step, idleControls());
  assert.ok(Math.abs(race.longboardPose.stanceYaw + race.driftAngle - yaw) < 0.02);
  assert.equal(race.longboard.switching, true); assert.equal(race.tucking, false);
});

test('pause freezes a mid-switch pose, recovery retains committed stance, and restart clears it', () => {
  const race = raceAt(); const timeline = new RaceTimeline(race);
  race.switchLongboardStance();
  for (let i = 0; i < 12; i++) timeline.advance(step, idleControls());
  const pose = JSON.stringify(timeline.pose); race.pause();
  for (let i = 0; i < 20; i++) timeline.advance(step, idleControls());
  assert.equal(JSON.stringify(timeline.pose), pose);
  race.resume();
  for (let i = 0; i < 60; i++) timeline.advance(step, idleControls());
  assert.equal(race.longboard.stance, 'switch');
  race.recover(); timeline.reset(); assert.equal(race.longboard.stance, 'switch');
  assert.equal(race.longboard.switching, false); assert.deepEqual(timeline.pose.longboardPose, race.longboardPose);
  race.start(); timeline.reset(); assert.equal(race.longboard.stance, 'regular'); assert.equal(race.longboardPose.stanceYaw, 0);
});

test('inactive races, cars, motorcycles and parked boards reject switch; X never brakes motor vehicles', () => {
  const race = raceAt(0); assert.equal(race.switchLongboardStance(), false);
  race.speed = 20;
  for (const phase of ['menu', 'countdown', 'paused', 'finished'] as const) { race.phase = phase; assert.equal(race.switchLongboardStance(), false); }
  for (const vehicle of ['falcon', 'trail']) {
    const motor = new Race(new Track(DOWNHILL_STAGE), getVehicle(vehicle)); motor.phase = 'racing'; motor.speed = 20;
    assert.equal(motor.switchLongboardStance(), false);
    motor.update(step, { ...idleControls(), throttle: true, standupSlide: true });
    assert.equal(motor.handbrake, false); assert.ok(motor.speed > 20);
  }
});

test('brake wins over both slide inputs and tuck, while Space wins over standing slides', () => {
  const race = raceAt();
  race.update(step, { throttle: true, brake: true, drift: true, steering: 1, nitro: true, tuck: true, standupSlide: true });
  assert.equal(race.footbraking, true); assert.equal(race.longboard.style, 'none'); assert.equal(race.tucking, false);
  race.update(step, { ...idleControls(), drift: true, standupSlide: true });
  assert.equal(race.longboard.crossBraking, true);
});

test('fixed-step trick state is deterministic across paint rates and model pose holds on pause', () => {
  const states = [30, 60, 144].map(rate => {
    const race = raceAt(); const timeline = new RaceTimeline(race); race.switchLongboardStance();
    for (let frame = 0; frame < rate * 2; frame++) timeline.advance(1 / rate, idleControls());
    return { pose: { ...race.longboardPose }, speed: race.speed, position: { ...race.position } };
  });
  assert.deepEqual(states[0], states[1]); assert.deepEqual(states[1], states[2]);
  const race = raceAt(); const rider = new LongboardRider(); race.switchLongboardStance();
  for (let tick = 0; tick < 20; tick++) { race.update(step, idleControls()); animate(rider, race); }
  const before = point(rider, 'full-face-helmet'); animate(rider, race, 0);
  assert.deepEqual(point(rider, 'full-face-helmet'), before);
  disposeObject(rider.group);
});

test('pushing in either stance keeps the supporting foot on the deck and return foot above ground', () => {
  const race = raceAt(5); const rider = new LongboardRider();
  for (const switched of [false, true]) {
    if (switched) switchOnce(race);
    for (let i = 0; i < 90; i++) {
      race.speed = 5; race.update(step, { ...idleControls(), throttle: true }); animate(rider, race);
      const support = point(rider, switched ? 'right-foot' : 'left-foot');
      const rear = point(rider, switched ? 'left-foot' : 'right-foot');
      assert.ok(support.y > 0.16 && support.y < 0.25);
      assert.ok(rear.y >= 0.06, 'the returning foot does not penetrate the road');
    }
  }
  disposeObject(rider.group);
});

test('an explicit slide selector latches its choice across a hold, countersteer or footbrake', () => {
  const race = raceAt(28);
  let picks = 0;
  race.longboard.chooseBrake = () => ++picks === 1 ? 'hand' : 'cross';
  const press = { ...idleControls(), drift: true };
  const rider = new LongboardRider();
  for (let i = 0; i < 55; i++) race.update(step, press);
  animate(rider, race);
  assert.equal(picks, 1);
  assert.ok(race.speed < 28 && Math.abs(race.driftAngle) < .43);
  assert.ok(point(rider, 'right-slide-glove').y < .06, 'a straight hand brake reaches the road');
  for (let i = 0; i < 15; i++) race.update(step, { ...press, steering: -1, brake: i < 4 });
  assert.equal(picks, 1);
  assert.equal(race.longboard.switching, false);
  race.update(step, idleControls());
  race.speed = 28;
  for (let i = 0; i < 55; i++) race.update(step, { ...press, steering: 1 });
  animate(rider, race);
  assert.equal(picks, 2);
  assert.ok(race.speed < 28 && Math.abs(race.driftAngle) > 1);
  assert.ok(['left', 'right'].every(side => point(rider, side + '-slide-glove').y > .25), 'hands clear in cross slide');
  assert.equal(race.longboard.stance, 'regular');
  assert.equal(race.longboard.switching, false);
  disposeObject(rider.group);
});
