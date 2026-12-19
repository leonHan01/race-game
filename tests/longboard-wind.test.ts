import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { windLoad } from '../src/longboard-wind.ts';
import { settings, isRiderOutfit } from '../src/settings.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';
import { riderKits, type ShirtId } from '../src/content/rider-kits.ts';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { idleLongboardPose } from '../src/simulation/longboard-motion.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { DownhillWind } from '../src/render/downhill-wind.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { outfitPicker } from '../src/ui/longboard-catalog.ts';

const shirts = Object.keys(riderKits) as ShirtId[];

test('the downhill wardrobe has one selected outfit and rejects invalid saves', () => {
  const html = outfitPicker();
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
  for (const id of [...shirts, 'leathers'] as const) {
    assert.ok(isRiderOutfit(id));
    assert.ok(html.includes('data-outfit="' + id + '"'));
    if (id !== 'leathers') {
      const button = html.split('data-outfit="' + id + '"')[1].split('</button>')[0];
      for (const [, path] of riderKits[id].art) assert.ok(button.includes(path));
      for (const color of Object.values(riderKits[id].gear)) assert.ok(button.includes(color));
    }
  }
  for (const id of ['constructor', null, 'hoodie', 0]) assert.equal(isRiderOutfit(id), false);
});

test('players and shared AI models keep matching helmets and shoes across board liveries', () => {
  const fleet = new THREE.Group();
  let template: LongboardRider | undefined;
  const sample = new THREE.Color();
  try {
    for (const id of shirts) for (const detail of ['player', 'compact'] as const) {
      const rider = new LongboardRider('#ab4567', LONGBOARD, id, detail, detail === 'compact' ? template : undefined);
      if (detail === 'compact') template ??= rider;
      fleet.add(rider.group);
      const { helmet, helmetStripe, shoe, shoeStripe } = riderKits[id].gear;
      const check = (name: string, expected: string[]) => {
        const mesh = rider.group.getObjectByName(name) as THREE.Mesh;
        const colors = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
        const actual = new Set<string>();
        for (let i = 0; i < colors.count; i++) actual.add('#' + sample.fromBufferAttribute(colors, i).getHexString());
        for (const color of expected) assert.ok(actual.has(color), [id, detail, name, color].join(' '));
        return colors.version;
      };
      const gear = () => [
        check('helmet-shell', [helmet, helmetStripe, '#101a24']),
        ...['left-foot', 'right-foot'].map(name => check(name, [shoe, shoeStripe, helmet, '#101a24'])),
      ];
      const versions = gear();
      rider.setLivery(1);
      rider.setLivery(2);
      assert.deepEqual(gear(), versions);
    }
  } finally {
    disposeObject(fleet);
  }
});

for (const outfit of shirts) {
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

for (const outfit of ['voltage', 'varsity'] as const) {
  test(outfit + ' drapes over both hips and keeps a continuous hem in the wind', () => {
    const rider = new LongboardRider(undefined, LONGBOARD, outfit);
    const torso = rider.group.getObjectByName('rider-torso') as THREE.Mesh;
    const { position, uv } = torso.geometry.attributes;
    // The lowest UV row follows the bottom fold even when the cloth moves.
    const rows = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    const bottom = Math.min(...rows);
    const rim = rows.flatMap((v, i) => v === bottom ? [i] : []);
    const sides = rim.filter(i => uv.getX(i) === .25 || uv.getX(i) === .75);
    assert.equal(sides.length, 2);
    const state = idleLongboardPose();
    for (const speed of [0, 16, 26, 60, 82, 102]) {
      rider.update(speed, 0, 0, false, false, .04, false, false, state);
      for (const side of sides) {
        assert.ok(position.getY(side) < (speed ? .03 : 0), 'both sides cover the waist');
        if (!speed) assert.ok(Math.abs(position.getX(side)) * torso.scale.x > .19, 'fabric clears the hips');
      }
      for (let j = 1; j < rim.length; j++) {
        const step = Math.abs(position.getY(rim[j]) - position.getY(rim[j - 1])) * torso.scale.y;
        assert.ok(step < (speed ? .05 : .035), 'no abrupt vertical step in the trim');
      }
    }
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

test('wind trails keep gaining speed, strength and field of view through nitro speeds', () => {
  const wind = new DownhillWind();
  const u = wind.material.uniforms;
  let strength = 0, rate = 0, rush = 0;
  for (const speed of [8, 12, 27, 40, 60, 82, 102]) {
    const before = u.travel.value;
    const next = wind.update(speed, 0, .05, 16 / 9, false);
    const advance = u.travel.value - before;
    assert.ok(u.strength.value > strength && advance > rate && next > rush, String(speed));
    strength = u.strength.value; rate = advance; rush = next;
  }
  assert.ok(strength <= 1 && rush <= 1);
  disposeObject(wind);
});

test('wind replaces the engine, softens in tuck, pans on turns and respects mute', () => {
  const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  race.phase = 'racing';
  const audio = new RallyAudio();
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const gain = param(), pan = param(), motor = param(), master = param(), frequency = param();
  Object.assign(audio, { context: { currentTime: 0 }, master: { gain: master }, engine: {},
    engineGain: { gain: motor }, noiseFilter: { frequency: param() }, noiseGain: { gain: param() },
    wind: { gain: { gain }, pan: { pan }, filter: { frequency } }, lastCountdown: 0 });
  const sound = settings.sound;
  try {
    settings.sound = true;
    audio.update(race);
    assert.equal(gain.value, 0);
    for (const speed of [12, 27, 40, 60, 82, 102]) {
      const volume = gain.value, cutoff = frequency.value;
      race.speed = speed; audio.update(race);
      assert.ok(gain.value > volume && frequency.value > cutoff);
    }
    const open = gain.value;
    assert.ok(open > 0);
    assert.equal(motor.value, 0);
    race.longboard.pose.tuck = 1; race.steerVisual = .8; audio.update(race);
    assert.ok(gain.value < open && pan.value < 0);
    settings.sound = false; audio.update(race);
    assert.equal(master.value, 0);
  } finally { settings.sound = sound; }
});

test('shorts keep their kit colors and expose skin between protective pads and cuffs, unaffected by livery', () => {
  const skin = new THREE.Color('#cd8966');
  const sample = new THREE.Color();
  for (const outfit of [...shirts, 'leathers'] as const) {
    const rider = new LongboardRider(undefined, LONGBOARD, outfit);
    rider.setLivery(1);
    if (outfit !== 'leathers') {
      const hips = rider.group.getObjectByName('rider-pelvis') as THREE.Mesh;
      sample.fromBufferAttribute(hips.geometry.getAttribute('color'), 0);
      assert.equal(sample.getHexString(), riderKits[outfit].shorts.slice(1));
    }
    for (const side of ['left', 'right']) for (const part of ['upper-arm', 'forearm', 'thigh', 'shin']) {
      const mesh = rider.group.getObjectByName(side + '-' + part) as THREE.Mesh;
      const colors = mesh.geometry.getAttribute('color');
      if (part === 'thigh' && outfit !== 'leathers') {
        sample.fromBufferAttribute(colors, 0);
        assert.equal(sample.getHexString(), riderKits[outfit].shorts.slice(1));
      }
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
