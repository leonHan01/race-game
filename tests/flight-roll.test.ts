import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { FlightMotion, FLIGHT_ROLL_DURATION, flightGroundClearance } from '../src/simulation/flight.ts';
import { RaceTimeline } from '../src/presentation.ts';

const STEP = 1 / 60;
function flight(stage = FLIGHT_STAGES[0]) {
  const race = new Race(new Track(stage)); race.start(); race.phase = 'racing'; race.speed = 80;
  return race;
}

test('a directional roll completes exactly one turn and preserves normal flight movement', () => {
  for (const stage of FLIGHT_STAGES) for (const steering of [-1, 0, 1]) {
    const race = flight(stage); const normal = flight(stage);
    const direction = steering < 0 ? 1 : -1;
    assert.equal(race.rollFlight(steering), true);
    assert.equal(race.rollFlight(-steering), false, 'a roll cannot be interrupted or queued by another gesture');
    for (let tick = 0; tick < 54; tick++) {
      const controls = { ...idleControls(), throttle: true, lift: 0.3 };
      race.update(STEP, controls); normal.update(STEP, controls);
      assert.deepEqual(race.position, normal.position); assert.equal(race.speed, normal.speed);
      assert.equal(race.heading, normal.heading); assert.equal(race.crashed, false);
      if (tick === 26) assert.ok(Math.abs(race.flightRoll - direction * Math.PI) < 1e-10);
    }
    assert.equal(race.flight.rolling, false); assert.equal(race.flightRoll, direction * Math.PI * 2);
    race.update(STEP, idleControls()); assert.equal(race.flightRoll, direction * Math.PI * 2);
    assert.equal(race.rollFlight(steering < 0 ? 1 : -1), true);
    for (let tick = 0; tick < 54; tick++) race.update(STEP, idleControls());
    assert.equal(race.flight.rolling, false); assert.equal(race.flightRoll, 0);
  }
});

test('roll state freezes on pause and resets on rescue or restart, with no rolls outside active flight', () => {
  const race = flight(); assert.equal(race.rollFlight(), true);
  for (let tick = 0; tick < 15; tick++) race.update(STEP, idleControls());
  race.pause(); const pose = JSON.stringify([race.flight, race.position, race.elapsed]);
  race.update(1, { ...idleControls(), lift: 1 }); assert.equal(race.rollFlight(), false);
  assert.equal(JSON.stringify([race.flight, race.position, race.elapsed]), pose);
  race.resume(); race.update(STEP, idleControls()); assert.notEqual(race.flightRoll, 0);
  race.recover(); assert.equal(race.flightRoll, 0); assert.equal(race.flight.rolling, false);
  assert.equal(race.rollFlight(), true); race.update(STEP, idleControls()); race.start();
  assert.equal(race.flightRoll, 0); assert.equal(race.flight.rolling, false); assert.equal(race.rollFlight(), false);
  race.phase = 'finished'; assert.equal(race.rollFlight(), false);
  race.phase = 'racing'; race.spectating = true; assert.equal(race.rollFlight(), false);
  const car = new Race(new Track()); car.phase = 'racing'; assert.equal(car.rollFlight(), false);
});

test('low rolls hit the rotating wing and an inverted tail still counts as ground contact', () => {
  const race = flight(); race.position.y = 2.5; assert.equal(race.rollFlight(), true);
  for (let tick = 0; tick < 60 && !race.crashed; tick++) race.update(STEP, idleControls());
  assert.equal(race.crashed, true); assert.equal(race.flight.rolling, false);
  assert.ok(race.flightRoll < 0 && race.flightRoll > -Math.PI / 2);
  const pose = race.flightRoll; race.update(1, idleControls()); assert.equal(race.flightRoll, pose);
  assert.ok(flightGroundClearance(0, Math.PI) > 2.2, 'the inverted tail is lower than the fuselage');
  const inverted = flight(); inverted.flight.roll = Math.PI; inverted.position.y = 2.1;
  inverted.update(STEP, idleControls()); assert.equal(inverted.crashed, true);
  // Both endpoints are upright: contact must be found during the roll, not just at its end.
  const motion = new FlightMotion(); motion.requestRoll(); const position = { x: 0, y: 2.5, z: 0 };
  const hit = motion.update(FLIGHT_ROLL_DURATION, position, 80, 0, 0, 90);
  assert.ok(hit !== null && hit > 0 && hit < 0.5);
  assert.equal(motion.rolling, false); assert.ok(motion.roll > -Math.PI / 2);
  assert.ok(Math.abs(position.y - 2.5) < 0.001);
});

test('climbing clear of the rotating wing does not produce a false contact at the old height', () => {
  const motion = new FlightMotion(); const position = { x: 0, y: 30, z: 0 };
  motion.requestRoll(); motion.update(0.15, position, 80, 0, 0, 90);
  position.y = 1.5; motion.verticalSpeed = 22;
  assert.equal(motion.update(0.05, position, 80, 1, 0, 90), null);
  assert.ok(position.y > 2.5); assert.equal(motion.rolling, true);
  assert.ok(position.y > flightGroundClearance(motion.pitch, motion.roll));
});

test('roll simulation is identical across display rates and interpolation never reverses at a full turn', () => {
  const states = [30, 60, 144].map(hz => {
    const race = flight(); const timeline = new RaceTimeline(race); race.rollFlight();
    let previous = 0;
    for (let frame = 0; frame < hz * 2; frame++) {
      timeline.advance(1 / hz, idleControls());
      assert.ok(timeline.pose.flightRoll <= previous + 1e-10, `${hz} Hz: roll jumped backwards`);
      assert.ok(Math.abs(timeline.pose.flightRoll - previous) < 0.4, `${hz} Hz: roll snapped`);
      previous = timeline.pose.flightRoll;
    }
    assert.equal(timeline.pose.flightRoll, -Math.PI * 2);
    return [race.position, race.elapsed, race.flightRoll, timeline.pose.flightRoll];
  });
  assert.deepEqual(states[0], states[1]); assert.deepEqual(states[1], states[2]);
});
