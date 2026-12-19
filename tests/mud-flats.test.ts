import assert from 'node:assert/strict';
import test from 'node:test';
import { MOUNTAIN, MUD_FLATS, offroadStage } from '../src/content/free-roam.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { eventSelection } from '../src/content/modes.ts';
import { getOffroader } from '../src/content/vehicles.ts';
import { Suspension } from '../src/simulation/suspension.ts';
import { getStage } from '../src/content/stages.ts';
import { climbTrails } from '../src/simulation/climb-trails.ts';
import { marshSurface } from '../src/simulation/free-roam.ts';
import { marshHeight, marshMud, marshOffset, marshPosts, marshTrailX, MUD_STEP } from '../src/simulation/mud-flats.ts';

test('Reed Marsh is an off-road selection with its own scenery and vehicle preference', () => {
  assert.equal(getStage('mud-flats'), MUD_FLATS);
  assert.equal(offroadStage(undefined), MOUNTAIN);
  assert.equal(offroadStage('pine'), MOUNTAIN);
  const selection = eventSelection('free', 'mountain', MUD_FLATS.id, 'bison');
  assert.equal(selection.stage, MUD_FLATS);
  assert.equal(selection.vehicle.id, 'bison');
  assert.equal(landscapeStage(MUD_FLATS, 'desert'), MUD_FLATS);
  assert.equal(eventSelection('race', 'mountain', MUD_FLATS.id, 'bison').stage.freeRoam, undefined);
});

test('dry starts lead into distinct mud lanes and a marked main trail with firm banks', () => {
  const [shallow, trench, ridges] = climbTrails.map(t => t.x);
  for (const x of [0, shallow, trench, ridges]) {
    assert.equal(marshMud(x, 0), 0);
    assert.ok(Math.abs(marshHeight(x, 0)) < 1e-9);
    assert.equal(Math.abs(marshOffset(x, 0)), 0);
    if (x !== 0) assert.equal(Math.abs(marshOffset(x, -30)), 0);
  }
  assert.ok(marshMud(shallow, -30) < marshMud(ridges, -30));
  assert.ok(marshMud(ridges, -30) < marshMud(trench, -30));
  assert.ok(marshMud(trench, -30) > .95);
  for (const z of [-18, -120, -384, -600]) {
    const x = marshTrailX(z);
    assert.equal(Math.abs(marshOffset(x, z)), 0);
    assert.ok(marshMud(x, z) > marshMud(x + 8, z));
  }
  assert.ok(marshPosts.some(p => p.z === -9 && p.x === 6));
  assert.ok(marshPosts.every(p => Number.isFinite(marshSurface(p.x, p.z))));
});

test('marsh contacts use the terrain triangle diagonal across tile and origin boundaries', () => {
  for (const x of [-4113, -192, 0, 48, 192, 4095]) {
    const z = -192;
    const diagonal = (marshHeight(x + MUD_STEP, z) + marshHeight(x, z + MUD_STEP)) / 2;
    assert.equal(marshSurface(x + MUD_STEP / 2, z + MUD_STEP / 2), diagonal);
  }
});

// A flat support plane isolates tyre burial from the shape of the terrain.
// Only exercise the suspension solver, without a race, renderer or game loop.
function settle(x: number, speed = 0, effort = 1, frames = 180, id = 'ibex') {
  const suspension = new Suspension(getOffroader(id).suspension!, {
    definition: MUD_FLATS, surfaceHeight: () => 0,
  });
  const p = { x, y: 0, z: -30 };
  suspension.reset(p, 0);
  for (let n = 0; n < frames; n++) suspension.update(1/60, p, 0, 0, 0, speed, effort);
  return suspension;
}

test('mud progressively lowers the hubs and body, with greater burial at low speed and under power', () => {
  const shallow = settle(30), deep = settle(48);
  const early = settle(48, 0, 1, 30);
  assert.ok(early.burial > settle(48, 0, 0, 30).burial);
  assert.ok(early.burial < deep.burial);
  assert.ok(shallow.burial > 0 && shallow.burial < settle(66).burial);
  assert.ok(settle(66).burial < deep.burial);
  assert.ok(settle(48, 9).burial < deep.burial);
  assert.ok(deep.height < shallow.height - .2);
  for (const i of deep.wheels) {
    assert.ok(Math.abs(deep.height + deep.travel[i] + deep.sink[i]) < 1e-6);
    assert.ok(deep.sink[i] < deep.spec.radius);
    assert.ok(deep.wheelSpin(i, false) > 0);
  }
});

test('sink follows each wheel on four- and six-wheel chassis and clears on firm ground or recovery', () => {
  for (const id of ['ibex', 'behemoth']) {
    const rig = settle(39, 0, 1, 180, id);
    assert.ok(rig.roll < -.02);
    for (let i = 0; i < rig.wheels.length; i += 2) {
      assert.ok(rig.sink[i + 1] > rig.sink[i]);
      assert.equal(rig.wheelSpin(i, true), rig.wheelSpin(i + 1, true));
    }
    const dry = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 90; i++) rig.update(1/60, dry, 0, 0, 0);
    assert.equal(rig.burial, 0);
    assert.ok(Math.abs(rig.height) < .01);
    const stuck = settle(48, 0, -1, 60, id);
    assert.ok(stuck.wheelSpin(0, false) < 0);
    stuck.reset(dry, 0);
    assert.equal(stuck.burial, 0);
    assert.equal(stuck.wheelSpin(0, false), 0);
  }
});

test('buried tyres can stall in either direction and regain drive with low range and lockers', () => {
  const deep = settle(48), shallow = settle(30);
  assert.equal(deep.boostGrip, 0);
  assert.equal(shallow.boostGrip, 1);
  const dt = 1/60;
  for (const direction of [-1, 1]) {
    const impulse = direction * 5 * dt;
    assert.equal(deep.resistMud(impulse, dt, false, false, false), 0);
    assert.ok(shallow.resistMud(impulse, dt, false, false, false) * direction > 0);
    assert.ok(deep.resistMud(impulse, dt, true, true, true) * direction > 0);
  }
});

test('airborne wheels and non-marsh surfaces stay clear of mud', () => {
  const p = { x: 48, y: 2, z: -30 };
  for (const definition of [MUD_FLATS, MOUNTAIN]) {
    const rig = new Suspension(getOffroader('ibex').suspension!, { definition, surfaceHeight: () => 0 });
    rig.reset(p, 0);
    if (definition === MUD_FLATS) rig.height = 2;
    rig.update(1/60, p, 0, 0, 0, 0, 1);
    assert.equal(rig.burial, 0);
    assert.equal(rig.wheelSpin(0, false), 0);
  }
});
