import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getVehicle } from '../src/content/vehicles.ts';
import { BodyMud } from '../src/render/body-mud.ts';
import { DustTrail } from '../src/render/dust-trail.ts';
import type { Race } from '../src/simulation/race.ts';

// CPU-only coverage and material checks. No model loader or GPU context.
function sideTotals(mud: BodyMud) {
  const { data, width } = mud.map.image;
  let left = 0, right = 0, wet = 0, longitudinal = 0;
  for (let i = 0; i < data.length; i += 2) {
    if (i < data.length/2) left += data[i];
    else right += data[i];
    longitudinal += data[i] * (i/2 % width);
    wet += data[i+1];
  }
  return { left, right, wet, center: longitudinal/(left+right) };
}

function setup() {
  const mud = new BodyMud(), shell = new THREE.Group();
  const paint = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial());
  paint.name = 'vehicle-paint';
  shell.add(paint);
  mud.bind(shell, getVehicle('falcon'));
  return { mud, shell, paint };
}

test('splashes accumulate independently at each wheel and reverse the fan with travel', () => {
  const { mud } = setup();
  const data = mud.map.image.data;
  mud.splash(0, 1, true, false);
  mud.update(.1, false);
  const front = sideTotals(mud);
  assert.ok(front.left > 0 && front.right === 0 && front.wet === front.left);
  for (let i = 0; i < 10; i++) {
    mud.splash(0, .8, true, false);
    mud.update(.1, false);
  }
  assert.ok(sideTotals(mud).left > front.left);
  const left = sideTotals(mud).left;
  mud.splash(3, 1, false, false);
  mud.update(.1, false);
  assert.equal(sideTotals(mud).left, left);
  assert.ok(sideTotals(mud).right > 0);
  assert.equal(sideTotals(mud).wet, left);
  mud.reset();
  assert.equal(mud.map.image.data, data);
  assert.ok(data.every(x => x === 0));
  mud.splash(0, 1, true, true);
  mud.update(.1, false);
  assert.ok(sideTotals(mud).center < front.center);
});

test('paused and clean frames skip uploads and low quality coalesces more splashes', () => {
  function run(low: boolean) {
    const { mud } = setup();
    const start = mud.map.version;
    mud.splash(2, .8, true, false);
    mud.update(0, low);
    assert.equal(mud.map.version, start);
    for (let i = 0; i < 60; i++) {
      mud.splash(2, .05, true, false);
      mud.update(1/60, low);
    }
    mud.update(.3, low);
    const uploads = mud.map.version - start;
    const before = sideTotals(mud);
    mud.update(100, low);
    assert.deepEqual(sideTotals(mud), before);
    assert.equal(mud.map.version - start, uploads);
    return uploads;
  }
  const standard = run(false), low = run(true);
  assert.ok(low > 0 && low < standard && standard <= 13);
});

test('GLB panels retain live paint, exclude shared wheels and glass, and accept the middle axle', () => {
  const root = new THREE.Group(), body = new THREE.Group(), mud = new BodyMud();
  body.name = 'behemoth_body';
  body.position.y = .62;
  const material = new THREE.MeshStandardMaterial();
  material.name = 'Paint_behemoth';
  const panel = new THREE.Mesh(new THREE.BufferGeometry(), material);
  const wheel = new THREE.Mesh(panel.geometry, material);
  const glass = new THREE.Mesh(panel.geometry, new THREE.MeshStandardMaterial());
  const untouched = glass.material;
  untouched.name = 'Tinted glass';
  root.add(wheel);
  const vehicle = getVehicle('behemoth');
  mud.bind(root, vehicle);
  root.add(body); body.add(panel, glass);
  mud.bind(root, vehicle);
  assert.equal(wheel.material, material);
  assert.notEqual(panel.material, material);
  assert.equal(panel.material.color, material.color);
  assert.equal(glass.material, untouched);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  panel.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.equal(shader.uniforms.bodyOffset.value.x, .62);
  assert.equal(shader.uniforms.bodyMudMap.value, mud.map);
  assert.match(shader.vertexShader, /bodyPoint = position/);
  assert.equal(shader.fragmentShader.match(/texture2D\(bodyMudMap/g)?.length, 1);
  assert.match(shader.fragmentShader, /roughnessFactor = mix/);
  mud.splash(5, 1, true, false);
  mud.update(.1, false);
  assert.ok(sideTotals(mud).right > 0 && sideTotals(mud).left === 0);
  assert.equal(shader.uniforms.bodyMudEnabled.value, 1);
  mud.reset();
  assert.equal(shader.uniforms.bodyMudEnabled.value, 0);
});

test('wet front contact respects local soil and recovery retains the existing coating', () => {
  const dust = new DustTrail(), race = { isMarsh: true } as Race;
  const mud = dust.bodyMud;
  mud.bind(new THREE.Group(), getVehicle('falcon'));
  dust.sprayAxle(race, 0, 0, 0, 12, .1);
  dust.sprayAxle(race, 1, 48, -30, 0, .1);
  mud.update(.1, false);
  assert.ok(mud.map.image.data.every(v => !v));
  dust.sprayAxle(race, 0, 48, -30, 12, .1);
  mud.update(.1, false);
  const before = sideTotals(mud);
  assert.ok(before.left > 0 && before.right === 0);
  dust.reset(true);
  assert.deepEqual(sideTotals(mud), before);
  dust.reset();
  assert.equal(sideTotals(mud).left, 0);
  let disposed = 0;
  mud.map.addEventListener('dispose', () => disposed++);
  dust.mesh.material.dispose();
  assert.equal(disposed, 1);
});
