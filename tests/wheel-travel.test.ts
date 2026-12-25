import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { WheelTravel } from '../src/render/wheel-travel.ts';
import { turnRoadWheels } from '../src/render/road-car.ts';
import { getVehicle } from '../src/content/vehicles.ts';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);
}

function chassis() {
  const hubs = [-1.4, 1.4].flatMap(z => [-.8, .8].map(x => {
    const hub = new Group();
    hub.position.set(x, .36, z);
    return hub;
  }));
  return { hubs, wheels: hubs.map(() => new Group()), motion: new WheelTravel() };
}

test('creeping one circumference, stopping and reversing track the displayed pose at any paint rate', () => {
  for (const steps of [12, 30, 60]) {
    const { hubs, wheels, motion } = chassis();
    const point = { x: 0, y: 0, z: 0 };
    motion.sample(point, 0, false);
    const advance = (z: number) => {
      point.z = z;
      turnRoadWheels(hubs, wheels, .32, motion.sample(point, 0, false)!, 0, 0, false, .38);
    };
    const distance = 2 * Math.PI * .32;
    for (let i = 1; i <= steps; i++) advance(-distance * (i / steps) ** 2);
    advance(-distance);
    near(wheels[0].rotation.x, -2 * Math.PI);
    near(wheels[3].rotation.x, -distance / .38);
    advance(0);
    for (const wheel of wheels) near(wheel.rotation.x, 0);
  }
});

test('measured yaw crosses the heading seam and offsets each scaled hub just once', () => {
  const { hubs, wheels, motion } = chassis();
  motion.sample({ x: 0, y: 0, z: 0 }, Math.PI - .01, false);
  motion.sample({ x: 0, y: 0, z: .2 }, -Math.PI + .01, false);
  turnRoadWheels(hubs, wheels, .36, motion, -.8, 0, false, .36, 1.1);
  for (let i = 0; i < 4; i++) {
    const { position, rotation } = hubs[i];
    const along = .2 + position.x * .022;
    const across = position.z * .022;
    near(-wheels[i].rotation.x * .36, along * Math.cos(rotation.y) - across * Math.sin(rotation.y));
  }
  assert.ok(wheels[3].rotation.x < wheels[2].rotation.x);
});

test('slope counts towards roll, sideways scrub and suspension bounce do not, handbrake holds the rear', () => {
  const { hubs, wheels, motion } = chassis();
  const point = { x: 0, y: 0, z: 0 };
  motion.sample(point, 0, false);
  point.x = .1;
  near(motion.sample(point, 0, false)!.distance(0, 0, 0), 0);
  point.y = .05;
  near(motion.sample(point, 0, false)!.distance(0, 0, 0), 0);
  point.y += .03;
  point.z -= .04;
  turnRoadWheels(hubs, wheels, .36, motion.sample(point, 0, false)!, 0, 0, true);
  near(wheels[0].rotation.x, -.05 / .36);
  near(wheels[2].rotation.x, 0);
});

test('recovery and flight break the ground path', () => {
  const motion = new WheelTravel();
  const point = { x: 0, y: 0, z: 0 };
  motion.sample(point, 0, false);
  motion.reset();
  point.z = -500;
  assert.equal(motion.sample(point, 0, false), undefined);
  assert.equal(motion.sample(point, 0, true), undefined);
  point.z = -540;
  assert.equal(motion.sample(point, 0, false), undefined);
  point.z -= .001;
  near(motion.sample(point, 0, false)!.distance(0, 0, 0), .001);
});

test('only driven wheels slip under launch torque and braking reduces tread speed', () => {
  for (const id of ['relay', 'model3', 'broncor']) {
    const car = getVehicle(id);
    const motion = new WheelTravel();
    const pose = { position: { x: 0, y: 0, z: 0 }, speed: 4, airborne: false };
    motion.step(pose, 0, .05, car, false, true);
    pose.speed = 5;
    pose.position.z -= .225;
    motion.step(pose, 0, .05, car, false, true);
    const front = motion.roll(0, -.8, -1.4, 0), rear = motion.roll(2, -.8, 1.4, 0);
    assert.equal(front > .225, car.drive !== 'RWD');
    assert.equal(rear > .225, car.drive !== 'FWD');
    assert.ok(Math.max(front, rear) < .25);
    pose.speed = 2;
    pose.position.z -= .35;
    motion.step(pose, 0, .1, car, true, false);
    const braking = motion.roll(0, -.8, -1.4, 0);
    assert.ok(braking < .35 && braking > .31);
    pose.speed = 0;
    motion.step(pose, 0, .05, car, true, false);
    near(motion.roll(0, -.8, -1.4, 0), 0);
  }
});

test('handbrake release spins up progressively with equal travel across frame rates', () => {
  const car = getVehicle('model3');
  for (const fps of [20, 60, 120]) {
    const { hubs, wheels, motion } = chassis();
    const pose = { position: { x: 0, y: 0, z: 0 }, speed: 12, airborne: false };
    const dt = 1 / fps;
    for (let i = 0; i <= fps / 5; i++) {
      pose.position.z = -12 * dt * i;
      turnRoadWheels(hubs, wheels, .36, motion.step(pose, 0, dt, car, false, false)!, 0, 0, !i);
      const rear = -wheels[2].rotation.x * .36;
      if (!i) near(rear, 0);
      if (i === 1) assert.ok(rear > 0 && rear < 12 * dt * .5);
      near(rear, 12 * (i * dt - .055 * (1 - Math.exp(-i * dt / .055))));
    }
  }
});

test('free wheels keep their own momentum, regain contact smoothly and forget it on reset', () => {
  const car = getVehicle('broncor'), motion = new WheelTravel();
  const pose = { position: { x: 0, y: 0, z: 0 }, speed: 10, airborne: false,
    suspension: { travel: [0, 0, 0, 0] } };
  const frame = () => motion.step(pose, 0, .05, car, false, false);
  frame();
  near(motion.roll(0, 0, 0, 0), .5);
  near(motion.roll(1, 0, 0, 0), .5);
  pose.speed = 4;
  pose.position.z -= .2;
  pose.suspension.travel[0] = -car.suspension!.droop;
  frame();
  const free = motion.roll(0, 0, 0, 0);
  assert.ok(free < .5 && free > .49);
  near(motion.roll(1, 0, 0, 0), .2);
  pose.position.z -= .2;
  frame();
  motion.lockAxle(0);
  near(motion.roll(0, 0, 0, 0), .2);
  near(motion.roll(1, 0, 0, 0), .2);
  pose.airborne = true;
  pose.speed = 1;
  pose.position.y += 3;
  frame();
  const airborne = motion.roll(1, 0, 0, 0);
  assert.ok(airborne > .19 && airborne < .2);
  pose.airborne = false;
  pose.position.y = 0;
  frame();
  const landing = motion.roll(1, 0, 0, 0);
  assert.ok(landing > .05 && landing < airborne);
  motion.reset();
  pose.position.z = -500;
  pose.speed = -1;
  frame();
  near(motion.roll(1, 0, 0, 0), -.05);
});

test('front fork and board wheels follow separate paths through a turn', () => {
  const motion = new WheelTravel();
  const p = { x: 0, y: 0, z: 0 };
  motion.sample(p, 0, false);
  p.z = -.2;
  motion.sample(p, .04, false);
  const front = motion.frontWheel(-1, { y: Math.sin(.1), w: Math.cos(.1) });
  assert.ok(front > motion.roll(2, 0, 1, 0));
  near(motion.roll(1, .2, 0, 0) - motion.roll(0, -.2, 0, 0), .016);
});
