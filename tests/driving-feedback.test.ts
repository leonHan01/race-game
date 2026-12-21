import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { getStage } from '../src/content/stages.ts';
import { getFreeMap } from '../src/content/free-maps.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { DrivingFeedback, CRUISE_KMH, lampState, rainGrip, rollLift } from '../src/simulation/driving-feedback.ts';
import { Suspension } from '../src/simulation/suspension.ts';
import { kerbHeight } from '../src/simulation/kerbs.ts';
import { RoadRide } from '../src/simulation/road-ride.ts';
import { resolveVehicleCollisions } from '../src/simulation/vehicle-collision.ts';
import { Track } from '../src/simulation/track.ts';
import { DrivingLamps } from '../src/render/driving-lamps.ts';
import { ExhaustFlames } from '../src/render/exhaust-flames.ts';

const car = getVehicle('falcon'), monza = getStage('monza');
const input = { cruise: true, brake: false, throttle: false, drift: false, nitro: false, steering: .42 };

test('grip follows the driven axle, tyre load, grip budget and loss of ground contact', () => {
  const f = new DrivingFeedback();
  for (const id of ['swift', 'comet']) {
    f.reset();
    f.sampleGrip(1, getVehicle(id), 3, 0, 1, false, 0, true);
    assert.equal(f.front > f.rear, id === 'swift');
    assert.ok(Math.max(f.front, f.rear) > 0);
  }
  f.sampleGrip(1, car, 0, 4, 1, false, 0, true);
  const dry = f.front;
  f.sampleGrip(1, car, 0, 4, .75, false, 0, true, [.5,.5,1,1]);
  assert.ok(f.front > f.rear && f.rear > dry);
  f.sampleGrip(1, car, 0, 0, 1, false, 1, true);
  assert.ok(f.rear > .99 && f.front < .01);
  f.sampleGrip(1, car, 0, 3, 1, false, 0, false);
  assert.deepEqual([f.front, f.rear], [0, 0]);
});

test('water reduces asphalt grip with speed, with smaller losses on snow and none indoors', () => {
  assert.equal(monza.surfaceCode, 'ASPHALT');
  assert.equal(rainGrip(monza, false, 50), 1);
  assert.equal(rainGrip(getStage('hangar'), true, 50), 1);
  const wet = rainGrip(monza, true, 50);
  assert.ok(wet < rainGrip(monza, true, 10) && wet > .65);
  assert.ok(wet < rainGrip({ ...monza, surfaceCode: 'SNOW' }, true, 50));
  assert.equal(rainGrip(monza, true, -50), wet);
});

test('each kerb sends pulses only to the wheels on that side in race and free course coordinates', () => {
  assert.equal(kerbHeight(0, 6, 1), 0);
  assert.equal(kerbHeight(6, 6, 1), 0);
  assert.ok(kerbHeight(5.6, 6, 1) > kerbHeight(5.6, 6, 1.5));
  for (const stage of [monza, getFreeMap('monza')]) {
    const track = new Track(stage);
    for (const sign of [-1, 1]) {
      const ride = new RoadRide(track, car);
      const lane = sign * (track.roadWidth / 2 - 1.3);
      for (let d = 20; d < 26; d += .5) {
        const p = track.position(d, lane);
        if (stage.freeCourse) ride.update(1/60, p.x, -p.z, track.headingAt(d), false);
        else ride.update(1/60, lane, d, 0, false);
      }
      const side = Number(sign > 0);
      assert.ok(ride.kerbs!.strikes[side] > 0 && ride.kerbs!.strikes[1 - side] === 0);
      assert.ok(ride.travel.every(Number.isFinite) && Math.abs(ride.roll) > .001);
      assert.ok(sign * (ride.kerbs!.right - ride.kerbs!.left) > 0);
      ride.update(1/60, lane, 26, 0, true);
      assert.equal(ride.kerbs!.left + ride.kerbs!.right, 0);
    }
  }
});

test('a six-wheel truck samples the kerb through its independent off-road suspension', () => {
  const track = new Track(getFreeMap('monza'));
  const spec = getVehicle('behemoth').suspension!;
  const rig = new Suspension(spec, track);
  assert.equal(rig.wheels.length, 6);
  const lane = track.roadWidth / 2 - spec.halfTrack - .46;
  rig.reset(track.position(20, lane), track.headingAt(20));
  for (let d = 20.5; d <= 26; d += .5) {
    rig.update(1/60, track.position(d, lane), track.headingAt(d), 0, 0, 30);
  }
  assert.ok(rig.kerbs!.strikes[1] >= 3 && !rig.kerbs!.strikes[0]);
  assert.ok(rig.travel.every(Number.isFinite) && rig.roll > 0);
});

test('a transverse impact tips the struck car, then the car recovers and resists immediate retriggering', () => {
  const f = new DrivingFeedback();
  f.impact(car, 90, .1);
  f.impact(car, 10, 1);
  assert.equal(f.overturned, false);
  const { bodies } = resolveVehicleCollisions([
    { id:'target', vehicle:car, heading:0, before:{x:0,y:0,z:0}, after:{x:0,y:0,z:0} },
    { id:'attacker', vehicle:car, heading:-Math.PI/2, before:{x:-8,y:0,z:0}, after:{x:0,y:0,z:0} },
  ], .1);
  const target = bodies.find(body => body.id === 'target')!;
  const attacker = bodies.find(body => body.id === 'attacker')!;
  assert.ok((target.sideImpulse ?? 0) > 25 && Math.abs(attacker.sideImpulse ?? 0) < .01);
  f.impact(car, target.impact, target.sideImpulse! / target.impact);
  f.tick(.25);
  assert.ok(f.overturned && f.roll > 0 && rollLift(car, f.roll) > 0);
  f.tick(1);
  assert.equal(f.roll, Math.PI);
  f.tick(3);
  assert.ok(!f.overturned && f.roll === 0);
  f.impact(car, 60, -1);
  assert.equal(f.overturned, false);
  f.tick(1);
  f.impact(car, 60, -1);
  f.tick(.1);
  assert.ok(f.roll < 0);
  f.reset();
  assert.ok(!f.overturned && f.roll === 0);
});

test('only a high-rev fuel downshift sends a short, rate-limited pop and visible exhaust pulse', () => {
  const f = new DrivingFeedback();
  f.downshift(4, 3, 32, .9, true);
  f.downshift(4, 3, 32, .3, false);
  f.downshift(2, 1, 12, .9, false);
  f.downshift(3, 4, 32, .9, false);
  assert.equal(f.pops, 0);
  f.downshift(4, 3, 32, .9, false);
  f.downshift(3, 2, 28, .9, false);
  assert.equal(f.pops, 1);
  const jets = new ExhaustFlames([[.5,.3,2]]);
  jets.update(false, 32, 1/60, false, 0, f.flame);
  assert.ok(jets.group.visible);
  for (let i = 0; i < 40; i++) {
    f.tick(1/60);
    jets.update(false, 30, 1/60, false, 0, f.flame);
  }
  assert.ok(!jets.group.visible && f.flame === 0);
  f.downshift(3, 2, 25, .9, false);
  assert.equal(f.pops, 2);
});

test('low beams, brakes and reverse lights are independent, including on a late-loaded body', () => {
  assert.deepEqual(lampState('off', true, true, 20, true, false, false), {beam:false, stop:true, reverse:false});
  assert.deepEqual(lampState('auto', false, true, -3, true, false, false), {beam:true, stop:false, reverse:true});
  assert.deepEqual(lampState('on', false, false, -3, false, false, true), {beam:true, stop:true, reverse:true});
  const root = new THREE.Group(), lamps = new DrivingLamps(root);
  lamps.update(false, false);
  const body = new THREE.Group();
  const beam = new THREE.MeshStandardMaterial({name:'Beam'});
  const brake = new THREE.MeshStandardMaterial({name:'Brake'});
  body.add(new THREE.Mesh(new THREE.BoxGeometry(), beam));
  const lens = new THREE.Mesh(new THREE.BoxGeometry(1.2, .12, .05), brake);
  lens.position.set(0,.55,2);
  body.add(lens);
  root.add(body);
  lamps.update(true, false);
  const reverse = root.getObjectByName('reverse-lights')!;
  assert.ok(!reverse.visible && reverse.children.length === 2 && beam.emissiveIntensity > 1);
  lamps.update(false, true);
  assert.ok(reverse.visible && beam.emissiveIntensity < 1 && brake.emissiveIntensity === 1);
});

test('low beams add only one pair of auxiliary strips to the open-wheel car', () => {
  const root = new THREE.Group(), lamps = new DrivingLamps(root);
  lamps.update(true, false);
  const wing = new THREE.Group();
  wing.name = 'kite_body';
  root.add(wing);
  lamps.update(true, false);
  const lamp = root.getObjectByName('wing-low-beam') as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  assert.ok(lamp.material.emissiveIntensity > 1);
  root.add(new THREE.Group());
  lamps.update(false, false);
  assert.ok(lamp.material.emissiveIntensity < 1);
  assert.equal(root.children.filter(child => child.name === 'wing-low-beam').length, 2);
});

test('city cruise regulates speed, yields to throttle and requires release after braking or a bump', () => {
  const f = new DrivingFeedback();
  f.cruise(input, 0, false);
  assert.ok(!f.cruising);
  assert.ok(f.cruise(input, 0, true) > 0 && f.cruising);
  assert.equal(f.cruise(input, CRUISE_KMH / 3.6, true), 0);
  assert.ok(f.cruise(input, 20, true) < 0);
  f.cruise({...input, throttle:true}, 12, true);
  assert.ok(!f.cruising && !f.cruiseBlocked);
  for (const action of ['brake', 'drift', 'impact']) {
    f.cruise(input, 8, true);
    assert.ok(f.cruising);
    if (action === 'impact') f.impact(car, 4, 1);
    else f.cruise({...input, [action]: true}, 8, true);
    f.cruise(input, 8, true);
    assert.ok(f.cruiseBlocked && !f.cruising);
    f.cruise({...input, cruise:false}, 8, true);
  }
});

test('feedback audio pans each wheel strike, coalesces repeated hits and mutes suppressed pops', () => {
  // Replace the Web Audio output so no audio context or speaker is needed.
  const audio = new RallyAudio();
  const bursts: number[] = [];
  audio['burst'] = pan => { bursts.push(pan); };
  const feedback = new DrivingFeedback();
  const kerbs = new RoadRide(new Track(monza), car).kerbs!;
  const state = { feedback, kerbs };
  kerbs.left = kerbs.right = .8;
  kerbs.strikes[0]++;
  audio['drivingSounds'](state, true, 0);
  kerbs.strikes[0]++;
  kerbs.strikes[1]++;
  audio['drivingSounds'](state, true, .01);
  feedback.downshift(4, 3, 30, .9, false);
  audio['drivingSounds'](state, true, .02);
  audio['drivingSounds'](state, true, .03);
  feedback.tick(.4);
  feedback.downshift(3, 2, 24, .8, false);
  audio['drivingSounds'](state, false, .43);
  audio['drivingSounds'](state, true, .44);
  assert.deepEqual(bursts, [-.76, .76, 0]);
});
