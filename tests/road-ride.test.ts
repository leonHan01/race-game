import assert from 'node:assert/strict';
import test from 'node:test';
import { getStage, STAGES, DOWNHILL_STAGES } from '../src/content/stages.ts';
import { getVehicle, LONGBOARD } from '../src/content/vehicles.ts';
import { halfTrack } from '../src/content/wheel-layout.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { pitSeed, roadProfile } from '../src/simulation/road-profile.ts';
import { RoadRide } from '../src/simulation/road-ride.ts';
import { Track } from '../src/simulation/track.ts';
import { VerticalMotion } from '../src/simulation/vertical-motion.ts';

const dt = 1 / 60;
const car = getVehicle('falcon');

test('ground profiles stay finite and repeat at the closed lap seam', () => {
  for (const stage of [...STAGES, ...DOWNHILL_STAGES]) {
    if (stage.flight) continue;
    const track = new Track(stage), surface = roadProfile(track);
    for (const x of [-track.roadWidth / 2, -.84, 0, 1.2]) {
      for (const d of [-.05, 0, .03, track.length / 3]) {
        const y = surface.height(x, d);
        assert.ok(Number.isFinite(y) && Math.abs(y) < .16, stage.id);
        if (track.closed) assert.ok(Math.abs(surface.height(x, d + track.length) - y) < 1e-7, stage.id);
      }
    }
  }
});

test('unequal track widths reproduce the road crossfall at spawn and after a teleport', () => {
  const track = new Track(getStage('pine'));
  const surface = roadProfile(track);
  for (const [id, front, rear] of [['brzstars', .76, .775], ['kite', .8475, .7975]] as const) {
    const ride = new RoadRide(track, getVehicle(id));
    const samples: number[] = [];
    surface.height = x => { samples.push(x); return .04 * x; };
    for (const distance of [0,15]) {
      samples.length = 0;
      ride.update(dt, 0, distance, 0, false);
      assert.deepEqual(samples, [-front, front, -rear, rear]);
      assert.ok(Math.abs(ride.roll - .04) < 1e-8);
      assert.ok(ride.travel.every(value => Math.abs(value) < 1e-8));
    }
  }
});

test('one visible asphalt pit unloads the front then rear tyre on the same side', () => {
  const track = new Track(getStage('hangar')), profile = roadProfile(track);
  const ride = new RoadRide(track, car);
  // Reconstruct a large pit from the ribbon shader cell coordinates.
  const ix = Math.floor(profile.originX);
  let iy = Math.ceil(profile.originY) + 1;
  for (; iy < profile.originY + profile.lapCells; iy++) {
    const seed = pitSeed(ix, iy % profile.lapCells);
    const a = (seed & 1023) / 1024, b = (seed >>> 10 & 1023) / 1024;
    if (((seed >>> 20 & 1023) / 1024) < .94 || a < .47) continue;
    const x = (ix + .5 + (a - .5) * .58 - profile.originX) * 5;
    const d = (iy + .5 + (b - .5) * .58 - profile.originY) / profile.pitRate;
    assert.ok(profile.height(x, d) < -.035);
    const lane = x + halfTrack(car) * car.scale[0];
    let front = Infinity, rear = Infinity, roll = 0, pitch = 0, rebound = 0, grip = 1;
    for (let i = -40; i <= 30; i++) {
      const distance = i * 10 * dt;
      ride.update(dt, lane, d + distance, 0, false);
      if (ride.load[0] === 0 && ride.load[1] > .6) front = Math.min(front, distance);
      if (ride.load[2] === 0 && ride.load[3] > .6) rear = Math.min(rear, distance);
      roll = Math.max(roll, ride.roll);
      pitch = Math.min(pitch, ride.pitch);
      rebound = Math.max(rebound, ride.travel[0]);
      grip = Math.min(grip, ride.grip);
    }
    assert.ok(front < -1 && rear > 0 && Math.abs(rear - front - 2.59) < .35);
    assert.ok(roll > .005 && pitch < -.004 && rebound > .015 && grip < .99);
    return;
  }
  assert.fail('no pit found');
});

test('swept wheel contacts catch a narrow bump between fast ticks and skip stationary queries', () => {
  const track = new Track(getStage('pine')), surface = roadProfile(track);
  const ride = new RoadRide(track, car);
  let calls = 0;
  surface.height = (_, d) => { calls++; return Math.abs(d - 2.3) < .13 ? .04 : 0; };
  ride.update(dt, 0, 0, 0, false);
  calls = 0;
  ride.update(dt, 0, 2, 0, false);
  assert.ok(calls <= 32 && ride.travel[0] > 0 && ride.pitch > 0);
  calls = 0;
  for (let n = 0; n < 150; n++) ride.update(dt, 0, 2, 0, false);
  assert.equal(calls, 0);
  assert.ok(Math.abs(ride.height) < 1e-5 && Math.abs(ride.velocity) < 1e-5);
  assert.equal(ride.grip, 1);
  ride.update(dt, 0, 2.08, 0, false);
  assert.equal(calls, 4);
  ride.update(dt, 0, 2.16, 0, true);
  assert.equal(calls, 4);
});

test('wheels extend in flight and hard landings compress, rebound and settle within limits', () => {
  const track = new Track(getStage('pine'));
  roadProfile(track).height = () => 0;
  for (const vehicle of [car, getVehicle('apex'), LONGBOARD]) {
    const ride = new RoadRide(track, vehicle);
    assert.equal(ride.travel.length, vehicle.mode === 'motorcycle' ? 2 : 4);
    for (let i = 0; i < 30; i++) ride.update(dt, 0, i, 0, true);
    assert.ok(ride.travel.every(y => y < -.01) && ride.load.every(n => !n));
    let low = 0, high = 0;
    for (let i = 0; i < 180; i++) {
      ride.update(dt, 0, 30, 0, false, 15);
      low = Math.min(ride.height, low);
      high = Math.max(ride.height, high);
      assert.ok(ride.load.every(n => n >= 0) && ride.travel.every(y => Math.abs(y) <= .08));
      assert.equal(ride.roll, 0);
    }
    assert.ok(low < -.01 && low > -.095 && high > 0, vehicle.id);
    assert.ok(Math.abs(ride.velocity) < 1e-5 && Math.abs(ride.height) < 1e-5);
  }
});

test('contact feedback interpolates and freezes independently of the jump datum', () => {
  const track = new Track(getStage('hangar')), race = new Race(track, car);
  roadProfile(track).height = (x, d) => x < 0 && d > 1.8 ? -.04 : 0;
  race.phase = 'racing';
  race.speed = 12;
  const timeline = new RaceTimeline(race);
  for (let i = 0; i < 6; i++) timeline.advance(dt, idleControls());
  const before = timeline.pose.ride!.height, after = race.ride!.height;
  assert.notEqual(before, after);
  timeline.advance(dt / 2, idleControls());
  assert.ok(Math.abs(timeline.pose.ride!.height - (before + after) / 2) < 1e-8);
  assert.ok(!race.airborne && race.airHeight === 0);
  race.pause();
  const frozen = structuredClone(timeline.pose.ride);
  timeline.advance(.1, idleControls());
  assert.deepEqual(timeline.pose.ride, frozen);
  race.resume(); race.recover(); timeline.reset();
  assert.equal(race.ride!.velocity, 0);
  assert.ok(timeline.pose.ride!.travel.every(y => y === 0));
});

test('landing impulse follows closing velocity against the slope and lasts one tick', () => {
  const impact = (groundVelocity: number) => {
    const flight = new VerticalMotion();
    flight.height = .04;
    flight.airborne = true;
    flight.velocity = -6;
    const ground = { height: 0, groundVelocity, launchVelocity: 0, pitch: 0, speed: 22 };
    flight.update(dt, ground);
    const speed = flight.landingSpeed;
    flight.update(dt, ground);
    assert.equal(flight.landingSpeed, 0);
    return speed;
  };
  assert.ok(impact(2) > 8 && impact(-2) < 4.2);
});
