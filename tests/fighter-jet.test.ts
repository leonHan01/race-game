import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIRCRAFT, getAircraft } from '../src/content/aircraft.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { getStage } from '../src/content/stages.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { FighterJet, FIGHTER_EXHAUST_PORTS } from '../src/render/fighter-jet.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { GhostVehicle } from '../src/render/ghost.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { FLIGHT_CLEARANCE } from '../src/simulation/flight.ts';

test('flight creates independent fighter bodies for players, rivals and ghosts without a canvas or car geometry', () => {
  const race = new Race(new Track(getStage('cloud-gates')), getVehicle('falcon'));
  assert.equal(race.vehicle.name, 'FALCON F4');
  assert.ok(race.opponents.cars.every(car => /战斗机|截击机/.test(car.vehicle.type)));
  const rivals = new RivalCars('car', true);
  assert.equal(rivals.group.children.length, 5);
  const player = createPlayerVehicle(getVehicle('falcon'), true);
  const ghost = new GhostVehicle(getVehicle('falcon'), 0, true);
  try {
    assert.ok(player instanceof FighterJet);
    for (const group of [player.group, ghost.group, ...rivals.group.children]) {
      assert.ok(group.getObjectByName('fighter-airframe'));
      assert.ok(group.getObjectByName('fighter-canopy'));
      assert.equal(group.getObjectByName('flight-rig'), undefined);
      let meshes = 0; let triangles = 0;
      group.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        meshes++; triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
        const position = object.geometry.attributes.position;
        for (const n of position.array) assert.ok(Number.isFinite(n));
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          assert.ok(!Object.values(material).some(value => value instanceof THREE.Texture));
        }
      });
      assert.ok(meshes <= 6 && triangles < 2500);
    }
    const airframe = player.group.getObjectByName('fighter-airframe')!;
    const bounds = new THREE.Box3().setFromObject(airframe);
    assert.ok(bounds.max.x < FLIGHT_CLEARANCE && bounds.min.x > -FLIGHT_CLEARANCE);
    assert.ok(bounds.max.z - bounds.min.z > 7 && bounds.max.y > 2);
    player.group.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(side * 2.5, 10, 1.25), new THREE.Vector3(0, -1, 0));
      assert.ok(ray.intersectObject(airframe, true).length, 'swept wings must face upward');
    }
    player.exhaust.update(true, 200, 0.1);
    assert.equal(player.exhaust.group.visible, true);
    player.exhaust.group.children.forEach((jet, i) => assert.deepEqual(jet.position.toArray(), [...FIGHTER_EXHAUST_PORTS[i]]));
    player.exhaust.reset(); assert.equal(player.exhaust.group.visible, false);
  } finally { disposeObject(player.group); disposeObject(ghost.group); disposeObject(rivals.group); }
});

test('aircraft selection keeps existing handling and saved IDs without changing ground vehicles', () => {
  for (const jet of AIRCRAFT) {
    const car = getVehicle(jet.id);
    assert.equal(getAircraft(jet.id), jet); assert.notEqual(car.type, jet.type);
    for (const key of ['topSpeed', 'acceleration', 'braking', 'steering', 'durability'] as const) assert.equal(jet[key], car[key]);
    assert.equal(new Race(new Track(getStage('pine')), car).vehicle, car);
  }
});
