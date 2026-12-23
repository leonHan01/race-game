import test from 'node:test';
import { railFootprint } from '../src/simulation/track-collision.ts';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { getStage } from '../src/content/stages.ts';
import { getFreeMap } from '../src/content/free-maps.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { DrivingFeedback, CRUISE_KMH, lampState, rainGrip, rollBounce, rollLift } from '../src/simulation/driving-feedback.ts';
import { Suspension } from '../src/simulation/suspension.ts';
import { kerbHeight } from '../src/simulation/kerbs.ts';
import { RoadRide } from '../src/simulation/road-ride.ts';
import { resolveVehicleCollisions, vehicleBody } from '../src/simulation/vehicle-collision.ts';
import { applyRollover } from '../src/render/rollover.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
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

test('moderate side impacts and fast oblique hits stay upright on either side', () => {
  for (const side of [-1, 1]) {
    const f = new DrivingFeedback();
    f.impact(car, 34, side);
    f.impact(car, 60, side * .78);
    f.tick(.3);
    assert.ok(!f.overturned && f.roll === 0);
    f.impact(car, 41, side);
    assert.ok(f.overturned);
  }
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
  assert.equal(f.tick(1), true);
  f.blinkAfterRescue();
  assert.ok(!f.overturned && f.roll === 0);
  f.impact(car, 60, -1);
  assert.equal(f.overturned, false);
  f.tick(1.9);
  f.impact(car, 60, -1);
  assert.equal(f.overturned, false);
  f.tick(.11);
  f.impact(car, 60, -1);
  f.tick(.1);
  assert.ok(f.roll < 0);
  f.reset();
  assert.ok(!f.overturned && f.roll === 0);
});

test('rolls slow continuously in the impact direction for one to six turns based on approach speed', () => {
  for (const side of [-1, 1]) for (const [kmh, turns] of [[0,1], [149,1], [150,2], [200,3], [250,4], [300,5], [350,6], [500,6]]) {
    const f = new DrivingFeedback();
    f.impact(car, 60, side, kmh / 3.6);
    let angle = 0, previousStep = Infinity;
    for (let frame = 0; frame < 240; frame++) {
      if (f.tick(1 / 60)) break;
      const step = side * f.roll - angle;
      assert.ok(!f.respawnHidden && step > 0 && step < previousStep);
      previousStep = step;
      angle = side * f.roll;
    }
    assert.ok(!f.overturned && !f.roll);
    assert.ok(Math.abs(angle - turns * 2 * Math.PI) < .01, String(kmh));
  }
});

test('faster rail impacts slide farther, keep moving through the last turn and recover where the slide ends', () => {
  const track = new Track({ ...getStage('pine'), points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -2000 }] });
  const limit = track.boundaryEdge - railFootprint(car).extent;
  for (const side of [-1, 1]) {
    let shorter = 0;
    // Include equal turn counts at different speeds as well as longer rolls.
    for (const speed of [60, 70, 80, 100]) {
      const race = new Race(track, car);
      race.phase = 'racing';
      for (const rival of race.opponents.cars) rival.finishTime = 0;
      race.placeOnTrack(30, side * (limit - .005));
      race.speed = speed;
      race.travelHeading = -side * .85;
      race.update(1 / 60, idleControls());
      assert.ok(race.feedback.overturned);
      const start = race.distance;
      let previous = start, remainingSpeed = race.speed;
      const controls = { ...idleControls(), steering: side, throttle: true, nitro: true };
      for (let i = 0; i < 240; i++) {
        race.update(1 / 60, controls);
        if (!race.feedback.overturned) break;
        assert.ok(race.distance > previous && race.speed < remainingSpeed);
        assert.ok(Math.abs(race.lane) <= limit + 1e-6);
        assert.ok(!race.boosting && !race.steerVisual);
        previous = race.distance;
        remainingSpeed = race.speed;
      }
      assert.ok(previous - start > shorter);
      shorter = previous - start;
      assert.ok(race.feedback.respawnHidden && Math.abs(race.lane) < .001);
      assert.ok(Math.abs(race.distance - previous) < .1);
    }
  }
});

test('a rollover restores forward alignment on the bend and accepts input on the first blink', () => {
  const track = new Track(monza);
  const race = new Race(track, car);
  race.phase = 'racing';
  for (const rival of race.opponents.cars) rival.finishTime = 0;
  const d = track.length * .14;
  race.placeOnTrack(d, 4, track.headingAt(d) + Math.PI);
  race.nitro = 50;
  race.feedback.impact(car, 60, -1, 0);
  const drive = { ...idleControls(), throttle: true, steering: .5 };
  for (let i = 0; i < 60 && race.feedback.overturned; i++) race.update(1 / 60, drive);
  assert.ok(race.feedback.respawnHidden && !race.feedback.overturned);
  assert.ok(Math.abs(race.lane) < .001 && Math.abs(race.distance - d) < .1);
  assert.ok(Math.cos(race.heading - track.headingAt(d)) > .9999);
  assert.ok(Math.cos(race.travelHeading - track.headingAt(d)) > .9999);
  assert.ok(race.speed > 0 && race.steerVisual > 0);
  assert.equal(race.penalty, 0);
  race.update(1 / 60, { ...drive, nitro: true });
  assert.ok(race.feedback.respawnHidden && race.boosting && race.nitro < 50);

  race.placeOnTrack(race.nextCheckpointDistance + 18, -3);
  race.feedback.impact(car, 60, 1);
  for (let i = 0; i < 60; i++) race.update(1 / 60, idleControls());
  assert.ok(race.distance < race.nextCheckpointDistance && race.splits.length === 0);
  assert.ok(Math.abs(race.lane) < 1e-6 && !race.wrongWay);
});

test('city rollover uses the local street axis and preserves trip mileage', () => {
  const race = new Race(new Track(getFreeMap('gotham')), car);
  race.phase = 'racing';
  race.distance = 1234;
  race.position = { x: 140, y: 0, z: 5 };
  race.heading = race.travelHeading = Math.PI / 2 + .22;
  race.feedback.impact(car, 60, 1);
  for (let i = 0; i < 60; i++) race.update(1 / 60, idleControls());
  assert.deepEqual(race.position, { x: 140, y: 0, z: 0 });
  assert.equal(race.heading, Math.PI / 2);
  assert.equal(race.distance, 1234);
});

test('three blinks stay driveable at both low and high frame rates', () => {
  for (const fps of [10, 30, 60]) {
    const f = new DrivingFeedback();
    f.blinkAfterRescue();
    let hidden = false, blinks = 0;
    for (let frame = 0; frame <= fps; frame++) {
      assert.ok(!f.overturned && f.roll === 0);
      if (f.respawnHidden && !hidden) blinks++;
      hidden = f.respawnHidden;
      f.tick(1 / fps);
    }
    assert.equal(blinks, 3);
    assert.ok(!hidden);
  }
});

test('manual rescue blinks upright, ignores fresh hits and clears immediately on reset', () => {
  const f = new DrivingFeedback();
  f.blinkAfterRescue();
  assert.ok(f.respawnHidden && !f.overturned);
  f.tick(.2);
  assert.ok(!f.respawnHidden);
  f.impact(car, 60, 1);
  f.tick(.2);
  assert.ok(f.respawnHidden && !f.overturned && f.roll === 0);
  f.reset();
  assert.ok(!f.respawnHidden && !f.overturned && f.roll === 0);
});

test('each side, roof or tyre impact starts a smaller hop, with no lift before the first hit', () => {
  for (const side of [-1, 1]) {
    const quarter = side * Math.PI / 2;
    assert.equal(rollBounce(.75 * quarter), 0);
    let previousPeak = .1;
    for (let i = 1; i < 24; i++) {
      assert.ok(rollBounce(i * quarter) < 1e-10);
      const peak = rollBounce((i + .5) * quarter);
      assert.ok(peak > 0 && peak < previousPeak);
      assert.ok(rollBounce((i + .25) * quarter) < peak && rollBounce((i + .75) * quarter) < peak);
      previousPeak = peak;
    }
    assert.ok(previousPeak < .005 && rollBounce(24 * quarter) < 1e-10);
  }
});

test('the chassis bounces along the road normal without sliding sideways or clipping the surface', () => {
  const { height, halfWidth } = vehicleBody(car);
  const group = new THREE.Group();
  const road = new THREE.Euler(.15, .8, -.1, 'YXZ');
  const inverse = new THREE.Quaternion().setFromEuler(road).invert();
  for (const bounce of [true, false]) for (let i = -24; i <= 24; i++) {
    group.position.set(0, 0, 0);
    group.rotation.copy(road);
    const angle = i * Math.PI / 12;
    applyRollover(group, car, angle, bounce);
    const point = (x: number, y: number) => group.localToWorld(new THREE.Vector3(x, y, 0)).applyQuaternion(inverse);
    assert.ok(Math.abs(point(0, height / 2).x) < 1e-8);
    const corners = [-halfWidth, halfWidth].flatMap(x => [point(x, 0).y, point(x, height).y]);
    const clearance = bounce ? rollBounce(angle) : 0;
    assert.ok(Math.abs(Math.min(...corners) - clearance) < 1e-8);
  }
});

test('a high-rev fuel downshift sends a short, rate-limited pop and visible exhaust pulse', () => {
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

test('a loaded upshift flashes the exhaust without filling the engine cut or changing nitro flames', () => {
  const race = new Race(new Track(getStage('pine')), car);
  race.phase = 'racing';
  race.speed = race.gearSpeed / 3.6 - .001;
  race.update(1 / 60, { ...idleControls(), throttle: true });
  const f = race.feedback;
  assert.equal(race.gear, 2);
  assert.equal(f.shiftCut, 1);
  assert.equal(f.pops, 1);
  assert.ok(f.flame > .5 && f.flame < .7);
  const jets = new ExhaustFlames([[.5, .3, 2]]);
  const jet = jets.group.children[0];
  const material = (jet.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material;
  jets.update(false, race.speed, 1 / 60, true, 0, f.flame);
  const length = jet.scale.z;
  assert.equal(material.uniforms.afterfire.value, 1);
  jets.reset();
  jets.update(false, race.speed, 1 / 20, true, 0, f.flame);
  assert.equal(jet.scale.z, length);
  jets.update(true, race.speed, 1 / 20, true, 0, f.flame);
  assert.equal(material.uniforms.afterfire.value, 0);
  assert.ok(jet.scale.z > length);
});

test('a near-redline lift gives one softer follow-up and audio uses the peak even on a late frame', () => {
  const race = new Race(new Track(getStage('pine')), car);
  race.phase = 'racing';
  const dt = 1 / 60, idle = idleControls();
  race.speed = 2.78 * race.gearSpeed / 3.6;
  for (let i = 0; i < 10; i++) race.update(dt, { ...idle, throttle: true });
  assert.equal(race.feedback.pops, 0);
  race.update(dt, idle);
  assert.equal(race.feedback.pops, 1);
  const peak = race.feedback.flame;
  const audio = new RallyAudio(), bursts: number[] = [];
  audio['burst'] = (_, strength, pop) => { if (pop) bursts.push(strength); };
  for (let i = 1; i <= 30; i++) {
    race.update(dt, idle);
    if (i % 3 === 0) audio['drivingSounds'](race, true, i * dt);
  }
  assert.deepEqual(bursts, [peak, .44]);
  assert.ok(peak > bursts[1]);
  assert.equal(race.feedback.pops, 2);
  assert.equal(race.feedback.flame, 0);
});

test('lift requires sustained power at high revs and cancels pending crackle on interruptions', () => {
  const track = new Track(getStage('pine'));
  const race = new Race(track, car);
  const f = race.feedback;
  const step = (powered: boolean, dt = .02) => {
    f.tick(dt);
    f.updateExhaust(race, dt, race.gear, powered);
  };
  race.speed = 2.3 * race.gearSpeed / 3.6;
  step(true, .2); step(false);
  race.speed = 2.94 * race.gearSpeed / 3.6;
  step(true); step(false);
  assert.equal(f.pops, 0);
  for (const interrupt of ['power', 'boost', 'air', 'reset', 'roll']) {
    f.reset();
    const before = f.pops;
    step(true, .2); step(false);
    assert.equal(f.pops, before + 1);
    if (interrupt === 'reset') f.reset();
    if (interrupt === 'roll') f.startRoll(1, 30);
    race.boosting = interrupt === 'boost';
    race.vertical.airborne = interrupt === 'air';
    step(interrupt === 'power');
    race.boosting = race.vertical.airborne = false;
    step(false, .2);
    assert.equal(f.pops, before + 1, interrupt);
  }
  const ev = new Race(track, getVehicle('model3'));
  ev.speed = .94 * ev.gearSpeed / 3.6;
  ev.feedback.updateExhaust(ev, .2, 1, true);
  ev.feedback.updateExhaust(ev, .02, 1, false);
  assert.equal(ev.feedback.pops, 0);
});

test('a soft motorcycle crackle survives a 100 ms frame and then fades', () => {
  const race = new Race(new Track(getStage('pine')), getVehicle('apex'));
  const f = race.feedback;
  race.speed = 2.94 * race.gearSpeed / 3.6;
  f.updateExhaust(race, .2, 3, true);
  f.updateExhaust(race, .01, 3, false);
  f.tick(.15);
  f.updateExhaust(race, .15, 3, false);
  assert.equal(f.pops, 2);
  f.tick(.1);
  assert.ok(f.flame > 0 && f.flame < f.popStrength);
  f.tick(.05);
  assert.equal(f.flame, 0);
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
