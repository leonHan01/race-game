import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FragmentMotion } from '../src/simulation/fragment-motion.ts';
import { TyreFragments } from '../src/render/tyre-fragments.ts';
import { MudStains } from '../src/render/mud-stains.ts';
import type { Track } from '../src/simulation/track.ts';

const flat = () => 0;
const near = (a: number, b: number) => assert.ok(Math.abs(a-b) < 1e-6, `${a} versus ${b}`);

test('gravel rebounds with decreasing peaks, then rolls by distance and comes to rest', () => {
  const motion = new FragmentMotion();
  motion.launch(0, 0, 3, 0, 1.55, .027, .12, flat);
  const peaks: number[] = [];
  let previous = motion.y, rising = true;
  for (let i = 0; i < 100 && !motion.rolling; i++) {
    motion.advance(1/120, flat);
    assert.ok(motion.y >= -1e-8);
    if (rising && motion.y < previous) peaks.push(previous);
    rising = motion.y > previous;
    previous = motion.y;
  }
  assert.ok(peaks.length >= 3 && peaks[0] > peaks[1] && peaks[1] > peaks[2]);
  assert.ok(motion.rolling && motion.speed > 0);
  const { x, spin, speed } = motion;
  motion.advance(.09, flat);
  assert.ok(motion.x > x && motion.speed < speed);
  near(motion.y, 0);
  near(motion.spin - spin, (motion.x - x) / .027);
  motion.advance(1, flat);
  const stopped = motion.x;
  assert.equal(motion.speed, 0);
  motion.advance(1, flat);
  assert.equal(motion.x, stopped);
});

test('moist material loses more energy and a downhill grade lengthens the runout', () => {
  function run(softness: number, gradient = 0) {
    const m = new FragmentMotion();
    const floor = (x: number) => gradient*x + 2;
    m.launch(0, 0, 3, 0, 1.55, .027, softness, floor);
    m.advance(1.5, floor);
    near(m.y, floor(m.x));
    return m.x;
  }
  assert.ok(run(.94) < run(.63) && run(.63) < run(.12));
  assert.ok(run(.12, -.2) > run(.12, .2));
});

test('contacts report the slope, time and decreasing normal speeds even within a single frame', () => {
  function run(steps: number) {
    const m = new FragmentMotion(), floor = (x: number) => 2 + .12*x;
    m.launch(0, 0, 3, 0, 1.55, .027, .12, floor);
    const contacts: number[][] = [];
    for (let i = 1; i <= steps; i++) {
      m.advance(1/steps, floor, (speed, lag) => {
        near(m.y, floor(m.x));
        contacts.push([m.x, speed, i/steps - lag]);
      });
    }
    return contacts;
  }
  const coarse = run(1), fine = run(120);
  assert.equal(coarse.length, 3);
  assert.equal(fine.length, coarse.length);
  near(coarse[0][0], 3 * coarse[0][2]);
  for (let i = 0; i < coarse.length; i++) {
    if (i) assert.ok(coarse[i][1] < coarse[i-1][1] && coarse[i][2] > coarse[i-1][2]);
    coarse[i].forEach((value, j) => near(value, fine[i][j]));
  }
});

test('a long frame resolves the same contacts as small steps, querying ground by distance', () => {
  function sample(steps: number) {
    const m = new FragmentMotion();
    let reads = 0;
    const floor = (x: number, z: number) => { reads++; return 1 + .12 * Math.sin(2*x - z); };
    m.launch(0, 0, 2, -2.5, 1.4, .04, .22, floor);
    for (let i = 0; i < steps; i++) m.advance(1.45/steps, floor);
    assert.ok(reads < 12);
    return { m, reads };
  }
  const coarse = sample(1), fine = sample(174);
  assert.equal(coarse.reads, fine.reads);
  for (const key of ['x', 'y', 'z', 'speed', 'spin'] as const) near(coarse.m[key], fine.m[key]);
});

test('fragment contacts use the world origin and remain fixed when paused', () => {
  const fragments = new TyreFragments(), camera = new THREE.PerspectiveCamera();
  camera.position.z = 14;
  let reads = 0, lateral = 0;
  fragments.setGround({ definition: { freeRoam: true }, surfaceHeight(x: number, z: number) {
    assert.ok(x >= 8192 && x < 8195 && Math.abs(z + 12288) < 2);
    lateral = Math.max(lateral, Math.abs(z + 12288));
    reads++;
    return 1;
  } } as Track, 8192, -12288);
  fragments.emit(0, 0, 0, 2, 0, .6, 1, true, true);
  fragments.draw(.3, camera, false);
  assert.equal(fragments.mesh.count, 3);
  assert.ok(lateral > .05);
  assert.equal(fragments.stains.mesh.count, 1);
  const before = fragments.mesh.instanceMatrix.array.slice(0, 16), sampled = reads;
  assert.ok(before[13] >= 1 && before[13] < 1.1);
  fragments.draw(.3, camera, false);
  assert.equal(reads, sampled);
  assert.deepEqual(fragments.mesh.instanceMatrix.array.slice(0, 16), before);
  fragments.draw(2, camera, false);
  assert.equal(fragments.mesh.visible, false);
});

test('stains conform to both axes of a grade, stay world-fixed behind the camera and expire on race time', () => {
  const fragments = new TyreFragments(), camera = new THREE.PerspectiveCamera();
  const height = (x: number, z: number) => 1 + x*.20 - z*.12;
  fragments.setGround({ definition: { freeRoam: true }, surfaceHeight: height } as Track, 0, 0);
  camera.position.z = -11;
  fragments.emit(0, 0, 0, 2, -1, 1.5, 1, true, false);
  fragments.draw(.8, camera, false);
  const marks = fragments.stains.mesh;
  assert.equal(fragments.mesh.count, 0);
  assert.equal(marks.count, 3);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < marks.count; i++) {
    marks.getMatrixAt(i, matrix);
    for (const u of [-.5, .5]) for (const v of [-.5, .5]) {
      const p = new THREE.Vector3(u, v, 0).applyMatrix4(matrix);
      near(p.y, height(p.x, p.z) + .008);
    }
  }
  const version = marks.instanceMatrix.version;
  camera.position.z = 8;
  fragments.draw(.8, camera, false);
  assert.equal(marks.instanceMatrix.version, version);
  assert.equal(marks.count, 3);
  fragments.draw(2, camera, false);
  assert.equal(marks.visible, true);
  fragments.draw(9, camera, false);
  assert.equal(marks.visible, false);
});

test('stain buffer wraps with partial uploads and fades without changing old transforms', () => {
  const stains = new MudStains(), m = new FragmentMotion(), axis = new THREE.Vector3(0, 0, -1);
  m.launch(0, 0, 2, 0, 1, .03, .5, flat);
  const { mesh } = stains;
  const capacity = mesh.instanceMatrix.count;
  for (let i = 0; i < capacity - 1; i++) stains.stamp(m, axis, false, 0, flat);
  stains.update(0);
  assert.equal(mesh.count, capacity - 1);
  stains.stamp(m, axis, true, .1, flat);
  stains.stamp(m, axis, false, .1, flat);
  stains.update(.1);
  assert.equal(mesh.count, 256);
  assert.deepEqual(mesh.instanceMatrix.updateRanges, [
    { start: (capacity - 1)*16, count: 16 }, { start: 0, count: 16 },
  ]);
  const version = mesh.instanceMatrix.version;
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  mesh.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.match(shader.vertexShader, /stainTime - stainBirth/);
  assert.match(shader.fragmentShader, /diffuseColor.a \*= stainAlpha/);
  stains.update(.1);
  stains.update(8);
  assert.equal(shader.uniforms.stainTime.value, 8);
  assert.equal(mesh.instanceMatrix.version, version);
  assert.equal(mesh.visible, true);
  stains.update(8.2);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.count, 0);
});
