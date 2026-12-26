import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getStage } from '../src/content/stages.ts';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { BLOCK_INSET, CITIES } from '../src/content/city-maps.ts';
import { getVehicle, roadSpec, vehicleClearance } from '../src/content/vehicles.ts';
import { BodyDamage, impactLoss } from '../src/simulation/body-damage.ts';
import { mountainRock } from '../src/simulation/mountain.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { updateScrapes, vehicleScrapes } from '../src/simulation/scrapes.ts';
import { Track } from '../src/simulation/track.ts';
import { railFootprint } from '../src/simulation/track-collision.ts';
import { resolveVehicleCollisions, vehicleBody } from '../src/simulation/vehicle-collision.ts';
import { applyBodyDamage, restoreBody } from '../src/render/body-damage.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';
import { finishDoors } from '../src/render/door-finish.ts';
import { ImpactDebris } from '../src/render/impact-debris.ts';
import { disposeObject } from '../src/render/dispose.ts';

const car = getVehicle('m4'), spec = roadSpec(car)!;
const straight = new Track({ ...getStage('pine'), closed: false, venue: undefined, jumps: [], points: [
  { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -500 }, { x: 0, y: 0, z: -1000 },
] });

function movement(id: string, x: number, z: number, vx: number, vz: number, heading = 0, vehicleScale = 1) {
  return { id, vehicle: car, heading, vehicleScale, before: { x, y: 0, z }, after: { x: x + vx*.1, y: 0, z: z + vz*.1 } };
}

test('offset rear impact crushes opposite corners even without sliding sparks, including scaled races', () => {
  for (const s of [1, 1.5, 2]) {
    const race = new Race(straight, car);
    resolveVehicleCollisions([movement('player', 0, 6*s, 0, -40, 0, s), movement('lead', s, 0, 0, 0, 0, s)],
      .1, undefined, undefined, vehicleScrapes(race, 0));
    assert.equal(race.scrapes.size, 0);
    const [front] = race.damage.get('player')!, [back] = race.damage.get('lead')!;
    assert.ok(front.x > .35 && back.x < -.35);
    assert.equal(front.nz, -1);
    assert.equal(back.nz, 1);
    assert.ok(Math.abs(front.z + spec.nose) < 1e-6 && Math.abs(back.z - spec.tail) < 1e-6);
    assert.ok(Math.abs(front.y - spec.height*.45) < 1e-6);
    race.reset();
    assert.equal(race.damage.get('player'), undefined);
    assert.equal(race.damage.get('lead'), undefined);
  }
});

test('a perpendicular hit maps to the moving nose and the struck door, excluding resting overlap', () => {
  const race = new Race(straight, car);
  const contact = vehicleScrapes(race, 0);
  resolveVehicleCollisions([movement('a', 0, 0, 0, 0), movement('b', .2, 0, 0, 0)], .1, undefined, undefined, contact);
  assert.equal(race.damage.get('a'), undefined);
  resolveVehicleCollisions([movement('a', -5, -.6, 30, 0, -Math.PI/2), movement('b', 0, 0, 0, 0)],
    .1, undefined, undefined, contact);
  const [nose] = race.damage.get('a')!, [door] = race.damage.get('b')!;
  assert.ok(nose.nz < -.99 && Math.abs(nose.x) < .001);
  assert.ok(door.nx < -.99 && door.z < -.5 && door.z > -.7);
});

test('rail impact follows the yawed front corner on either side and survives rescue', () => {
  for (const side of [-1, 1]) {
    const race = new Race(straight, car);
    race.phase = 'racing';
    const yaw = -side * .45;
    const edge = straight.boundaryEdge - railFootprint(car, yaw, side).extent;
    race.placeOnTrack(100, side * (edge - .02), yaw);
    race.speed = 30;
    race.update(1/60, idleControls());
    const [dent] = race.damage.get('player')!;
    assert.equal(dent.z, -spec.nose);
    assert.equal(dent.x, side * spec.bodyWidth/2);
    assert.ok(dent.nx*side > 0 && dent.nz < 0);
    race.recover();
    assert.equal(race.damage.get('player')![0], dent);
    race.start();
    assert.equal(race.damage.get('player'), undefined);
  }
});

test('disabling vehicle damage repairs the whole field and cancels pending fires without restarting', () => {
  const race = new Race(straight, car);
  race.phase = 'paused';
  race.elapsed = 12;
  race.integrity = 40;
  const strike = (id: string) => {
    race.damage.wall(id, car, race.elapsed, 80, 0, -1);
    race.damage.hit(id, car, race.elapsed, 80, spec.halfTrack, spec.radius, -spec.halfBase, 1, 0);
  };
  for (const id of ['player', 'rival']) {
    strike(id);
    assert.ok(race.damage.engine(id)?.critical && race.damage.wheels(id));
  }
  race.setVehicleDamage(false);
  assert.equal(race.integrity, 100);
  assert.equal(race.elapsed, 12);
  assert.equal(race.phase, 'paused');
  for (const id of ['player', 'rival']) {
    strike(id);
    assert.equal(race.damage.get(id), undefined);
    assert.equal(race.damage.wheels(id), undefined);
    assert.equal(race.damage.engine(id), undefined);
  }
  race.setVehicleDamage(true);
  race.damage.advance(25, race);
  assert.equal(race.damage.get('player'), undefined);
  strike('player');
  assert.ok(race.damage.engine('player')?.critical);
});

test('vehicle damage stays off across resets, rail strikes and free roam changes', () => {
  const race = new Race(straight, car);
  race.applyDrivingSettings({ difficulty: 'medium', autoThrottle: false, vehicleDamage: false });
  race.reset();
  race.phase = 'racing';
  const yaw = -.45;
  race.placeOnTrack(100, straight.boundaryEdge - railFootprint(car, yaw, 1).extent - .02, yaw);
  race.speed = 30;
  race.update(1/60, idleControls());
  assert.ok(race.railImpact > 0 && race.speed < 30);
  assert.equal(race.integrity, 100);
  assert.equal(race.damage.get('player'), undefined);

  const city = new Race(new Track(getStage('hikari')), car);
  city.setVehicleDamage(false);
  const next = new Race(new Track(getStage('gotham')), car);
  next.continueFreeRoam(city);
  next.damage.wall('player', car, 1, 80, 0, -1);
  assert.equal(next.damage.get('player'), undefined);
});

test('disabling vehicle damage keeps shoulder drag without wear on cars and motorcycles', () => {
  for (const vehicle of [car, getVehicle('apex')]) {
    const drive = (enabled: boolean) => {
      const race = new Race(straight, vehicle);
      race.setVehicleDamage(enabled);
      race.phase = 'racing';
      race.placeOnTrack(100, straight.roadWidth / 2 + .5);
      race.speed = 30;
      race.update(1/60, idleControls());
      return race;
    };
    const normal = drive(true), protectedRace = drive(false);
    assert.ok(normal.integrity < 100);
    assert.equal(protectedRace.integrity, 100);
    assert.equal(protectedRace.speed, normal.speed);
  }
});

test('boulder contact records the lateral offset on the truck bumper', () => {
  const truck = getVehicle('scorpion'), rig = truck.suspension!;
  const race = new Race(new Track(MOUNTAIN), truck);
  const rock = mountainRock(14,0)!;
  race.suspension!.rocks.collide({x:rock.x-.4, z:rock.z+rig.nose+rock.radius-.06}, rig, 0, 0, 12, 0);
  const [dent] = race.damage.get('player')!;
  assert.ok(Math.abs(dent.x-.4) < 1e-6 && Math.abs(dent.z+rig.nose) < 1e-6);
  assert.equal(dent.nz, -1);
});

test('reversing into a city block damages the tail, following the same car but not a replacement', () => {
  const track = new Track(getStage('hikari'));
  const race = new Race(track, car);
  race.phase = 'racing';
  const { columns, rows } = CITIES.hikari;
  race.position.x = (columns[0] + columns[1]) / 2;
  race.position.z = rows[0] + BLOCK_INSET - vehicleClearance(car) - .01;
  race.speed = -8;
  race.heading = race.travelHeading = 0;
  race.update(1/60, idleControls());
  const [dent] = race.damage.get('player')!;
  assert.equal(dent.z, spec.tail);
  assert.equal(dent.x, 0);
  const same = new Race(new Track(getStage('gotham')), car);
  same.continueFreeRoam(race);
  assert.equal(same.damage.get('player')![0], dent);
  const replacement = new Race(track, getVehicle('p911'));
  replacement.continueFreeRoam(race);
  assert.equal(replacement.damage.get('player'), undefined);
});

test('extra car durability softens dents and delays hardware and engine failure for both drivers', () => {
  const damage = new BodyDamage();
  const base = Math.sqrt(car.durability);
  for (const id of ['player','rival']) {
    damage.wall(id,car,0,12,0,-1);
    assert.ok(damage.get(id)![0].strength < .12+(12-2.5)/(22*base));
    damage.wall(id,car,1,24*base,0,-1);
    assert.equal(damage.get(id)![0].fracture,undefined);
    assert.equal(damage.engine(id),undefined);
    damage.wall(id,car,2,27*base,0,-1);
    assert.ok(damage.get(id)![0].fracture);
    assert.equal(damage.engine(id),undefined);
    damage.wall(id,car,3,30*base,0,-1);
    assert.equal(damage.engine(id)?.sites[0].level,1);
  }
  const oldLoss = (20-2.5)*.7/car.durability;
  assert.ok(Math.abs(impactLoss(car,20)/oldLoss-1/1.21)<1e-8);
  const bike = getVehicle('apex');
  assert.equal(impactLoss(bike,20),(20-2.5)*.7/bike.durability);
});

test('repeated contacts are debounced, separate blows accumulate and saturate', () => {
  const damage = new BodyDamage();
  const hit = (time: number, speed: number) => damage.wall('player', car, time, speed, 1, 0);
  hit(0, 2);
  assert.equal(damage.get('player'), undefined);
  hit(1, 8);
  const first = damage.get('player')!;
  hit(1.01, 8);
  assert.equal(damage.get('player'), first);
  hit(2, 8);
  assert.ok(damage.get('player')![0].strength > first[0].strength);
  hit(3, 100);
  assert.equal(damage.get('player')!.length, 1);
  assert.equal(damage.get('player')![0].strength, 1);
});

test('a late GLB deforms locally without changing a shared shell, wheels or untouched normals', async () => {
  const bytes = readFileSync(new URL('../public/sports/m4.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const root = new THREE.Group();
  root.scale.setScalar(2);
  root.rotation.y = 1.2;
  const damage = new BodyDamage();
  damage.wall('player', car, 0, 30, .6, -.8);
  applyBodyDamage(root, car, damage.get('player'));
  root.add(scene);
  const other = scene.clone();
  const paint = (model: THREE.Object3D) => model.getObjectByName('m4_body')!.children.find(
    m => m instanceof THREE.Mesh && m.material.name === 'Paint_m4') as THREE.Mesh;
  const wheel = scene.getObjectByName('m4_hub0')!.children[0] as THREE.Mesh;
  const original = paint(scene).geometry, rim = wheel.geometry;
  applyBodyDamage(root, car, damage.get('player'));
  const deformed = paint(scene).geometry;
  assert.notEqual(deformed, original);
  assert.equal(paint(other).geometry, original);
  assert.equal(wheel.geometry, rim);
  const { position, normal } = deformed.attributes;
  let moved = 0, deepest = 0;
  for (let i = 0; i < position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(original.attributes.position, i);
    const q = new THREE.Vector3().fromBufferAttribute(position, i);
    if (p.x < -.2 || p.z > 0) {
      assert.ok(p.equals(q));
      assert.equal(normal.getX(i), original.attributes.normal.getX(i));
    }
    if (q.z > p.z + .01) {
      assert.ok(q.x < p.x);
      assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(normal,i).length() - 1) < .001);
      moved++;
      deepest = Math.max(deepest, q.z - p.z);
    }
  }
  assert.ok(moved > 20 && deepest > .08, 'visible corner crush');
  const version = position.version;
  applyBodyDamage(root, car, damage.get('player'));
  assert.equal(position.version, version);
  const front = position.array.slice();
  damage.wall('player', car, 1, 30, 0, 1);
  applyBodyDamage(root, car, damage.get('player'));
  for (let i = 0; i < position.count; i++) {
    if (front[3*i+2] < 0) assert.equal(position.getZ(i), front[3*i+2]);
  }
  assert.notDeepEqual(position.array, front);
  damage.clear();
  damage.wall('player', car, 0, 30, 0, 1);
  applyBodyDamage(root, car, damage.get('player'));
  const restored = paint(scene).geometry.attributes.position;
  for (let i = 0; i < restored.count; i++) {
    if (front[3*i+2] < 0) assert.equal(restored.getZ(i), original.attributes.position.getZ(i));
  }
  applyBodyDamage(root, car);
  assert.equal(paint(scene).geometry, original);
  disposeObject(root);
});

test('procedural scales and packed normals survive a side hit and restore', () => {
  const van = getVehicle('relay'), damage = new BodyDamage();
  damage.wall('player', van, 0, 20, 1, 0);
  const root = new THREE.Group(), body = new THREE.Group();
  const shape = new THREE.BufferGeometry();
  const z = .25, y = vehicleBody(van).height*.43 / van.scale[1];
  shape.setAttribute('position', new THREE.Float32BufferAttribute([1.12,y,z, -1.12,y,z], 3));
  shape.setAttribute('normal', new THREE.Int16BufferAttribute([32767,0,0, -32767,0,0], 3, true));
  const mesh = new THREE.Mesh(shape);
  mesh.name = 'vehicle-paint';
  body.add(mesh); root.add(body);
  applyBodyDamage(root, van, damage.get('player'));
  assert.ok(mesh.geometry.attributes.position.getX(0) < 1.04);
  assert.equal(mesh.geometry.attributes.position.getX(1), shape.attributes.position.getX(1));
  assert.ok(Math.abs(mesh.geometry.attributes.normal.getZ(0)) > .01);
  restoreBody(root);
  assert.equal(mesh.geometry, shape);
  disposeObject(root);
});

test('a sliding door seam scuffs both cars without a crush, and sustained contact is deduplicated', () => {
  const race = new Race(straight, car);
  const gap = vehicleBody(car).halfWidth * 2 + .0001;
  const moves = [movement('a', -gap, 0, 0, -35), movement('b', 0, 0, 0, -10)];
  resolveVehicleCollisions(moves, .1, undefined, undefined, vehicleScrapes(race, 0));
  const right = race.damage.get('a')!, left = race.damage.get('b')!;
  assert.ok(right[0].x > 0 && left[0].x < 0);
  assert.ok(right[0].scuff && left[0].scuff);
  assert.equal(right[0].strength, 0);
  assert.equal(left[0].strength, 0);
  resolveVehicleCollisions(moves, .1, undefined, undefined, vehicleScrapes(race, 1));
  assert.equal(race.damage.get('a'), right);
  assert.equal(race.damage.get('b'), left);
});

test('sliding flush against a rail scuffs only that side and can progress to a dent', () => {
  const race = new Race(straight, car);
  race.placeOnTrack(100, straight.boundaryEdge - spec.bodyWidth/2);
  race.speed = 22;
  updateScrapes(race);
  const [swipe] = race.damage.get('player')!;
  assert.equal(swipe.x, spec.bodyWidth/2);
  assert.ok(swipe.scuff && !swipe.strength);
  race.damage.wall('player', car, 1, 25, 1, 0);
  assert.equal(race.damage.get('player')!.length, 1);
  const [strike] = race.damage.get('player')!;
  assert.ok(strike.strength > 0 && strike.scuff === swipe.scuff);
});

function markBounds(root: THREE.Object3D) {
  const overlay = root.getObjectByName('impact-marks') as THREE.Mesh;
  const { position, mark } = overlay.geometry.attributes;
  const bounds = [new THREE.Box3(), new THREE.Box3(), new THREE.Box3()];
  for (let i = 0; i < mark.count; i++) {
    if (Math.hypot(mark.getX(i), mark.getY(i)) > 1 || Math.abs(mark.getZ(i)) > 1) continue;
    bounds[mark.getW(i)].expandByPoint(new THREE.Vector3().fromBufferAttribute(position,i));
  }
  return { overlay, paint: bounds[0], glass: bounds[1], lamp: bounds[2] };
}

test('paint, cracked glass and fractured lights stay on the struck panels of a shared GLB', async () => {
  const bytes = readFileSync(new URL('../public/sports/m4.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const unhurt = scene.clone();
  const damage = new BodyDamage();
  const hit = (speed: number, nx: number, nz: number, slide = 0) => {
    damage.clear();
    damage.wall('player', car, 1, speed, nx, nz, slide);
    applyBodyDamage(scene, car, damage.get('player'));
    return markBounds(scene);
  };
  const side = hit(0, -1, 0, 36);
  assert.ok(!side.paint.isEmpty() && side.paint.max.x < 0 && side.glass.isEmpty() && side.lamp.isEmpty());
  const panel = (root: THREE.Object3D) => root.getObjectByName('m4_body')!.children.find(
    m => m instanceof THREE.Mesh && m.material.name === 'Paint_m4') as THREE.Mesh;
  assert.equal(panel(scene).geometry, panel(unhurt).geometry, 'light sliding must not deform the mesh');
  const door = hit(32, -1, 0);
  assert.ok(!door.glass.isEmpty() && door.glass.max.x < 0 && door.lamp.isEmpty());
  const medium = hit(15, .6, -.8);
  assert.ok(medium.glass.isEmpty() && !medium.lamp.isEmpty(), 'the lens is closer than the windscreen');
  // Just below the breakaway threshold, both cracked lenses stay mounted.
  const nose = hit(23, .6, -.8);
  assert.ok(!nose.paint.isEmpty() && nose.paint.max.z < 0);
  assert.ok(!nose.lamp.isEmpty() && nose.lamp.min.x > 0 && nose.lamp.max.z < 0);
  assert.ok(!nose.glass.isEmpty() && nose.glass.max.z < 0);
  const tail = hit(23, -.6, .8);
  assert.ok(!tail.lamp.isEmpty() && tail.lamp.max.x < 0 && tail.lamp.min.z > 0);
  assert.ok(!tail.glass.isEmpty() && tail.glass.min.z > 0);
  assert.equal(unhurt.getObjectByName('impact-marks'), undefined);
  const batch = tail.overlay.geometry;
  applyBodyDamage(scene, car, damage.get('player'));
  assert.equal(tail.overlay.geometry, batch);
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} };
  tail.overlay.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /vMark = mark/);
  assert.match(shader.fragmentShader, /texture2D\(damageMask/);
  const mask = shader.uniforms.damageMask.value;
  const channels = [0,0,0,0];
  mask.image.data.forEach((v: number, i: number) => { if (v > 50) channels[i%4]++; });
  assert.ok(channels.every(n => n > 100 && n < mask.image.width*mask.image.height/2));
  let released = false;
  batch.addEventListener('dispose', () => { released = true; });
  restoreBody(scene);
  assert.ok(released && !scene.getObjectByName('impact-marks'));
  disposeObject(scene);
});

test('only a severe single blow tears off hardware, even on a previously saturated dent', () => {
  const damage = new BodyDamage();
  for (let t = 0; t < 8; t++) damage.wall('player', car, t, 12, 1, 0);
  const [old] = damage.get('player')!;
  assert.equal(old.strength, 1);
  assert.equal(old.fracture, undefined);
  damage.hit('player', car, 8, 40, old.x,old.y,-.28,1,0);
  const [hit] = damage.get('player')!;
  assert.equal(hit.fracture!.z, -.28);
  damage.wall('player', car, 8.01, 55, 1, 0, 30);
  assert.equal(damage.get('player')![0].fracture, hit.fracture);
});

test('a corner hit removes only the struck lamp and bumper section, then the opposite mirror can break independently', async () => {
  const bytes = readFileSync(new URL('../public/sports/m4.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const stock = scene.clone(), damage = new BodyDamage(), debris = new ImpactDebris();
  const part = (root: THREE.Object3D, name: string) => root.getObjectByName('m4_body')!.children.find(
    obj => obj instanceof THREE.Mesh && obj.material.name === name) as THREE.Mesh;
  const light = part(scene,'Daylight'), original = light.geometry;
  const indices = original.index!.array.slice();
  scene.position.set(0,0,-100);
  scene.rotation.y = Math.PI/2;
  debris.beginFrame(straight,2,false);
  damage.wall('player',car,2,40,.6,-.8);
  const dents = damage.get('player')!;
  applyBodyDamage(scene,car,dents,debris,10);
  debris.draw(0);
  const lamp = debris.group.getObjectByName('detached-lamp-right') as THREE.Mesh;
  const bumper = debris.group.getObjectByName('detached-bumper') as THREE.Mesh;
  assert.ok(lamp && bumper && !debris.group.getObjectByName('detached-lamp-left'));
  assert.ok(!debris.group.getObjectByName('detached-mirror'));
  assert.ok(lamp.position.x < -1 && lamp.position.z < -100);
  assert.ok(bumper.position.x < -1 && bumper.position.z < -100);
  const remaining = light.geometry.drawRange.count;
  assert.ok(remaining > 0 && remaining < indices.length);
  assert.equal(lamp.geometry.index!.count, indices.length - remaining);
  for (let i=0; i<remaining; i++) assert.ok(original.attributes.position.getX(light.geometry.index!.getX(i)) < 0);
  assert.equal(part(stock,'Daylight').geometry,original);
  assert.deepEqual(original.index!.array,indices);
  assert.ok(markBounds(scene).lamp.isEmpty(), 'no cracked decal left hovering in a missing lamp');
  const chips = debris.group.getObjectByName('impact-shards') as THREE.InstancedMesh;
  const matrix = new THREE.Matrix4();
  chips.getMatrixAt(0,matrix);
  const origin = new THREE.Vector3().setFromMatrixPosition(matrix);
  assert.ok(origin.distanceTo(scene.localToWorld(new THREE.Vector3(dents[0].x,dents[0].y,dents[0].z))) < .0001);
  const count = chips.count;
  assert.ok(count > 1);
  const released = lamp.position.clone();
  scene.position.x += 10;
  applyBodyDamage(scene,car,dents,debris,10);
  debris.draw(0);
  assert.equal(chips.count,count);
  assert.ok(lamp.position.equals(released));
  debris.draw(.1);
  assert.ok(lamp.position.y > released.y && lamp.position.distanceTo(released) < 3);
  assert.ok(lamp.quaternion.angleTo(scene.quaternion) > .05);
  debris.draw(4);
  assert.equal(debris.group.visible,false);
  assert.equal(light.geometry.drawRange.count,remaining);
  scene.rotation.y = 0;
  scene.position.x = 0;
  debris.beginFrame(straight,7,true);
  damage.wall('player',car,7,40,-1,0);
  applyBodyDamage(scene,car,damage.get('player'),debris);
  debris.draw(0);
  const mirror = debris.group.getObjectByName('detached-mirror')!;
  assert.ok(mirror.position.x < -.5 && mirror.position.z < -100);
  assert.ok(chips.count > 0 && chips.count < count);
  assert.equal(light.geometry.drawRange.count,remaining);
  assert.ok(!debris.group.getObjectByName('detached-bumper'));
  debris.reset();
  assert.equal(debris.group.visible,false);
  restoreBody(scene);
  assert.equal(light.geometry,original);
  assert.equal(part(scene,'Bright rim').geometry,part(stock,'Bright rim').geometry);
  damage.clear();
  damage.wall('player',car,8,48,-.6,.8);
  debris.beginFrame(straight,10,false);
  applyBodyDamage(scene,car,damage.get('player'),debris);
  debris.draw(0);
  assert.ok(!debris.group.visible, 'a distant hit should not replay on a late model');
  const tail = part(scene,'Brake').geometry;
  assert.ok(tail.drawRange.count > 0 && tail.drawRange.count < tail.index!.count);
  assert.equal(light.geometry,original);
  restoreBody(scene);
  debris.dispose();
  disposeObject(scene);
});

test('pile-ups bound hardware and shards, support tumbling bumper ends and release expired meshes', () => {
  const root = new THREE.Group(), debris = new ImpactDebris();
  debris.beginFrame(straight, 5, false);
  let disposed = 0;
  for (let i = 0; i < 10; i++) {
    const geometry = new THREE.BoxGeometry(1.8,.28,.24).translate(0,.6,-2.1);
    geometry.addEventListener('dispose', () => disposed++);
    root.position.z = -80 - i;
    debris.launch(root,car,{ x:0, y:.6, z:-2.1, nx:0, nz:-1, time:5 },
      new Map([['bumper',geometry]]), 6);
  }
  debris.draw(0);
  assert.equal(disposed,2);
  assert.equal(debris.group.children.length,9);
  assert.equal((debris.group.getObjectByName('impact-shards') as THREE.InstancedMesh).count,72);
  for (let i = 0; i < 25; i++) {
    debris.draw(.1);
    for (const mesh of debris.group.children) {
      if (mesh.name !== 'detached-bumper') continue;
      const bounds = new THREE.Box3().setFromObject(mesh);
      assert.ok(bounds.min.y > -.0001 && Number.isFinite(bounds.max.y));
    }
  }
  debris.draw(1.1);
  assert.equal(disposed,10);
  assert.ok(!debris.group.visible);
  debris.dispose();
});

async function panelShell(path: string) {
  const bytes = readFileSync(new URL('../public/' + path + '.glb', import.meta.url));
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

test('front and rear latches spring independently, pause with the race and reset with the original shell', async () => {
  const scene = await panelShell('sports/m4');
  const damage = new BodyDamage(), debris = new ImpactDebris();
  const paint = scene.getObjectByName('m4_body')!.children.find(
    m => m instanceof THREE.Mesh && m.material.name === 'Paint_m4') as THREE.Mesh;
  const original = paint.geometry;
  const frame = (time: number) => {
    debris.beginFrame(straight,time,false);
    applyBodyDamage(scene,car,damage.get('player'),debris);
  };
  damage.wall('player',car,1,18,0,-1);
  frame(1);
  assert.ok(!scene.getObjectByName('impact-panels'));
  damage.wall('player',car,2,30,.6,-.8);
  frame(2);
  const hood = scene.getObjectByName('impact-hood')!;
  assert.equal(hood.rotation.x,0);
  assert.ok(!scene.getObjectByName('impact-trunk'));
  assert.ok(!scene.getObjectByName('impact-door-front-right'));
  frame(2.17);
  const angle = hood.rotation.x;
  assert.ok(angle > .85);
  frame(2.17);
  assert.equal(hood.rotation.x,angle);
  frame(4);
  assert.ok(hood.rotation.x > .4 && hood.rotation.x < angle);
  damage.wall('player',car,4,30,0,1);
  frame(4.2);
  assert.ok(scene.getObjectByName('impact-trunk')!.rotation.x < -.8);
  assert.ok(hood.visible && hood.rotation.x > .4);
  assert.equal(paint.layers.mask,0);
  restoreBody(scene);
  assert.equal(paint.geometry,original);
  assert.equal(paint.layers.mask,1);
  assert.ok(!scene.getObjectByName('impact-panels'));
  debris.dispose();
  disposeObject(scene);
});

test('a four-door side strike carries only the matching door, its glass and marks, then tears off on a harder hit', async () => {
  const scene = await panelShell('electric/model3');
  const sedan = getVehicle('model3'), right = roadSpec(sedan)!.bodyWidth/2;
  finishDoors(scene.getObjectByName('model3_body')!,sedan);
  const damage = new BodyDamage(), debris = new ImpactDebris();
  const frame = (time: number) => {
    debris.beginFrame(straight,time,false);
    applyBodyDamage(scene,sedan,damage.get('player'),debris,12);
    debris.draw(0);
  };
  damage.hit('player',sedan,1,30,right,.67,.77,1,0);
  frame(1.17);
  const door = scene.getObjectByName('impact-door-rear-right')!;
  assert.ok(door.rotation.y > .6);
  assert.ok(!scene.getObjectByName('impact-door-front-right'));
  assert.ok(!scene.getObjectByName('impact-door-rear-left'));
  assert.ok(!scene.getObjectByName('impact-trunk'));
  const skin = door.children[0].children as THREE.Mesh[];
  assert.ok(skin.some(m => m.geometry.hasAttribute('mark')));
  assert.ok(skin.some(m => !Array.isArray(m.material) && m.material.name === 'Tinted glass'));
  damage.hit('player',sedan,3,48,right,.67,.82,1,0);
  frame(3.1);
  assert.ok(door.visible && door.rotation.y > .5);
  assert.ok(!debris.group.getObjectByName('detached-door'));
  // A crushed skin can fold in past the normal half-width. Compare the
  // actual bent vertices at the hinge with the released geometry.
  const box = new THREE.Box3(), vertex = new THREE.Vector3();
  door.updateWorldMatrix(true,true);
  for (const mesh of door.children[0].children as THREE.Mesh[]) {
    if (mesh.geometry.hasAttribute('mark')) continue;
    for (const i of mesh.geometry.index!.array) {
      box.expandByPoint(vertex.fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld));
    }
  }
  frame(3.21);
  const loose = debris.group.getObjectByName('detached-door')!;
  assert.ok(!door.visible);
  assert.ok(loose.position.x > .6 && loose.position.z > .25);
  assert.ok(loose.position.distanceTo(box.getCenter(vertex)) < .0001);
  scene.position.x += 10;
  const detached = loose.position.clone();
  damage.hit('player',sedan,3.24,30,-right,.67,-.24,-1,0);
  frame(3.28);
  assert.ok(scene.getObjectByName('impact-door-front-left')!.rotation.y < 0);
  assert.ok(!door.visible);
  assert.equal(debris.group.getObjectsByProperty('name','detached-door').length,1);
  assert.ok(detached.equals(loose.position));
  restoreBody(scene);
  debris.dispose();
  disposeObject(scene);
});

test('extreme hits fling the correct lid once from its raised pose, even on rear-engine cars', async () => {
  const vehicle = getVehicle('p911');
  const scene = await panelShell('sports/p911');
  const debris = new ImpactDebris();
  for (const [nz,key] of [[-1,'trunk'],[1,'hood']] as const) {
    const damage = new BodyDamage();
    damage.wall('player',vehicle,1,55,0,nz);
    const frame = (time: number) => {
      debris.beginFrame(straight,time,true);
      applyBodyDamage(scene,vehicle,damage.get('player'),debris);
      debris.draw(0);
    };
    frame(1.13);
    const lid = scene.getObjectByName('impact-'+key)!;
    assert.ok(lid.visible && lid.rotation.x*nz < -.65);
    assert.ok(!debris.group.getObjectByName('detached-'+key));
    const chips = debris.group.getObjectByName('impact-shards') as THREE.InstancedMesh;
    const count = chips.count;
    frame(1.37);
    const thrown = debris.group.getObjectByName('detached-'+key)!;
    assert.ok(!lid.visible && thrown.position.z*nz > .65 && thrown.position.y > .8);
    assert.equal(chips.count,count);
    frame(1.42);
    assert.equal(debris.group.getObjectsByProperty('name','detached-'+key).length,1);
    restoreBody(scene);
    debris.reset();
    frame(6);
    assert.ok(!scene.getObjectByName('impact-'+key)!.visible && !debris.group.visible);
    restoreBody(scene);
  }
  debris.dispose();
  disposeObject(scene);
});

test('a scaled van keeps a fender hit off the doors and slides only the struck rear door', () => {
  const van = getVehicle('relay'), damage = new BodyDamage();
  const body = buildVehicleBody(van,createVehicleMaterials('#fafafa','#444','rival'),'rival');
  const root = new THREE.Group();
  root.scale.set(...van.scale);
  root.add(body);
  const side = -1.12*van.scale[0];
  damage.hit('rival',van,1,34,side,.72,1.76*van.scale[2],-1,0);
  applyBodyDamage(root,van,damage.get('rival'));
  assert.ok(!root.getObjectByName('impact-panels'));
  damage.hit('rival',van,2,34,side,.72,.8*van.scale[2],-1,0);
  applyBodyDamage(root,van,damage.get('rival'));
  const door = root.getObjectByName('impact-door-rear-left')!;
  assert.ok(door.position.z + door.children[0].position.z > .45);
  assert.equal(door.rotation.y,0);
  assert.ok(!root.getObjectByName('impact-door-front-left'));
  assert.ok(!root.getObjectByName('impact-door-rear-right'));
  assert.ok(!root.getObjectByName('impact-trunk'));
  restoreBody(root);
  disposeObject(root);
});

test('a swept crossing at a wheel arch breaks only the struck wheel at either track scale', () => {
  for (const scale of [1,2]) {
    const race = new Race(straight,car);
    resolveVehicleCollisions([
      movement('ram',-5*scale,-spec.halfBase*scale,115,0,-Math.PI/2,scale),
      movement('player',0,0,0,0,0,scale),
    ],.1,undefined,undefined,vehicleScrapes(race,0));
    const wheels = race.damage.wheels('player')!.wheels;
    assert.ok(wheels[0]?.lost && wheels.filter(Boolean).length === 1);
    assert.equal(race.damage.wheels('ram'),undefined);
  }
});
