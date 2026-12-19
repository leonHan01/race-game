import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { windLoad } from '../src/longboard-wind.ts';
import { settings, isRiderOutfit } from '../src/settings.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { idleLongboardPose } from '../src/simulation/longboard-motion.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { DownhillWind } from '../src/render/downhill-wind.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { outfitPicker } from '../src/ui/longboard-catalog.ts';

test('the downhill wardrobe has one selected outfit and rejects invalid saves', () => {
  const html = outfitPicker();
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
  for (const id of ['alpine', 'varsity', 'leathers']) {
    assert.ok(isRiderOutfit(id));
    assert.ok(html.includes('data-outfit="' + id + '"'));
  }
  for (const id of ['constructor', null, 'hoodie', 0]) assert.equal(isRiderOutfit(id), false);
});

for (const outfit of ['alpine', 'varsity'] as const) {
  test(outfit + ' pins the neck and shoulders while the cuffs and hem flutter without moving the joints', () => {
    const rider = new LongboardRider(undefined, LONGBOARD, outfit);
    const state = idleLongboardPose();
    const frame = (dt: number, reduced = false) => rider.update(27, .12, 0, false, false, dt, false, false, state, reduced);
    const mesh = (name: string) => rider.group.getObjectByName(name) as THREE.Mesh;
    const cloth = ['rider-torso', 'left-sleeve', 'right-sleeve'].map(name => mesh(name).geometry.getAttribute('position'));
    const snapshot = () => cloth.map(p => Array.from(p.array));
    // Compare against the same riding posture, including fabric gathered at the hips.
    frame(0, true);
    const rest = snapshot();
    frame(.04);
    const a = snapshot();
    const leather = new LongboardRider();
    leather.update(27, .12, 0, false, false, .08, false, false, state);
    const joint = leather.group.getObjectByName('right-slide-glove')!.position;
    disposeObject(leather.group);
    frame(.04);
    const b = snapshot();
    for (const [i, panel] of a.entries()) {
      assert.deepEqual(panel.slice(0, 48), rest[i].slice(0, 48));
      assert.notDeepEqual(panel.slice(-48), b[i].slice(-48));
      assert.ok(panel.every(Number.isFinite));
    }
    assert.ok(joint.distanceTo(mesh('right-slide-glove').position) < 1e-7);
    frame(0);
    assert.deepEqual(snapshot(), b);
    frame(.04, true);
    assert.deepEqual(snapshot(), rest);
    disposeObject(rider.group);
  });
}

test('air trails build progressively, use fewer quads on low and disappear at rest', () => {
  const wind = new DownhillWind();
  assert.equal(windLoad(0), 0);
  assert.ok(windLoad(75) <= 1);
  const slow = wind.update(14, 0, .05, 1.5, false);
  const count = wind.geometry.drawRange.count;
  const fast = wind.update(28, 1, .05, 1.5, true);
  assert.ok(fast > slow && slow > 0 && wind.visible);
  assert.ok(wind.geometry.drawRange.count < count);
  assert.ok(wind.material.uniforms.turn.value > 0);
  assert.equal(wind.update(0, 0, 0, 1.5, false), 0);
  assert.equal(wind.visible, false);
  disposeObject(wind);
});

test('wind replaces the engine, softens in tuck, pans on turns and respects mute', () => {
  const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  race.phase = 'racing';
  const audio = new RallyAudio();
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const gain = param(), pan = param(), motor = param(), master = param();
  Object.assign(audio, { context: { currentTime: 0 }, master: { gain: master }, engine: {},
    engineGain: { gain: motor }, noiseFilter: { frequency: param() }, noiseGain: { gain: param() },
    wind: { gain: { gain }, pan: { pan }, filter: { frequency: param() } }, lastCountdown: 0 });
  const sound = settings.sound;
  try {
    settings.sound = true;
    audio.update(race);
    assert.equal(gain.value, 0);
    race.speed = 27; audio.update(race);
    const open = gain.value;
    assert.ok(open > 0);
    assert.equal(motor.value, 0);
    race.longboard.pose.tuck = 1; race.steerVisual = .8; audio.update(race);
    assert.ok(gain.value < open && pan.value < 0);
    settings.sound = false; audio.update(race);
    assert.equal(master.value, 0);
  } finally { settings.sound = sound; }
});

test('both short outfits expose skin between protective pads and cuffs, unaffected by livery', () => {
  const skin = new THREE.Color('#cd8966');
  const sample = new THREE.Color();
  for (const outfit of ['alpine', 'varsity', 'leathers'] as const) {
    const rider = new LongboardRider(undefined, LONGBOARD, outfit);
    rider.setLivery(1);
    for (const side of ['left', 'right']) for (const part of ['upper-arm', 'forearm', 'thigh', 'shin']) {
      const mesh = rider.group.getObjectByName(side + '-' + part) as THREE.Mesh;
      const colors = mesh.geometry.getAttribute('color');
      const position = mesh.geometry.getAttribute('position');
      let exposed = 0;
      for (let i = 0; i < colors.count; i++) {
        sample.fromBufferAttribute(colors, i);
        if (Math.abs(sample.r - skin.r) + Math.abs(sample.g - skin.g) + Math.abs(sample.b - skin.b) < .0001) {
          exposed++;
          if (part === 'thigh') assert.ok(position.getY(i) > .19, 'shorts cover the upper thigh');
        }
      }
      assert.equal(exposed > 0, outfit !== 'leathers', outfit + ' ' + part);
      assert.ok(exposed < colors.count, 'keep protective cuffs');
    }
    disposeObject(rider.group);
  }
});

test('wind lines appear at moderate speed, bend in segments and freeze with the simulation', () => {
  const wind = new DownhillWind();
  wind.update(12, 1, .1, 16/9, false);
  assert.ok(wind.material.uniforms.strength.value > .35);
  const positions = wind.geometry.getAttribute('position');
  assert.ok(positions.count > 56 * 4);
  const travel = wind.material.uniforms.travel.value;
  wind.update(30, -1, 0, 16/9, false);
  assert.equal(wind.material.uniforms.travel.value, travel);
  assert.equal(wind.geometry.drawRange.count, wind.geometry.index!.count);
  disposeObject(wind);
});
