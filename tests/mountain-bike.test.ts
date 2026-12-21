import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventSelection, raceSelection } from '../src/content/modes.ts';
import { roadCurve } from '../src/content/road-curve.ts';
import { getStage, MTB_STAGE, stageDrop } from '../src/content/stages.ts';
import { bikeGeometry, getVehicle, MOUNTAIN_BIKES, MTB, vehicleClearance } from '../src/content/vehicles.ts';
import { bikeAcceleration, bikeAction, bikeNitroAcceleration, PEDAL_LIMIT, STANDING_EFFORT } from '../src/simulation/mountain-bike.ts';
import { NITRO_CAPACITY } from '../src/simulation/nitro.ts';
import { Opponents, rivalDrivers, startingGrid } from '../src/simulation/opponents.ts';
import { Track } from '../src/simulation/track.ts';
import { RoadRide } from '../src/simulation/road-ride.ts';
import { roadProfile } from '../src/simulation/road-profile.ts';
import { rootLine } from '../src/simulation/trail-features.ts';
import { idleControls, Race } from '../src/simulation/race.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';
import { capturePose, RaceTimeline } from '../src/presentation.ts';
import { validGhostRun } from '../src/simulation/ghost.ts';
import { BIKE_TRICKS, isBikeRotation } from '../src/simulation/mountain-bike.ts';

test('the downhill race has its own bike and trail and never replaces classic choices', () => {
  const pick = eventSelection('race', 'mtb', 'pine', 'falcon');
  assert.equal(pick.mode, 'mtb');
  assert.equal(pick.stage, MTB_STAGE);
  assert.equal(pick.vehicle, MTB);
  assert.equal(getStage(pick.stage.id), pick.stage);
  assert.equal(getVehicle(pick.vehicle.id), pick.vehicle);
  const classic = raceSelection('classic', pick.stage.id, pick.vehicle.id);
  assert.equal(classic.stage.id, 'pine');
  assert.equal(classic.vehicle.id, 'falcon');
  assert.equal(eventSelection('survival', 'mtb', pick.stage.id, pick.vehicle.id).mode, 'classic');
});

test('GIANT Reign and MERIDA BIG.NINE keep different suspension and join the AI pool', () => {
  for (const [id, hardtail] of [['mtb-reign', false], ['mtb-big-nine', true]] as const) {
    const pick = eventSelection('race', 'mtb', 'pine', id);
    assert.equal(pick.vehicle.id, id);
    assert.equal(pick.vehicle.bike?.hardtail, hardtail);
    const rivals = rivalDrivers('bicycle', undefined, id).map(driver => driver.vehicle.id);
    assert.ok(rivals.includes(hardtail ? 'mtb-reign' : 'mtb-big-nine'));
    assert.equal(new Set([id, ...rivals]).size, 6);
  }
});

test('each mountain bike keeps its own selection and handling on Fir Ridge', () => {
  assert.equal(new Set(MOUNTAIN_BIKES.map(v => v.id)).size, 22);
  const track = new Track(MTB_STAGE);
  for (const bike of MOUNTAIN_BIKES) {
    assert.equal(getVehicle(bike.id), bike);
    const pick = eventSelection('race', 'mtb', 'pine', bike.id);
    assert.equal(pick.stage, MTB_STAGE);
    assert.equal(pick.vehicle, bike);
    const grid = new Race(track, pick.vehicle);
    assert.equal(grid.vehicle, bike);
    assert.equal(new Set([bike.id, ...grid.opponents.cars.map(rider => rider.vehicle.id)]).size, 6);
    assert.equal(raceSelection('classic', 'pine', bike.id).vehicle.id, 'falcon');
  }
  const effort = (id: string, brake = false) => bikeAcceleration(getVehicle(id), 5, -.1, !brake, false, brake, false);
  assert.ok(effort('mtb-xc') > effort('mtb'));
  assert.ok(effort('mtb-enduro', true) < effort('mtb', true));
  assert.ok(getVehicle('mtb-fat').grip > MTB.grip);
  assert.ok(getVehicle('mtb-fat').offroadDrag < MTB.offroadDrag);
});

test('the bicycle roster gives every selectable frame a place among five distinct rivals', () => {
  const pool = new Set<string>();
  for (const bike of MOUNTAIN_BIKES) {
    const rivals = rivalDrivers('bicycle', undefined, bike.id).map(driver => driver.vehicle.id);
    assert.equal(rivals.length, 5);
    assert.equal(new Set([bike.id, ...rivals]).size, 6);
    rivals.forEach(id => pool.add(id));
  }
  assert.deepEqual(pool, new Set(MOUNTAIN_BIKES.map(v => v.id)));
});

test('P8 fits a shorter wheelbase, can race against other bikes and is never duplicated', () => {
  const bike = eventSelection('race', 'mtb', 'pine', 'mtb-p8').vehicle;
  assert.equal(bike.id, 'mtb-p8');
  assert.deepEqual(bikeGeometry(bike), { halfBase: .52, wheelRadius: .254 });
  assert.ok(bike.bike?.rigidFork && bike.bike.hardtail);
  assert.ok(vehicleBody(bike).halfLength < vehicleBody(MTB).halfLength);
  assert.ok(rivalDrivers('bicycle').some(driver => driver.vehicle === bike));
  const rivals = rivalDrivers('bicycle', undefined, bike.id);
  assert.equal(new Set([bike.id, ...rivals.map(driver => driver.vehicle.id)]).size, 6);
});

test('hardtails keep the rear axle fixed through fork extension and landing', () => {
  const track = new Track(MTB_STAGE);
  for (const bike of MOUNTAIN_BIKES) {
    const ride = new RoadRide(track, bike);
    ride.update(1 / 60, 0, 0, 0, false);
    ride.update(1 / 60, 0, .3, 0, true);
    if (bike.bike?.rigidFork) assert.equal(ride.travel[0], 0);
    else assert.ok(ride.travel[0] < 0);
    assert.equal(ride.travel[1] === 0, bike.bike?.hardtail);
    for (let i = 0; i < 120; i++) {
      ride.update(1 / 60, 0, 2 + i * .3, 0, false, 6);
      if (bike.bike?.rigidFork) assert.equal(ride.travel[0], 0);
      if (bike.bike?.hardtail) assert.equal(ride.travel[1], 0);
      assert.ok(ride.load.every(load => load >= 0 && Number.isFinite(load)));
      assert.ok(Math.abs(ride.pitch) < .2 && Math.abs(ride.height) < .15);
    }
  }
});

test('five distinct AI riders and the player fit on the two-row trail grid without contact', () => {
  const track = new Track(MTB_STAGE);
  const pack = new Opponents(track, 'bicycle');
  const grid = startingGrid(track);
  assert.equal(pack.cars.length, 5);
  assert.equal(new Set(pack.cars.map(rider => rider.color)).size, 5);
  assert.equal(new Set(pack.cars.map(rider => rider.id)).size, 5);
  assert.equal(new Set(grid.map(slot => slot.distance)).size, 2);
  assert.deepEqual(grid[0], { distance: 0, lane: 0 });
  const { halfLength, halfWidth } = vehicleBody(MTB);
  pack.cars.forEach((rider, i) => {
    assert.ok(rider.active && MOUNTAIN_BIKES.includes(rider.vehicle) && rider.speed === 0);
    assert.deepEqual({ distance: rider.distance, lane: rider.lane }, grid[i + 1]);
    assert.ok(Math.abs(rider.lane) + halfWidth < track.roadWidth / 2);
    for (const slot of grid.slice(0, i + 1)) {
      assert.ok(Math.abs(slot.distance - rider.distance) > 2 * halfLength || Math.abs(slot.lane - rider.lane) > 2 * halfWidth);
    }
  });
});

test('all five AI stand, sprint, jump and finish on every difficulty', t => {
  const track = new Track(MTB_STAGE);
  const pack = new Opponents(track, 'bicycle');
  const launches = pack.cars.map(rider => t.mock.method(rider.vertical, 'launch'));
  const times: number[] = [];
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    pack.reset(difficulty);
    for (const launch of launches) launch.mock.resetCalls();
    const observer = { spectating: true, difficulty, eventId: 'race' } as Race;
    const jumped = new Set<string>();
    const tricks = new Set<string>();
    const stood = new Set<string>();
    const boosted = new Set<string>();
    const firstSprint = new Set<number>();
    assert.ok(pack.cars.every(r => r.bikeAction === 'coast' && !r.boosting));
    const dt = 1 / 30;
    for (let tick = 0; tick < 240 / dt && pack.cars.some(r => r.finishTime === null); tick++) {
      pack.update(dt, observer, tick * dt);
      for (const rider of pack.cars) {
        assert.equal(rider.nitro, NITRO_CAPACITY);
        assert.equal(rider.usingNitro, rider.boosting);
        assert.ok(!rider.drifting && Math.abs(rider.lane) < track.roadWidth / 2);
        assert.ok(rider.speed <= 200 / 3.6 + 1e-6);
        if (rider.bikeAction === 'standing') stood.add(rider.id);
        if (rider.boosting) {
          assert.equal(rider.bikeAction, 'tuck');
          assert.ok(Math.abs(track.curvature(rider.distance - rider.speed * dt)) < .01, 'no sprint into sharp bends');
          if (!boosted.has(rider.id)) firstSprint.add(tick);
          boosted.add(rider.id);
        }
        if (rider.airborne || rider.braking || rider.finishTime !== null) {
          assert.equal(rider.bikeAction, 'coast');
          assert.ok(!rider.boosting);
        }
        if (rider.airborne) jumped.add(rider.id);
        if (rider.trickAmount) {
          assert.ok(rider.airborne && rider.bikeTrick);
          if (rider.trickAmount > .8) tricks.add(rider.bikeTrick);
        }
      }
    }
    assert.equal(jumped.size, 5);
    assert.equal(tricks.size, BIKE_TRICKS.length, difficulty);
    assert.ok(launches.every(launch => launch.mock.callCount() > 0), `all five actively hop on ${difficulty}`);
    assert.equal(stood.size, 5);
    assert.equal(boosted.size, 5);
    assert.ok(firstSprint.size > 1);
    assert.ok(pack.cars.every(r => r.finishTime !== null && r.distance === track.length));
    times.push(Math.min(...pack.cars.map(r => r.finishTime!)));
  }
  assert.ok(times[0] > times[1] && times[1] > times[2]);
});

test('a clear straight permits a sprint and a slower rider ahead cuts it off', () => {
  const track = new Track(MTB_STAGE);
  const pack = new Opponents(track, 'bicycle');
  const [rider, leader] = pack.cars;
  for (const other of pack.cars.slice(1)) other.active = false;
  const observer = { spectating: true, difficulty: 'medium', eventId: 'race' } as Race;
  rider.speed = 16;
  rider.planIn = 1;
  const dt = 1 / 60;
  pack.update(dt, observer, 0);
  assert.ok(rider.boosting && rider.speed > 16);
  leader.active = true;
  leader.distance = rider.distance + 5;
  leader.lane = leader.targetLane = rider.lane;
  leader.planIn = 1;
  leader.speed = 5;
  pack.update(dt, observer, dt);
  assert.ok(!rider.boosting && rider.braking);
  assert.equal(rider.bikeAction, 'coast');
});

test('the player ranks by crossing time while finished bikes leave the gate clear', () => {
  const track = new Track(MTB_STAGE);
  const opponents = new Opponents(track, 'bicycle');
  const race = {
    track, opponents, vehicle: MTB, isMTB: true, eventId: 'race', phase: 'finished',
    challenge: { laps: 0, eliminated: [] }, elapsed: 130, finishCoastRemaining: 0,
    position: track.position(track.length, 0), distance: track.length, nextCheckpointDistance: track.length,
  } as Race;
  const leader = opponents.cars[0];
  Object.assign(leader, { distance: track.length, finishTime: 129, lapSpeed: 18, position: track.position(track.length, leader.lane) });
  const crossing = { ...leader.position };
  assert.equal(opponents.playerRank(race), 2);
  const order = opponents.standings(race);
  assert.equal(order.length, 6);
  assert.equal(order[0].id, leader.id);
  assert.ok(order[1].player);
  const after = capturePose(race).rivals[0];
  assert.ok(Math.hypot(after.position.x - crossing.x, after.position.z - crossing.z) > 2);
  assert.ok(after.speed > 0 && after.speed < leader.lapSpeed);
  assert.deepEqual(leader.position, crossing);
});

test('Fir Ridge descends continuously between rollers, with room for a landing before each bend', () => {
  const { points, length, distances } = roadCurve(MTB_STAGE.points, false);
  assert.equal(Math.round(length), 2400);
  assert.equal(stageDrop(MTB_STAGE), 360);
  assert.ok(!MTB_STAGE.closed && MTB_STAGE.roadWidth > 2 * vehicleClearance(MTB));
  for (let i = 1; i < points.length; i++) assert.ok(points[i].y < points[i-1].y);
  assert.equal(MTB_STAGE.jumps?.length, 3);
  for (const crest of MTB_STAGE.jumps!) {
    assert.ok(crest.distance > crest.approach + 30 && crest.distance + crest.landing + 30 < length);
    const directions = [];
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(distances[i] - crest.distance) > 25) continue;
      directions.push(Math.atan2(points[i].x - points[i-1].x, points[i-1].z - points[i].z));
    }
    assert.ok(Math.max(...directions) - Math.min(...directions) < .5);
  }
});

test('F pedals by itself, Shift takes priority, and braking or airtime cancels both', () => {
  const f = { throttle: false, brake: false, steering: 0, drift: false, nitro: false, standPedal: true };
  const sprint = { ...f, nitro: true };
  assert.equal(bikeAction(f, 0, false, false), 'standing');
  assert.equal(bikeAction(f, 20, false, true), 'standing');
  assert.equal(bikeAction({ ...f, standPedal: false, throttle: true }, 8, false, false), 'seated');
  assert.equal(bikeAction({ ...f, standPedal: false }, 8, false, false), 'coast');
  assert.equal(bikeAction(sprint, 8, false, true), 'tuck');
  for (const keys of [f, sprint]) {
    assert.equal(bikeAction(keys, 8, true, false), 'coast');
    assert.equal(bikeAction({ ...keys, brake: true }, 8, false, false), 'coast');
    assert.equal(bikeAction({ ...keys, drift: true }, 8, false, false), 'coast');
  }
  const seated = bikeAcceleration(MTB, 8, -.15, true, false, false, false);
  const standing = bikeAcceleration(MTB, 8, -.15, true, false, false, false, STANDING_EFFORT);
  const boost = bikeAcceleration(MTB, 8, -.15, false, true, false, false) + bikeNitroAcceleration(8);
  assert.ok(boost > standing && standing > seated);
});

function straightTrail(trailRoughness = 0) {
  // Keep the constant grade for handling tests, opt in to bumps for jumps.
  return new Track({ ...MTB_STAGE, trailRoughness, jumps: [], points: [
    { x: 0, z: 0, y: 360 }, { x: 0, z: -1200, y: 180 }, { x: 0, z: -2400, y: 0 },
  ] });
}

function approachObstacle(track: Track, distance: number, lane: number, speed: number) {
  const pack = new Opponents(track, 'bicycle');
  const [rider] = pack.cars;
  for (const other of pack.cars.slice(1)) other.active = false;
  rider.speed = speed;
  rider.distance = distance;
  rider.targetLane = rider.lane = lane;
  rider.planIn = 2;
  rider.heading = track.positionInto(rider.position, distance, lane);
  rider.vertical.reset(rider.position.y);
  return pack;
}

test('MTB AI times jumps over rocks, roots and pits on a trail without ramps', () => {
  const track = straightTrail(1);
  const features = roadProfile(track).features!;
  const observer = { spectating: true, difficulty: 'medium', eventId: 'race' } as Race;
  for (const kind of ['rocks', 'roots', 'pit'] as const) {
    const feature = features.sections.find(section => section.kind === kind)!;
    const lane = feature.kind === 'rocks' ? feature.stones[0].x : feature.kind === 'pit' ? feature.pit.x
      : (feature.roots[0].start + feature.roots[0].end) / 2;
    const pack = approachObstacle(track, feature.distance - 6, lane, 12);
    const [rider] = pack.cars;
    let crossed = false;
    for (let tick = 0; tick < 75; tick++) {
      pack.update(1 / 60, observer, tick / 60);
      if (Math.abs(rider.distance - feature.distance) < 1 + bikeGeometry(rider.vehicle).halfBase) {
        crossed = true;
        assert.ok(rider.airborne && rider.airHeight > .15, kind);
        assert.deepEqual(rider.ride!.load, [0, 0]);
        assert.ok(rider.bikeAction === 'coast' && !rider.boosting);
      }
      if (rider.vertical.landingSpeed > 0) break;
    }
    assert.ok(crossed && !rider.airborne && rider.distance > feature.distance + 1.62);
    assert.equal(rider.vertical.jumpCount, 1);
  }
});

test('MTB AI takes off earlier at speed, ignores other lanes and lets braking take priority', () => {
  const track = straightTrail(1);
  const pit = roadProfile(track).features!.sections.find(section => section.kind === 'pit')!;
  const lane = pit.pit.x;
  const observer = { spectating: true, difficulty: 'medium', eventId: 'race' } as Race;
  const attempt = (x: number, speed: number, blocked = false) => {
    const pack = approachObstacle(track, pit.distance - 4, x, speed);
    const [rider, leader] = pack.cars;
    if (blocked) {
      leader.active = true;
      leader.distance = rider.distance + 4;
      leader.lane = leader.targetLane = lane;
      leader.heading = track.positionInto(leader.position, leader.distance, lane);
      leader.vertical.reset(leader.position.y);
    }
    pack.update(1 / 60, observer, 0);
    return rider.airborne;
  };
  assert.ok(attempt(lane, 12));
  assert.ok(!attempt(lane, 8));
  assert.ok(!attempt(lane > 0 ? -1.5 : 1.5, 12));
  assert.ok(!attempt(lane, 12, true));
});

test('MTB jump clears rocks, roots and pits without wheel contact, then lands on the slope', t => {
  const track = straightTrail(1);
  const race = new Race(track, MTB);
  race.phase = 'racing';
  for (const rider of race.opponents.cars) rider.active = false;
  const features = roadProfile(track).features!;
  const sample = t.mock.method(features, 'height');
  for (const kind of ['rocks', 'roots', 'pit'] as const) {
    const feature = features.sections.find(section => section.kind === kind)!;
    const lane = feature.kind === 'rocks' ? feature.stones[0].x : feature.kind === 'pit' ? feature.pit.x
      : (feature.roots[0].start + feature.roots[0].end) / 2;
    const target = feature.distance + (feature.kind === 'roots' ? rootLine(feature.roots[0], .5) : 0);
    assert.ok(Math.abs(features.height(lane, target)) > .01);
    race.placeOnTrack(target - 4, lane);
    race.speed = 12;
    sample.mock.resetCalls();
    assert.ok(race.jumpBike());
    assert.ok(!race.jumpBike());
    const controls = { ...idleControls(), steering: 1, standPedal: true, nitro: true };
    for (let i = 0; i < 21; i++) race.update(1 / 60, controls);
    assert.ok(Math.abs(race.distance - target) < .25 && Math.abs(race.lane - lane) < .01);
    assert.ok(race.airHeight > .5 && !race.standingPedal && !race.boosting);
    assert.deepEqual(race.ride!.load, [0, 0]);
    assert.equal(sample.mock.callCount(), 0);
    assert.ok(!race.jumpBike());
    for (let i = 0; i < 40 && race.airborne; i++) race.update(1 / 60, idleControls());
    assert.ok(race.canJumpBike && race.distance > target + 2);
    assert.ok(race.vertical.landingSpeed > 0 && sample.mock.callCount() > 0);
    assert.equal(race.vertical.jumpCount, 1);
    assert.ok(race.jumpBike());
  }
});

test('MTB jump works in free riding and cannot stack with a natural takeoff', () => {
  const pick = eventSelection('free', 'mtb', 'open-range', MTB.id);
  const free = new Race(new Track(pick.stage), pick.vehicle, 'free');
  free.phase = 'racing';
  free.speed = 9;
  assert.ok(free.isFree && free.jumpBike());
  for (let i = 0; i < 20; i++) free.update(1 / 60, idleControls());
  assert.ok(free.airHeight > .4);
  for (let i = 0; i < 45 && free.airborne; i++) free.update(1 / 60, idleControls());
  assert.ok(free.canJumpBike);

  const track = new Track(MTB_STAGE);
  const bike = new Race(track, MTB);
  const crest = MTB_STAGE.jumps![0];
  const start = crest.distance - crest.approach - 2;
  bike.phase = 'racing';
  bike.placeOnTrack(start, 0, track.headingBetween(start, crest.distance));
  bike.speed = 20;
  for (let i = 0; i < 60 && !bike.airborne; i++) bike.update(1 / 60, idleControls());
  assert.ok(bike.airborne && !bike.jumpBike());
  assert.equal(bike.vertical.jumpCount, 1);
});

test('MTB tricks animate once per jump without changing flight, and survive replay', () => {
  const track = straightTrail();
  const setup = () => {
    const race = new Race(track, MTB);
    for (const rider of race.opponents.cars) rider.active = false;
    race.phase = 'racing';
    race.speed = 12;
    return race;
  };
  for (const trick of BIKE_TRICKS) {
    const race = setup(), plain = setup();
    const timeline = new RaceTimeline(race);
    assert.ok(!race.startBikeTrick(trick));
    assert.ok(plain.jumpBike());
    if (isBikeRotation(trick)) assert.ok(race.rotateBike(trick));
    else assert.ok(race.jumpBike() && race.startBikeTrick(trick));
    assert.ok(!race.startBikeTrick('whip') && !race.rotateBike('frontFlip'));
    let previous = 0;
    for (let i = 1; i <= 54; i++) {
      timeline.advance(1 / 60, idleControls());
      plain.update(1 / 60, idleControls());
      assert.deepEqual(race.position, plain.position);
      assert.equal(race.speed, plain.speed);
      if (isBikeRotation(trick) && timeline.pose.bikeTrick) {
        assert.ok(timeline.pose.trickAmount >= previous, 'rotation should not unwind on approach');
        previous = timeline.pose.trickAmount;
      }
      if (i === 18) {
        assert.equal(timeline.pose.bikeTrick, trick);
        const amount = timeline.pose.trickAmount;
        if (isBikeRotation(trick)) assert.ok(amount > .35 && amount < .55);
        else assert.equal(amount, 1);
        race.pause();
        timeline.advance(.1, idleControls());
        assert.equal(timeline.pose.trickAmount, amount);
        race.resume();
      }
    }
    if (isBikeRotation(trick)) assert.equal(previous, 1);
    assert.equal(race.vertical.jumpCount, 1);
    assert.equal(timeline.pose.trickAmount, 0);
    assert.equal(race.bikeTrick, undefined);
    race.phase = 'finished';
    race.ghost.record(race, false, true);
    const run = race.ghost.finish(race)!;
    assert.ok(validGhostRun(run));
    race.ghost.setReplays([run]);
    assert.equal(race.ghost.sample(.3)?.bikeTrick, trick);
    if (isBikeRotation(trick)) {
      let last = 0;
      for (let i = 1; i < 90; i++) {
        const sample = race.ghost.sample(i / 100)!;
        if (!sample.bikeTrick) continue;
        assert.ok(sample.trickAmount! >= last - 1e-8, 'replay must not reverse a completed rotation');
        last = sample.trickAmount!;
      }
      assert.equal(last, 1);
    } else assert.equal(race.ghost.sample(.3)?.trickAmount, 1);
    assert.equal(race.ghost.sample(.85)?.bikeTrick, undefined);
    assert.equal(race.ghost.sample(.85)?.trickAmount, 0);
  }
});

for (const trick of ['frontFlip', 'backFlip', 'spinLeft', 'spinRight'] as const)
test(`MTB rotations work midair, reject late starts and never double jump: ${trick}`, () => {
  const race = new Race(straightTrail(), MTB);
  race.phase = 'racing';
  for (const rider of race.opponents.cars) rider.active = false;
  race.speed = 12;
  assert.ok(race.jumpBike());
  for (let i = 0; i < 14; i++) race.update(1 / 60, idleControls());
  assert.ok(race.rotateBike(trick));
  assert.equal(race.bikeTrick, trick);
  for (let i = 0; i < 26; i++) race.update(1 / 60, idleControls());
  assert.equal(race.trickAmount, 1);
  assert.equal(race.vertical.jumpCount, 1);
  race.recover();
  assert.ok(race.jumpBike());
  for (let i = 0; i < 36; i++) race.update(1 / 60, idleControls());
  assert.ok(race.airborne && !race.rotateBike(trick));
  assert.ok(race.startBikeTrick('whip'));
});

test('MTB jump requires an active rider and resets on recovery', () => {
  const race = new Race(straightTrail(), MTB);
  for (const phase of ['menu', 'countdown', 'paused', 'finished'] as const) {
    race.phase = phase;
    assert.ok(!race.jumpBike());
    assert.ok(!race.rotateBike('frontFlip'));
  }
  race.phase = 'racing';
  race.spectating = true;
  assert.ok(!race.jumpBike());
  assert.ok(!race.rotateBike('backFlip'));
  race.spectating = false;
  assert.ok(race.jumpBike());
  assert.ok(race.startBikeTrick('whip'));
  race.recover();
  assert.equal(race.bikeTrick, undefined);
  assert.ok(race.canJumpBike && !race.airborne);
  const car = new Race(new Track(getStage('pine')), getVehicle('falcon'));
  car.phase = 'racing';
  assert.ok(!car.jumpBike());
  assert.ok(!car.rotateBike('backFlip'));
});

test('bikes spark along either fence with less speed loss on a glancing hit', () => {
  const track = straightTrail();
  for (const bike of MOUNTAIN_BIKES) {
    const race = new Race(track, bike);
    race.phase = 'racing';
    const edge = track.boundaryEdge - vehicleClearance(bike);
    for (const side of [-1, 1]) {
      race.placeOnTrack(100, side * (edge - .01), -side * .12);
      race.speed = 18;
      for (let i = 0; i < 12; i++) race.update(1 / 60, idleControls());
      const hit = race.scrapes.get('player');
      assert.ok(hit && hit.railImpact && hit.railImpact > 0);
      assert.equal(hit.lane, side * track.boundaryEdge);
      assert.equal(hit.lastContact, race.elapsed);
      assert.ok(race.speed > 18 * .85 && race.speed < 18);
      assert.ok(race.distance > 103 && Math.abs(race.lane) <= edge + .001);
      race.heading = race.travelHeading = side * .3;
      for (let i = 0; i < 15; i++) race.update(1 / 60, idleControls());
      assert.ok(!race.scrapes.has('player'));

      race.placeOnTrack(100, side * (edge - .01), -side * Math.PI / 2);
      race.speed = 18;
      race.update(1 / 60, idleControls());
      assert.ok((race.scrapes.get('player')?.railImpact ?? 0) > 17);
      for (let i = 1; i < 12; i++) race.update(1 / 60, idleControls());
      assert.ok(race.speed < 18 * .6);
    }
  }
});

test('only the bike rider pushed against the fence gets a balance impulse', () => {
  const track = straightTrail();
  for (const spectating of [false, true]) {
    const race = new Race(track, MTB);
    race.phase = 'racing';
    race.spectating = spectating;
    const [rider, other] = race.opponents.cars;
    rider.distance = 100;
    rider.speed = 18;
    rider.planIn = 1;
    rider.lane = rider.targetLane = track.boundaryEdge - vehicleClearance(rider.vehicle) - .03;
    rider.collisionVelocity.x = 8;
    race.update(1 / 60, idleControls());
    assert.ok(rider.railBrush && rider.railBrush.impulse > 0);
    assert.equal(other.railBrush, undefined);
    assert.equal(race.railBrush, undefined);
    rider.targetLane = 0;
    for (let tick = 0; tick < 55; tick++) race.update(1 / 60, idleControls());
    assert.equal(rider.railBrush, undefined);
  }
});

test('every bicycle reaches 200 km/h on a straight and nitro cannot exceed it', () => {
  const track = straightTrail();
  const boost = { ...idleControls(), nitro: true };
  assert.equal(bikeNitroAcceleration(90 / 3.6), 5.5);
  for (const bike of MOUNTAIN_BIKES) {
    assert.equal(bike.topSpeed, 200, bike.id);
    const race = new Race(track, bike);
    race.phase = 'racing';
    for (const rider of race.opponents.cars) rider.active = false;
    for (let i = 0; i < 450; i++) race.update(1 / 30, boost);
    assert.equal(race.speed, 200 / 3.6, bike.id);
    assert.equal(race.peakSpeed, 200, bike.id);
    race.update(1 / 30, idleControls());
    assert.ok(race.speed < 200 / 3.6 && race.speed > 195 / 3.6, bike.id);
  }
});

test('the player can hold bike nitro past four seconds and resume immediately after braking', () => {
  const race = new Race(straightTrail(), MTB);
  race.phase = 'racing';
  race.placeOnTrack(50);
  const boost = { ...idleControls(), nitro: true };
  for (let i = 0; i < 300; i++) {
    race.update(1 / 60, boost);
    assert.ok(race.boosting && race.tucking);
    assert.equal(race.nitro, NITRO_CAPACITY);
  }
  race.update(1 / 60, { ...boost, brake: true });
  assert.equal(race.boosting, false);
  race.update(1 / 60, boost);
  assert.ok(race.boosting);
  race.update(1 / 60, idleControls());
  assert.ok(!race.boosting && !race.nitroCharging);
  assert.equal(race.nitro, NITRO_CAPACITY);
});

test('pedals reach a cadence limit, a tuck reduces drag, both brakes overcome the slope', () => {
  const acceleration = (speed: number, grade: number, pedals = false, tuck = false, brake = false, rear = false) =>
    bikeAcceleration(MTB, speed, grade, pedals, tuck, brake, rear);
  assert.ok(acceleration(0, -.15) > 0);
  assert.ok(acceleration(0, .15) < 0);
  assert.ok(acceleration(7, -.15, true) > acceleration(7, -.15));
  assert.equal(acceleration(PEDAL_LIMIT, -.15, true), acceleration(PEDAL_LIMIT, -.15));
  assert.ok(acceleration(19, -.15, false, true) > acceleration(19, -.15));
  const rear = acceleration(7, -.2, true, false, false, true);
  assert.ok(rear < 0 && acceleration(7, -.2, true, false, true) < rear);
});

for (const bike of MOUNTAIN_BIKES) test(`${bike.id} Blender export retains rig parts and wheel pivots`, () => {
  const file = readFileSync(new URL(`../public/vehicles/${bike.id}.glb`, import.meta.url));
  assert.equal(file.toString('ascii', 0, 4), 'glTF');
  assert.equal(file.readUInt32LE(8), file.length);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  const nodes = new Map<string, number[]>(gltf.nodes.map((node: {name: string; translation?: number[]}) =>
    [node.name, (node.translation ?? [0,0,0]).map(n => +n.toFixed(3))]));
  const { halfBase, wheelRadius } = bikeGeometry(bike);
  assert.deepEqual(nodes.get('FrontWheel'), [0, wheelRadius, -halfBase]);
  assert.deepEqual(nodes.get('Sliders'), nodes.get('FrontWheel'));
  assert.deepEqual(nodes.get('RearWheel'), [0, wheelRadius, halfBase]);
  assert.deepEqual(nodes.get('Fork'), [0, .892, -.368]);
  assert.deepEqual(nodes.get('Crank'), [0, wheelRadius < .3 ? .33 : .344, .14]);
  assert.deepEqual(nodes.get('Swingarm'), bike.id === 'mtb-y33' ? [0, .479, -.006] : nodes.get('Crank'));
  assert.ok(nodes.has('Frame') && nodes.has('Paint'));
  if (bike !== MTB) return assert.equal(nodes.has('Rider'), false);
  assert.deepEqual(nodes.get('Rider'), [0, 1.047, .235]);
  for (const side of ['L','R']) {
    for (const link of ['Thigh','Shin','Shoe','Sleeve','Arm']) assert.ok(nodes.has(link + side));
  }
});
