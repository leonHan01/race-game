import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';
import { fallMotion } from '../src/longboard-fall.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { settings } from '../src/settings.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';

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
  Object.assign(audio, { context, roadNoise: { connect }, master: { gain: param() }, engine: {},
    engineGain: { gain: param() }, noiseFilter: { frequency: param() }, noiseGain: { gain: param() },
    wind: { gain: { gain: param() }, pan: { pan: param() }, filter: { frequency: param() } }, lastCountdown: 0 });
  return { audio, gains, pans, filters };
}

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
