import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getVehicle, VEHICLES, vehicleClearance } from '../src/content/vehicles.ts';
import { STAGES } from '../src/content/stages.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { BIKE_AXLES, BIKE_WHEEL_RADIUS, Motorcycle, motorcycleLean } from '../src/render/motorcycle.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { SkidMarks } from '../src/render/skid-marks.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { capturePose } from '../src/presentation.ts';
import { vehicleModePicker } from '../src/ui/ui.ts';

const bikes = VEHICLES.filter(vehicle => vehicle.mode === 'motorcycle');
const step = 1 / 60;

// CPU-only state and geometry checks: no game server, browser or WebGL context.
test('motorcycle factory builds two road-contact wheels, a rider and bounded shared geometry', () => {
  assert.deepEqual(bikes.map(v => v.id), ['apex', 'trail', 'ember', 'iron', 'north']);
  for (const vehicle of bikes) for (const detail of ['player', 'rival'] as const) {
    const model = detail === 'player' ? createPlayerVehicle(vehicle) : new Motorcycle(vehicle, detail);
    assert.ok(model instanceof Motorcycle);
    assert.equal(model.wheels.length, 2);
    const size = new THREE.Box3().setFromObject(model.suspension);
    assert.ok(size.max.y > 1.8, 'helmeted rider above the tank');
    assert.ok(size.max.x - size.min.x < 1.2, 'handlebars fit a narrow motorcycle footprint');
    assert.ok(size.max.z - size.min.z < 3.1);
    assert.ok(size.min.y > -0.015 && size.min.y < 0.015, 'tyres touch the road');
    let triangles = 0; let meshes = 0;
    const geometries = new Set<THREE.BufferGeometry>();
    model.group.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      meshes++; geometries.add(object.geometry);
      const positions = object.geometry.getAttribute('position');
      triangles += (object.geometry.index?.count ?? positions.count) / 3;
      assert.ok(Array.from(positions.array).every(Number.isFinite));
      assert.ok(Array.from(object.geometry.getAttribute('normal').array).every(Number.isFinite));
      if (object.material instanceof THREE.MeshStandardMaterial && object.material.vertexColors) {
        const colors = object.geometry.getAttribute('color');
        assert.equal(colors?.count, positions.count, 'tinted metal batches supply a color for every vertex');
        assert.ok(Array.from(colors.array).every(value => Number.isFinite(value) && value >= 0 && value <= 1));
      }
    });
    assert.ok(meshes <= 15, `draw budget: ${meshes}`);
    assert.ok(triangles < (detail === 'player' ? 12000 : 5000), `${vehicle.id}/${detail}: ${triangles} triangles`);
    let released = 0;
    geometries.forEach(geometry => geometry.addEventListener('dispose', () => released++));
    disposeObject(model.group);
    assert.equal(released, geometries.size, 'shared front/rear wheel resources released exactly once');
  }
});

test('motorcycles lean into both turns, stand upright at rest and lock only the rear wheel', () => {
  const model = new Motorcycle(getVehicle('apex'));
  model.update(30, 1, 0, false, false, step);
  assert.ok(model.suspension.rotation.z < -0.3, 'right turn leans rider to the right');
  const rear = model.wheels[1].rotation.x; const front = model.wheels[0].rotation.x;
  model.update(30, -1, -0.2, false, true, step);
  assert.ok(model.suspension.rotation.z > 0.3, 'countersteering can lean to the left');
  assert.equal(model.wheels[1].rotation.x, rear);
  assert.ok(model.wheels[0].rotation.x < front);
  model.update(30, -1, -0.2, false, true, 0);
  assert.equal(model.wheels[1].rotation.x, rear, 'paused wheels remain frozen');
  model.update(0, 1, 0.4, false, false, 0);
  assert.equal(model.suspension.rotation.z, 0);
  assert.equal(motorcycleLean(70, 1), -motorcycleLean(70, -1));
  assert.ok(Math.abs(motorcycleLean(70, 1, -1)) <= 0.68);
  model.setLivery(2);
  assert.equal((model.suspension.getObjectByName('motorcycle-paint') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.color.getHexString(), 'ae4133');
  disposeObject(model.group);
});

test('wheel radii, spin axes and mounts survive enduro scaling, steering and lean', () => {
  for (const vehicle of bikes) for (const detail of ['player', 'rival'] as const) {
    const bike = new Motorcycle(vehicle, detail);
    for (const steering of [0, -1, 1]) {
      bike.update(45, steering, 0, false, false, step);
      bike.group.updateMatrixWorld(true);
      for (const [i, wheel] of bike.wheels.entries()) {
        const center = wheel.getWorldPosition(new THREE.Vector3());
        const mount = new THREE.Vector3(0, BIKE_WHEEL_RADIUS, BIKE_AXLES[i]).applyMatrix4(bike.suspension.matrixWorld);
        assert.ok(center.distanceTo(mount) < 1e-6);
        const scale = wheel.getWorldScale(new THREE.Vector3());
        assert.ok(scale.distanceTo(new THREE.Vector3().setScalar(vehicle.scale[1])) < 1e-6);
        const tyre = wheel.getObjectByName('Tyre') as THREE.Mesh;
        const points = tyre.geometry.getAttribute('position');
        let radius = 0;
        for (let j = 0; j < points.count; j++) radius = Math.max(radius, Math.hypot(points.getY(j), points.getZ(j)));
        assert.ok(Math.abs(radius - BIKE_WHEEL_RADIUS) < 1e-6);
      }
    }
    disposeObject(bike.group);
  }
});

test('at both steering stops the sleeves stay attached to the shoulders and gloves follow the bars', () => {
  for (const vehicle of bikes) for (const detail of ['player', 'rival'] as const) {
    const bike = new Motorcycle(vehicle, detail);
    const trim = bike.frontAxle.getObjectByName('motorcycle-trim') as THREE.Mesh<THREE.BufferGeometry>;
    const points = trim.geometry.getAttribute('position');
    const bounds = trim.geometry.boundingBox!.clone().expandByScalar(1e-6);
    const rest = new THREE.Vector3(), posed = new THREE.Vector3();
    for (const lock of [-1, 1]) {
      bike.update(0, lock, 0.35 * lock, false, false, 0);
      const shoulders = new Set<number>(), gloves = new Set<number>();
      for (let i = 0; i < points.count; i++) {
        rest.fromBufferAttribute(points, i);
        trim.getVertexPosition(i, posed);
        assert.ok(bounds.containsPoint(posed), vehicle.id + ' steering bounds');
        const side = Math.sign(rest.x);
        // The first vertex on each sleeve is its capped shoulder end.
        if (Math.abs(rest.x) > 0.1 && !shoulders.has(side)) {
          assert.ok(posed.applyQuaternion(bike.frontAxle.quaternion).distanceTo(rest) < 1e-6);
          shoulders.add(side);
        } else if (Math.abs(rest.x) > 0.48 && Math.abs(rest.x) < 0.5 && rest.y > 0.7) {
          // Outside the flexible cuff, inside the rigid bar end at 0.51.
          assert.ok(posed.distanceTo(rest) < 1e-6, 'hand stays fixed in handlebar space');
          assert.ok(posed.applyQuaternion(bike.frontAxle.quaternion).distanceTo(rest) > 0.1);
          gloves.add(side);
        }
      }
      assert.equal(shoulders.size, 2);
      assert.equal(gloves.size, 2);
    }
    disposeObject(bike.group);
  }
});

test('road tread grooves sit below the shared rolling surface on both wheels', () => {
  for (const vehicle of bikes.filter(v => v.id !== 'trail')) {
    const bike = new Motorcycle(vehicle, 'player');
    const [front, rear] = bike.wheels.map(wheel => wheel.getObjectByName('Tyre') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>);
    assert.equal(front.geometry, rear.geometry);
    assert.ok(front.material.vertexColors);
    const points = front.geometry.getAttribute('position'), colors = front.geometry.getAttribute('color');
    let cuts = 0;
    for (let i = 0; i < points.count; i++) {
      if (Math.abs(points.getX(i)) > 1e-6 || colors.getX(i) > 0.1) continue;
      const depth = BIKE_WHEEL_RADIUS - Math.hypot(points.getY(i), points.getZ(i));
      assert.ok(depth > 0.004 && depth < 0.008);
      cuts++;
    }
    assert.ok(cuts >= 12);
    disposeObject(bike.group);
  }
});

test('motorcycle headlights and brake lights remain visible through their housings', () => {
  const lamps: Record<string, { headX: number; headY: number; tailY: number }> = {
    apex: { headX: 0.205, headY: 1.233, tailY: 1.22 },
    trail: { headX: 0.04, headY: 1.22, tailY: 1.194 },
    ember: { headX: 0.07, headY: 1.217, tailY: 1.047 },
    iron: { headX: 0.065, headY: 1.159, tailY: 0.811 },
    north: { headX: 0.115, headY: 1.174, tailY: 1.135 },
  };
  for (const vehicle of bikes) for (const detail of ['player', 'rival'] as const) {
    const bike = new Motorcycle(vehicle, detail); bike.group.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const points = lamps[vehicle.id];
      const origin = new THREE.Vector3(side * points.headX, points.headY, -2);
      const ray = new THREE.Raycaster(origin.applyMatrix4(bike.suspension.matrixWorld), new THREE.Vector3(0, 0, 1));
      assert.equal(ray.intersectObject(bike.suspension)[0]?.object.name, 'motorcycle-light', `${vehicle.id}/${detail}: headlight obscured`);
      const rear = new THREE.Vector3(side * 0.07, points.tailY, 2);
      ray.set(rear.applyMatrix4(bike.suspension.matrixWorld), new THREE.Vector3(0, 0, -1));
      assert.equal(ray.intersectObject(bike.suspension)[0]?.object.name, 'motorcycle-brake', `${vehicle.id}/${detail}: brake light obscured`);
    }
    disposeObject(bike.group);
  }
});

test('motorcycle races use matching AI and render their interpolated positions on every stage', () => {
  const models = new RivalCars('motorcycle');
  for (const stage of STAGES) for (const vehicle of bikes) {
    const race = new Race(new Track(stage), vehicle);
    assert.equal(race.standings.length, 6);
    assert.deepEqual(new Set(race.opponents.cars.map(car => car.vehicle.id)), new Set(bikes.map(bike => bike.id)));
    race.phase = 'racing';
    race.opponents.update(0.5, race, 0);
    const pose = capturePose(race);
    models.update(race, pose.rivals, 0.5);
    models.group.children.forEach((object, i) => {
      assert.equal(object.name, `motorcycle-${race.opponents.cars[i].vehicle.id}`);
      assert.equal(object.position.x, pose.rivals[i].position.x);
      assert.equal(object.position.z, pose.rivals[i].position.z);
    });
    race.start();
    assert.ok(race.opponents.cars.every(car => car.speed === 0 && car.finishTime === null && car.vehicle.mode === 'motorcycle'));
  }
  disposeObject(models.group);
});

test('motorcycle handling accelerates faster, slides less and retains nitro and brake priorities', () => {
  const make = (id: string, lane = 0) => {
    const race = new Race(new Track(), getVehicle(id));
    race.phase = 'racing'; race.placeOnTrack(-1000, lane); return race;
  };
  const bike = make('apex'); const car = make('falcon');
  for (let i = 0; i < 30; i++) for (const race of [bike, car]) race.update(step, { ...idleControls(), throttle: true });
  assert.ok(bike.speed > car.speed * 1.4);
  bike.speed = car.speed = 35;
  for (let i = 0; i < 30; i++) for (const race of [bike, car]) race.update(step, { ...idleControls(), steering: 1, drift: true });
  assert.ok(Math.abs(bike.driftAngle) < Math.abs(car.driftAngle) * 0.6);
  assert.ok(bike.nitro > 0);
  const charge = bike.nitro;
  bike.update(step, { ...idleControls(), nitro: true });
  assert.ok(bike.boosting && bike.nitro < charge);
  const remaining = bike.nitro;
  bike.update(step, { ...idleControls(), nitro: true, brake: true });
  assert.equal(bike.boosting, false); assert.equal(bike.nitro, remaining);
  bike.recover(); assert.equal(bike.nitro, remaining); assert.equal(bike.penalty, 5);
  bike.start(); assert.equal(bike.nitro, 0); assert.equal(bike.vehicleId, 'apex');
  const enduro = make('trail', 12); const sport = make('apex', 12);
  enduro.speed = sport.speed = 30;
  for (let i = 0; i < 30; i++) for (const race of [enduro, sport]) race.update(step, idleControls());
  assert.ok(enduro.speed > sport.speed); assert.ok(enduro.integrity > sport.integrity);
  assert.ok(vehicleClearance(bike.vehicle) < vehicleClearance(car.vehicle));
});

test('a motorcycle makes one tyre trail and clears it on a vehicle reset', () => {
  const marks = new SkidMarks();
  marks.update(new THREE.Vector3(0, 0, 0), null, 1, 0);
  marks.update(new THREE.Vector3(0, 0, -1), null, 1, step);
  assert.equal(marks.mesh.geometry.drawRange.count, 6);
  marks.reset();
  marks.update(new THREE.Vector3(-1, 0, -20), new THREE.Vector3(1, 0, -20), 1, 0);
  assert.equal(marks.mesh.geometry.drawRange.count, 0, 'no segment bridges the mode switch');
  marks.update(new THREE.Vector3(-1, 0, -21), new THREE.Vector3(1, 0, -21), 1, step);
  assert.equal(marks.mesh.geometry.drawRange.count, 12);
  disposeObject(marks.mesh);
});

test('mode controls target actual vehicles and disable selection during a race', () => {
  assert.match(vehicleModePicker('car'), /data-vehicle-mode="motorcycle" data-vehicle="apex" aria-pressed="false"/);
  assert.match(vehicleModePicker('motorcycle'), /data-vehicle-mode="motorcycle" data-vehicle="apex" aria-pressed="true"/);
  assert.equal((vehicleModePicker('motorcycle', true).match(/ disabled/g) ?? []).length, 2);
});
