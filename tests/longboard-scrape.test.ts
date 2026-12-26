import test from 'node:test';
import { railFootprint } from '../src/simulation/track-collision.ts';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { DOWNHILL_STAGE, MTB_STAGE, getStage } from '../src/content/stages.ts';
import { LONGBOARD, MTB, getVehicle, vehicleClearance } from '../src/content/vehicles.ts';
import { fallMotion } from '../src/longboard-fall.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { ContactSparks } from '../src/render/scrape-sparks.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { settings } from '../src/settings.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { LongboardMotion } from '../src/simulation/longboard-motion.ts';
import { OncomingCar } from '../src/simulation/downhill-traffic.ts';
import { Track } from '../src/simulation/track.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';

const fall = { cause: 'car', severity: 1, startedAt: 0, side: 1 } as const;

test('hand brake sparks follow the planted puck and trail behind either stance', () => {
  const rider = new LongboardRider();
  const quality = settings.quality;
  const input = { speed: 32, steering: 0, slide: false, standup: false, brake: false, tuck: false, push: false };
  try {
    for (const switched of [false, true]) for (const steering of [-1, 1]) {
      settings.quality = 'standard';
      const motion = new LongboardMotion(() => 'hand');
      if (switched) motion.requestSwitch(32, 1);
      for (let i = 0; i < 60; i++) motion.update(1/60, input);
      const sample = (speed: number) => {
        rider.updateHandSparks(motion.pose, motion.angle, speed, 1.45);
        return rider.group.getObjectByName((steering > 0 ? 'right' : 'left') + '-glove-scrape-sparks') as THREE.InstancedMesh;
      };
      const brake = () => {
        motion.update(1/60, { ...input, steering, slide: true });
        rider.group.rotation.y = motion.pose.stanceYaw + motion.angle;
        rider.update(32, steering, motion.angle, false, true, 1/60, false, false, motion.pose);
      };
      brake();
      assert.ok(!sample(32)?.visible, 'no sparks before contact');
      for (let i = 0; i < 45; i++) brake();
      const sparks = sample(32);
      assert.ok(sparks.visible && sparks.count > 48);
      const glove = rider.group.getObjectByName((steering > 0 ? 'right' : 'left') + '-slide-glove')!;
      const puck = glove.localToWorld(new THREE.Vector3(0, -.045, -.012));
      assert.ok(sparks.getWorldPosition(new THREE.Vector3()).distanceTo(puck) < .003);
      const point = new THREE.Vector3(), matrix = new THREE.Matrix4();
      let trail = 0;
      for (let i = 0; i < sparks.count; i++) {
        sparks.getMatrixAt(i, matrix);
        sparks.localToWorld(point.setFromMatrixPosition(matrix)).sub(puck);
        assert.ok(point.z >= 0 && point.y >= 0);
        trail = Math.max(trail, point.z);
      }
      assert.ok(trail > 2);
      const frozen = sparks.instanceMatrix.array.slice(), count = sparks.count;
      assert.deepEqual(sample(32).instanceMatrix.array, frozen);
      assert.ok(sample(16).count < count);
      settings.quality = 'low';
      assert.ok(sample(32).count < count);
      for (let i = 0; i < 60; i++) motion.update(1/60, input);
      rider.update(32, 0, motion.angle, false, false, 1/60, false, false, motion.pose);
      assert.equal(sample(32).visible, false, 'lifting the hand stops the spray');
      assert.deepEqual(rider.gloveScrape, [0, 0]);
      for (let i = 0; i < 60; i++) motion.update(1/60, { ...input, steering });
      rider.update(32, steering, motion.angle, false, false, 1/60, false, false, motion.pose);
      assert.ok(sample(32).visible, 'deep carve without braking');
      assert.deepEqual(rider.gloveScrape, steering < 0 ? [1, 0] : [0, 1]);
      rider.updateHandSparks(motion.pose, motion.angle, 32, 1.45, true);
      assert.equal(sparks.visible, false);
      assert.equal(sample(0).visible, false);
    }
    const cross = new LongboardMotion(() => 'cross');
    for (let i = 0; i < 60; i++) cross.update(1/60, { ...input, slide: true });
    rider.update(32, 0, cross.angle, false, true, 1/60, false, false, cross.pose);
    rider.updateHandSparks(cross.pose, cross.angle, 32, 2);
    assert.deepEqual(rider.gloveScrape, [0, 0]);
  } finally {
    settings.quality = quality;
    disposeObject(rider.group);
  }
});

test('simultaneous puck contacts spark independently, including on a slope', () => {
  const rider = new LongboardRider();
  try {
    const { pose } = new LongboardMotion();
    rider.alignToRoad(18, -.12, .4, false);
    const gloves = ['left', 'right'].map(side => rider.group.getObjectByName(side + '-slide-glove')!);
    for (const glove of gloves) {
      glove.rotation.set(0, 0, 0);
      glove.position.y = .045;
    }
    rider.updateHandSparks(pose, 0, 32, 1);
    assert.deepEqual(rider.gloveScrape, [1, 1]);
    const left = rider.group.getObjectByName('left-glove-scrape-sparks')!;
    const right = rider.group.getObjectByName('right-glove-scrape-sparks')!;
    assert.ok(left.visible && right.visible);
    gloves[0].position.y += .08;
    rider.updateHandSparks(pose, 0, 32, 1.1);
    assert.ok(!left.visible && right.visible);
    assert.deepEqual(rider.gloveScrape, [0, 1]);
  } finally { disposeObject(rider.group); }
});

test('each scrape follows its own touchdown, rebound and slide to rest', () => {
  for (const part of ['rider', 'board'] as const) {
    const touch = part === 'board' ? 1.18 : 1.6;
    const sample = (time: number, reduced = false) => fallMotion(fall, time, part, reduced).friction;
    assert.equal(sample(touch - .01), 0);
    assert.ok(sample(touch + .005) > .5);
    assert.equal(sample(touch + .1), 0);
    assert.ok(sample(touch + .1, true) > 0);
    assert.ok(sample(touch + .26) > sample(touch + .43) && sample(touch + .43) > 0);
    assert.equal(sample(2.2), 0);
  }
});

test('sparks stay at board level, fade with sliding, respect motion preference and reset', () => {
  const model = new LongboardRider();
  const quality = settings.quality;
  try {
    settings.quality = 'standard';
    model.alignToRoad(0, 0, 0);
    const shadow = model.group.getObjectByName('longboard-contact-shadow')!;
    const sample = (time: number, reduced = false) => {
      model.setFall(fall, time, 0, reduced);
      return model.group.getObjectByName('board-scrape-sparks') as THREE.InstancedMesh;
    };
    assert.equal(sample(.7), undefined);
    const sparks = sample(1.18);
    assert.ok(sparks.visible && sparks.count > 0);
    assert.equal(sample(1.3).visible, false);
    assert.equal(sample(1.46), sparks);
    assert.ok(sparks.visible && sparks.position.distanceTo(shadow.position) < .02);
    const count = sparks.count;
    const frozen = sparks.instanceMatrix.array.slice();
    sample(1.46);
    assert.deepEqual(sparks.instanceMatrix.array, frozen);
    settings.quality = 'low';
    assert.ok(sample(1.46).count < count);
    settings.quality = 'standard';
    assert.ok(sample(2.05).count < count);
    assert.equal(sample(2.2).visible, false);
    assert.equal(sample(1.46, true).visible, false);
    sample(1.46);
    model.setFall(undefined, 0, 0, false);
    assert.equal(sparks.visible, false);
  } finally {
    settings.quality = quality;
    disposeObject(model.group);
  }
});

test('only the skidding AI board emits sparks and its batch is hidden on recovery', () => {
  const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  race.phase = 'racing';
  const fleet = new RivalCars('longboard');
  const [first, second] = fleet.group.children;
  try {
    race.opponents.cars[0].fall = fall;
    race.elapsed = 1.55;
    fleet.update(race, race.opponents.cars, 0);
    const sparks = first.getObjectByName('board-scrape-sparks')!;
    assert.ok(sparks.visible);
    assert.equal(second.getObjectByName(sparks.name), undefined);
    race.opponents.cars[0].fall = undefined;
    fleet.update(race, race.opponents.cars, 0);
    assert.equal(sparks.visible, false);
  } finally {
    disposeObject(fleet.group);
  }
});

// Capture Web Audio parameter targets without opening an audio device.
function audioProbe() {
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const connect = (node: unknown) => node;
  const gains: ReturnType<typeof param>[] = [], pans: typeof gains = [], filters: typeof gains = [], tones: typeof gains = [];
  const audio = new RallyAudio();
  const buffers: Float32Array[] = [];
  const playback = { starts: 0, stops: 0 };
  const context = {
    currentTime: 0,
    sampleRate: 44100,
    createPeriodicWave() { return {}; },
    createBuffer(_channels: number, length: number) {
      const samples = new Float32Array(length);
      buffers.push(samples);
      return { getChannelData: () => samples };
    },
    createBufferSource() {
      const playbackRate = param();
      tones.push(playbackRate);
      return { playbackRate, connect, start() { playback.starts++; }, stop() { playback.stops++; } };
    },
    createGain() { const gain = param(); gains.push(gain); return { gain, connect }; },
    createBiquadFilter() { const frequency = param(); filters.push(frequency); return { frequency, Q: param(), connect }; },
    createStereoPanner() { const pan = param(); pans.push(pan); return { pan, connect }; },
    createOscillator() { const frequency = param(); tones.push(frequency); return { frequency, connect, start() {} }; },
  };
  Object.assign(audio, { context, roadNoise: { connect }, master: { gain: param() },
    engine: { frequency: param(), setPeriodicWave() {} }, overtone: { frequency: param() },
    engineFilter: { frequency: param() }, resonance: { frequency: param(), gain: param() }, overtoneGain: { gain: param() },
    intake: { filter: { frequency: param() }, gain: { gain: param() } },
    engineGain: { gain: param() }, noiseFilter: { frequency: param() }, noiseGain: { gain: param() },
    wind: { gain: { gain: param() }, pan: { pan: param() }, filter: { frequency: param() } }, lastCountdown: 0 });
  return { audio, gains, pans, filters, tones, buffers, playback };
}

function straight(vehicle = LONGBOARD) {
  const stage = vehicle.mode === 'longboard' ? DOWNHILL_STAGE : vehicle.mode === 'bicycle' ? { ...MTB_STAGE, jumps: [] } : getStage('pine');
  const race = new Race(new Track({ ...stage, points: [
    { x: 0, y: 100, z: 0 }, { x: 0, y: 50, z: -1000 }, { x: 0, y: 0, z: -2000 },
  ] }), vehicle);
  race.phase = 'racing';
  return race;
}

test('cross slide wheel rasp follows lateral speed and fades when the wheels stop scrubbing', () => {
  const race = straight(), { audio, gains, filters } = audioProbe();
  const sound = settings.sound;
  const input = { speed: 24, steering: 1, slide: true, standup: false, brake: false, tuck: false, push: false };
  const sample = (angle: number) => {
    race.driftAngle = angle;
    audio.update(race, 1);
    return gains[0]?.value ?? 0;
  };
  try {
    settings.sound = true;
    race.speed = input.speed;
    race.longboard.chooseBrake = () => 'cross';
    race.longboard.update(1/60, input);
    assert.equal(sample(0), 0);
    const entry = sample(.18), pitch = filters[1].value;
    assert.ok(entry > 0 && sample(1.18) > entry);
    assert.ok(filters[1].value > pitch && filters[1].value > filters[0].value);
    assert.equal(sample(-1.18), sample(1.18));
    race.vertical.airborne = true;
    assert.equal(sample(1.18), 0);
    race.vertical.airborne = false;
    assert.ok(sample(1.18) > 0);
    settings.sound = false;
    assert.equal(sample(1.18), 0);
    settings.sound = true;
    assert.ok(sample(1.18) > 0);
    race.phase = 'paused';
    assert.equal(sample(1.18), 0);
    race.phase = 'racing';
    race.longboard.update(1/60, { ...input, slide: false });
    assert.equal(sample(.6), 0);
    race.longboard.chooseBrake = () => 'hand';
    race.longboard.update(1/60, input);
    assert.equal(sample(.4), 0);
    assert.equal(gains.length, 1, 'one shared wheel voice across repeated slides');
  } finally { settings.sound = sound; }
});

test('glove crackle follows the planted hand, speeds up with friction and respects mute', () => {
  const race = straight(), { audio, gains, pans, tones } = audioProbe();
  const sample = (left: number, right: number) => audio.update(race, 1, undefined, false, [left, right]);
  const sound = settings.sound;
  try {
    settings.sound = true;
    sample(.6, 0);
    const level = gains[0].value, rate = tones[0].value;
    assert.ok(level > 0 && pans[0].value < 0);
    sample(0, 1);
    assert.ok(gains[0].value > level && tones[0].value > rate && pans[0].value > 0);
    sample(0, 0);
    assert.equal(gains[0].value, 0);
    sample(1, 1);
    assert.equal(pans[0].value, 0);
    settings.sound = false;
    sample(1, 1);
    assert.equal(gains[0].value, 0);
    assert.equal(gains.length, 1);
  } finally { settings.sound = sound; }
});

test('uphill horn warns twice, then a close pass sweeps down in pitch on the passing side', () => {
  const race = straight(), traffic = race.downhillTraffic!;
  const { audio, gains, pans, filters, tones } = audioProbe();
  const sound = settings.sound;
  race.placeOnTrack(100, 0);
  race.speed = 60;
  traffic.car = new OncomingCar(412, 0, 1.8, 18);
  const sample = (eta: number, offset = 1.8) => {
    const car = traffic.car!;
    race.elapsed = 4 - eta;
    race.distance = car.distanceAt(race.elapsed) - eta * (race.speed + car.speed);
    race.lane = car.lane - offset;
    audio.update(race);
    return { horn: gains[0].value, rush: gains[1].value, pitch: filters[1].value, pan: pans[0].value };
  };
  try {
    settings.sound = true;
    assert.equal(sample(3.2).horn, 0);
    sample(2.99);
    const warning = sample(2.85);
    assert.ok(warning.horn > 0 && tones[1].value > tones[0].value);
    assert.equal(sample(2.6).horn, 0);
    assert.ok(sample(2.4).horn > 0);
    assert.equal(sample(1.6).horn, 0);
    assert.ok(sample(.6).horn > warning.horn);
    const before = sample(.09), passing = sample(0), after = sample(-.13);
    assert.ok(before.pitch > passing.pitch && passing.pitch > after.pitch);
    assert.ok(before.rush > 0 && passing.rush > before.rush && passing.rush > after.rush && after.rush > 0);
    assert.ok(passing.pan > .6 && sample(0, -1.8).pan < -.6);
    assert.equal(sample(0, 6).rush, 0);
    traffic.car = new OncomingCar(412, 0, 1.8, 18, getVehicle('nomad'));
    assert.ok(sample(0).rush > passing.rush, 'a wider truck leaves less space at the same lane offset');
    traffic.car = new OncomingCar(412, 0, 1.8, 18, getVehicle('apex'));
    assert.ok(sample(0).rush < passing.rush, 'a motorcycle leaves more room than the hatchback');
    traffic.car = new OncomingCar(412, 0, 1.8, 18, getVehicle('swift'));
    race.speed = 12;
    assert.ok(sample(0).rush < passing.rush);
    assert.equal(sample(-.6).rush, 0);
    race.speed = 102;
    traffic.car = new OncomingCar(600, 0, -2, 20);
    assert.ok(sample(250 / 122).horn > 0, 'immediate warning under full boost');
    for (const stop of [() => { race.phase = 'paused'; }, () => { settings.sound = false; },
      () => { race.spectating = true; }, () => { traffic.car = undefined; },
      () => { traffic.fall = fall; }]) {
      race.phase = 'racing'; settings.sound = true; race.spectating = false;
      traffic.car = new OncomingCar(600, 0, 1.8, 18);
      assert.ok(sample(.04).rush > 0);
      stop();
      audio.update(race);
      assert.equal(gains[0].value + gains[1].value, 0);
    }
    assert.equal(tones.length, 2);
  } finally { settings.sound = sound; }
});

for (const vehicle of [LONGBOARD, getVehicle('apex'), getVehicle('falcon')]) {
  test(vehicle.mode + ' scrapes either rail, emitting more inward sparks and louder metal at speed', () => {
    const race = straight(vehicle);
    const limit = race.track.boundaryEdge - railFootprint(vehicle,-.12).extent;
    const sparks = new ContactSparks(6);
    const { audio, gains, pans } = audioProbe();
    const sound = settings.sound;
    try {
      settings.sound = true;
      for (const side of [-1, 1]) {
        let count = 0, gain = 0;
        for (const speed of [16, 60]) {
          race.elapsed = 0;
          race.placeOnTrack(100, side * (limit - .01), -side * .12);
          race.speed = speed;
          race.update(1 / 60, idleControls());
          const hit = race.scrapes.get('player')!;
          assert.equal(hit.x, side * race.track.boundaryEdge);
          assert.ok(Math.abs(hit.z - race.position.z + railFootprint(vehicle,-side*.12,side).along) < .01);
          const eye = new THREE.Vector3().copy(race.position);
          sparks.update(race, race.elapsed, eye, false);
          assert.ok(sparks.visible && sparks.count > count);
          if (speed === 60) assert.ok(sparks.count > 48, 'fast rail scrapes use the dense shower');
          count = sparks.count;
          const matrix = new THREE.Matrix4();
          for (let i = 0; i < count; i++) {
            sparks.getMatrixAt(i, matrix);
            assert.ok(side * (matrix.elements[12] - hit.x) < 0 && matrix.elements[14] > hit.z);
          }
          sparks.update(race, race.elapsed, eye, true);
          assert.equal(sparks.count, Math.ceil(count / 2));
          audio.update(race);
          assert.ok(gains[0].value > gain && gains[1].value === 0 && side * pans[0].value > 0);
          gain = gains[0].value;
        }
        race.placeOnTrack(100,side*(race.track.boundaryEdge-railFootprint(vehicle).extent));
        for (let i = 0; i < 12; i++) race.update(1 / 60, idleControls());
        assert.equal(race.scrapes.get('player')?.lastContact, race.elapsed);
        race.heading = race.travelHeading = side * .3;
        for (let i = 0; i < 10; i++) race.update(1 / 60, idleControls());
        assert.equal(race.scrapes.size, 0);
        audio.update(race);
        assert.equal(gains[0].value, 0);
      }
    } finally { settings.sound = sound; disposeObject(sparks); }
  });

  test(vehicle.mode + ' AI rail contact survives a short shove, fades at the rail and respects spectator distance', () => {
    const race = straight(vehicle);
    race.spectating = true;
    const car = race.opponents.cars[0];
    const lane = railFootprint(car.vehicle).extent - race.track.boundaryEdge + .01;
    Object.assign(car, { distance: 100, lane, targetLane: lane, speed: 32, planIn: 3 });
    car.heading = race.track.positionInto(car.position, car.distance, lane);
    car.collisionVelocity.x = -3;
    race.update(1 / 60, idleControls());
    const hit = race.scrapes.get(car.id)!;
    assert.ok(hit && hit.lane < 0 && !car.fall);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, hit.y, hit.z);
    const sparks = new ContactSparks(6);
    const { audio, gains, pans } = audioProbe();
    const sound = settings.sound;
    try {
      settings.sound = true;
      const sample = () => {
        sparks.update(race, race.elapsed, camera.position, false);
        audio.update(race, race.elapsed, camera);
      };
      sample();
      const count = sparks.count;
      assert.ok(count > 0 && gains[0].value > 0 && pans[0].value < 0);
      camera.position.z += 150;
      sample();
      assert.ok(!sparks.visible && !gains[0].value);
      camera.position.z -= 150;
      car.targetLane = 0;
      car.laneVelocity = 2;
      car.collisionVelocity.x = 0;
      // A board can still brush the rail on the first tick as it turns away.
      race.update(1 / 60, idleControls());
      const strikeZ = hit.z, startZ = car.position.z;
      for (let i = 0; i < 2; i++) race.update(1 / 60, idleControls());
      sample();
      assert.ok(sparks.count > 0 && sparks.count < count && gains[0].value > 0);
      assert.equal(hit.z, strikeZ, 'the fading scrape stays at the last contact point');
      assert.ok(car.position.z < startZ, 'the vehicle keeps moving away');
      for (let i = 0; i < 5; i++) race.update(1 / 60, idleControls());
      sample();
      assert.ok(!sparks.visible && !gains[0].value);
    } finally { settings.sound = sound; disposeObject(sparks); }
  });
}

test('vehicle scrapes scale sparks and sound with speed for player and AI, then release on separation', () => {
  const sound = settings.sound;
  const sparks = new ContactSparks(6);
  const camera = new THREE.PerspectiveCamera();
  try {
    settings.sound = true;
    for (const spectating of [false, true]) {
      let count = 0, gain = 0;
      for (const speed of [18, 65]) {
        const race = straight(getVehicle('falcon'));
        const { audio, gains, pans } = audioProbe();
        race.spectating = spectating;
        race.placeOnTrack(100);
        race.speed = speed;
        const [a, b] = race.opponents.cars;
        const lane = vehicleBody(spectating ? a.vehicle : race.vehicle).halfWidth + vehicleBody(b.vehicle).halfWidth + .01;
        for (const car of spectating ? [a, b] : [b]) {
          Object.assign(car, { distance: 100, lane: car === b ? lane : 0, speed: car === b ? speed - 5 : speed, planIn: 3 });
          car.targetLane = car.lane;
          car.heading = race.track.positionInto(car.position, car.distance, car.lane);
        }
        b.collisionVelocity.x = -2;
        race.update(1 / 60, idleControls());
        camera.position.set(0, race.position.y + 1, -96);
        const sample = () => {
          sparks.update(race, race.elapsed, camera.position, false);
          audio.update(race, race.elapsed, camera);
        };
        sample();
        assert.equal(race.scrapes.size, 1);
        assert.ok(sparks.visible && sparks.count > count);
        assert.ok(gains[0].value > gain && !gains[1].value && pans[0].value > 0);
        count = sparks.count;
        gain = gains[0].value;
        if (spectating) {
          camera.position.z += 150;
          sample();
          assert.ok(!sparks.visible && !gains[0].value);
          camera.position.z -= 150;
        }
        race.pause();
        sample();
        assert.equal(gains[0].value, 0);
        race.resume();
        b.lane = b.targetLane = 6;
        for (let i = 0; i < 8; i++) race.update(1 / 60, idleControls());
        sample();
        assert.ok(!sparks.visible && !gains[0].value);
      }
    }
  } finally { settings.sound = sound; disposeObject(sparks); }
});

test('MTB rail audio strikes once per contact and pans to the struck side', () => {
  const race = straight(MTB), { audio, playback, pans, gains } = audioProbe();
  const edge = race.track.boundaryEdge - vehicleClearance(MTB);
  const tick = () => { race.update(1 / 60, idleControls()); audio.update(race); };
  const { sound, voice } = settings;
  try {
    settings.sound = true;
    settings.voice = false;
    for (const side of [-1, 1]) {
      const before = playback.starts;
      race.placeOnTrack(100, side * (edge - .01), -side * .3);
      race.speed = 18;
      tick();
      assert.equal(playback.starts, before + 1);
      assert.ok(gains[2].value > 0 && pans[2].value * side > 0);
      race.heading = race.travelHeading = 0;
      for (let i = 0; i < 45; i++) tick();
      assert.equal(playback.starts, before + 1);
      assert.ok(gains[3].value > 0);
      race.heading = race.travelHeading = side * .3;
      for (let i = 0; i < 15; i++) tick();
      assert.equal(gains[3].value, 0);
    }
  } finally { Object.assign(settings, { sound, voice }); }
});

test('rail clang scales with normal speed, while sustained steel squeal follows sliding speed', () => {
  const race = straight(), { audio, gains, filters, tones, pans, buffers, playback } = audioProbe();
  const sound = settings.sound;
  const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
  const tick = () => { race.update(1 / 60, idleControls()); audio.update(race); };
  const hit = (side: number, angle: number, speed: number) => {
    race.placeOnTrack(100, side * (edge - .01), -side * angle);
    race.speed = speed;
    tick();
    assert.ok(pans[2].value * side > .5);
    return gains[2].value;
  };
  try {
    settings.sound = true;
    const tap = hit(-1, .09, 48);
    const slam = hit(1, Math.PI / 2, 48);
    const heavy = hit(-1, Math.PI / 2, 86);
    assert.ok(heavy > slam && slam > 3 * tap && tap > 0);
    assert.ok(tones[2].value < tones[0].value);
    assert.equal(gains[0].value + gains[3].value, 0, 'no sustained scrape on a direct stop');
    assert.equal(buffers.length, 1, 'repeated impacts reuse the steel sample');
    const samples = buffers[0];
    assert.ok(samples.every(x => Number.isFinite(x) && Math.abs(x) <= 1));
    const peak = (from: number, to: number) => samples.slice(from, to).reduce((v, x) => Math.max(v, Math.abs(x)), 0);
    assert.ok(peak(0, 1200) > .8 && peak(4800, 7200) > .04 && peak(-240, samples.length) < .01);
    race.heading = race.travelHeading = 0;
    for (let i = 0; i < 55; i++) {
      tick();
      assert.ok(gains[3].value > 0 && filters[3].value > filters[2].value);
    }
    assert.equal(playback.starts, 3, 'no new clang while grinding');
    const fast = gains[3].value;
    race.speed = 4;
    tick();
    assert.ok(gains[3].value > 0 && gains[3].value < fast);
    race.pause(); audio.update(race);
    assert.equal(gains[3].value, 0);
    race.resume(); tick();
    assert.ok(gains[3].value > 0 && playback.starts === 3);
    race.heading = race.travelHeading = -.5;
    for (let i = 0; i < 15; i++) tick();
    assert.ok(Math.abs(race.lane) < edge - .1);
    assert.equal(gains[3].value, 0);
    hit(1, .5, 42);
    settings.sound = false; audio.update(race);
    assert.equal(gains[2].value + gains[3].value, 0);
    assert.equal(playback.stops, playback.starts);
    settings.sound = true; audio.update(race);
    assert.equal(playback.starts, 4, 'unmuting mid-contact cannot replay the impact');
    assert.ok(gains[3].value > 0);
    race.speed = 0; tick();
    assert.equal(gains[3].value, 0);
  } finally { settings.sound = sound; }
});

test('head-on rail strikes spray hot sparks inwards even with zero speed along the rail', () => {
  const sparks = new ContactSparks(6), matrix = new THREE.Matrix4();
  try {
    for (const vehicle of [LONGBOARD, getVehicle('apex'), getVehicle('falcon')]) for (const side of [-1, 1]) {
      const race = straight(vehicle);
      const edge = race.track.boundaryEdge - vehicleClearance(vehicle);
      race.placeOnTrack(100, side * (edge - .01), -side * Math.PI / 2);
      race.speed = 80;
      race.update(1 / 60, idleControls());
      const hit = race.scrapes.get('player')!;
      assert.ok(hit && Math.abs(hit.speed) < .01 && !race.downhillTraffic?.fall);
      const eye = new THREE.Vector3().copy(race.position);
      sparks.update(race, race.elapsed, eye, false);
      const count = sparks.count;
      assert.ok(count >= 80);
      let height = 0, reach = 0;
      for (let i = 0; i < count; i++) {
        sparks.getMatrixAt(i, matrix);
        const p = new THREE.Vector3().setFromMatrixPosition(matrix);
        assert.ok(side * (p.x - hit.x) < 0);
        height = Math.max(height, p.y - hit.y);
        reach = Math.max(reach, p.z - hit.z);
      }
      assert.ok(height > 1 && reach > 3);
      sparks.update(race, race.elapsed, eye, true);
      assert.equal(sparks.count, count / 2);
      sparks.update(race, race.elapsed + .3, eye, false);
      assert.ok(!sparks.visible);
    }
  } finally { disposeObject(sparks); }
});

test('no rail effects on the shoulder, during a fall, or after reset', () => {
  const race = straight();
  const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
  race.placeOnTrack(100, edge - .15, 0);
  race.speed = 40;
  race.update(1 / 60, idleControls());
  assert.equal(race.scrapes.size, 0);
  race.heading = race.travelHeading = -.15;
  race.update(.05, idleControls());
  assert.ok(race.scrapes.has('player'));
  race.downhillTraffic!.car = new OncomingCar(race.distance + 2, race.elapsed, race.lane, 18);
  race.update(1 / 60, idleControls());
  assert.ok(race.downhillTraffic?.fall);
  assert.equal(race.scrapes.size, 0);
  race.reset();
  race.phase = 'racing';
  race.placeOnTrack(100, edge - .01, -.12);
  race.speed = 40;
  race.update(1 / 60, idleControls());
  assert.ok(race.scrapes.has('player'));
  race.reset();
  assert.equal(race.scrapes.size, 0);
});

test('board and rider have separate sounds shared across the pack, with attenuation, panning and mute', () => {
  const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  race.phase = 'racing';
  const { audio, gains, filters, pans } = audioProbe();
  const sound = settings.sound;
  try {
    settings.sound = true;
    race.downhillTraffic!.fall = fall;
    audio.update(race, 1.5);
    const [board, rider] = gains;
    assert.ok(board.value > 0 && rider.value === 0);
    audio.update(race, 1.86);
    assert.ok(board.value > 0 && rider.value > 0 && filters[0].value > filters[1].value);
    audio.update(race, 2.2);
    assert.ok(gains.every(gain => gain.value === 0));
    race.downhillTraffic!.fall = undefined;
    const ai = race.opponents.cars[0];
    ai.fall = fall;
    const camera = new THREE.PerspectiveCamera();
    const source = race.track.position(ai.distance + 18, ai.lane + 2);
    camera.position.set(source.x - 6, source.y, source.z);
    audio.update(race, 1.86, camera);
    const near = board.value;
    assert.ok(near > 0 && rider.value > 0 && pans[0].value > 0);
    race.spectating = true;
    camera.position.x += 46;
    audio.update(race, 1.86, camera);
    assert.ok(board.value > 0 && board.value < near && pans[0].value < 0);
    for (const rival of race.opponents.cars) rival.fall = fall;
    audio.update(race, 1.86, camera);
    assert.equal(gains.length, 2);
    settings.sound = false;
    audio.update(race, 1.86, camera);
    assert.ok(gains.every(gain => gain.value === 0));
    settings.sound = true;
    audio.update(race, 1.86, camera);
    race.phase = 'paused';
    audio.update(race, 1.86, camera);
    assert.ok(gains.every(gain => gain.value === 0));
  } finally { settings.sound = sound; }
});
