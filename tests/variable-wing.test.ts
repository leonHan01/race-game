import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getAircraft } from '../src/content/aircraft.ts';
import { airframeContacts, airframeContactSource, airframeWingSweep, getAirframe } from '../src/content/airframes.ts';
import { getStage } from '../src/content/stages.ts';
import { FighterJet } from '../src/render/fighter-jet.ts';
import { GhostFleet } from '../src/render/ghost.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { flightGroundClearance } from '../src/simulation/flight.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { aircraftThumbnail } from '../src/ui/aircraft-thumbnail.ts';

const frame = getAirframe('tomcat');
const update = (jet: FighterJet, speed: number) => jet.update(speed, 0, 0, false, false, 0);
const meshes = (group: THREE.Object3D) => {
  const result: THREE.Mesh<THREE.BufferGeometry>[] = [];
  group.traverse(object => { if (object instanceof THREE.Mesh) result.push(object); });
  return result;
};
const span = (group: THREE.Object3D) => {
  const body = group.getObjectByName('fighter-fuselage-wings-tail') as THREE.Mesh;
  body.geometry.computeBoundingBox(); return body.geometry.boundingBox!.max.x - body.geometry.boundingBox!.min.x;
};

test('Tomcat wings sweep symmetrically with airspeed, carry their details, and reuse all render buffers', () => {
  const jet = new FighterJet(getAircraft('tomcat'));
  try {
    const model = jet.group.getObjectByName('fighter-airframe')!; const parts = meshes(model);
    const originals = parts.map(mesh => ({ geometry: mesh.geometry, material: mesh.material,
      position: mesh.geometry.getAttribute('position'), normal: mesh.geometry.getAttribute('normal'),
      data: Array.from(mesh.geometry.getAttribute('position').array) }));
    const open = span(model); const exhaust = jet.exhaust.group.children.map(port => port.position.toArray());
    let previous = open;
    for (const speed of [120, 175, 220, 300]) {
      update(jet, speed);
      assert.ok(span(model) <= previous + 1e-6, 'higher speed must reduce the wing span'); previous = span(model);
      const lights = model.getObjectByName('fighter-navigation-lights') as THREE.Mesh;
      lights.geometry.computeBoundingBox(); const bounds = lights.geometry.boundingBox!;
      assert.ok(Math.abs(bounds.max.x + bounds.min.x) < 1e-5, 'left and right lights follow mirrored wings');
      for (const mesh of parts) {
        const positions = mesh.geometry.getAttribute('position'), normals = mesh.geometry.getAttribute('normal');
        for (const value of positions.array) assert.ok(Number.isFinite(value));
        for (let i = 0; i < normals.count; i++) assert.ok(Math.abs(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i)) - 1) < 1e-5);
      }
    }
    assert.ok(span(model) < open * 0.7, 'the fully swept silhouette must visibly narrow');
    assert.ok(Math.abs(airframeWingSweep(frame, 0) * 180 / Math.PI - 20) < 1e-9);
    assert.ok(Math.abs(airframeWingSweep(frame, 300) * 180 / Math.PI - 68) < 1e-9);
    assert.deepEqual(jet.exhaust.group.children.map(port => port.position.toArray()), exhaust, 'engines stay fixed');
    const versions = parts.map(mesh => (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).version);
    update(jet, 400);
    assert.deepEqual(parts.map(mesh => (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).version), versions,
      'a steady fully swept pose does not upload the buffers again');
    update(jet, 0);
    parts.forEach((mesh, i) => {
      assert.equal(mesh.geometry, originals[i].geometry); assert.equal(mesh.material, originals[i].material);
      assert.equal(mesh.geometry.getAttribute('position'), originals[i].position); assert.equal(mesh.geometry.getAttribute('normal'), originals[i].normal);
      assert.deepEqual(Array.from(mesh.geometry.getAttribute('position').array), originals[i].data, 'slowing restores the original pose without accumulating drift');
    });
    assert.ok(aircraftThumbnail(jet.vehicle).includes('src="/aircraft/tomcat.webp"'));
    assert.ok(aircraftThumbnail(jet.vehicle, 300).includes('src="/aircraft/tomcat-swept.webp"'));
  } finally { disposeObject(jet.group); }
});

test('partial wing and exhaust uploads reconstruct every changed component through sweep and rewind', () => {
  const jet = new FighterJet(getAircraft('tomcat'));
  try {
    const model = jet.group.getObjectByName('fighter-airframe')!;
    const attributes = meshes(model).flatMap(mesh => Object.values(mesh.geometry.attributes) as THREE.BufferAttribute[])
      .filter(attribute => attribute.usage === THREE.DynamicDrawUsage);
    const buffers = attributes.map(attribute => attribute.array.slice());
    for (const speed of [140, 225, 300, 160, 0]) {
      const versions = attributes.map(attribute => attribute.version);
      update(jet, speed);
      let full = 0, changed = 0;
      attributes.forEach((attribute, i) => {
        if (attribute.version !== versions[i]) {
          full += attribute.array.length;
          assert.ok(attribute.updateRanges.length);
          for (const { start, count } of attribute.updateRanges) {
            assert.ok(start >= 0 && count > 0 && start + count <= attribute.array.length);
            buffers[i].set(attribute.array.subarray(start, start + count), start);
            changed += count;
          }
          attribute.clearUpdateRanges();
        }
        assert.deepEqual(buffers[i], attribute.array);
      });
      assert.ok(changed > 0 && changed < full / 2);
    }
  } finally { disposeObject(jet.group); }
});

test('Tomcat contact hull tracks the actual moving model through banks and inverted flight without sharing mutable state', () => {
  const jet = new FighterJet(getAircraft('tomcat')); const source = airframeContactSource(frame), other = airframeContactSource(frame);
  assert.equal(typeof source, 'function'); assert.equal(typeof other, 'function');
  if (typeof source !== 'function' || typeof other !== 'function') return;
  const original = airframeContacts(frame).map(point => [...point]); const isolated = other(0).map(point => [...point]);
  const point = new THREE.Vector3();
  try {
    for (const speed of [0, 140, 200, 300, 0]) {
      update(jet, speed); const hull = source(speed);
      for (const pitch of [-0.4, 0, 0.4]) for (const bank of [0, 0.7, -0.7, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        const rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, 0, bank, 'YXZ')); let lowest = Infinity;
        for (const mesh of meshes(jet.group.getObjectByName('fighter-airframe')!)) {
          const vertices = mesh.geometry.getAttribute('position');
          for (let i = 0; i < vertices.count; i++) lowest = Math.min(lowest, point.fromBufferAttribute(vertices, i).applyMatrix4(rotation).y);
        }
        const contact = flightGroundClearance(pitch, bank, hull) + 0.065 + lowest;
        assert.ok(contact > 0.069 && contact < 0.1, `${speed}/${pitch}/${bank}: contact at ${contact}`);
      }
    }
    source(300);
    assert.deepEqual(other(0).map(point => [...point]), isolated, 'another flight keeps its own deployed hull');
    assert.deepEqual(airframeContacts(frame), original, 'the cached default hull stays unchanged');
    const clearance = (speed: number) => flightGroundClearance(0, Math.PI / 2, source(speed));
    const height = (clearance(0) + clearance(300)) / 2;
    for (const speed of [0, 300]) {
      const race = new Race(new Track(getStage('cloud-gates')), jet.vehicle); race.phase = 'racing';
      race.speed = speed; race.flight.roll = Math.PI / 2; race.position.y = height; race.update(1 / 60, idleControls());
      assert.equal(race.crashed, speed === 0, 'retracted wings clear the water where extended wings touch');
    }
  } finally { disposeObject(jet.group); }
});

test('a saved Tomcat replay reconstructs its variable wings from recorded speed, including rewinding', () => {
  const stage = getStage('cloud-gates'); const track = new Track({ ...stage, points: [{ x: 0, y: 40, z: 0 }, { x: 0, y: 40, z: -500 }] });
  const race = new Race(track, getAircraft('tomcat')); race.start(); race.phase = 'racing';
  for (let i = 1; i <= 4; i++) {
    race.elapsed = i; race.placeOnTrack(track.length * i / 4); race.speed = i < 2 ? 60 : 300;
    if (i === 4) race.phase = 'finished'; race.ghost.record(race, false, true);
  }
  const run = race.ghost.finish(race); assert.ok(run);
  race.start(); race.phase = 'racing'; race.spectating = true; race.ghost.setReplays([run]);
  const fleet = new GhostFleet();
  try {
    fleet.update(race, 0, race.position); const model = fleet.group.getObjectByName('fighter-airframe')!;
    for (const mesh of meshes(model)) assert.deepEqual(Object.keys(mesh.geometry.attributes), ['position']);
    assert.equal(model.userData.airframeId, 'tomcat'); const open = span(model);
    fleet.update(race, 2, race.position); assert.ok(span(model) < open * 0.7);
    fleet.update(race, 0, race.position); assert.ok(Math.abs(span(model) - open) < 1e-6);
    const jet = new FighterJet(race.vehicle);
    try { update(jet, 300); jet.setCrashed(true); update(jet, 0); assert.ok(span(jet.group) < open * 0.7, 'a crash freezes the current wings'); }
    finally { disposeObject(jet.group); }
  } finally { disposeObject(fleet.group); }
});
