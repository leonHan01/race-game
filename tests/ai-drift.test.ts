import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import type { Difficulty } from '../src/content/difficulties.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';

const STEP = 1 / 60;
class Bend extends Track {
  override curvature(_distance = 0) { return 0.008; }
  override grade() { return 0; }
}

function solo(track = new Bend(), vehicle = 'falcon', difficulty: Difficulty = 'hard') {
  const race = new Race(track, getVehicle(vehicle));
  race.difficulty = difficulty; race.start(); race.phase = 'racing'; race.placeOnTrack(-10000);
  race.opponents.cars.slice(1).forEach(car => { car.finishTime = 0; });
  const car = race.opponents.cars[0];
  car.vehicle = getVehicle(vehicle);
  Object.assign(car, { distance: 20, speed: 35, lane: 0, targetLane: 0, planIn: 100, nitro: 0 });
  return { race, car };
}

test('AI sets up either drift before entering the corner without charging nitro on the straight', () => {
  for (const direction of [-1, 1]) {
    class Entry extends Bend { override curvature(distance = 0) { return distance >= 100 && distance < 220 ? direction * 0.01 : 0; } }
    const { race, car } = solo(new Entry());
    let entryAngle = 0;
    for (let tick = 0; tick < 5 / STEP && car.distance < 100; tick++) {
      const distance = car.distance;
      race.opponents.update(STEP, race, tick * STEP);
      if (car.distance < 90) entryAngle = Math.max(entryAngle, car.driftAngle * direction);
      if (distance < 90) assert.equal(car.nitro, 0, 'preparing a slide on a straight earns no charge');
    }
    assert.ok(entryAngle > 0.1, `prepared at least 10 m before the bend: ${entryAngle}`);
  }
});

test('AI adapts sustained drift angle to the vehicle, with a smaller slide for motorcycles', () => {
  const angles = ['swift', 'falcon', 'thunder', 'apex'].map(vehicle => {
    const { race, car } = solo(new Bend(), vehicle);
    for (let tick = 0; tick < 120; tick++) race.opponents.update(STEP, race, tick * STEP);
    assert.equal(car.drifting, true, vehicle);
    assert.ok(car.nitro > 10 && car.nitro <= 100, vehicle);
    return Math.abs(car.driftAngle);
  });
  assert.ok(angles[1] > 0.4, `rally car angle: ${angles[1]}`);
  assert.ok(angles[2] > angles[0] * 1.3, `rear-drive ${angles[2]}, front-drive ${angles[0]}`);
  assert.ok(angles[3] < angles[1] * 0.6, 'bikes retain a controlled rear-wheel slide');
});

test('AI prepares the opposite slide through an S bend with smooth yaw and no boost between the bends', () => {
  const distances: number[] = [];
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    class Esses extends Bend { override curvature(distance = 0) { return distance > 100 && distance < 340 ? Math.sin((distance - 100) / 240 * Math.PI * 2) * 0.01 : 0; } }
    const { race, car } = solo(new Esses());
    let firstSlide = 0; let secondSlide = 0;
    for (let tick = 0; tick < 8 / dt; tick++) {
      const previous = car.driftAngle;
      race.opponents.update(dt, race, tick * dt);
      assert.ok(Math.abs(car.driftAngle - previous) <= 2.8 * dt + 1e-8, 'bounded yaw rate');
      if (car.distance > 150 && car.distance < 190) firstSlide = Math.max(firstSlide, car.driftAngle);
      if (car.distance > 230 && car.distance < 240) secondSlide = Math.min(secondSlide, car.driftAngle);
      if (car.distance > 200 && car.distance < 245) assert.equal(car.usingNitro, false, 'save nitro for the final exit');
    }
    assert.ok(firstSlide > 0.3 && secondSlide < -0.1, `S bend angles: ${firstSlide}, ${secondSlide}`);
    distances.push(car.distance);
  }
  assert.ok(Math.max(...distances) - Math.min(...distances) < 4, `consistent progress: ${distances}`);
});

test('AI can drift beside distant lateral traffic and straightens when the neighbouring lane is too close', () => {
  for (const spacing of [2.8, 8.4]) {
    const { race, car } = solo();
    car.lane = car.targetLane = -spacing / 2;
    for (let tick = 0; tick < 120; tick++) {
      race.placeOnTrack(car.distance, spacing / 2); race.speed = car.speed;
      race.opponents.update(STEP, race, tick * STEP);
    }
    if (spacing > 8) assert.ok(car.drifting && car.driftAngle > 0.35, 'room across the road permits a slide');
    else { assert.equal(car.drifting, false); assert.ok(Math.abs(car.driftAngle) < 0.1); assert.equal(car.nitro, 0); }
  }
});

test('AI limits the rotated body footprint near either road edge', () => {
  for (const direction of [-1, 1]) {
    const { race, car } = solo(); const body = vehicleBody(car.vehicle);
    car.lane = car.targetLane = direction * (race.track.roadWidth / 2 - body.halfWidth - 0.15);
    for (let tick = 0; tick < 60; tick++) {
      race.opponents.update(STEP, race, tick * STEP);
      const width = body.halfWidth * Math.cos(car.driftAngle) + body.halfLength * Math.abs(Math.sin(car.driftAngle));
      assert.ok(Math.abs(car.lane) + width < race.track.roadWidth / 2, 'the drifting body fits on the road');
    }
    assert.equal(car.drifting, false);
  }
});

test('AI reduces drift angle before catching traffic in a neighbouring lane', () => {
  const { race, car } = solo(); car.lane = car.targetLane = -1.6;
  for (let tick = 0; tick < 60; tick++) race.opponents.update(STEP, race, tick * STEP);
  assert.ok(car.driftAngle > 0.4);
  race.placeOnTrack(car.distance + 20, 1.6); race.speed = 0;
  race.opponents.update(STEP, race, 1);
  assert.ok(Math.abs(car.driftAngle) < 0.2, 'shrink the slide before the bodies are alongside');
  const own = vehicleBody(car.vehicle); const other = vehicleBody(race.vehicle);
  const width = own.halfWidth * Math.cos(car.driftAngle) + own.halfLength * Math.abs(Math.sin(car.driftAngle));
  assert.ok(width + other.halfWidth < Math.abs(car.lane - race.lane));
});

test('medium AI uses conservative slides while only hard AI gains nitro', () => {
  const angles: number[] = [];
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    const { race, car } = solo(new Bend(), 'falcon', difficulty);
    for (let tick = 0; tick < 120; tick++) race.opponents.update(STEP, race, tick * STEP);
    angles.push(Math.abs(car.driftAngle));
    if (difficulty !== 'hard') { assert.equal(car.nitro, 0); assert.equal(car.usingNitro, false); }
  }
  assert.equal(angles[0], 0);
  assert.ok(angles[1] > 0.15 && angles[1] < angles[2] * 0.8, `difficulty angles: ${angles}`);
});

test('flight stops drift charging and landing gives AI time to settle before sliding again', () => {
  const { race, car } = solo();
  for (let tick = 0; tick < 60; tick++) race.opponents.update(STEP, race, tick * STEP);
  assert.ok(car.drifting);
  car.nitro = 25; car.airborne = true;
  for (let tick = 0; tick < 30; tick++) {
    race.opponents.update(STEP, race, 1 + tick * STEP);
    assert.equal(car.drifting, false); assert.equal(car.usingNitro, false); assert.equal(car.nitro, 25);
  }
  car.airborne = false;
  for (let tick = 0; tick < 10; tick++) {
    race.opponents.update(STEP, race, 1.5 + tick * STEP);
    assert.equal(car.drifting, false); assert.equal(car.nitro, 25);
  }
  for (let tick = 0; tick < 60; tick++) race.opponents.update(STEP, race, 2 + tick * STEP);
  assert.ok(car.drifting && car.nitro > 25, 'the slide resumes after settling');
});

test('a real collision cancels a slide immediately and restart clears recovery state', () => {
  const { race, car } = solo();
  car.distance = 50; car.driftAngle = 0.4; car.drifting = true; car.driftPhase = 'hold';
  car.heading = race.track.sample(car.distance).heading;
  Object.assign(car.position, race.track.position(car.distance));
  car.vertical.reset(car.position.y);
  race.placeOnTrack(50, -4, -Math.PI / 2); race.speed = 70;
  race.update(STEP, idleControls());
  assert.ok(car.driftCooldown > 0, 'the collision creates a recovery window');
  assert.equal(car.drifting, false); assert.equal(car.usingNitro, false);
  const charge = car.nitro;
  race.placeOnTrack(-10000); race.speed = 0;
  for (let tick = 0; tick < 15; tick++) {
    race.update(STEP, idleControls());
    assert.equal(car.drifting, false); assert.equal(car.nitro, charge);
  }
  race.pause(); const paused = JSON.stringify(car); race.update(1, idleControls()); assert.equal(JSON.stringify(car), paused);
  race.start();
  assert.equal(car.driftPhase, 'grip'); assert.equal(car.driftCooldown, 0); assert.equal(car.driftAngle, 0);
});
