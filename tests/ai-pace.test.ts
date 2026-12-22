import test from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/simulation/track.ts';
import { Race } from '../src/simulation/race.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { ARCHIVED_STAGES } from '../src/content/archived-stages.ts';
import { getStage } from '../src/content/stages.ts';

const STEP = 1 / 60;
class Straight extends Track {
  override curvature(_distance = 0) { return 0; }
  override grade() { return 0; }
}

function solo(track: Track, vehicle = 'falcon') {
  const race = new Race(track, getVehicle(vehicle));
  race.difficulty = 'hard'; race.start(); race.phase = 'racing'; race.placeOnTrack(-10000);
  race.opponents.cars.slice(1).forEach(car => { car.finishTime = 0; });
  const car = race.opponents.cars[0];
  Object.assign(car, { distance: 0, lane: 0, targetLane: 0, planIn: 0 });
  return { race, car };
}

test('hard cars and motorcycles accelerate through sweeping bends instead of crawling in a slide', () => {
  for (const vehicle of ['falcon', 'apex']) for (const direction of [-1, 1]) {
    class Sweep extends Straight { override curvature() { return direction * 0.004; } }
    const { race, car } = solo(new Sweep(), vehicle); car.nitro = 0;
    for (let tick = 0; tick < 10 / STEP; tick++) race.opponents.update(STEP, race, tick * STEP);
    assert.ok(car.speed * 3.6 > 150, `${vehicle}, bend ${direction}: ${car.speed * 3.6} km/h after 10 s`);
    assert.ok(car.speed <= car.vehicle.topSpeed / 3.6);
  }
});

test('hard AI uses a short clear exit to accelerate and still brakes for the next tight corner', () => {
  // A 50 m radius hairpin needs braking even with the increased cornering pace.
  class ShortExit extends Straight { override curvature(distance = 0) { return distance >= 100 ? 0.02 : 0; } }
  const { race, car } = solo(new ShortExit()); car.speed = 45;
  race.opponents.update(STEP, race, 0);
  assert.equal(car.usingNitro, true, 'a useful exit need not allow the full nitro top speed');
  assert.ok(car.nitro < 60);
  for (let tick = 1; tick < 5 / STEP && car.distance < 100; tick++) race.opponents.update(STEP, race, tick * STEP);
  assert.ok(car.distance >= 100);
  assert.equal(car.usingNitro, false);
  assert.ok(car.speed * 3.6 < 140, `tight corner entry: ${car.speed * 3.6} km/h`);
});

test('hard AI anticipates a slower car and completes a clear overtake without falling to its speed', () => {
  const { race, car } = solo(new Straight()); car.speed = 65; car.nitro = 0;
  let minimumSpeed = car.speed;
  let passed = false;
  for (let tick = 0; tick < 5 / STEP; tick++) {
    race.placeOnTrack(100 + 20 * tick * STEP); race.speed = 20;
    race.opponents.update(STEP, race, tick * STEP);
    minimumSpeed = Math.min(minimumSpeed, car.speed);
    assert.ok(Math.abs(car.lane - race.lane) > 2.4 || Math.abs(car.distance - race.distance) > 5.4);
    if (car.distance > race.distance + 8) { passed = true; break; }
  }
  assert.ok(passed, `AI at ${car.distance} m, slower car at ${race.distance} m`);
  assert.ok(minimumSpeed * 3.6 > 120, `overtaking speed dropped to ${minimumSpeed * 3.6} km/h`);
});

test('all four road levels boost on clear straights and stop for traffic, braking or takeoff', () => {
  for (const vehicle of ['falcon', 'apex']) {
    let previousSpeed = 0;
    for (const aiDifficulty of ['easy', 'medium', 'hard', 'master'] as const) {
      const { race, car } = solo(new Straight(), vehicle);
      race.applyDrivingSettings({ difficulty: 'medium', aiDifficulty, autoThrottle: false });
      race.reset(); race.placeOnTrack(-10000);
      race.opponents.cars.slice(1).forEach(other => { other.active = false; });
      car.lane = car.targetLane = 0;
      const tank = car.nitro;
      for (let tick = 0; tick < 3 / STEP; tick++) race.opponents.update(STEP, race, tick * STEP);
      assert.ok(car.speed > previousSpeed, `${vehicle} ${aiDifficulty} launch speed ${car.speed}`);
      previousSpeed = car.speed;
      assert.ok(car.boosting && car.nitro < tank, `${vehicle} ${aiDifficulty}`);
      const remaining = car.nitro;
      race.placeOnTrack(car.distance + 15);
      race.opponents.update(STEP, race, 3);
      assert.ok(!car.boosting && car.nitroCooldown > 0);
      assert.equal(car.nitro, remaining);
      race.placeOnTrack(-10000);
      for (const blocked of ['braking', 'airborne'] as const) {
        Object.assign(car, { speed: 35, nitro: tank, nitroCooldown: 0, [blocked]: true });
        race.opponents.update(STEP, race, 4);
        assert.ok(!car.boosting); assert.equal(car.nitro, tank);
        car[blocked] = false;
      }
    }
  }
});

test('each AI level finishes faster on mountain and technical stages, with repeated boosts', () => {
  for (const [stage, budgets] of [['pine', [170, 136, 117, 115]], ['depot', [96, 76, 61, 60]]] as const) {
    // Preserve the measured depot benchmark independently of menu availability.
    const track = new Track(stage === 'depot' ? ARCHIVED_STAGES.find(s => s.id === 'depot')! : getStage(stage));
    let previous = Infinity;
    for (const [i, aiDifficulty] of (['easy', 'medium', 'hard', 'master'] as const).entries()) {
      const race = new Race(track);
      race.aiDifficulty = aiDifficulty; race.reset(); race.placeOnTrack(-10000);
      const cars = race.opponents.cars;
      const spent = cars.map(() => 0);
      for (let tick = 0; tick < budgets[i] * 2 / STEP && cars.some(car => car.finishTime === null); tick++) {
        race.opponents.update(STEP, race, tick * STEP);
        cars.forEach((car, j) => { if (car.boosting) spent[j] += STEP; });
      }
      assert.ok(cars.every(car => car.finishTime !== null));
      assert.ok(spent.every(seconds => seconds > 0), `${stage} ${aiDifficulty} boost seconds ${spent}`);
      if (stage === 'pine') assert.ok(spent.every(seconds => seconds > 4), 'each driver recharges and uses more than a full tank');
      const average = cars.reduce((sum, car) => sum + car.finishTime!, 0) / cars.length;
      assert.ok(average < budgets[i] && average < previous, `${stage} ${aiDifficulty} average ${average}s`);
      previous = average;
    }
  }
});
