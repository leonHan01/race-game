import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getAircraft } from '../src/content/aircraft.ts';
import { airframeContactSource, getAirframe } from '../src/content/airframes.ts';
import { LONGBOARD, getVehicle } from '../src/content/vehicles.ts';
import { RaceTimeline, type VehiclePose } from '../src/presentation.ts';
import { FighterJet } from '../src/render/fighter-jet.ts';
import { FlightView } from '../src/render/flight-view.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { DOWNHILL_STAGE, getStage } from '../src/content/stages.ts';
import { SKYBOARD } from '../src/content/skyboard.ts';
import { Race, idleControls, type Controls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { idleLongboardPose, type LongboardPose } from '../src/simulation/longboard-motion.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { flightGroundClearance } from '../src/simulation/flight.ts';
import { aircraftThumbnail } from '../src/ui/aircraft-thumbnail.ts';

const board = getAircraft('skyboard');
const frame = getAirframe(board.id);

test('the hangar offers a rider and twin jets without road wheels or a cockpit', t => {
  assert.equal(board.id, 'skyboard');
  assert.notEqual(getVehicle(board.id).id, board.id);
  assert.ok(aircraftThumbnail(board).includes('src="/aircraft/skyboard.webp"'));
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

test('skyboard and downhill rigs match joint for joint across stance, carving, braking, push and tuck', t => {
  const jet = new FighterJet(board);
  const downhill = new LongboardRider(undefined, { ...LONGBOARD, board: { ...LONGBOARD.board!, ...SKYBOARD.deck } });
  t.after(() => { disposeObject(jet.group); disposeObject(downhill.group); });
  const pivot = jet.group.getObjectByName('skyboard-pivot')!;
  const helmet = jet.group.getObjectByName('full-face-helmet')!;
  const neutral = helmet.position.clone();
  function compare(values: Partial<LongboardPose>, steering = 0, angle = 0) {
    const state = { ...idleLongboardPose(), ...values };
    for (const model of [jet, downhill]) model.update(24, steering, angle, false, false, 1 / 60, false, false, state);
    assert.equal(pivot.rotation.y, state.stanceYaw + angle);
    assert.equal(pivot.rotation.z, downhill.suspension.rotation.z);
    assert.equal(jet.group.rotation.y, 0);
    assert.equal(jet.exhaust.group.rotation.y, 0);
    for (const name of ['rider-pelvis', 'rider-torso', 'full-face-helmet', 'left-foot', 'right-foot', 'left-slide-glove', 'right-slide-glove']) {
      const a = jet.group.getObjectByName(name)!, b = downhill.group.getObjectByName(name)!;
      assert.ok(a.position.distanceTo(b.position) < 1e-7, name);
      assert.ok(a.quaternion.angleTo(b.quaternion) < 1e-6, name);
    }
  }
  compare({});
  const cruising = helmet.position.clone();
  compare({});
  assert.ok(helmet.position.distanceTo(cruising) > 0, 'glide continues with unchanged controls');
  for (const stanceYaw of [0, Math.PI]) {
    compare({ stanceYaw, tuck: 1 });
    assert.ok(helmet.position.y < neutral.y - .4);
    compare({ stanceYaw, push: 1, pushPhase: 2 });
    compare({ stanceYaw, footbrake: 1 });
    for (const side of [-1, 1]) {
      compare({ stanceYaw, carve: side }, side);
      assert.ok(helmet.position.y < neutral.y - .35);
      compare({ stanceYaw, slide: 1, handsDown: 1, supportSide: -side }, side, -side * 1.1);
      compare({ stanceYaw, slide: 1 }, side, -side * .62);
    }
  }
  compare({ stanceYaw: Math.PI / 2, switchWeight: 1, switchLead: -.5 });
});

function flight(speed: number) {
  const race = new Race(new Track(getStage('cloud-gates')), board);
  race.phase = 'racing'; race.speed = speed;
  return race;
}

test('identical inputs and speed give both boards the same steering and pose through a reversal', () => {
  const air = flight(24), ground = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  ground.phase = 'racing';
  for (const steering of [1, -1, 0]) for (let i = 0; i < 12; i++) {
    ground.speed = air.speed;
    const input = { ...idleControls(), steering };
    ground.update(1 / 60, input); air.update(1 / 60, input);
    assert.equal(air.steerVisual, ground.steerVisual);
    assert.deepEqual(air.longboardPose, ground.longboardPose);
  }
});

test('skyboard controls animate during flight, prioritize braking and never convert a slide to lift', () => {
  const drive = (race: Race, input: Partial<Controls>, ticks = 36) => {
    for (let i = 0; i < ticks; i++) race.update(1 / 60, { ...idleControls(), ...input });
  };
  const race = flight(0);
  drive(race, { throttle: true }, 27);
  assert.ok(race.longboardPose.pushPhase > 0);
  drive(race, { nitro: true });
  assert.ok(race.tucking && race.boosting && race.longboardPose.tuck > .9);
  drive(race, { steering: -1, throttle: true }, 60);
  assert.ok(race.longboardPose.carve < -.95);
  for (const kind of ['hand', 'cross', 'standup'] as const) {
    const check = flight(60);
    check.longboard.chooseBrake = () => kind === 'hand' ? 'hand' : 'cross';
    const height = check.position.y;
    drive(check, { throttle: true, nitro: true, steering: 1, drift: kind !== 'standup', standupSlide: true });
    assert.equal(check.position.y, height);
    assert.ok(check.speed < 60 && check.driftAngle < 0 && !check.boosting);
    assert.equal(check.longboard.style, kind === 'standup' ? 'standup' : 'low');
    assert.equal(check.longboardPose.carve > .8, kind === 'hand');
    drive(check, { brake: true, drift: true, lift: 1 });
    assert.ok(check.position.y > height && check.longboardPose.footbrake > .9);
    assert.equal(check.longboard.style, 'none');
  }
});

test('skyboard switch stays independent of flight yaw, interpolates, pauses and survives replay', () => {
  const race = flight(55), timeline = new RaceTimeline(race);
  assert.ok(race.airborne && race.switchLongboardStance());
  const heading = race.heading;
  for (let i = 0; i < 27; i++) timeline.advance(1 / 60, idleControls());
  const angle = Math.abs(timeline.pose.longboardPose.stanceYaw);
  assert.ok(angle > 1 && angle < Math.abs(race.longboardPose.stanceYaw));
  race.pause(); timeline.advance(.1, idleControls());
  assert.equal(Math.abs(timeline.pose.longboardPose.stanceYaw), angle);
  race.resume();
  for (let i = 0; i < 33; i++) timeline.advance(1 / 60, idleControls());
  assert.equal(race.longboard.stance, 'switch');
  assert.ok(Math.abs(race.heading - heading) < 1e-8);
  race.ghost.record(race, false, true);
  race.phase = 'finished';
  const run = race.ghost.finish(race)!;
  race.ghost.setReplays([run]);
  const replay = race.ghost.sample(race.elapsed)!;
  assert.equal(Math.abs(replay.longboardPose!.stanceYaw), Math.PI);
  assert.ok(Math.abs(replay.yaw - heading) < 1e-8);
  race.phase = 'racing'; race.recover();
  assert.equal(race.longboard.stance, 'switch');
  race.reset(); assert.equal(race.longboard.stance, 'regular');
});

test('skyboard contact follows the turbine floor and lowers the inverted envelope in a tuck', t => {
  const jet = new FighterJet(board); t.after(() => disposeObject(jet.group));
  const race = flight(25);
  const contacts = airframeContactSource(frame, race.longboard);
  assert.ok(typeof contacts === 'function');
  const box = new THREE.Box3().setFromObject(jet.group.getObjectByName('fighter-airframe')!, true);
  assert.ok(Math.abs(flightGroundClearance(0, 0, contacts(0)) + box.min.y - .015) < .005);
  const upright = flightGroundClearance(0, Math.PI, contacts(0));
  assert.ok(Math.abs(upright - box.max.y - .015) < .03);
  race.longboardPose.tuck = 1;
  assert.ok(flightGroundClearance(0, Math.PI, contacts(25)) < upright - .45);
});

for (const id of ['skyboard', 'carpet', 'cloud', 'sword'] as const) test(id + ' chase camera keeps the rider in view during climbing and diving rolls', () => {
  const view = new FlightView(), look = new THREE.Vector3(), pixel = new THREE.Vector3();
  const contacts = airframeContactSource(getAirframe(id));
  assert.ok(typeof contacts === 'function');
  for (const aspect of [.45, 16 / 9]) for (const pitch of [-.48, 0, .48]) {
    const camera = new THREE.PerspectiveCamera(62, aspect, 2, 6500);
    for (let i = 0; i < 24; i++) {
      const roll = Math.PI * i / 12;
      const pose = { position: { x: 0, y: 0, z: 0 }, heading: 0, steerVisual: 0, speed: 0, pitch, flightRoll: roll } as VehiclePose;
      view.frame(pose, camera.position, look, false, aspect, 0, 0, false, id);
      camera.lookAt(look); camera.updateMatrixWorld();
      const rotation = new THREE.Euler(pitch, 0, roll, 'YXZ');
      for (const point of contacts(0)) {
        pixel.set(...point).applyEuler(rotation); pixel.y += .065; pixel.project(camera);
        assert.ok(Math.max(Math.abs(pixel.x), Math.abs(pixel.y), Math.abs(pixel.z)) < 1, `${aspect}, ${pitch}, ${roll}: ${pixel.toArray()}`);
      }
    }
  }
});
