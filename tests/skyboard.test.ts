import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getAircraft } from '../src/content/aircraft.ts';
import { airframeContactSource, getAirframe } from '../src/content/airframes.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import type { VehiclePose } from '../src/presentation.ts';
import { FighterJet } from '../src/render/fighter-jet.ts';
import { FlightView } from '../src/render/flight-view.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { flightGroundClearance } from '../src/simulation/flight.ts';
import { aircraftThumbnail } from '../src/ui/aircraft-thumbnail.ts';

const board = getAircraft('skyboard');
const frame = getAirframe(board.id);

test('the hangar offers a rider and twin jets without road wheels or a cockpit', t => {
  assert.equal(board.id, 'skyboard');
  assert.notEqual(getVehicle(board.id).id, board.id);
  assert.match(aircraftThumbnail(board), /data-part="rider"/);
  const jet = new FighterJet(board); t.after(() => disposeObject(jet.group));
  assert.ok(jet.group.getObjectByName('downhill-athlete'));
  assert.ok(jet.group.getObjectByName('skyboard-deck'));
  assert.equal(jet.group.getObjectByName('urethane-wheel'), undefined);
  assert.equal(jet.group.getObjectByName('fighter-canopy'), undefined);
  assert.equal(jet.exhaust.group.children.length, 2);
  jet.exhaust.update(true, 150, .1);
  jet.setCrashed(true);
  assert.equal(jet.exhaust.group.visible, false);
  assert.equal(jet.group.getObjectByName('fighter-navigation-lights')!.visible, false);
  jet.setCrashed(false);
  assert.equal(jet.group.getObjectByName('fighter-navigation-lights')!.visible, true);
});

test('skyboard rider leads with the left foot, stands sideways and looks down the flight path', t => {
  const jet = new FighterJet(board); t.after(() => disposeObject(jet.group));
  const part = (name: string) => jet.group.getObjectByName(name)!;
  const forward = (name: string) => new THREE.Vector3(0, 0, -1).applyQuaternion(part(name).quaternion);
  for (const steering of [-1, 0, 1]) {
    jet.update(250, steering, 0, false, false, 0);
    assert.ok(part('left-foot').position.z < -.3 && part('right-foot').position.z > .3);
    assert.ok(forward('left-foot').x > .9 && forward('left-foot').z < -.25);
    assert.ok(forward('right-foot').x > .99);
    assert.ok(forward('rider-pelvis').x > .99 && forward('rider-torso').x > .97);
    assert.ok(part('left-upper-arm').position.z < part('right-upper-arm').position.z - .3);
    jet.group.rotation.set(.34, 1.2, -.7 * steering + Math.PI, 'YXZ');
    jet.group.updateMatrixWorld(true);
    const sight = new THREE.Vector3(0, 0, -1).transformDirection(part('full-face-helmet').matrixWorld);
    const flight = new THREE.Vector3(0, 0, -1).transformDirection(jet.group.matrixWorld);
    assert.ok(sight.distanceTo(flight) < 1e-6);
  }
});

test('the rider stands upright with both feet planted at all speeds and through banked turns', t => {
  const jet = new FighterJet(board); t.after(() => disposeObject(jet.group));
  const contacts = airframeContactSource(frame);
  assert.ok(typeof contacts === 'function');
  const helmet = jet.group.getObjectByName('full-face-helmet')!;
  const hips = jet.group.getObjectByName('rider-pelvis')!;
  const torso = jet.group.getObjectByName('rider-torso')!;
  const standing = helmet.position.y;
  assert.ok(standing > 1.6);
  const box = new THREE.Box3();
  for (const speed of [0, 25, 50, 90, 115, 145, 175, 210, 280, 325]) {
    for (const steering of [-1, -.5, 0, .5, 1]) {
      jet.update(speed, steering, 0, false, false, 0);
      jet.group.updateMatrixWorld(true);
      for (const side of ['left', 'right']) {
        box.setFromObject(jet.group.getObjectByName(side + '-foot')!, true);
        assert.ok(Math.abs(box.min.y - .16) < .008, `${side} sole at ${box.min.y} (${speed}, ${steering})`);
      }
      assert.ok(hips.position.y > 1.04);
      assert.ok(Math.abs(helmet.position.y - standing) < .01);
      assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(torso.quaternion).y > .99);
      if (speed > 50 && Math.abs(steering) === 1) assert.ok(hips.position.x * steering > .035);
      const hull = contacts(speed, steering);
      box.setFromObject(jet.group.getObjectByName('fighter-airframe')!, true);
      assert.ok(Math.abs(flightGroundClearance(0, 0, hull) + box.min.y - .015) < .005);
      assert.ok(Math.abs(flightGroundClearance(0, Math.PI, hull) - box.max.y - .015) < .012,
        `helmet clearance (${speed}, ${steering})`);
    }
  }
  jet.update(0, 0, 0, false, false, 0);
  assert.equal(helmet.position.y, standing);
});

test('skyboard chase camera keeps the rider in view during climbing and diving rolls', () => {
  const view = new FlightView(), look = new THREE.Vector3(), pixel = new THREE.Vector3();
  const contacts = airframeContactSource(frame);
  assert.ok(typeof contacts === 'function');
  for (const aspect of [.45, 16 / 9]) for (const pitch of [-.48, 0, .48]) {
    const camera = new THREE.PerspectiveCamera(62, aspect, 2, 6500);
    for (let i = 0; i < 24; i++) {
      const roll = Math.PI * i / 12;
      const pose = { position: { x: 0, y: 0, z: 0 }, heading: 0, steerVisual: 0, speed: 0, pitch, flightRoll: roll } as VehiclePose;
      view.frame(pose, camera.position, look, false, aspect, 0, 0, false, true);
      camera.lookAt(look); camera.updateMatrixWorld();
      const rotation = new THREE.Euler(pitch, 0, roll, 'YXZ');
      for (const point of contacts(0)) {
        pixel.set(...point).applyEuler(rotation); pixel.y += .065; pixel.project(camera);
        assert.ok(Math.max(Math.abs(pixel.x), Math.abs(pixel.y), Math.abs(pixel.z)) < 1, `${aspect}, ${pitch}, ${roll}: ${pixel.toArray()}`);
      }
    }
  }
});
