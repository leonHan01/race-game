import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyAudio } from '../src/audio.ts';
import { windLoad } from '../src/longboard-wind.ts';
import { settings, isRiderOutfit } from '../src/settings.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';
import { isPantsColor, riderKits, pantsColors, type ShirtId, type PantsColor } from '../src/content/rider-kits.ts';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { idleLongboardPose } from '../src/simulation/longboard-motion.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { RivalCars } from '../src/render/rivals.ts';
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
  for (const id of ['constructor', null, 'hoodie', 0]) assert.equal(isPantsColor(id), false);
  for (const id of ['black', 'red', 'yellow', 'green'] as const) {
    const button = html.split('data-outfit="' + id + '"')[1].split('</button>')[0];
    assert.ok(!button.includes('<text'));
    assert.equal(riderKits[id].body, riderKits[id].sleeve);
  }
  for (const id of Object.keys(pantsColors)) {
    assert.ok(isPantsColor(id));
    assert.ok(html.includes('name="rider-pants-color" value="' + id + '"'));
  }
  assert.equal(html.match(/name="rider-pants-length"[^>]* checked/g)?.length, 1);
  assert.equal(html.match(/name="rider-pants-color"[^>]* checked/g)?.length, 1);
  assert.ok(html.includes('宽松短裤') && html.includes('宽松长裤'));
});

test('the board factory and wardrobe agree on the saved cut and color', () => {
  const { riderOutfit, riderPantsLength, riderPantsColor } = settings;
  try {
    settings.riderOutfit = 'black';
    settings.riderPantsLength = 'long';
    settings.riderPantsColor = 'khaki';
    const html = outfitPicker();
    assert.ok(html.includes('name="rider-pants-length" value="long" checked'));
    assert.ok(html.includes('name="rider-pants-color" value="khaki" checked'));
    const player = createPlayerVehicle(LONGBOARD);
    assert.ok(player instanceof LongboardRider);
    assert.equal(player.pantsLength, 'long');
    disposeObject(player.group);
  } finally {
    Object.assign(settings, { riderOutfit, riderPantsLength, riderPantsColor });
  }
});

test('the wardrobe tattoo checkbox controls the player’s exposed arms and calves only', () => {
  const { riderOutfit, riderPantsLength, riderTattoos } = settings;
  const group = new THREE.Group();
  try {
    settings.riderOutfit = 'alpine';
    for (const length of ['short', 'long'] as const) for (const enabled of [false, true]) {
      settings.riderPantsLength = length;
      settings.riderTattoos = enabled;
      const toggle = outfitPicker().match(/<input type="checkbox" data-toggle="riderTattoos"[^>]*>/);
      assert.ok(toggle);
      assert.equal(toggle[0].includes('checked'), enabled);
      const player = createPlayerVehicle(LONGBOARD);
      assert.ok(player instanceof LongboardRider);
      group.add(player.group);
      const mesh = (name: string) => player.group.getObjectByName(name) as THREE.Mesh;
      for (const side of ['left', 'right']) for (const limb of ['upper-arm', 'forearm', 'shin']) {
        const part = mesh(side + '-' + limb);
        const inked = enabled && (limb !== 'shin' || length === 'short');
        assert.equal(part.geometry.hasAttribute('uv'), inked);
        assert.equal(part.material !== mesh('rider-pelvis').material, inked);
      }
    }
  } finally {
    disposeObject(group);
    Object.assign(settings, { riderOutfit, riderPantsLength, riderTattoos });
  }
});

test('knees and elbows match skin or clothing without pads or straps, including mixed AI templates', () => {
  const checkJoint = (rider: LongboardRider, name: string, expected: string) => {
    const mesh = rider.group.getObjectByName(name) as THREE.Mesh;
    const colors = mesh.geometry.getAttribute('color');
    const dye = new THREE.Color();
    for (let i = 0; i < colors.count; i++) assert.equal(dye.fromBufferAttribute(colors, i).getHexString(), expected, name);
  };
  const group = new THREE.Group();
  try {
    for (const detail of ['player', 'compact'] as const) {
      let shared: LongboardRider | undefined;
      for (const length of ['short', 'long', 'short'] as const) {
        const rider = new LongboardRider(undefined, LONGBOARD, 'green', detail, shared, length);
        group.add(rider.group);
        if (detail === 'compact') shared = rider;
        rider.setPantsColor('yellow');
        rider.setLivery(2);
        rider.update(32, .25, 0, false, false, .04, true);
        for (const side of ['left', 'right']) {
          checkJoint(rider, side + '-elbow', 'cd8966');
          if (length === 'short') checkJoint(rider, side + '-knee', 'cd8966');
          else assert.equal(rider.group.getObjectByName(side + '-knee'), undefined);
          for (const part of ['thigh', 'shin']) {
            const mesh = rider.group.getObjectByName(side + '-' + part) as THREE.Mesh;
            const { position, color } = mesh.geometry.attributes;
            const dye = new THREE.Color();
            let knee = 0;
            for (let i = 0; i < position.count; i++) {
              const hex = '#' + dye.fromBufferAttribute(color, i).getHexString();
              assert.notEqual(hex, '#101a24', 'no rubber straps');
              if (part === 'thigh' ? position.getY(i) > .38 : position.getY(i) < .04) {
                assert.equal(hex, length === 'short' ? '#cd8966' : pantsColors.yellow.color);
                knee++;
              }
            }
            assert.ok(knee > 0);
          }
        }
      }
      const leather = new LongboardRider(undefined, LONGBOARD, 'leathers', detail, undefined, 'long');
      group.add(leather.group);
      for (const side of ['left', 'right']) {
        checkJoint(leather, side + '-knee', '213340');
        checkJoint(leather, side + '-elbow', '213340');
      }
    }
  } finally { disposeObject(group); }
});

for (const length of ['short', 'long'] as const) {
  test(length + ' pants can be recolored independently and restored to the shirt pairing', () => {
    const rider = new LongboardRider(undefined, LONGBOARD, 'yellow', 'player', undefined, length);
    const colors = (name: string) => (rider.group.getObjectByName(name) as THREE.Mesh).geometry.getAttribute('color');
    const top = colors('rider-torso').array.slice();
    for (const id of [...Object.keys(pantsColors), 'auto'] as PantsColor[]) {
      rider.setPantsColor(id);
      rider.setLivery(2);
      const panels = ['rider-pelvis', 'left-thigh', 'right-thigh'];
      if (length === 'long') panels.push('left-shin', 'right-shin');
      for (const name of panels) {
        const dye = new THREE.Color().fromBufferAttribute(colors(name), 0);
        assert.equal('#' + dye.getHexString(), pantsColors[id].color || riderKits.yellow.shorts);
      }
      assert.deepEqual(colors('rider-torso').array, top);
    }
    disposeObject(rider.group);
  });

  test(length + ' pants ripple along both legs with clear cuffs and fixed anchors', () => {
    const rider = new LongboardRider(undefined, LONGBOARD, 'green', 'player', undefined, length);
    const pose = idleLongboardPose();
    const update = (speed: number, dt: number, reduced = false) =>
      rider.update(speed, 0, 0, false, false, dt, false, false, pose, reduced);
    const mesh = (name: string) => rider.group.getObjectByName(name) as THREE.Mesh;
    update(27, 0, true);
    const panels = ['left', 'right'].flatMap(side => (length === 'long' ? ['thigh', 'shin'] : ['thigh']).map(part => {
      const leg = mesh(side + '-' + part);
      const { position, color } = leg.geometry.attributes;
      const rest = position.array.slice();
      const fixed: number[] = [], middle: number[] = [], hem: number[] = [];
      const dye = new THREE.Color();
      const cuff = length === 'short' ? .284 : .354;
      for (let i = 0; i < position.count; i++) {
        const hex = dye.fromBufferAttribute(color, i).getHexString();
        const y = position.getY(i);
        if (length === 'long') assert.notEqual(hex, 'cd8966');
        if (y <= .065) fixed.push(i);
        if (y >= .17 && y <= .22) middle.push(i);
        if ((part === 'shin' || length === 'short') && Math.abs(y - cuff) < .001) hem.push(i);
      }
      assert.ok(middle.length && fixed.length);
      if (length === 'short' || part === 'shin') assert.ok(hem.length >= 24);
      return { leg, part, position, rest, fixed, middle, hem, shoe: mesh(side + '-foot'),
        low: rest.slice(), high: rest.slice() };
    }));
    for (let tick = 0; tick < 35; tick++) {
      update(27, .033);
      for (const { position, low, high } of panels) {
        for (let i = 0; i < low.length; i++) {
          low[i] = Math.min(low[i], position.array[i]);
          high[i] = Math.max(high[i], position.array[i]);
        }
      }
    }
    for (const { fixed, middle, hem, rest, low, high } of panels) {
      for (const i of fixed) for (let j = 3*i; j < 3*i+3; j++) {
        assert.equal(low[j], rest[j]);
        assert.equal(high[j], rest[j]);
      }
      assert.ok(middle.some(i => high[3*i+1] - low[3*i+1] > .008));
      if (hem.length) assert.ok(hem.some(i => high[3*i+1] - low[3*i+1] > (length === 'short' ? .035 : .02)));
    }
    update(27, .033, true);
    for (const { position, rest } of panels) assert.deepEqual(position.array, rest);
    pose.tuck = 1;
    const point = new THREE.Vector3();
    for (let tick = 0; tick < 15; tick++) {
      update(102, .04);
      for (const { leg, part, position, shoe, hem } of panels) {
        if (part !== 'shin') continue;
        for (const i of hem) {
          point.fromBufferAttribute(position, i);
          shoe.worldToLocal(leg.localToWorld(point));
          assert.ok(point.y >= .019, 'the cuff gathers above the sole in a tuck');
        }
      }
    }
    disposeObject(rider.group);
  });
}

test('AI trouser legs and hems flutter independently without changing vertex buffers', () => {
  const race = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  race.phase = 'racing';
  const fleet = new RivalCars('longboard');
  const quality = settings.quality;
  const poses = race.opponents.cars;
  const eye = new THREE.Vector3();
  const frame = (dt = .04, reduced = false, frustum?: THREE.Frustum) =>
    fleet.update(race, poses, dt, reduced, frustum, 0, eye);
  try {
    settings.quality = 'standard';
    for (const pose of poses) {
      pose.speed = 32;
      Object.assign(pose.position, race.position);
    }
    eye.set(race.position.x, race.position.y, race.position.z);
    const legs = fleet.group.children.flatMap((board, i) => {
      const long = fleet.pants[i]!.length === 'long';
      return ['left', 'right'].flatMap(side => (long ? ['thigh', 'shin'] : ['thigh']).map(part => {
        const mesh = board.getObjectByName(side + '-' + part) as THREE.Mesh;
        const { position, normal } = mesh.geometry.attributes;
        const vertex = (low: number, high: number) => {
          for (let j = 0; j < position.count; j++) {
            if (position.getY(j) > low && position.getY(j) < high) return j;
          }
          throw new Error(mesh.name + ' has no fabric in range');
        };
        const samples = [vertex(.17, .22)];
        if (part === 'shin') samples.push(vertex(.35, .36));
        else if (!long) samples.push(vertex(.26, .29));
        return { mesh, samples, versions: [position.version, normal.version] };
      }));
    });
    const sample = () => legs.flatMap(({ mesh, samples }) =>
      samples.map(i => mesh.getVertexPosition(i, new THREE.Vector3())));
    const rest = sample();
    frame();
    const moving = sample();
    frame();
    const later = sample();
    assert.ok(moving.every((v, i) => v.distanceTo(later[i]) > .0001));
    assert.notDeepEqual(legs[0].mesh.morphTargetInfluences, legs[1].mesh.morphTargetInfluences);
    frame(0);
    assert.deepEqual(sample(), later);
    for (const { mesh, versions } of legs) {
      const { position, normal } = mesh.geometry.attributes;
      assert.deepEqual([position.version, normal.version], versions);
      assert.equal(position.usage, THREE.StaticDrawUsage);
      assert.deepEqual(mesh.getVertexPosition(0, new THREE.Vector3()), new THREE.Vector3().fromBufferAttribute(position, 0));
    }
    frame(.04, true);
    assert.deepEqual(sample(), rest);
    eye.x += 30;
    frame();
    assert.notDeepEqual(sample(), rest);
    settings.quality = 'low';
    frame();
    assert.deepEqual(sample(), rest);
    eye.x -= 30;
    frame();
    assert.notDeepEqual(sample(), rest);
    const offscreen = new THREE.Frustum();
    offscreen.planes[0].setComponents(1, 0, 0, -eye.x - 10);
    frame(.04, false, offscreen);
    assert.deepEqual(sample(), rest);
    frame();
    for (const pose of poses) pose.speed = 0;
    frame();
    assert.deepEqual(sample(), rest);
  } finally {
    settings.quality = quality;
    disposeObject(fleet.group);
  }
});

test('wide shorts flutter at both hems while the waist and skin stay fixed', () => {
  const rider = new LongboardRider(undefined, LONGBOARD, 'green');
  const state = idleLongboardPose();
  const frame = (speed: number, dt: number, reduced = false) =>
    rider.update(speed, .4, .6, false, false, dt, false, false, state, reduced);
  const legs = ['left-thigh', 'right-thigh'].map(name => {
    const { position, color } = (rider.group.getObjectByName(name) as THREE.Mesh).geometry.attributes;
    const rest = position.array.slice();
    const fixed: number[] = [], hem: number[] = [];
    const dye = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const hex = dye.fromBufferAttribute(color, i).getHexString();
      if (position.getY(i) < .065 || hex === 'cd8966') fixed.push(i);
      if (position.getY(i) > .26 && Math.abs(position.getX(i)) > .105) hem.push(i);
    }
    assert.ok(hem.length > 4);
    return { position, rest, fixed, hem };
  });
  frame(32, .04);
  const first = legs.map(({ position }) => position.array.slice());
  frame(32, .04);
  for (const [side, { position, rest, fixed, hem }] of legs.entries()) {
    for (const i of fixed) assert.deepEqual(position.array.slice(i*3, i*3+3), rest.slice(i*3, i*3+3));
    assert.ok(hem.some(i => Math.abs(position.getY(i) - first[side][i*3+1]) > .002));
    assert.ok(position.array.every(Number.isFinite));
  }
  const frozen = legs.map(({ position }) => position.array.slice());
  frame(32, 0);
  legs.forEach(({ position }, i) => assert.deepEqual(position.array, frozen[i]));
  frame(32, .04, true);
  for (const { position, rest } of legs) assert.deepEqual(position.array, rest);
  frame(102, .04);
  frame(0, .04);
  for (const { position, rest } of legs) assert.deepEqual(position.array, rest);
  disposeObject(rider.group);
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

for (const outfit of ['alpine', 'varsity'] as const) {
  test(outfit + ' holds the lower back through the hem under the palms until the tuck releases', () => {
    const rider = new LongboardRider(undefined, LONGBOARD, outfit);
    const state = idleLongboardPose();
    const torso = rider.group.getObjectByName('rider-torso') as THREE.Mesh;
    // Use pattern coordinates because the hips already deform the resting shirt.
    const { position, uv } = torso.geometry.attributes;
    const lowerBack = Array.from({ length: uv.count }, (_, i) => i)
      .filter(i => uv.getY(i) <= .41 && Math.abs(uv.getX(i) - .5) <= .125);
    assert.ok(lowerBack.some(i => uv.getY(i) < .1));
    const sample = (wind: number) => {
      rider.update(100, .2, 0, false, false, 0, false, false, state, false, wind);
      return lowerBack.flatMap(i => [position.getX(i), position.getY(i), position.getZ(i)]);
    };
    state.tuck = 1;
    assert.deepEqual(sample(1), sample(0));
    state.tuck = 0;
    assert.notDeepEqual(sample(1), sample(0));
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

test('downhill comic strokes keep the original camera response and reuse the wind mesh', () => {
  const wind = new DownhillWind();
  const rush = wind.update(42, .3, .05, 1.6, true);
  const count = wind.geometry.drawRange.count;
  assert.equal(wind.update(42, .3, 0, 1.6, true, true, .85), rush);
  assert.equal(wind.material.uniforms.comic.value, true);
  assert.equal(wind.material.uniforms.boost.value, .85);
  assert.equal(wind.geometry.drawRange.count, count);
  wind.update(42, .3, 0, 1.6, true);
  assert.equal(wind.material.uniforms.comic.value, false);
  assert.equal(wind.material.uniforms.boost.value, 0);
  disposeObject(wind);
});

test('downhill manga strokes follow the carve and grounded axles without adding geometry', () => {
  const wind = new DownhillWind(), u = wind.material.uniforms;
  const pose = { speed: 18, driftAngle: .8, longboardPose: { ...idleLongboardPose(), carve: -.7, slide: .9 } };
  const wheels = [1, 3, 5, 7].map(x => new THREE.Vector3(x, 2, -x));
  const frame = (boost = 0, grounded = false) => {
    wind.update(pose.speed, -.5, .016, 1.6, true, true, boost);
    wind.setManga(pose, grounded ? wheels : undefined);
    return u.drive.value;
  };
  try {
    const cruise = frame(), count = wind.geometry.drawRange.count;
    assert.equal(u.manga.value, true);
    assert.equal(u.lean.value, -.7);
    assert.equal(u.slide.value, 0);
    pose.speed = 48;
    const fast = frame();
    pose.longboardPose.tuck = 1;
    const tucked = frame();
    assert.ok(cruise < fast && fast < tucked && tucked < frame(1));
    pose.longboardPose.tuck = 0;
    frame(0, true);
    assert.equal(u.slide.value, .9);
    assert.deepEqual(u.front.value.toArray(), [2, 2, -2]);
    assert.deepEqual(u.rear.value.toArray(), [6, 2, -6]);
    assert.equal(wind.geometry.drawRange.count, count);
    frame();
    assert.equal(u.slide.value, 0);
    wind.setManga();
    assert.equal(u.manga.value, false);
    pose.speed = 0;
    assert.equal(frame(), 0);
    assert.equal(wind.visible, false);
  } finally { disposeObject(wind); }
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

test('shorts keep their kit colors and expose skin down to the socks and wrist cuffs, unaffected by livery', () => {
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
        if (outfit !== 'leathers' && part === 'forearm' && position.getY(i) < .22) {
          assert.equal(sample.getHex(), skin.getHex(), 'no elbow strap on the forearm');
        }
        if (Math.abs(sample.r - skin.r) + Math.abs(sample.g - skin.g) + Math.abs(sample.b - skin.b) < .0001) {
          exposed++;
          if (part === 'thigh') assert.ok(position.getY(i) > .19, 'shorts cover the upper thigh');
        }
      }
      assert.equal(exposed > 0, outfit !== 'leathers', outfit + ' ' + part);
      if (part === 'upper-arm' && outfit !== 'leathers') assert.equal(exposed, colors.count);
      else assert.ok(exposed < colors.count, 'keep shorts, socks and wrist cuffs');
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
