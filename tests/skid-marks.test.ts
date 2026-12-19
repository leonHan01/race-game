import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib, Vector3, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { SkidMarks } from '../src/render/skid-marks.ts';

// Geometry-only checks: no canvas, renderer, browser, or WebGL context is created.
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
