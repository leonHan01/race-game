import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { motionCurve } from '../src/content/longboard-curves.ts';
import { LONGBOARDS } from '../src/content/vehicles.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { LongboardMotion, idleLongboardPose } from '../src/simulation/longboard-motion.ts';

const idle = { speed: 5, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };

test('the Blender push loop closes and the leg clears the ground only after the drive', () => {
  for (const name of ['drive', 'lift', 'load', 'swing', 'toe', 'arc'] as const) {
    assert.ok(Math.abs(motionCurve(name, 0) - motionCurve(name, 1)) < 1e-6);
  }
  for (let i = 0; i <= 30; i++) assert.equal(motionCurve('lift', i/60), 0);
  assert.ok(motionCurve('lift', .72) > .2);
  assert.ok(motionCurve('load', .5) > motionCurve('load', .8));
});

test('push cadence follows speed, freezes on pause and resets only after recovery', () => {
  const phase = (speed: number) => {
    const m = new LongboardMotion();
    for (let i = 0; i < 120; i++) m.update(1/60, { ...idle, speed, push: true });
    const end = m.pose.pushPhase;
    m.update(0, idle);
    assert.equal(m.pose.pushPhase, end);
    m.update(1/60, idle);
    assert.equal(m.pose.pushPhase, end);
    for (let i = 0; i < 60; i++) m.update(1/60, idle);
    assert.equal(m.pose.pushPhase, 0);
    return end;
  };
  assert.ok(phase(8) > phase(2));
});

test('the shoe clears each board edge in both stances before pushing or braking', () => {
  for (const board of LONGBOARDS) {
    const rider = new LongboardRider(undefined, board);
    for (const stanceYaw of [0, Math.PI]) for (const action of ['push', 'footbrake'] as const) {
      const rear = rider.group.getObjectByName(stanceYaw ? 'left-foot' : 'right-foot')!;
      const front = rider.group.getObjectByName(stanceYaw ? 'right-foot' : 'left-foot')!;
      let raised = false;
      for (let i = 0; i <= 60; i++) {
        const pose = { ...idleLongboardPose(), stanceYaw, [action]: i/60 };
        rider.update(5, 0, 0, false, false, 0, false, false, pose);
        assert.ok(Math.abs(front.position.y - .211) < 1e-6);
        if (rear.position.y > .25) raised = true;
        if (rear.position.y < .207) {
          assert.ok(raised);
          assert.ok(rear.position.x > board.board!.width/2 + .057);
        }
      }
      assert.ok(rear.position.y < .07);
    }
    disposeObject(rider.group);
  }
});

test('a direction just after Space selects the inside hand, with no plant at low speed or in a stand-up', () => {
  for (const steering of [-1, 1]) {
    const corner = new LongboardMotion(() => 'hand'), slow = new LongboardMotion(() => 'hand'), standing = new LongboardMotion(() => 'hand');
    for (let tick = 0; tick < 33; tick++) {
      const input = { ...idle, speed: 22, steering: tick < 4 ? 0 : steering, slide: true };
      corner.update(1/60, input);
      slow.update(1/60, { ...input, speed: 7 });
      standing.update(1/60, { ...input, standup: true });
    }
    assert.equal(corner.direction, steering);
    assert.ok(corner.pose.carve * steering > .90);
    assert.equal(slow.pose.carve, 0);
    assert.equal(standing.pose.carve, 0);
    assert.match(slow.label, /低位刹滑/);
    assert.match(standing.label, /站立刹滑/);
  }
});

test('rising from a low slide into tuck, braking or pushing keeps the knee and elbow paths continuous', () => {
  const rider = new LongboardRider();
  const joints = ['left-knee', 'right-knee', 'left-forearm', 'right-forearm', 'left-slide-glove', 'right-slide-glove']
    .map(name => rider.group.getObjectByName(name)!);
  for (const steering of [-1, -.5, .5, 1]) for (const action of ['brake', 'push', 'tuck']) {
    const m = new LongboardMotion(() => Math.abs(steering) === 1 ? 'hand' : 'cross');
    for (let i = 0; i < 120; i++) m.update(1/60, { ...idle, speed: 20, slide: true, steering });
    const sample = () => {
      rider.group.rotation.y = m.pose.stanceYaw + m.angle;
      rider.update(20, 0, m.angle, false, false, 0, false, false, m.pose);
      return joints.map(joint => joint.getWorldPosition(new THREE.Vector3()));
    };
    let prev = sample();
    for (let i = 0; i < 60; i++) {
      m.update(1/60, { ...idle, speed: 20, [action]: true });
      const next = sample();
      next.forEach((p, j) => assert.ok(p.distanceTo(prev[j]) < .14, action + ' ' + joints[j].name));
      prev = next;
    }
  }
  disposeObject(rider.group);
});

test('tuck to carve, slide reversal and tuck to Switch stay continuous in either stance', () => {
  const rider = new LongboardRider();
  const parts = ['rider-torso', 'full-face-helmet', 'left-knee', 'right-knee', 'left-forearm', 'right-forearm',
    'left-slide-glove', 'right-slide-glove'].map(name => rider.group.getObjectByName(name)!);
  for (const switched of [false, true]) for (const direction of [-1, 1]) {
    const motion = new LongboardMotion(() => 'hand');
    let steer = 0;
    function step(steering: number, tuck = false, slide = false) {
      const response = !steering ? 14 : steering * steer < 0 ? 11 : 8;
      steer += (steering - steer) * (1 - Math.exp(-response / 60));
      motion.update(1/60, { ...idle, speed: 30, steering, tuck, slide });
      rider.group.rotation.y = motion.pose.stanceYaw + motion.angle;
      rider.update(30, steer, motion.angle, false, slide, 1/60, tuck, false, motion.pose);
      rider.group.updateMatrixWorld(true);
      return parts.map(part => ({
        position: part.getWorldPosition(new THREE.Vector3()), rotation: part.getWorldQuaternion(new THREE.Quaternion()),
      }));
    }
    if (switched) {
      motion.requestSwitch(30, 1);
      for (let i = 0; i < 95; i++) step(0);
    }
    let previous = step(0);
    function check(label: string, frames: number, steering: number, tuck: boolean, slide: boolean) {
      for (let i = 0; i < frames; i++) {
        const next = step(steering, tuck, slide);
        next.forEach(({ position, rotation }, j) => {
          const name = parts[j].name;
          const limit = name.endsWith('-knee') && tuck ? .10 : .16;
          assert.ok(position.distanceTo(previous[j].position) < limit, label + ' jump ' + name + ' at ' + i);
          assert.ok(rotation.angleTo(previous[j].rotation) < .80, label + ' twist ' + name + ' at ' + i);
        });
        previous = next;
      }
    }
    check('tuck', 95, 0, true, false);
    check('tuck into a shallow bend', 75, direction * .30, true, false);
    check('unfold directly into a slide', 75, direction, false, true);
    check('regather after the slide', 95, 0, true, false);
    check('carve while tucked', 95, direction, true, false);
    check('reverse while tucked', 95, -direction, true, false);
    check('crouch', 95, -direction, false, true);
    const oldSide = motion.pose.supportSide;
    check('release', 1, 0, false, false);
    check('re-press', 1, direction, false, true);
    assert.equal(motion.pose.supportSide, oldSide);
    check('change edge', 94, direction, false, true);
    assert.equal(motion.pose.supportSide, -oldSide);
    assert.ok(motion.pose.handsDown > .99);
    check('recover', 95, 0, false, false);
    check('fold', 95, 0, true, false);
    motion.requestSwitch(30, 0);
    check('Switch', 60, 0, false, false);
  }
  disposeObject(rider.group);
});

test('the sampled low-slide entry settles into the crouch and clears the hands from the back progressively', () => {
  assert.equal(motionCurve('sink', 0), 0);
  assert.ok(motionCurve('sink', .25) < .16);
  assert.equal(motionCurve('sink', 1), 1);
  for (let i = 1; i <= 60; i++) assert.ok(motionCurve('sink', i / 60) >= motionCurve('sink', (i - 1) / 60));
  const rider = new LongboardRider();
  const hands = ['left', 'right'].map(side => rider.group.getObjectByName(side + '-slide-glove')!);
  const measure = () => hands.map(hand => hand.getWorldQuaternion(new THREE.Quaternion()));
  for (const direction of [-1, 1]) {
    const motion = new LongboardMotion(() => 'cross');
    let steer = 0;
    for (let tick = -120; tick < 60; tick++) {
      const slide = tick >= 0, steering = slide ? direction * .5 : 0;
      motion.update(1/60, { ...idle, speed: 22, tuck: !slide, slide, steering });
      steer += (steering - steer) * (1 - Math.exp(-8/60));
      const previous = measure();
      rider.group.rotation.y = motion.angle;
      rider.update(22, steer, motion.angle, false, slide, 1/60, !slide, false, motion.pose);
      if (slide) measure().forEach((q, i) => assert.ok(q.angleTo(previous[i]) < .62, 'no wrist flip on release'));
    }
  }
  disposeObject(rider.group);
});

test('projected corner tracks load once and settle without a tracking reversal', () => {
  for (const channel of ['incline', 'shoulderDip', 'edgeLoad', 'railReach', 'puckReach', 'rise'] as const) {
    assert.equal(motionCurve(channel, 0), 0);
    assert.equal(motionCurve(channel, 1), 1);
    for (let i = 1; i <= 60; i++) {
      assert.ok(motionCurve(channel, i / 60) >= motionCurve(channel, (i - 1) / 60), channel);
    }
  }
  assert.ok(motionCurve('shoulderDip', .5) > motionCurve('incline', .5));
  assert.ok(motionCurve('railReach', .5) > motionCurve('edgeLoad', .5));
  assert.ok(motionCurve('puckReach', .6) > motionCurve('railReach', .6));
});

test('entering a hand slide keeps both elbows soft before the outside glove seats on the rail', () => {
  const rider = new LongboardRider();
  const point = (name: string, local = new THREE.Vector3()) => rider.group.getObjectByName(name)!.localToWorld(local);
  for (const switched of [false, true]) for (const direction of [-1, 1]) {
    const motion = new LongboardMotion(() => 'hand');
    const cruise = { ...idle, speed: 22 };
    if (switched) motion.requestSwitch(22, 1);
    for (let i = 0; i < 90; i++) motion.update(1/60, cruise);
    let steer = 0;
    for (let tick = 0; tick <= 60; tick++) {
      const steering = tick < 54 ? direction : 0;
      const slide = tick >= 24 && tick < 54;
      steer += (steering - steer) * (1 - Math.exp(-(steering ? 8 : 14) / 60));
      motion.update(1/60, { ...cruise, steering, slide });
      rider.group.rotation.y = motion.pose.stanceYaw + motion.angle;
      rider.update(22, steer, motion.angle, false, slide, 1/60, false, false, motion.pose);
      for (const side of ['left', 'right']) {
        const elbow = point(side + '-elbow');
        const upper = point(side + '-upper-arm').sub(elbow);
        const lower = point(side + '-slide-glove', new THREE.Vector3(0, .004, .049)).sub(elbow);
        const limit = tick < 54 ? 165 : 171;
        assert.ok(upper.angleTo(lower) < THREE.MathUtils.degToRad(limit), side + ' elbow locked at ' + tick);
      }
      const inside = direction > 0 ? 'right' : 'left';
      const puck = point(inside + '-slide-glove', new THREE.Vector3(0, -.045, -.012));
      assert.ok(puck.y > -.001, 'puck does not clip through the road');
      if (tick >= 40 && tick < 54) assert.ok(puck.y < .002, 'palm holds through braking');
      if (tick === 60) assert.ok(puck.y > .07 && point('rider-pelvis').y < .65, 'lift the hand before standing');
    }
  }
  disposeObject(rider.group);
});
