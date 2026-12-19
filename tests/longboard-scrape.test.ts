import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { DOWNHILL_STAGE, getStage } from '../src/content/stages.ts';
import { LONGBOARD, getVehicle, vehicleClearance } from '../src/content/vehicles.ts';
import { fallMotion } from '../src/longboard-fall.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { ContactSparks } from '../src/render/scrape-sparks.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { settings } from '../src/settings.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';

const fall = { cause: 'rail', severity: 1, startedAt: 0, side: 1 } as const;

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
    race.opponents.cars[0].fall = { ...fall, cause: 'car' };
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
  const gains: ReturnType<typeof param>[] = [], pans: typeof gains = [], filters: typeof gains = [];
  const audio = new RallyAudio();
  const context = {
    currentTime: 0,
    createGain() { const gain = param(); gains.push(gain); return { gain, connect }; },
    createBiquadFilter() { const frequency = param(); filters.push(frequency); return { frequency, Q: param(), connect }; },
    createStereoPanner() { const pan = param(); pans.push(pan); return { pan, connect }; },
  };
  Object.assign(audio, { context, roadNoise: { connect }, master: { gain: param() }, engine: { frequency: param() }, overtone: { frequency: param() },
    engineGain: { gain: param() }, noiseFilter: { frequency: param() }, noiseGain: { gain: param() },
    wind: { gain: { gain: param() }, pan: { pan: param() }, filter: { frequency: param() } }, lastCountdown: 0 });
  return { audio, gains, pans, filters };
}

function straight(vehicle = LONGBOARD) {
  const stage = vehicle.mode === 'longboard' ? DOWNHILL_STAGE : getStage('pine');
  const race = new Race(new Track({ ...stage, points: [
    { x: 0, y: 100, z: 0 }, { x: 0, y: 50, z: -1000 }, { x: 0, y: 0, z: -2000 },
  ] }), vehicle);
  race.phase = 'racing';
  return race;
}

for (const vehicle of [LONGBOARD, getVehicle('apex'), getVehicle('falcon')]) {
  test(vehicle.mode + ' scrapes either rail, emitting more inward sparks and louder metal at speed', () => {
    const race = straight(vehicle);
    const limit = race.track.boundaryEdge - vehicleClearance(vehicle);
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
          assert.ok(Math.abs(hit.z - race.position.z) < .01);
          const eye = new THREE.Vector3().copy(race.position);
          sparks.update(race, race.elapsed, eye, false);
          assert.ok(sparks.visible && sparks.count > count);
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
        race.heading = race.travelHeading = 0;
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
    const lane = vehicleClearance(car.vehicle) - race.track.boundaryEdge + .01;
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
      for (let i = 0; i < 3; i++) race.update(1 / 60, idleControls());
      sample();
      assert.ok(sparks.count > 0 && sparks.count < count && gains[0].value > 0);
      assert.ok(hit.z > car.position.z);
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
        const lane = vehicleBody(race.vehicle).halfWidth + vehicleBody(b.vehicle).halfWidth + .01;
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
  race.heading = race.travelHeading = -1;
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
