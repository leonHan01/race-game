import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MudStains } from '../src/render/mud-stains.ts';
import { FragmentMotion } from '../src/simulation/fragment-motion.ts';

const flat = () => 0;
const axis = new THREE.Vector3(0, 0, -1);
function setup(wet = true, n = 1) {
  const stains = new MudStains(), m = new FragmentMotion();
  m.launch(0, 0, 0, 0, 1, .04, .6, flat);
  for (let i = 0; i < n; i++) {
    m.x = i*3;
    stains.stamp(m, axis, wet, 0, flat);
  }
  stains.update(0);
  const wear = stains.mesh.geometry.getAttribute('stainWear');
  function matrix() {
    const value = new THREE.Matrix4();
    stains.mesh.getMatrixAt(0, value);
    return value.elements;
  }
  return { stains, wear, matrix };
}

test('a swept tyre widens a blot, draws it along travel and only uploads changed data', () => {
  const { stains, matrix, wear } = setup(true, 256);
  const before = matrix(), birth = stains.mesh.geometry.getAttribute('stainBirth');
  const version = birth.version;
  assert.equal(stains.press(0, 0, -1, .32, 1, .6, .1, .1), undefined);
  const splash = stains.press(0, 0, 1.5, .32, 1, .6, .2, .1);
  assert.ok(splash && splash.wet && splash.energy > .5);
  assert.ok(Math.abs(splash.z) < .001 && Math.abs(splash.lag - .06) < .0001);
  stains.update(.2);
  assert.ok(matrix()[2] > before[0] && Math.abs(matrix()[4]) > Math.abs(before[6]));
  assert.ok(wear.getX(0) > 0 && wear.getX(1) === 0);
  assert.equal(birth.version, version);
  assert.deepEqual(stains.mesh.instanceMatrix.updateRanges, [{ start: 0, count: 16 }]);
  assert.deepEqual(wear.updateRanges, [{ start: 0, count: 1 }]);
  assert.equal(stains.mesh.count, 256);
  const pressed = wear.getX(0);
  const reverse = stains.press(0, 0, -2, .32, 1, .6, .3, .1);
  assert.ok(reverse && reverse.dz < 0 && reverse.energy < 1);
  stains.update(.3);
  assert.ok(matrix()[2] < 0 && wear.getX(0) > pressed);
});

test('slow frames and fine steps give one splash per pass, with the same wear and drag', () => {
  function run(steps: number, wet = true, slip = .72, load = 1) {
    const { stains, wear, matrix } = setup(wet);
    let hits = 0, energy = 0;
    for (let i = 0; i <= steps; i++) {
      const time = .1 + .3 * i/steps;
      const hit = stains.press(2, 0, -1.5 + 3*i/steps, .33, load, slip, time, .3/steps);
      if (hit) { hits++; energy = hit.energy; }
      stains.update(time);
    }
    assert.equal(hits, 1);
    return { wear: wear.getX(0), length: matrix()[2], energy };
  }
  const fast = run(1), fine = run(36);
  assert.ok(Math.abs(fast.length - fine.length) < .026);
  assert.equal(fine.wear, fast.wear);
  assert.ok(Math.abs(fine.energy - fast.energy) < .0001);
  assert.ok(run(1, false).energy < fast.energy);
  assert.ok(run(1, true, 0).length < fast.length);
  assert.ok(run(1, true, .72, .3).wear < fast.wear);
});

test('pauses, teleports, lifted wheels, misses and expired stains never transfer mud', () => {
  const { stains, wear } = setup();
  const version = stains.mesh.instanceMatrix.version;
  const pass = (x: number, z: number, load: number, dt = .1, time = 1) => {
    assert.equal(stains.press(5, x, z, .3, load, 1, time, dt), undefined);
  };
  pass(0, -1, 1);
  pass(0, 1, 1, 0);
  pass(0, 1, 0);
  pass(0, 1, 1);
  pass(0, -12, 1);
  pass(1, -1, 1);
  pass(1, 1, 1);
  pass(0, -1, 1, .1, 9);
  stains.update(1);
  assert.equal(wear.getX(0), 0);
  assert.equal(stains.mesh.instanceMatrix.version, version);
  stains.reset();
  assert.equal(stains.mesh.visible, false);
});

test('each axle consumes residue once and a new deposit reuses a clean slot', () => {
  const { stains, wear } = setup();
  for (const wheel of [0, 4, 2]) {
    stains.press(wheel, 0, -2, .36, 1, .7, .1, .1);
    const previous = wear.getX(0);
    assert.ok(stains.press(wheel, 0, 2, .36, 1, .7, .2, .1));
    stains.update(.2);
    assert.ok(wear.getX(0) > previous);
  }
  stains.reset();
  const m = new FragmentMotion();
  m.launch(0, 0, 1, 0, .8, .046, .7, flat);
  stains.stamp(m, axis, false, 1, flat);
  stains.update(1);
  assert.equal(wear.getX(0), 0);
  assert.equal(stains.press(2, 0, -1, .35, 1, 1, 1.1, .1), undefined);
});
