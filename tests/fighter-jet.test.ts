import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIRCRAFT, getAircraft } from '../src/content/aircraft.ts';
import { getVehicle, VEHICLES } from '../src/content/vehicles.ts';
import { getStage } from '../src/content/stages.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { FighterJet, fighterExhaustPorts } from '../src/render/fighter-jet.ts';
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
      assert.ok(meshes <= 8 && triangles < 5000);
    }
    const airframe = player.group.getObjectByName('fighter-airframe')!;
    const bounds = new THREE.Box3().setFromObject(airframe);
    assert.ok(bounds.max.x < FLIGHT_CLEARANCE && bounds.min.x > -FLIGHT_CLEARANCE);
    assert.ok(bounds.max.z - bounds.min.z > 7 && bounds.max.y > 2);
    assert.ok(airframe.getObjectByName('fighter-canopy-frame-nozzles'));
    assert.ok(airframe.getObjectByName('fighter-panel-lines-intakes'));
    player.group.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(side * 2.5, 10, 1.25), new THREE.Vector3(0, -1, 0));
      assert.ok(ray.intersectObject(airframe, true).length, 'swept wings must face upward');
    }
    player.exhaust.update(true, 200, 0.1);
    assert.equal(player.exhaust.group.visible, true);
    player.exhaust.group.children.forEach((jet, i) => assert.deepEqual(jet.position.toArray(), [...fighterExhaustPorts(player.vehicle.id)[i]]));
    player.exhaust.reset(); assert.equal(player.exhaust.group.visible, false);
    player.setCrashed(true); player.setLivery(0);
    assert.equal(airframe.getObjectByName('fighter-navigation-lights')!.visible, false);
    const paint = airframe.getObjectByName('fighter-fuselage-wings-tail') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    const charred = paint.material.color.getHex();
    player.setCrashed(false); player.setLivery(0);
    assert.equal(airframe.getObjectByName('fighter-navigation-lights')!.visible, true);
    assert.notEqual(paint.material.color.getHex(), charred);
  } finally { disposeObject(player.group); disposeObject(ghost.group); disposeObject(rivals.group); }
});

test('round and flat plumes fit their openings and retain their shape and colour coding in replays', () => {
  for (const id of ['falcon', 'vortex']) {
    const race = new Race(new Track(getStage('cloud-gates')), getAircraft(id));
    const player = new FighterJet(race.vehicle);
    const ghost = new GhostVehicle(race.vehicle, 0, true);
    try {
      race.start(); race.phase = 'racing'; race.boosting = true; race.speed = 200;
      race.elapsed = .5; race.ghost.record(race, false, true);
      race.elapsed = 1; race.phase = 'finished'; race.ghost.record(race, false, true);
      const run = race.ghost.finish(race); assert.ok(run);
      race.start(); race.phase = 'racing'; race.ghost.setReplays([run]);
      ghost.update(race, .5, race.position);
      player.exhaust.update(true, 200, .1);
      const replay = ghost.group.getObjectByName('nitro-exhaust-flames')!;
      assert.ok(replay.visible);
      assert.deepEqual(replay.children[0].scale, player.exhaust.group.children[0].scale);
      for (const group of [replay, player.exhaust.group]) {
        const mesh = group.children[0].children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
        assert.equal(mesh.material.defines.AFTERBURNER, 1);
        assert.ok(mesh.material.forceSinglePass && mesh.geometry.index!.count / 3 <= 420);
        if (group === replay) assert.ok(mesh.material.uniforms.base.value.equals(new THREE.Color(ghost.color)));
        const { position, layer, uv } = mesh.geometry.attributes;
        const lip = new THREE.Box3();
        for (let i = 0; i < position.count; i++) {
          if (!layer.getX(i) && !uv.getY(i)) lip.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
        }
        const size = lip.getSize(new THREE.Vector3());
        assert.ok(size.y > 0 && (id === 'vortex' ? size.x > 2 * size.y : Math.abs(size.x - size.y) < 1e-5));
      }
    } finally { disposeObject(ghost.group); disposeObject(player.group); }
  }
});

test('aircraft selection keeps existing handling and saved IDs without changing ground vehicles', () => {
  const shared = ['swift', 'falcon', 'comet', 'nomad', 'thunder', 'vortex', 'summit'];
  assert.deepEqual(AIRCRAFT.map(jet => jet.id).filter(id => VEHICLES.some(v => v.id === id)), shared);
  assert.deepEqual(shared.map(id => getAircraft(id).topSpeed), [220, 250, 250, 210, 245, 250, 200]);
  for (const car of VEHICLES.filter(vehicle => vehicle.mode === 'car')) {
    assert.equal(new Race(new Track(getStage('pine')), car).vehicle, car);
    if (!shared.includes(car.id)) {
      assert.equal(getAircraft(car.id), getAircraft('falcon'), 'road-only models are excluded from the hangar');
      continue;
    }
    const jet = getAircraft(car.id);
    assert.equal(getAircraft(jet.id), jet); assert.notEqual(car.type, jet.type);
    for (const key of ['acceleration', 'braking', 'steering', 'durability'] as const) assert.equal(jet[key], car[key]);
  }
  const extra = AIRCRAFT.filter(jet => !VEHICLES.some(vehicle => vehicle.id === jet.id));
  assert.deepEqual(extra.map(jet => jet.id), ['manta', 'kestrel', 'specter', 'lancer', 'tomcat', 'j20', 'su35', 'rafale', 'f35a', 'skyboard', 'carpet', 'cloud', 'sword']);
  for (const jet of extra) {
    assert.equal(getAircraft(jet.id), jet);
    assert.notEqual(getVehicle(jet.id).id, jet.id, 'aircraft-only IDs must not enter the ground catalog');
  }
});

test('new jets restore their original finish after a repaint and a crash', () => {
  const paintColors = new Set<number>();
  for (const id of ['j20', 'su35', 'rafale', 'f35a']) {
    const jet = new FighterJet(getAircraft(id));
    try {
      const mesh = jet.group.getObjectByName('fighter-fuselage-wings-tail') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      const base = mesh.material.color.getHex();
      paintColors.add(base);
      assert.ok(mesh.material.vertexColors && mesh.geometry.hasAttribute('color'));
      jet.setLivery(2);
      assert.notEqual(mesh.material.color.getHex(), base);
      jet.setCrashed(true); jet.setLivery(0);
      assert.notEqual(mesh.material.color.getHex(), base);
      jet.setCrashed(false); jet.setLivery(0);
      assert.equal(mesh.material.color.getHex(), base);
    } finally { disposeObject(jet.group); }
  }
  assert.equal(paintColors.size, 4);
});

test('round and rectangular exhausts heat up without changing wing lights or uploading at steady speed', () => {
  for (const id of ['j20', 'su35', 'rafale', 'f35a', 'vortex', 'tomcat']) {
    const jet = new FighterJet(getAircraft(id));
    try {
      const lights = jet.group.getObjectByName('fighter-navigation-lights') as THREE.Mesh;
      const colors = lights.geometry.getAttribute('color') as THREE.BufferAttribute;
      const cold = colors.array.slice();
      jet.update(270, 0, 0, false, false, 0);
      const version = colors.version;
      assert.deepEqual(colors.array.slice(0, 3), cold.slice(0, 3));
      assert.ok(colors.getX(colors.count - 1) > cold[cold.length - 3]);
      jet.update(270, 0, 0, false, false, 0);
      assert.equal(colors.version, version);
      jet.update(0, 0, 0, false, false, 0);
      assert.deepEqual(colors.array, cold);
    } finally { disposeObject(jet.group); }
  }
});
