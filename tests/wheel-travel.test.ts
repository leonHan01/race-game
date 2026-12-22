import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { WheelTravel } from '../src/render/wheel-travel.ts';
import { turnRoadWheels } from '../src/render/road-car.ts';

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
