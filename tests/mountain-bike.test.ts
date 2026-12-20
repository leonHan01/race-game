import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventSelection, raceSelection } from '../src/content/modes.ts';
import { roadCurve } from '../src/content/road-curve.ts';
import { getStage, MTB_STAGE, stageDrop } from '../src/content/stages.ts';
import { getVehicle, MTB, vehicleClearance } from '../src/content/vehicles.ts';
import { bikeAcceleration, PEDAL_LIMIT } from '../src/simulation/mountain-bike.ts';
import { Opponents, startingGrid } from '../src/simulation/opponents.ts';
import { Track } from '../src/simulation/track.ts';
import type { Race } from '../src/simulation/race.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';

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
    assert.ok(rider.active && rider.vehicle === MTB && rider.speed === 0);
    assert.deepEqual({ distance: rider.distance, lane: rider.lane }, grid[i + 1]);
    assert.ok(Math.abs(rider.lane) + halfWidth < track.roadWidth / 2);
    for (const slot of grid.slice(0, i + 1)) {
      assert.ok(Math.abs(slot.distance - rider.distance) > 2 * halfLength || Math.abs(slot.lane - rider.lane) > 2 * halfWidth);
    }
  });
});

test('the isolated rider planner clears the jumps and finishes on every difficulty without boost', () => {
  const track = new Track(MTB_STAGE);
  const pack = new Opponents(track, 'bicycle');
  const times: number[] = [];
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    pack.reset(difficulty);
    const observer = { spectating: true, difficulty, eventId: 'race' } as Race;
    const jumped = new Set<string>();
    const dt = 1 / 30;
    for (let tick = 0; tick < 240 / dt && pack.cars.some(r => r.finishTime === null); tick++) {
      pack.update(dt, observer, tick * dt);
      for (const rider of pack.cars) {
        assert.ok(!rider.usingNitro && !rider.boosting && rider.nitro === 0 && !rider.drifting);
        assert.ok(Math.abs(rider.lane) < track.roadWidth / 2 && rider.speed <= MTB.topSpeed / 3.6);
        if (rider.airborne) jumped.add(rider.id);
      }
    }
    assert.equal(jumped.size, 5);
    assert.ok(pack.cars.every(r => r.finishTime !== null && r.distance === track.length));
    times.push(Math.min(...pack.cars.map(r => r.finishTime!)));
  }
  assert.ok(times[0] > times[1] && times[1] > times[2]);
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

test('Blender export retains rig parts, steering and wheel pivots in metre-scale Y-up coordinates', () => {
  const file = readFileSync(new URL('../public/vehicles/mtb.glb', import.meta.url));
  assert.equal(file.toString('ascii', 0, 4), 'glTF');
  assert.equal(file.readUInt32LE(8), file.length);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  const nodes = new Map<string, number[]>(gltf.nodes.map((node: {name: string; translation?: number[]}) =>
    [node.name, (node.translation ?? [0,0,0]).map(n => +n.toFixed(3))]));
  assert.deepEqual(nodes.get('FrontWheel'), [0, .37, -.62]);
  assert.deepEqual(nodes.get('Sliders'), nodes.get('FrontWheel'));
  assert.deepEqual(nodes.get('RearWheel'), [0, .37, .62]);
  assert.deepEqual(nodes.get('Fork'), [0, .892, -.368]);
  assert.deepEqual(nodes.get('Crank'), [0, .344, .14]);
  assert.deepEqual(nodes.get('Swingarm'), nodes.get('Crank'));
  assert.deepEqual(nodes.get('Rider'), [0, 1.047, .235]);
  assert.ok(nodes.has('Frame') && nodes.has('Paint'));
  for (const side of ['L','R']) {
    for (const link of ['Thigh','Shin','Shoe','Sleeve','Arm']) assert.ok(nodes.has(link + side));
  }
});
