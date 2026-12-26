import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getStage } from '../src/content/stages.ts';
import { getVehicle, roadSpec, roadRearAxle } from '../src/content/vehicles.ts';
import { capturePose } from '../src/presentation.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { BodyDamage } from '../src/simulation/body-damage.ts';
import { Suspension } from '../src/simulation/suspension.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { applyWheelDamage, restoreWheels } from '../src/render/wheel-damage.ts';
import { ImpactDebris } from '../src/render/impact-debris.ts';
import { disposeObject } from '../src/render/dispose.ts';

const car = getVehicle('m4'), spec = roadSpec(car)!;
const track = new Track({ ...getStage('pine'), closed:false, venue:undefined, jumps:[], points:[
  {x:0,y:0,z:0}, {x:0,y:0,z:-500}, {x:0,y:0,z:-1000},
] });
function strike(damage: BodyDamage, i: number, severity: number, time = 1) {
  const sign = i%2 ? 1 : -1;
  damage.hit('player',car,time,severity*Math.sqrt(car.durability),sign*spec.halfTrack,spec.radius,
    i < 2 ? -spec.halfBase : spec.halfBase,sign,0);
}

test('tyre, rim, suspension and hub damage progress independently at the selected corner', () => {
  for (let i=0; i<4; i++) {
    const damage = new BodyDamage();
    strike(damage,i,15);
    assert.equal(damage.wheels('player'),undefined);
    for (const level of [21,26,35,46]) {
      strike(damage,i,level,level);
      const state = damage.wheels('player')!;
      assert.equal(state.wheels.filter(Boolean).length,1);
      const fault = state.wheels[i]!;
      assert.equal(fault.bent,level >= 24);
      assert.equal(fault.collapsed,level >= 30);
      assert.equal(fault.lost,level >= 41);
      assert.equal(Math.sign(state.pull),i%2 ? 1 : -1);
      strike(damage,i,level,level+.01);
      strike(damage,i,19,level+1);
      assert.equal(damage.wheels('player'),state);
    }
    assert.ok(!damage.wheels('rival'));
    const next = new BodyDamage();
    next.carryPlayer(damage);
    assert.equal(next.wheels('player'),damage.wheels('player'));
    next.clear();
    assert.ok(!next.wheels('player'));
  }
});

test('doors, roof, square bumper blows and glancing paint scrapes spare the wheels', () => {
  const damage = new BodyDamage();
  for (const [x,z] of [[1,0],[-1,0],[0,-1],[0,1]]) damage.wall('player',car,1,60,x,z);
  damage.hit('player',car,1,60,-1,1.4,-spec.halfBase,-1,0);
  damage.hit('player',car,1,2,1,.4,spec.halfBase,1,0,45);
  assert.equal(damage.wheels('player'),undefined);
  damage.wall('player',car,2,44,-.6,-.8);
  damage.wall('player',car,3,65,.6,.8);
  const result = damage.wheels('player')!.wheels;
  assert.ok(result[0]?.collapsed && !result[0].lost);
  assert.ok(!result[1] && !result[2] && result[3]?.lost);
});

test('staggered rear wheels and the extra axle use their own dimensions', () => {
  const damage = new BodyDamage();
  const porsche = getVehicle('gt3rs'), rear = roadRearAxle(porsche)!;
  damage.hit('gt',porsche,0,30,rear.halfTrack,rear.radius,roadSpec(porsche)!.halfBase,1,0);
  assert.equal(damage.wheels('gt')?.wheels[3]?.radius,rear.radius);
  const truck = getVehicle('behemoth'), rig = truck.suspension!;
  damage.hit('truck',truck,0,70,-rig.halfTrack,rig.radius,rig.middleAxleZ!,-1,0);
  const damaged = damage.wheels('truck')!.wheels[4]!;
  assert.ok(damaged.collapsed && !damaged.lost);
  damage.hit('truck',truck,1,78,-rig.halfTrack,rig.radius,rig.middleAxleZ!,-1,0);
  const state = damage.wheels('truck')!;
  assert.equal(state.wheels.length,6);
  assert.ok(state.wheels[4]?.lost && state.wheels.filter(Boolean).length === 1);
  const chassis = new Suspension(rig,{surfaceHeight: () => 0});
  const pos = {x:0,y:0,z:0};
  chassis.reset(pos,0);
  for (let i=0; i<160; i++) chassis.update(1/120,pos,0,0,0,0,0,0,state);
  assert.ok(chassis.travel[4] < chassis.travel[5] && chassis.traction(false,false,0) < 1);
  assert.ok(Number.isFinite(chassis.height + chassis.roll));
});

function run(slot: number, steering = 0, speed = 20) {
  const race = new Race(track,car);
  race.phase = 'racing';
  for (const rival of race.opponents.cars) rival.finishTime = 0;
  race.placeOnTrack(100,0,0);
  race.speed = speed;
  if (slot >= 0) strike(race.damage,slot,36);
  for (let i=0;i<24;i++) race.update(1/120,{...idleControls(),steering,throttle:speed>0});
  return race;
}

test('handling pulls toward the damaged wheel in motion, reverses backing up and never turns at rest', () => {
  const left = run(0), right = run(1), fresh = run(-1);
  assert.ok(left.position.x < fresh.position.x && fresh.position.x < right.position.x);
  assert.ok(left.heading > 0 && right.heading < 0 && right.speed < fresh.speed);
  assert.ok(left.ride!.roll > right.ride!.roll);
  assert.ok(run(0,0,-6).heading < 0);
  assert.equal(run(0,0,0).heading,0);
  assert.ok(Math.abs(run(0,1).heading) < Math.abs(run(-1,1).heading));
  assert.ok(left.damage.wheels('player')!.grip > run(2).damage.wheels('player')!.grip);
  left.recover();
  assert.ok(left.damage.wheels('player')?.wheels[0]?.collapsed);
  left.start();
  assert.equal(left.damage.wheels('player'),undefined);
});

test('opposite faults cancel pull while reducing grip, drive and braking', () => {
  const damage = new BodyDamage();
  strike(damage,0,42);
  const one = damage.wheels('player')!;
  strike(damage,1,42);
  const two = damage.wheels('player')!;
  assert.equal(two.pull,0);
  assert.ok(two.drive < one.drive && two.brake < one.brake && two.grip < one.grip);
});

test('a spinning GLB wheel crushes locally, detaches once in track space and restores its shared buffers', async () => {
  const data = readFileSync(new URL('../public/sports/m4.glb',import.meta.url));
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer,'');
  const damage = new BodyDamage(), debris = new ImpactDebris();
  const root = new THREE.Group(), hub = new THREE.Group(), wheel = new THREE.Group();
  const rim = scene.getObjectByName('m4_hub0')!;
  root.position.set(4,0,-80);
  root.rotation.y = .65;
  hub.position.copy(rim.position);
  rim.position.set(0,0,0);
  hub.add(wheel); wheel.add(rim); root.add(hub);
  const surface = (name: string) => rim.children.find(n => n instanceof THREE.Mesh && n.material.name === name) as THREE.Mesh;
  const tyre = surface('Sidewall'), metal = surface('Carbon rim');
  const rubber = tyre.geometry, casting = metal.geometry;
  const before = rubber.attributes.position.array.slice();
  const frame = (time:number) => {
    debris.beginFrame(track,time,false);
    applyWheelDamage(root,car,[wheel],damage.wheels('player'),debris,14);
    debris.draw(0);
  };
  strike(damage,0,21);
  frame(1);
  assert.notDeepEqual(tyre.geometry.attributes.position.array,before);
  assert.deepEqual(rubber.attributes.position.array,before);
  const flat = tyre.geometry;
  const chips = debris.group.getObjectByName('impact-shards') as THREE.InstancedMesh;
  const count = chips.count, first = new THREE.Matrix4();
  chips.getMatrixAt(0,first);
  const origin = root.worldToLocal(new THREE.Vector3().setFromMatrixPosition(first));
  assert.ok(count > 0 && origin.x < hub.position.x && Math.abs(origin.z-hub.position.z) < .001);
  wheel.rotation.x = 1.6;
  frame(1.1);
  assert.equal(tyre.geometry,flat);
  strike(damage,0,33,2);
  frame(2);
  assert.ok(Math.abs(hub.rotation.z) > .2);
  assert.notDeepEqual(metal.geometry.attributes.position.array,casting.attributes.position.array);
  const center = wheel.getWorldPosition(new THREE.Vector3());
  strike(damage,0,50,3);
  frame(3);
  assert.ok(!wheel.visible && hub.getObjectByName('broken-hub'));
  const thrown = debris.group.getObjectByName('detached-wheel')!;
  assert.ok(thrown.position.distanceTo(center) < .1);
  root.position.x += 10;
  frame(3.1);
  assert.equal(chips.count,count);
  assert.equal(debris.group.getObjectsByProperty('name','detached-wheel').length,1);
  assert.ok(thrown.position.distanceTo(center) < .1);
  debris.draw(.1);
  assert.ok(thrown.position.distanceTo(center) > .5);
  restoreWheels(root);
  assert.ok(wheel.visible && !hub.getObjectByName('broken-hub'));
  assert.equal(hub.rotation.z,0);
  assert.equal(tyre.geometry,rubber);
  assert.equal(metal.geometry,casting);
  debris.reset();
  frame(6);
  assert.ok(!wheel.visible && !debris.group.visible);
  restoreWheels(root);
  debris.dispose();
  disposeObject(root);
  disposeObject(scene);
});

test('tyre drag and steering pull wait for ground contact', () => {
  const race = new Race(track,car);
  race.phase = 'racing';
  for (const rival of race.opponents.cars) rival.finishTime = 0;
  race.placeOnTrack(100,0,0);
  race.speed = 25;
  race.vertical.launch(5);
  strike(race.damage,1,46);
  race.update(1/60,idleControls());
  assert.equal(race.heading,0);
  assert.ok(race.speed > 24.98);
});

test('AI damage slows and deflects only the struck rival, even with instanced wheels', () => {
  const van = getVehicle('relay');
  const race = new Race(track,car);
  race.phase = 'racing';
  const rival = race.opponents.cars[0];
  for (const other of race.opponents.cars.slice(1)) other.finishTime = 0;
  Object.assign(rival,{vehicle:van,distance:55,lane:0,targetLane:0,heading:0,speed:20,planIn:100,active:true});
  Object.assign(rival.position,track.position(55,0));
  const fleet = new RivalCars('car',false,false,[rival]);
  const draw = () => fleet.update(race,capturePose(race).rivals,1/60);
  draw();
  const pair = fleet.group.children[0].children.filter(m => m instanceof THREE.InstancedMesh);
  assert.equal(pair.length,2);
  const original = pair[0].geometry;
  race.damage.hit(rival.id,van,0,47,van.scale[0],.4,-1.3*van.scale[2],1,0);
  for (let i=0;i<10;i++) race.opponents.update(1/60,race,i/60);
  assert.ok(rival.speed < 20 && rival.lane > 0);
  assert.equal(race.damage.wheels('player'),undefined);
  draw();
  const matrix = new THREE.Matrix4();
  for (const mesh of pair) {
    mesh.getMatrixAt(1,matrix);
    assert.equal(matrix.determinant(),0);
    mesh.getMatrixAt(0,matrix);
    assert.ok(matrix.determinant() > .99);
  }
  assert.equal(pair[0].children.length,1);
  assert.equal(pair[0].geometry,original);
  race.damage.clear();
  draw();
  assert.equal(pair[0].children.length,0);
  pair[0].getMatrixAt(1,matrix);
  assert.ok(matrix.determinant() > .99);
  disposeObject(fleet.group);
});
