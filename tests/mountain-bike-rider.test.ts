import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bikeGeometry, LONGBOARD, MOUNTAIN_BIKES, MTB } from '../src/content/vehicles.ts';
import { MTB_STAGE } from '../src/content/stages.ts';
import { capturePose } from '../src/presentation.ts';
import { Opponents } from '../src/simulation/opponents.ts';
import type { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { DownhillComic } from '../src/render/downhill-comic.ts';
import { DownhillWind } from '../src/render/downhill-wind.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { MountainBike } from '../src/render/mountain-bike.ts';
import { MountainBikeRider } from '../src/render/mountain-bike-rider.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { longboardAppearance, settings, type LongboardAppearance } from '../src/settings.ts';
import { idleLongboardPose } from '../src/simulation/longboard-motion.ts';
import { helmetPicker } from '../src/ui/helmet-picker.ts';

const look: LongboardAppearance = {
  ...longboardAppearance(), outfit: 'varsity', pantsLength: 'long', pantsColor: 'khaki',
  helmet: { style: 'fox', ribbons: true }, tattoos: false,
};

function mesh(root: THREE.Object3D, name: string) {
  const node = root.getObjectByName(name);
  assert.ok(node instanceof THREE.Mesh, name);
  return node;
}

async function localBike(path = '/vehicles/mtb.glb') {
  const bytes = readFileSync(new URL('../public' + path, import.meta.url));
  return new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
}

test('each mountain bike has a distinct side silhouette without paint, wheels or rider', async () => {
  const profiles = new Set<string>();
  for (const bike of MOUNTAIN_BIKES) {
    const { scene } = await localBike(`/vehicles/${bike.id}.glb`);
    const cells = new Set<number>();
    for (const name of ['Frame', 'Paint', 'Swingarm']) {
      const part = mesh(scene, name);
      const position = part.geometry.getAttribute('position');
      // Project the frame vertices onto a 2 cm grid, ignoring vertex order and colour.
      for (let i = 0; i < position.count; i++) {
        const y = Math.round((position.getY(i) + part.position.y) * 50);
        const z = Math.round((position.getZ(i) + part.position.z) * 50);
        cells.add(1000 * y + z);
      }
    }
    const profile = [...cells].sort((a, b) => a - b).join(',');
    assert.ok(!profiles.has(profile), bike.id);
    profiles.add(profile);
    disposeObject(scene);
  }
});

test('MERIDA leaves the front triangle open where the Reign carries its shock', async t => {
  for (const id of ['mtb-big-nine', 'mtb-reign']) {
    const { scene } = await localBike(`/vehicles/${id}.glb`);
    t.after(() => disposeObject(scene));
    scene.updateMatrixWorld(true);
    const frame = ['Frame', 'Paint', 'Swingarm'].map(name => mesh(scene, name));
    // Sample the shock from the side, independently of decals or frame colour.
    for (const height of [.49, .53, .57]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(.5, height, .105), new THREE.Vector3(-1, 0, 0));
      assert.equal(ray.intersectObjects(frame).length > 0, id === 'mtb-reign', id);
    }
  }
});

test('MTB replaces the Blender athlete once and wears the same kit as a longboarder', async t => {
  assert.equal(helmetPicker('bicycle'), helmetPicker('longboard'));
  const gltf = await localBike();
  const load = t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const root = new THREE.Group();
  t.after(() => disposeObject(root));
  const bike = new MountainBike(MTB);
  root.add(bike.group);
  bike.setAppearance(look);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(bike.riderModel);
  const frame = mesh(bike.group, 'Frame');
  for (const name of ['Rider', 'ArmL', 'SleeveR', 'ShinL', 'ThighR', 'ShoeR']) {
    assert.equal(bike.group.getObjectByName(name), undefined);
  }
  const board = LongboardRider.player(LONGBOARD, look);
  root.add(board.group);
  bike.update(0, 0, 0, false, false, 0);
  const parts = ['rider-torso', 'left-sleeve', 'left-thigh', 'right-shin', 'helmet-ribbons'];
  for (const name of [...parts, 'helmet-shell', 'smoked-wraparound-visor', 'left-foot']) {
    const colors = (group: THREE.Group) => mesh(group, name).geometry.getAttribute('color').array;
    assert.deepEqual(colors(bike.group), colors(board.group), name);
  }

  const positions = () => parts.map(name => mesh(bike.group, name).geometry.attributes.position.array.slice());
  const still = positions();
  bike.update(22, 0, 0, false, false, .05);
  const moving = positions();
  bike.update(22, 0, 0, false, false, .05);
  positions().forEach((vertices, i) => assert.ok(vertices.some((v: number, j: number) => v !== moving[i][j]), parts[i]));
  bike.update(22, 0, 0, false, false, .05, false, false, false, true);
  assert.deepEqual(positions(), still);

  const original = bike.riderModel;
  bike.setAppearance({ ...look, pantsColor: 'red' });
  assert.equal(bike.riderModel, original);
  assert.notDeepEqual(mesh(bike.group, 'left-thigh').geometry.attributes.color.array,
    mesh(board.group, 'left-thigh').geometry.attributes.color.array);
  bike.setAppearance({ ...look, pantsLength: 'short', helmet: { style: 'match', ribbons: false } });
  assert.equal(original.root.parent, null);
  assert.ok(bike.group.getObjectByName('left-knee'));
  assert.equal(bike.group.getObjectByName('helmet-ribbons'), undefined);
  assert.equal(mesh(bike.group, 'Frame'), frame);
  assert.equal(load.mock.callCount(), 1);
});

test('MTB comic ink follows late bike loads and kit replacements, then restores the original shaders', async t => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', localBike);
  const comic = new DownhillComic(), root = new THREE.Group();
  const bike = new MountainBike(MTB), fleet = new RivalCars('bicycle');
  root.add(bike.group, fleet.group);
  t.after(() => disposeObject(root));
  const bind = () => comic.bindRiders(bike.group, fleet.group);
  bind();
  await new Promise(resolve => setImmediate(resolve));
  bind();
  const frame = mesh(bike.group, 'Frame').material;
  const shirt = mesh(bike.group, 'rider-torso').material;
  const rivals = fleet.group.children.map(group => mesh(group, 'helmet-shell').material);
  for (const material of [frame, shirt, ...rivals]) assert.match(material.customProgramCacheKey(), /-downhill-cel$/);
  const version = shirt.version;
  bind();
  assert.equal(shirt.version, version);
  bike.setAppearance(look);
  bind();
  const next = mesh(bike.group, 'rider-torso').material;
  assert.doesNotMatch(shirt.customProgramCacheKey(), /-downhill-cel/);
  assert.match(next.customProgramCacheKey(), /-downhill-cel$/);
  comic.dispose();
  for (const material of [frame, next, ...rivals]) assert.doesNotMatch(material.customProgramCacheKey(), /-downhill-cel/);
});

test('MTB manga ink follows the bike lean and tire contacts until takeoff', async t => {
  const gltf = await localBike();
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const root = new THREE.Group(), bike = new MountainBike(MTB), wind = new DownhillWind();
  root.add(bike.group, wind);
  t.after(() => disposeObject(root));
  await new Promise(resolve => setImmediate(resolve));
  bike.group.position.set(5, 2, 8);
  const pose = { speed: .8 * MTB.topSpeed / 3.6, driftAngle: .25, longboardPose: idleLongboardPose() };
  const u = wind.material.uniforms;
  const sample = (airborne: boolean) => {
    bike.update(pose.speed, .6, pose.driftAngle, false, true, .05, false, true, airborne);
    wind.update(pose.speed, .6, .05, 1.6, false, true);
    wind.setManga(pose, bike.slidingWheels, bike.windPose, MTB.topSpeed / 3.6);
  };
  sample(false);
  assert.ok(u.drive.value > .6 && u.lean.value > .5);
  assert.equal(u.slide.value, 1);
  assert.ok(u.front.value.z < 7.5 && u.rear.value.z > 8.5);
  assert.ok(Math.abs(u.rear.value.y - 2) < .02);
  sample(true);
  assert.equal(bike.slidingWheels, undefined);
  assert.equal(u.slide.value, 0);
  assert.ok(u.drive.value > .6);
});

const customBikes = MOUNTAIN_BIKES.filter(bike => bike.bike?.geometry);
for (const bike of [MTB, ...customBikes]) test(`MTB wrists and ankles reach grips and pedals through a full rotation on ${bike.name}`, () => {
  const rider = new MountainBikeRider(look);
  const fork = new THREE.Group(), crank = new THREE.Group();
  fork.position.set(0, .892, -.368);
  const { halfBase, wheelRadius } = bikeGeometry(bike);
  crank.position.set(0, wheelRadius < .3 ? .33 : .344, .14);
  const axis = (bike.bike?.geometry ? new THREE.Vector3(0, .892 - wheelRadius, halfBase - .368)
    : new THREE.Vector3(0, .157, .073)).normalize();
  const tip = (mesh: THREE.Mesh, length: number) => new THREE.Vector3(0, length, 0)
    .applyQuaternion(mesh.quaternion).add(mesh.position);
  try {
    const contacts = [undefined, { railSway: 1, railBrace: .4 }, { railSway: -.55, railBrace: -1 }, { railSway: -.28, railBrace: .65 }];
    for (const steer of [-1, 0, 1]) for (const [tuck, standing] of [[0,0], [1,0], [0,1], [.5,.5]])
    for (const balance of contacts) for (let n = 0; n < 36; n++) {
      crank.rotation.x = n * Math.PI / 18;
      fork.quaternion.setFromAxisAngle(axis, -.32 * steer);
      rider.pose(fork, crank, -.51 * steer, tuck, tuck * .08, standing, false, balance);
      if (standing === 1) assert.ok(rider.model.pelvis.position.y > 1.1 && rider.model.pelvis.position.z < .12);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        const { arms, legs, shoes } = rider.model;
        const grip = new THREE.Vector3(side * .338, .102, -.029).applyQuaternion(fork.quaternion).add(fork.position);
        assert.ok(tip(arms[2*i+1], .28).distanceTo(grip) < .04, `wrist in grip: ${steer}, ${tuck}, ${standing}, ${n}, ${side}`);
        const ankle = new THREE.Vector3(0, .069, .035).add(shoes[i].position);
        assert.ok(tip(legs[2*i+1], .39).distanceTo(ankle) < .001, 'ankle in shoe');
        const spindle = new THREE.Vector3(side * .127, 0, -side * .166).applyQuaternion(crank.quaternion).add(crank.position);
        assert.ok(Math.abs(shoes[i].position.y - spindle.y - .065) < .001, 'sole on pedal');
      }
    }
  } finally { disposeObject(rider.model.root); }
});

for (const vehicle of customBikes) test(`${vehicle.name} wheels spin and skid at the correct contact patch`, async t => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', localBike);
  const root = new THREE.Group();
  t.after(() => disposeObject(root));
  const { halfBase, wheelRadius } = bikeGeometry(vehicle);
  const bike = new MountainBike(vehicle);
  root.add(bike.group);
  await new Promise(resolve => setImmediate(resolve));
  if (vehicle.bike?.rigidFork) bike.setTravel([.06, .05]);
  bike.update(20 * wheelRadius, 0, 0, false, false, .05);
  for (const name of ['FrontWheel', 'RearWheel']) {
    const wheel = mesh(root, name);
    assert.ok(Math.abs(wheel.rotation.x + 1) < .0001);
    assert.ok(Math.abs(wheel.position.y - wheelRadius) < .0001);
    wheel.geometry.computeBoundingBox();
    assert.ok(Math.abs(wheel.geometry.boundingBox!.min.y + wheelRadius) < .001);
  }
  bike.update(20 * wheelRadius, 0, 0, false, true, .05);
  assert.ok(Math.abs(mesh(root, 'RearWheel').rotation.x + 1) < .0001);
  const [front, rear] = bike.slidingWheels!;
  assert.ok(Math.abs(front.y) < .0001 && Math.abs(rear.y) < .0001);
  assert.ok(Math.abs(rear.z - front.z - 2 * halfBase) < .0001);
});

for (const id of ['mtb-y33', 'mtb-857', 'mtb-san-andreas']) test(`${id} shock mounts stay connected during steering and suspension travel`, async t => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', localBike);
  const root = new THREE.Group();
  t.after(() => disposeObject(root));
  const bike = new MountainBike(MOUNTAIN_BIKES.find(v => v.id === id)!);
  root.add(bike.group);
  await new Promise(resolve => setImmediate(resolve));
  const crank = mesh(root, 'Crank'), arm = mesh(root, 'Swingarm');
  const crankMount = arm.worldToLocal(crank.getWorldPosition(new THREE.Vector3()));
  const shocks = (id === 'mtb-857' ? ['FrontShock', 'RearShock'] : ['RearShock']).map(name => {
    const shock = mesh(root, name);
    const lower = mesh(root, name === 'FrontShock' ? 'Sliders' : 'Swingarm');
    const upper = mesh(root, name === 'FrontShock' ? 'Fork' : 'Frame');
    const a = lower.worldToLocal(shock.localToWorld(new THREE.Vector3()));
    const b = upper.worldToLocal(shock.localToWorld(new THREE.Vector3(0, 1, 0)));
    return { shock, lower, upper, a, b, length: shock.scale.y };
  });
  for (const travel of [.062, -.074, 0]) {
    bike.setTravel([travel, travel]);
    bike.update(8, .8, 0, false, false, 1 / 60, 'standing');
    for (const { shock, lower, upper, a, b, length } of shocks) {
      assert.ok(shock.localToWorld(new THREE.Vector3()).distanceTo(lower.localToWorld(a.clone())) < .0001);
      assert.ok(shock.localToWorld(new THREE.Vector3(0, 1, 0)).distanceTo(upper.localToWorld(b.clone())) < .0001);
      if (travel) assert.ok((length - shock.scale.y) * travel > 0, shock.name);
    }
    assert.ok(crank.getWorldPosition(new THREE.Vector3()).distanceTo(arm.localToWorld(crankMount.clone())) < .0001);
    if (id === 'mtb-y33') assert.ok(Math.abs(mesh(root, 'RearWheel').position.y - .33 - travel) < .0001);
  }
});

test('MU dolphin frames carry the axle on a curved stay and leave the P8 chainstay area open', async t => {
  for (const id of ['mtb-p8', 'mtb-mu-p9', 'mtb-mu-p10']) {
    const { scene } = await localBike(`/vehicles/${id}.glb`);
    t.after(() => disposeObject(scene));
    scene.updateMatrixWorld(true);
    const rear = mesh(scene, 'Swingarm');
    const probe = (y: number) => new THREE.Raycaster(new THREE.Vector3(.5, y, .36),
      new THREE.Vector3(-1, 0, 0)).intersectObject(rear).length > 0;
    assert.equal(probe(.278), id === 'mtb-p8', id);
    assert.ok([.39, .41, .43, .45, .47, .49, .51].some(probe), id);
  }
});

test('MTB aerial tricks keep the hands attached, move the bike or feet and reset on landing', async t => {
  const gltf = await localBike();
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const root = new THREE.Group();
  t.after(() => disposeObject(root));
  const bike = new MountainBike(MTB);
  root.add(bike.group);
  await new Promise(resolve => setImmediate(resolve));
  const { arms, legs, shoes } = bike.riderModel!;
  const fork = mesh(root, 'Fork');
  const tip = (limb: THREE.Mesh, length: number) => new THREE.Vector3(0, length, 0)
    .applyQuaternion(limb.quaternion).add(limb.position);
  for (const bikeTrick of ['whip', 'tabletop', 'noFooter', 'frontFlip', 'backFlip', 'spinLeft', 'spinRight'] as const) {
    let swept = 0;
    const forward = new THREE.Vector3(0, 0, -1);
    for (let i = 0; i <= 12; i++) {
      bike.update(14, 0, 0, false, false, 1 / 60, false, false, true, false, 1, { bikeTrick, trickAmount: i / 12 });
      if (bikeTrick === 'spinLeft' || bikeTrick === 'spinRight') {
        const sign = bikeTrick === 'spinLeft' ? 1 : -1;
        const next = new THREE.Vector3(0, 0, -1).applyQuaternion(gltf.scene.quaternion);
        const step = Math.atan2(forward.z * next.x - forward.x * next.z, forward.dot(next));
        assert.ok(step * sign >= 0, 'yaw must keep turning the chosen way');
        swept += step;
        forward.copy(next);
        assert.ok(Math.abs(next.y) < .001, 'a spin should not pitch the bike');
        if (i === 3) assert.ok(next.x * sign < -.8);
        if (i === 6) assert.ok(next.z > .99);
        if (i === 12) assert.ok(Math.abs(swept - sign * 2 * Math.PI) < .001);
      }
      if (bikeTrick === 'frontFlip' || bikeTrick === 'backFlip') {
        const sign = bikeTrick === 'frontFlip' ? -1 : 1;
        if (i === 3) assert.ok(gltf.scene.rotation.x * sign > .9);
        if (i === 6) {
          assert.ok(Math.abs(gltf.scene.rotation.x - sign * Math.PI) < .001);
          assert.ok(gltf.scene.position.y > 1.9, 'rotates about the rider, not the tyre patch');
        }
        if (i === 9) assert.ok(gltf.scene.rotation.x * sign > 5);
        if (i === 12) assert.equal(gltf.scene.quaternion.w, 1);
      }
      for (let j = 0; j < 2; j++) {
        const grip = new THREE.Vector3((j ? 1 : -1) * .338, .12, -.006).applyQuaternion(fork.quaternion).add(fork.position);
        const ankle = new THREE.Vector3(0, .069, .035).applyQuaternion(shoes[j].quaternion).add(shoes[j].position);
        assert.ok(tip(arms[2*j+1], .28).distanceTo(grip) < .01, bikeTrick + ' grip ' + i);
        assert.ok(tip(legs[2*j+1], .39).distanceTo(ankle) < .001, bikeTrick + ' ankle ' + i);
      }
    }
    if (bikeTrick === 'whip') assert.ok(gltf.scene.rotation.y > .9);
    if (bikeTrick === 'tabletop') assert.ok(gltf.scene.rotation.z > 1);
    if (bikeTrick === 'noFooter') assert.ok(shoes[1].position.x - shoes[0].position.x > 1.3);
    bike.update(14, 0, 0, false, false, 1 / 60);
    assert.equal(gltf.scene.position.length(), 0);
    assert.equal(gltf.scene.quaternion.w, 1);
    assert.equal(shoes[1].position.x, .127);
  }
});

test('standing lifts the rider and the sprint jets follow the rear hub under compression', async t => {
  const gltf = await localBike();
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const root = new THREE.Group();
  t.after(() => disposeObject(root));
  const bike = new MountainBike(MTB);
  root.add(bike.group);
  await new Promise(resolve => setImmediate(resolve));
  bike.update(8, 0, 0, false, false, 0);
  const rider = bike.riderModel!;
  const seated = rider.pelvis.position.clone();
  for (let i = 0; i < 24; i++) bike.update(8, 0, 0, false, false, 1 / 60, 'standing');
  assert.ok(rider.pelvis.position.y > seated.y && rider.pelvis.position.z < seated.z);
  const exhaust = bike.tailExhaust()!;
  assert.equal(exhaust.group.visible, false);
  bike.setTravel([0, .06]);
  for (let i = 0; i < 24; i++) bike.update(14, 0, 0, false, false, 1 / 60, false, true);
  assert.ok(rider.pelvis.position.y < seated.y);
  exhaust.update(true, 14, .05);
  assert.ok(exhaust.group.visible);
  assert.equal(exhaust.group.children.length, 2);
  assert.ok(exhaust.group.parent!.position.distanceTo(mesh(root, 'RearWheel').position) < .001);
  bike.reset();
  assert.equal(exhaust.group.visible, false);
});

test('MTB rivals share rigid gear but keep individual outfits, pants and ribbons', async t => {
  const load = t.mock.method(GLTFLoader.prototype, 'loadAsync', localBike);
  const pack = new Opponents(new Track(MTB_STAGE), 'bicycle', undefined, 'mtb-beam');
  const fleet = new RivalCars('bicycle', false, false, pack.cars);
  t.after(() => disposeObject(fleet.group));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(load.mock.calls.map(call => call.arguments[0]), pack.cars.map(car => `/vehicles/${car.vehicle.id}.glb`));
  assert.equal(new Set(fleet.outfits).size, 5);
  assert.ok(fleet.outfits.every(id => id !== settings.riderOutfit));
  assert.equal(new Set(fleet.helmets.map(h => h?.style)).size, 5);
  assert.ok(fleet.helmets.every(h => h && h.style !== settings.helmets.longboard.style));
  const meshes = (name: string) => fleet.group.children.map(bike => mesh(bike, name).geometry);
  assert.equal(new Set(meshes('smoked-wraparound-visor')).size, 1);
  assert.equal(new Set(meshes('left-thigh')).size, 5);
  assert.equal(new Set(meshes('helmet-ribbons')).size, 5);
  for (const [i, bike] of fleet.group.children.entries()) {
    assert.equal(!!bike.getObjectByName('left-knee'), fleet.pants[i]?.length === 'short');
  }
});

test('all five rival models stand on the pedals, tuck under boost and cut their jets on takeoff', async t => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', localBike);
  const fleet = new RivalCars('bicycle');
  t.after(() => disposeObject(fleet.group));
  await new Promise(resolve => setImmediate(resolve));
  const track = new Track(MTB_STAGE);
  const opponents = new Opponents(track, 'bicycle');
  const observer = {
    track, opponents, isMTB: true, phase: 'racing', elapsed: 1, position: track.position(0, 0), distance: 0,
  } as Race;
  const sample = () => fleet.update(observer, capturePose(observer).rivals, .1, true);
  for (const rider of opponents.cars) Object.assign(rider, { bikeAction: 'standing', speed: 8 });
  sample();
  sample();
  for (const bike of fleet.group.children) {
    assert.ok(mesh(bike, 'rider-pelvis').position.y > 1.1);
    assert.equal(bike.getObjectByName('nitro-exhaust-flames'), undefined);
  }
  for (const rider of opponents.cars) Object.assign(rider, { bikeAction: 'tuck', boosting: true, speed: 18 });
  sample();
  sample();
  const jets = fleet.group.children.map(bike => bike.getObjectByName('nitro-exhaust-flames')!);
  assert.ok(jets.every(jet => jet.visible));
  assert.ok(fleet.group.children.every(bike => mesh(bike, 'rider-pelvis').position.y < 1.09));
  for (const rider of opponents.cars) Object.assign(rider, { bikeAction: 'coast', boosting: false, airborne: true });
  sample();
  assert.ok(jets.every(jet => !jet.visible));
});
