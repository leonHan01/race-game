import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { getAircraft } from '../src/content/aircraft.ts';
import { getStage } from '../src/content/stages.ts';
import { getAirframe, airframeContactSource } from '../src/content/airframes.ts';
import { FighterJet, fighterExhaustPorts } from '../src/render/fighter-jet.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { idleControls, Race } from '../src/simulation/race.ts';
import { flightGroundClearance } from '../src/simulation/flight.ts';
import { Track } from '../src/simulation/track.ts';
import { settings } from '../src/settings.ts';
import { GhostVehicle } from '../src/render/ghost.ts';
import { flightDialog } from '../src/ui/flight-ui.ts';

for (const id of ['carpet', 'cloud', 'sword']) {
  test(id + ' supports airborne tricks, independent lift, rolls and recovery without turbines', t => {
    const vehicle = getAircraft(id);
    const race = new Race(new Track(getStage('cloud-gates')), vehicle);
    const model = new FighterJet(vehicle);
    t.after(() => disposeObject(model.group));
    assert.equal(race.vehicleId, id);
    assert.ok(race.isFlyingRider && race.isBoard && race.isMagicRide);
    assert.deepEqual(fighterExhaustPorts(id), []);
    assert.equal(model.exhaust.group.visible, false);
    assert.match(flightDialog('controls', race, String)!, /E \/ Z/);
    race.phase = 'racing'; race.speed = 50;
    const height = race.position.y;
    const step = 1 / 60;
    for (let i = 0; i < 30; i++) race.update(step, { ...idleControls(), drift: true });
    assert.ok(race.longboardPose.handsDown > .85 && race.speed < 50);
    assert.equal(race.position.y, height);
    assert.ok(race.switchLongboardStance() && race.rollFlight());
    for (let i = 0; i < 60; i++) race.update(step, { ...idleControls(), lift: 1 });
    assert.ok(race.position.y > height && Math.abs(race.flightRoll) > 6);
    assert.equal(race.longboard.stance, 'switch');
    model.update(race.speed, 0, race.driftAngle, false, false, step, false, false, race.longboardPose);
    assert.equal(Math.abs(model.group.getObjectByName(id + '-pivot')!.rotation.y), Math.PI);
    model.setCrashed(true); model.setLivery(1); model.setCrashed(false); model.setLivery(0);
    race.recover();
    assert.equal(race.longboard.stance, 'switch');
    assert.equal(race.flightRoll, 0);
    const hull = airframeContactSource(getAirframe(id), race.longboard);
    assert.ok(typeof hull === 'function');
    const down = flightGroundClearance(0, 0, hull(0));
    if (id === 'sword') assert.ok(down > 0 && down < .03);
    else assert.ok(id === 'cloud' ? down > .3 : down < 0);
    assert.ok(flightGroundClearance(0, Math.PI, hull(0)) > 1.5);
  });
}

test('carpet waves keep the foot patch fixed and reuse the same geometry in reduced motion', t => {
  const ride = new FighterJet(getAircraft('carpet'));
  t.after(() => disposeObject(ride.group));
  const cloth = ride.group.getObjectByName('carpet-weave') as THREE.Mesh;
  const fringe = ride.group.getObjectByName('carpet-gold-fringe') as THREE.Mesh;
  const geometry = cloth.geometry, position = geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  ride.update(185, .7, 0, false, false, .1);
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getZ(i)) > .45) continue;
    cloth.getVertexPosition(i, vertex);
    assert.equal(vertex.y, position.getY(i));
  }
  const before = fringe.morphTargetInfluences!.slice();
  ride.update(185, .7, 0, false, false, 0);
  assert.deepEqual(fringe.morphTargetInfluences, before);
  ride.update(185, .7, 0, false, false, .1);
  assert.notDeepEqual(fringe.morphTargetInfluences, before);
  ride.update(185, .7, 0, false, false, .1, false, false, undefined, true);
  assert.ok(fringe.morphTargetInfluences!.every(value => value === 0));
  assert.equal(cloth.geometry, geometry);
});

test('cloud tail length responds to speed, stays behind the rider and settles in reduced motion', t => {
  const ride = new FighterJet(getAircraft('cloud'));
  t.after(() => disposeObject(ride.group));
  const core = ride.group.getObjectByName('cloud-core') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  ride.setLivery(2);
  assert.equal(core.material.color.getHex(), 0xffffff);
  const tail = ride.group.getObjectByName('cloud-tail') as THREE.Mesh;
  const rest = tail.scale.z;
  ride.update(250, 1, 0, false, false, .1);
  assert.ok(tail.scale.z > rest * 2 && tail.rotation.y < 0);
  assert.equal(tail.parent, ride.group.getObjectByName('fighter-airframe'));
  ride.update(250, 1, 0, false, false, .1, false, false, undefined, true);
  assert.deepEqual(tail.morphTargetInfluences, [0, 0]);
  const frozen = tail.position.clone();
  ride.update(250, 1, 0, false, false, .1, false, false, undefined, true);
  assert.deepEqual(tail.position, frozen);
});

test('the sword points forward during a slide and its silk streams from a fixed knot', t => {
  const ride = new FighterJet(getAircraft('sword'));
  t.after(() => disposeObject(ride.group));
  const blade = ride.group.getObjectByName('sword-blade')!;
  const tassel = ride.group.getObjectByName('sword-tassel')!;
  const pivot = ride.group.getObjectByName('sword-pivot')!;
  const knot = tassel.position.clone(), rest = tassel.rotation.x;
  ride.update(250, .8, 1.32, false, true, .1);
  assert.equal(pivot.rotation.y, 1.32);
  assert.equal(blade.parent, pivot.parent);
  assert.equal(blade.rotation.y, 0);
  assert.ok(tassel.rotation.y < 0 && tassel.rotation.x < rest);
  assert.deepEqual(tassel.position, knot);
  ride.update(250, 0, 0, false, false, .1, false, false, undefined, true);
  const frozen = tassel.rotation.clone();
  ride.update(250, 0, 0, false, false, .1, false, false, undefined, true);
  assert.ok(tassel.rotation.equals(frozen));
});

test('cloud sheds small puffs continuously, falling away independently through a roll', t => {
  const ride = new FighterJet(getAircraft('cloud'));
  t.after(() => disposeObject(ride.group));
  const fx = ride.exhaust, puffs = fx.group.getObjectByName('cloud-puffs') as THREE.InstancedMesh;
  const step = 1 / 60, matrix = new THREE.Matrix4(), start = new THREE.Vector3(), end = new THREE.Vector3();
  fx.update(false, 0, step);
  assert.equal(puffs.count, 0);
  fx.update(false, 140, step);
  assert.equal(puffs.count, 1);
  ride.group.updateMatrixWorld();
  puffs.getMatrixAt(0, matrix);
  start.setFromMatrixPosition(matrix).applyMatrix4(puffs.matrixWorld);
  ride.group.rotation.z = Math.PI;
  for (let i = 0; i < 10; i++) fx.update(false, 140, step);
  ride.group.updateMatrixWorld();
  puffs.getMatrixAt(0, matrix);
  end.setFromMatrixPosition(matrix).applyMatrix4(puffs.matrixWorld);
  assert.ok(end.x < start.x && end.y < start.y && end.z > start.z);
  const buffer = puffs.instanceMatrix;
  for (let i = 0; i < 120; i++) {
    fx.update(false, 140, step);
    assert.ok(puffs.visible && puffs.count > 1 && puffs.count <= buffer.count);
  }
  const normal = puffs.count;
  for (let i = 0; i < 60; i++) fx.update(true, 140, step);
  assert.ok(puffs.count > normal);
  assert.equal(puffs.instanceMatrix, buffer);
  for (let i = 0; i < 60; i++) fx.update(false, 0, step);
  assert.equal(puffs.count, 0);
  assert.equal(fx.group.visible, false);
});

for (const id of ['cloud', 'sword']) test(id + ' boost streams start at the mount, ease out and clear on crash', t => {
  const ride = new FighterJet(getAircraft(id));
  t.after(() => disposeObject(ride.group));
  const fx = ride.exhaust, frame = getAirframe(id);
  assert.ok(frame.nozzle === 'none');
  const stream = fx.group.getObjectByName(id + '-boost') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const positions = stream.geometry.getAttribute('position');
  fx.update(false, 180, .05);
  assert.ok(!stream.visible);
  fx.update(true, 180, .05);
  assert.ok(fx.group.visible && stream.visible);
  const [x, y, z] = frame.wake;
  for (const side of [-1, 1]) {
    const point = new THREE.Vector3(x * side, y, z);
    const vertex = new THREE.Vector3();
    let near = Infinity;
    for (let i = 0; i < positions.count; i++) near = Math.min(near, vertex.fromBufferAttribute(positions, i).distanceTo(point));
    assert.ok(near < 1e-5);
  }
  const initial = positions.array.slice();
  fx.update(true, 180, 0);
  assert.deepEqual(positions.array, initial);
  fx.update(true, 180, .05);
  assert.notDeepEqual(positions.array, initial);
  const peak = stream.material.opacity;
  fx.update(false, 180, .05);
  assert.ok(stream.material.opacity < peak && stream.visible);
  for (let i = 0; i < 10; i++) fx.update(false, 180, .1);
  assert.ok(!stream.visible);
  fx.update(true, 180, .1, true);
  assert.ok(stream.visible && !fx.group.getObjectByName('cloud-puffs')?.visible);
  assert.equal(stream.geometry.getAttribute('position'), positions);
  assert.ok(positions.array.every(Number.isFinite));
  ride.setCrashed(true);
  assert.ok(!fx.group.visible && !stream.visible);
});

test('low quality keeps a lighter cloud trail and emission works at different frame rates', t => {
  const ride = new FighterJet(getAircraft('cloud'));
  const quality = settings.quality;
  t.after(() => { settings.quality = quality; disposeObject(ride.group); });
  const fx = ride.exhaust, puffs = fx.group.getObjectByName('cloud-puffs') as THREE.InstancedMesh;
  function countAt(fps: number) {
    fx.reset();
    for (let i = 0; i < fps; i++) fx.update(false, 180, 1 / fps);
    return puffs.count;
  }
  settings.quality = 'standard';
  const normal = countAt(60);
  assert.ok(normal > 4 && Math.abs(normal - countAt(20)) <= 1);
  settings.quality = 'low';
  const low = countAt(30);
  assert.ok(low > 0 && low < normal);
});

for (const id of ['cloud', 'sword']) test(id + ' replay uses recorded boost and clears its wake on reset', t => {
  const race = new Race(new Track(getStage('cloud-gates')), getAircraft(id));
  const ghost = new GhostVehicle(race.vehicle, 0, true);
  t.after(() => disposeObject(ghost.group));
  race.start(); race.phase = 'racing'; race.speed = 100;
  for (let i = 1; i <= 4; i++) {
    race.elapsed = i * .25; race.boosting = i >= 3;
    if (i === 4) race.phase = 'finished';
    race.ghost.record(race, false, true);
  }
  const run = race.ghost.finish(race);
  assert.ok(run);
  race.start(); race.phase = 'racing'; race.ghost.setReplays([run]);
  ghost.update(race, .25, race.position);
  if (id === 'cloud') assert.ok(ghost.group.getObjectByName('cloud-puffs')?.visible);
  assert.ok(!ghost.group.getObjectByName(id + '-boost')?.visible);
  ghost.update(race, .8, race.position);
  const stream = ghost.group.getObjectByName(id + '-boost');
  assert.ok(stream?.visible);
  ghost.reset();
  assert.equal(stream.visible, false);
});
