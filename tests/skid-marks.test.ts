import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, ShaderLib, Vector3, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { BodyDamage } from '../src/simulation/body-damage.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import type { VehiclePose } from '../src/presentation.ts';
import type { Controls, Race } from '../src/simulation/race.ts';
import { CarMarks } from '../src/render/car-marks.ts';
import { SkidMarks } from '../src/render/skid-marks.ts';

// Geometry-only checks: no canvas, renderer, browser, or WebGL context is created.
function carFixture() {
  const marks = new CarMarks();
  const load = [1, 1, 1, 1];
  const race = { vehicle: getVehicle('falcon'), ride: { load }, rearWheelSlip: 0,
    track: { surfaceHeight: (x: number, z: number) => .1 * x - .2 * z } } as Race;
  const pose = { speed: 30, elapsed: 0, driftAngle: 0 } as VehiclePose;
  const controls = { brake: false, throttle: false } as Controls;
  const wheels = [new Group(), new Group()];
  const left = new Vector3(), right = new Vector3();
  const step = (z: number, x = 0) => {
    pose.elapsed += .05;
    wheels[0].position.set(x - .9, 1, z - 1.4);
    wheels[1].position.set(x + .9, 1, z - 1.4);
    left.set(-1, 0, z + 1.2);
    right.set(1, 0, z + 1.2);
    marks.updateCar(race, pose, wheels, controls, left, right, 0, 0);
  };
  return { step, load, pose, race, controls, geometry: marks.mesh.geometry };
}

test('car brakes leave four tracks, weighted forward and projected onto the road', () => {
  const { step, pose, controls, geometry } = carFixture();
  step(0); step(-1);
  assert.equal(geometry.drawRange.count, 0);
  controls.brake = true;
  step(-2); step(-3);
  assert.equal(geometry.drawRange.count, 4 * 6);
  const { position, markFade } = geometry.attributes;
  assert.ok(markFade.getY(0) > markFade.getY(8));
  for (const i of [0, 4]) {
    const x = i ? .9 : -.9;
    assert.ok(Math.abs((position.getX(i) + position.getX(i+1)) / 2 - x) < 1e-5);
    assert.ok(Math.abs(position.getY(i) - (.1*x + .2*3.4 + .09)) < 1e-5);
  }
  pose.speed = -8;
  step(-2); step(-1);
  assert.equal(geometry.drawRange.count, 24, 'holding the brake to reverse does not leave skid marks');
});

test('front drift tracks follow the turn and only the lifted tyre breaks its trail', () => {
  const { step, pose, race, load, geometry } = carFixture();
  Object.assign(race, { drifting: true, rearWheelSlip: 1 });
  pose.driftAngle = .6;
  step(0); step(-1, .6);
  const { position, markFade } = geometry.attributes;
  assert.equal(geometry.drawRange.count, 24);
  assert.ok(markFade.getY(0) < markFade.getY(8));
  assert.ok(Math.abs((position.getX(2) + position.getX(3)) / 2 + .3) < 1e-5);
  load[0] = 0;
  step(-2, .8);
  load[0] = 1;
  step(-3, 1);
  assert.equal(geometry.drawRange.count, (4 + 3 + 3) * 6);
  step(-4, 1.1);
  assert.equal(geometry.drawRange.count, (4 + 3 + 3 + 4) * 6);
  assert.ok(Math.abs((position.getZ(40) + position.getZ(41)) / 2 + 4.4) < 1e-5);
});

test('empty and expired marks skip uploads, then resume with only new vertices', () => {
  const marks = new SkidMarks();
  const { geometry } = marks.mesh;
  const fade = geometry.getAttribute('markFade'), positions = geometry.getAttribute('position');
  const left = new Vector3(-1, 0, 0), right = new Vector3(1, 0, 0);
  marks.update(left, right, 0, 0);
  marks.update(left, right, 1, 1);
  assert.equal(fade.version, 0);
  assert.equal(marks.mesh.visible, false);
  left.z = right.z = -1;
  marks.update(left, right, 1, 2);
  assert.equal(marks.mesh.visible, true);
  assert.deepEqual(positions.updateRanges, [{ start: 0, count: 24 }]);
  assert.deepEqual(fade.updateRanges, [{ start: 0, count: 16 }]);
  const version = fade.version;
  marks.update(left, right, 0, 5);
  assert.equal(fade.version, version);
  marks.update(left, right, 0, 9);
  marks.update(left, right, 0, 10);
  assert.equal(fade.version, version);
  assert.equal(geometry.drawRange.count, 0);
  assert.equal(marks.mesh.visible, false);
  marks.update(left, null, 1, 11);
  left.z--;
  marks.update(left, null, 1, 12);
  assert.equal(geometry.drawRange.count, 6);
  assert.equal(marks.mesh.visible, true);
  assert.deepEqual(positions.updateRanges, [{ start: 0, count: 12 }]);
  geometry.dispose(); marks.mesh.material.dispose();
});

test('gravel marks reuse a bounded buffer and fade out with race time', () => {
  const marks = new SkidMarks();
  const left = new Vector3(-1, 0, 0); const right = new Vector3(1, 0, 0);
  for (let i = 0; i < 1000; i++) {
    left.z = right.z = -i;
    marks.update(left, right, 1, i / 60);
  }
  assert.equal(marks.mesh.geometry.drawRange.count, 256 * 6);
  assert.equal(marks.mesh.geometry.getAttribute('position').count, 256 * 4);
  assert.ok(Array.from(marks.mesh.geometry.getAttribute('position').array).every(Number.isFinite));
  marks.update(left, right, 0, 1000 / 60 + 8);
  assert.equal(marks.mesh.geometry.drawRange.count, 0);
  assert.equal(marks.mesh.visible, false);
  marks.reset(); assert.equal(marks.mesh.geometry.drawRange.count, 0);
  marks.mesh.geometry.dispose(); marks.mesh.material.dispose();
});

test('marks fade across clock wrap without rewriting older vertices, then expire one at a time', () => {
  const marks = new SkidMarks();
  const { geometry, material } = marks.mesh;
  const shader = { ...ShaderLib.basic, uniforms: {} } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  assert.match(shader.vertexShader, /remaining \* remaining \* markFade.y/);
  assert.match(shader.fragmentShader, /diffuseColor.a \*= markOpacity/);
  const p = new Vector3();
  marks.update(p, null, 1, 1614);
  marks.update(p.setZ(-1), null, .75, 1615);
  marks.update(p.setZ(-2), null, .5, 1617);
  const fade = geometry.getAttribute('markFade');
  assert.deepEqual(fade.updateRanges, [{ start: 8, count: 8 }]);
  const version = fade.version;
  marks.update(p, null, 0, 1618.5);
  const age = (shader.uniforms.markClock.value - fade.getX(0) + 16) % 16;
  assert.equal((1 - age / 7) ** 2 * fade.getY(0), .75 * .25);
  assert.equal(fade.version, version);
  marks.update(p, null, 0, 1622);
  assert.deepEqual(geometry.drawRange, { start: 6, count: 6 });
  marks.update(p, null, 0, 1624);
  assert.equal(geometry.drawRange.count, 0);
  geometry.dispose(); material.dispose();
});

test('two new contacts straddling the ring boundary upload only their four corners each', () => {
  const marks = new SkidMarks();
  const { geometry } = marks.mesh;
  const p = new Vector3(-1, 0, 0), q = new Vector3(1, 0, 0);
  marks.update(p, q, 1, 0);
  for (let i = 1; i <= 128; i++) marks.update(p.setZ(-i), q.setZ(i === 128 ? -127 : -i), 1, i / 60);
  marks.update(p.setZ(-129), q.setZ(-129), 1, 129 / 60);
  const positions = geometry.getAttribute('position');
  assert.deepEqual(positions.updateRanges, [{ start: 255 * 12, count: 12 }, { start: 0, count: 12 }]);
  const { start, count } = geometry.drawRange;
  assert.equal(count, 256 * 6);
  const last = geometry.index!.array.slice(start + count - 6, start + count);
  assert.deepEqual([...last], [0, 1, 2, 1, 3, 2]);
  assert.equal(positions.getZ(last[0]), -127);
  assert.equal(positions.getZ(last[5]), -129);
  geometry.dispose(); marks.mesh.material.dispose();
});

test('paused contacts and rescue jumps do not create connecting tyre marks', () => {
  const marks = new SkidMarks();
  marks.update(new Vector3(-1, 0, 0), new Vector3(1, 0, 0), 1, 0);
  marks.update(new Vector3(-1, 0, -1), new Vector3(1, 0, -1), 1, 0.1);
  const count = marks.mesh.geometry.drawRange.count;
  assert.equal(count, 12);
  marks.update(new Vector3(-1, 0, -2), new Vector3(1, 0, -2), 1, 0.1);
  assert.equal(marks.mesh.geometry.drawRange.count, count);
  marks.update(new Vector3(-1, 0, -100), new Vector3(1, 0, -100), 1, 0.2);
  assert.equal(marks.mesh.geometry.drawRange.count, count);
  marks.update(new Vector3(-1, 0, -101), new Vector3(1, 0, -101), 0, 0.3);
  marks.update(new Vector3(8, 0, -103), new Vector3(10, 0, -103), 1, 0.4);
  assert.equal(marks.mesh.geometry.drawRange.count, count);
  marks.mesh.geometry.dispose(); marks.mesh.material.dispose();
});

test('a missing rear tyre leaves no skid trail even when its axle is loaded', () => {
  const {race,controls,geometry,step} = carFixture();
  const damage = new BodyDamage();
  damage.wall('player',getVehicle('m4'),0,72,.6,.8);
  assert.ok(damage.wheels('player')?.wheels[3]?.lost);
  Object.assign(race,{damage});
  controls.brake = true;
  step(0); step(-1);
  assert.equal(geometry.drawRange.count,3*6);
});
