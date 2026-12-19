import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { terrainSurface, creekDepth } from '../src/simulation/free-roam.ts';
import { mountainRock, avoidMountainRocks, trailX, waterLevel, creekX, SUMMIT_Z } from '../src/simulation/mountain.ts';
import { passObstacles, treadHeight } from '../src/simulation/pass-obstacles.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';

const step = 1 / 60;
const near = (a: number, b: number, tolerance = 1e-4) => assert.ok(Math.abs(a - b) < tolerance, a + ' != ' + b);

test('each off-roader articulates front then rear over the right-hand step and diagonal trunk', () => {
  for (const vehicle of OFFROAD_VEHICLES) {
    const race = new Race(new Track(MOUNTAIN), vehicle);
    const chassis = race.suspension!;
    race.start(); race.lowRange = true;
    race.position.x = passObstacles[0].x - chassis.spec.halfTrack;
    chassis.reset(race.position, 0);
    const passes = [12, 20].map(at => ({ at, front: 0, rear: 0, frontAt: 0, rearAt: 0, roll: 0, pitch: 0, twist: 0 }));
    for (let i = 0; i < 720 && race.position.z > -25; i++) {
      race.update(step, { ...idleControls(), throttle: true });
      assert.ok(race.speed <= 2.501);
      const z = -race.position.z;
      const pass = passes.find(p => Math.abs(z - p.at) < 3);
      if (!pass) continue;
      const [fl, fr, , rr] = chassis.travel;
      if (fr > pass.front) { pass.front = fr; pass.frontAt = z; }
      if (rr > pass.rear) { pass.rear = rr; pass.rearAt = z; }
      pass.twist = Math.max(pass.twist, fr - fl);
      pass.roll = Math.max(pass.roll, Math.abs(chassis.roll));
      pass.pitch = Math.max(pass.pitch, Math.abs(chassis.pitch));
      assert.ok(chassis.contacts >= 2);
    }
    assert.ok(race.position.z < -24, vehicle.id);
    for (const p of passes) {
      assert.ok(p.front > .05 && p.rear > .05 && p.twist > .1, vehicle.id);
      assert.ok(p.roll > .03 && p.pitch > .03, vehicle.id);
      near(p.rearAt - p.frontAt, 2 * chassis.spec.halfBase, .17);
    }
    race.cycleMountainCamera(); race.recover();
    assert.equal(race.mountainCamera, 'right'); assert.equal(race.lowRange, true);
    race.cycleMountainCamera(); assert.equal(race.mountainCamera, 'left');
    race.cycleMountainCamera(); assert.equal(race.mountainCamera, 'hood');
    race.cycleMountainCamera(); assert.equal(race.mountainCamera, 'chase');
    race.lowRange = false;
    for (let i = 0; i < 30; i++) race.update(step, { ...idleControls(), throttle: true });
    assert.ok(race.speed > 2.5);
  }
});

test('log and stone mesh crowns coincide with the profiles supporting the tyres', () => {
  const root = new THREE.Group();
  buildFreeWorld(root, MOUNTAIN);
  root.updateMatrixWorld(true);
  for (const o of passObstacles) {
    const mesh = root.getObjectByName('pass-' + o.kind)!;
    const ray = new THREE.Raycaster(new THREE.Vector3(o.x, o.base + 3, o.z), new THREE.Vector3(0, -1, 0));
    const top = ray.intersectObject(mesh)[0].point.y;
    const tread = treadHeight(o.x, o.z, -o.s, o.c, .42, 0, 0, o.base);
    near(top, tread, .022);
    assert.ok(top - o.base > .20);
    if (o.kind === 'log') for (const u of [-o.half, 0, o.half]) {
      assert.ok(o.base + u * o.grade + o.height - 2 * o.width < terrainSurface(o.x + u * o.c, o.z + u * o.s, false, true));
    }
  }
  disposeObject(root);
});

test('five shallow fords, continuous stream across tile seams and identical rocks in both quality modes', () => {
  let crossings = 0, wet = false;
  for (let z = 0; z >= SUMMIT_Z; z--) {
    const depth = creekDepth(trailX(z), z);
    assert.ok(depth < .22);
    if (!wet && depth > .025) crossings++;
    wet = depth > .025;
  }
  assert.equal(crossings, 5);
  const root = new THREE.Group(), world = buildFreeWorld(root, MOUNTAIN);
  const water = root.children.filter(o => o.name === 'mountain-creek') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
  assert.equal(water.length, 5);
  const sky = new ScenicSky();
  sky.bindSurface(water[0].material);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  water[0].material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.match(shader.vertexShader, /streamCoord = uv/);
  assert.match(shader.fragmentShader, /float froth/);
  world.update(0, 0, false);
  const rocks = root.children.filter(o => o.name === 'mountain-rocks') as THREE.InstancedMesh[];
  const first = rocks.map(r => r.instanceMatrix.array.slice(0, r.count * 16));
  for (const z of [-51.25, -191.99, -192.01, -623.9, -900, 2100, 0]) {
    world.update(creekX(z), z, true);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(creekX(z), 250, z), new THREE.Vector3(0, -1, 0));
    const y = ray.intersectObjects(water)[0].point.y;
    near(y, waterLevel(z));
    near(y - terrainSurface(creekX(z), z, false, true), creekDepth(creekX(z), z));
  }
  world.update(0, 0, true);
  rocks.forEach((r, i) => assert.deepEqual(r.instanceMatrix.array.slice(0, r.count * 16), first[i].slice(0, r.count * 16)));
  world.update(0, 0, false);
  rocks.forEach((r, i) => assert.deepEqual(r.instanceMatrix.array.slice(0, r.count * 16), first[i]));
  disposeObject(root); disposeObject(sky);
});

test('a head-on boulder stops motion but permits backing out and jumping clear', () => {
  const spec = OFFROAD_VEHICLES[0].suspension!;
  const b = Array.from({length: 12}, (_, i) => mountainRock(i + 4, 2)).find(Boolean)!;
  const p = { x: b.x, z: b.z + spec.nose + b.radius - .22 };
  near(avoidMountainRocks(p, spec, 0, 0, 5, 0), 0);
  near(p.z, b.z + spec.nose + b.radius);
  p.z -= .02;
  near(avoidMountainRocks(p, spec, 0, 0, -2, 0), -2);
  p.z -= .02;
  near(avoidMountainRocks(p, spec, 0, 0, 10, b.height + .2), 10);
});
