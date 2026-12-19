import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TyreMud } from '../src/render/tyre-mud.ts';
import { treadNormalMap } from '../src/render/tyre-surface.ts';
import type { MudSplash } from '../src/render/mud-stains.ts';

const tau = Math.PI * 2;
const hit: MudSplash = { x: 0, y: 0, z: 0, dx: 1, dz: 0, amount: 1, wet: true, energy: .2, lag: 0 };
function loaded() {
  const tyre = new TyreMud();
  tyre.roll(0, 0, 0, .1, true, hit, false);
  return tyre;
}

test('film sheds earlier than packed mud, with progressively lighter prints and sprays', () => {
  const tyre = loaded();
  let prints = 0, sprays = 0, previous = Infinity;
  for (let i = 1; i <= 16; i++) {
    tyre.roll(i*.75, 0, -i*tau/4, .05, true, undefined, false);
    if (tyre.print) {
      assert.ok(tyre.print < previous);
      previous = tyre.print;
      prints++;
    }
    if (tyre.fling) sprays++;
  }
  assert.equal(prints, 8);
  assert.equal(sprays, 4);
  assert.ok(tyre.load.y > 3*tyre.load.x);
  tyre.roll(13, 0, -20*tau, 3.2, true, undefined, false);
  assert.equal(tyre.dirty, false);
});

test('locked wheels keep their coating, spinning airborne wheels only shed, and reverse prints follow travel', () => {
  const tyre = loaded();
  const original = tyre.load.clone();
  tyre.roll(1, 0, 0, .1, true, undefined, false);
  assert.deepEqual(tyre.load, original);
  assert.equal(tyre.fling + tyre.print, 0);
  tyre.roll(2, 0, -tau, 0, true, undefined, false);
  assert.deepEqual(tyre.load, original);
  tyre.roll(2, 0, -.3*tau, .05, false, undefined, false);
  assert.ok(tyre.fling > 0 && !tyre.print);
  tyre.roll(1, 0, 0, .05, true, undefined, false);
  assert.ok(tyre.dx < 0 && tyre.print > 0);
  tyre.reset();
  assert.equal(tyre.dirty, false);
  assert.equal(tyre.fling + tyre.print, 0);
});

test('a mid-frame pickup uses the actual contact angle and stays consistent over many small steps', () => {
  const a = new TyreMud(), b = new TyreMud();
  for (const tyre of [a,b]) tyre.roll(0, 0, 0, .01, true, undefined, false);
  a.roll(2, 0, -tau, .2, true, { ...hit, lag: .15 }, false);
  for (let i = 1; i <= 20; i++) b.roll(i*.1, 0, -tau*i/20, .01, true, i === 5 ? hit : undefined, false);
  assert.ok(a.load.distanceTo(b.load) < 1e-6);
  assert.ok(a.patch.distanceTo(b.patch) < 1e-6);
  assert.ok(Math.abs(a.patch.y + 1) < 1e-6);
  assert.ok(Math.abs(a.printLag - .25) < 1e-6);
  const low = loaded();
  low.roll(1, 0, tau*.6, .1, true, undefined, true);
  assert.equal(low.print, 0);
  low.roll(2, 0, tau, .1, true, undefined, true);
  assert.ok(low.print > 0);
});

test('per-wheel mud uniforms work with mirrored GLB tyres and keep the rims clean', () => {
  const clean = new TyreMud(), coated = loaded();
  const rubber = new THREE.MeshStandardMaterial(), rim = new THREE.MeshStandardMaterial();
  rubber.name = 'Sidewall';
  const wheel = new THREE.Group(), hub = new THREE.Group();
  assert.equal(coated.bind(wheel, .4), false);
  hub.rotation.y = Math.PI;
  const tyre = new THREE.Mesh(new THREE.BufferGeometry(), rubber);
  const alloy = new THREE.Mesh(new THREE.BufferGeometry(), rim);
  hub.add(tyre, alloy); wheel.add(hub);
  assert.equal(coated.bind(wheel, .4), true);
  assert.equal(alloy.material, rim);
  assert.notEqual(tyre.material, rubber);
  const material = tyre.material;
  coated.bind(wheel, .4);
  assert.equal(tyre.material, material);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.equal(shader.uniforms.mudLoad.value, coated.load);
  assert.notEqual(shader.uniforms.mudLoad.value, clean.load);
  assert.equal(shader.uniforms.mudScale.value.z, -2.5);
  assert.match(shader.fragmentShader, /texture2D\(normalMap, vNormalMapUv\).a/);
  assert.match(shader.fragmentShader, /roughnessFactor = mix/);
  coated.reset();
  assert.equal(shader.uniforms.mudLoad.value.length(), 0);
});

test('tread cut depth shares the existing normal map and leaves the beads clear', () => {
  for (const body of ['suv', 'coupe', 'sedan'] as const) {
    const texture = treadNormalMap(body);
    const { data, width, height } = texture.image;
    let deep = 0, clear = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 200) deep++;
      if (!data[i]) clear++;
      if (i < width*4 || i >= width*(height-1)*4) assert.equal(data[i], 0);
    }
    assert.ok(deep > 100 && clear > width*height*.5);
    texture.dispose();
  }
});
