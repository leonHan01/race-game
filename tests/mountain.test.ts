import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { eventSelection, raceSelection } from '../src/content/modes.ts';
import { OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Offroader, OFFROAD_INNER_LOCK } from '../src/render/offroader.ts';
import { SUMMIT_Z, trailX } from '../src/simulation/mountain.ts';
import { idleControls, Race } from '../src/simulation/race.ts';
import { Suspension, side, axle, wheelIndices } from '../src/simulation/suspension.ts';
import { Track } from '../src/simulation/track.ts';
import { freeDialog } from '../src/ui/free-ui.ts';

const near = (a: number, b: number, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const step = 1 / 60;

test('mountain selection isolates the garage and leaves classic routes intact', () => {
  const selection = eventSelection('free', 'mountain', 'pine', 'falcon');
  assert.equal(selection.stage, MOUNTAIN);
  const race = new Race(new Track(selection.stage), selection.vehicle);
  assert.ok(race.isMountain && race.isFree);
  assert.equal(race.opponents.cars.length, 0);
  assert.equal(race.vehicle.id, 'ibex');
  const html = freeDialog('garage', race)!;
  for (const vehicle of OFFROAD_VEHICLES) {
    assert.ok(html.includes('data-vehicle="' + vehicle.id + '"'));
    assert.equal(raceSelection('mountain', 'pine', vehicle.id).vehicle, vehicle);
    assert.equal(raceSelection('classic', MOUNTAIN.id, vehicle.id).vehicle.id, 'falcon');
  }
  assert.equal(eventSelection('race', 'mountain', 'pine', 'lynx').mode, 'classic');
});

test('mountain mesh and tyre surface agree across recycled tiles and the snow pass', () => {
  const root = new THREE.Group(), world = buildFreeWorld(root, MOUNTAIN), track = new Track(MOUNTAIN);
  const tiles = root.children.filter(m => m.name === 'free-terrain');
  assert.equal(tiles.length, 25);
  for (const z of [0, -192.1, SUMMIT_Z, 193.05]) {
    const x = trailX(z);
    world.update(x, z, false);
    root.updateMatrixWorld();
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 300, z), new THREE.Vector3(0, -1, 0));
    near(ray.intersectObjects(tiles)[0].point.y, track.surfaceHeight(x, z), .0001);
  }
  assert.ok(track.surfaceHeight(trailX(SUMMIT_Z), SUMMIT_Z) > 165);
  disposeObject(root);
});

for (const vehicle of OFFROAD_VEHICLES) {
  const spec = vehicle.suspension!;
  const corners = wheelIndices(spec);
  test(vehicle.id + ' wheel openings clear the tread throughout suspension travel', async () => {
    const bytes = readFileSync(new URL('../public/offroad/' + vehicle.id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    const body = scene.getObjectByName(vehicle.id + '_body')!;
    near(body.position.y, spec.radius + spec.lift);
    const paint = body.children.find(child => child instanceof THREE.Mesh &&
      child.material.name === 'Paint_' + vehicle.id) as THREE.Mesh | undefined;
    assert.ok(paint?.material instanceof THREE.MeshPhysicalMaterial && paint.material.clearcoat > 0);
    const angles = Array.from({ length: 13 }, (_, i) => (i - 6) * OFFROAD_INNER_LOCK / 6);
    const rearAngles = spec.crawler ? angles : angles.map(a => Math.atan(Math.tan(a) * spec.rearSteer));
    // Check the swept core of the tyre, excluding its rounded shoulders.
    // Wheel travel is continuous, sampled at straight-ahead and angled lock.
    body.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const pos = child.geometry.getAttribute('position');
      for (let j = 0; j < pos.count; j++) {
        const dx = Math.abs(pos.getX(j)) - spec.halfTrack;
        const y = pos.getY(j) + spec.lift;
        const z = Math.abs(pos.getZ(j));
        const dz = spec.axles === 3 && z < spec.halfBase/2 ? z : z - spec.halfBase;
        const dy = Math.max(0, y - spec.bump, -y - spec.droop);
        if (dy >= spec.radius || Math.abs(dz) > spec.radius + spec.width * .5) continue;
        for (const a of pos.getZ(j) < 0 ? angles : rearAngles) {
          const across = dx * Math.cos(a) - dz * Math.sin(a);
          const along = dz * Math.cos(a) + dx * Math.sin(a);
          if (Math.abs(across) < spec.width * .46)
            assert.ok(Math.hypot(dy, along) > spec.radius - .015, vehicle.id + ' ' + child.material.name);
        }
      }
    });
    disposeObject(scene);
  });

  test(vehicle.id + ' settles on a compound incline and absorbs isolated bumps', () => {
    let bump = 0;
    const p = { x: 0, y: 0, z: 0 };
    const chassis = new Suspension(spec, {
      surfaceHeight: (x, z) => x * .16 - z * .24 + (x < 0 && z < 0 ? bump : 0),
    });
    chassis.reset(p, 0);
    const tick = (count: number, forward = 0, right = 0) => {
      for (let i = 0; i < count; i++) chassis.update(step, p, 0, forward, right);
    };
    tick(120);
    const { pitch, roll, height } = chassis;
    near(Math.tan(pitch), .24, .001);
    near(Math.tan(roll), .16 * Math.cos(pitch), .001);
    assert.equal(chassis.contacts, spec.axles === 3 ? 6 : 4);
    bump = .14;
    tick(1);
    assert.ok(chassis.travel[0] > .08 && chassis.travel[1] < .02);
    assert.ok(chassis.height < height + .03);
    bump = 0;
    tick(120);
    near(chassis.height, height, .0001);
    tick(60, 5, 4);
    assert.ok(chassis.pitch > pitch && chassis.roll > roll);
    tick(60, -7, -5);
    assert.ok(chassis.pitch < pitch && chassis.roll < roll);
    tick(180);
    near(chassis.roll, roll, .0001);
    near(chassis.pitch, pitch, .0001);
  });

  test(vehicle.id + ' droops in flight, bottoms out safely and settles without jitter', () => {
    let ground = 0;
    const p = { x: 0, y: 0, z: 0 };
    const chassis = new Suspension(spec, { surfaceHeight: () => ground });
    chassis.reset(p, 0);
    ground = -1.6;
    chassis.update(step, p, 0, 0, 0);
    assert.equal(chassis.contacts, 0);
    assert.ok(chassis.travel.every(v => v === -spec.droop));
    let peak = 0;
    for (let i = 0; i < 240; i++) {
      chassis.update(step, p, 0, 0, 0);
      peak = Math.max(peak, ...chassis.travel);
      assert.ok(chassis.travel.every(v => v >= -spec.droop && v <= spec.bump));
      assert.ok(chassis.height + chassis.travel[0] >= ground - 1e-7);
    }
    assert.ok(peak >= spec.bump * .65);
    near(chassis.height, ground);
    near(chassis.velocity, 0);
    assert.equal(chassis.contacts, spec.axles === 3 ? 6 : 4);
  });

  test(vehicle.id + ' Blender hubs match suspension, steering and world contact positions', async () => {
    const file = readFileSync(new URL('../public/offroad/' + vehicle.id + '.glb', import.meta.url));
    const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    const hubs = corners.map(i => gltf.scene.getObjectByName(vehicle.id + '_hub' + i)!);
    for (const i of corners) {
      for (const [part, child] of hubs[i].children.entries()) {
        assert.ok(child instanceof THREE.Mesh && child.geometry === (hubs[0].children[part] as THREE.Mesh).geometry);
      }
      near(hubs[i].position.x, side(i) * spec.halfTrack);
      near(hubs[i].position.z, axle(i) * spec.halfBase);
      near(hubs[i].position.y, spec.radius);
      const bounds = new THREE.Box3().setFromObject(hubs[i]);
      near(bounds.min.y, 0, .004);
      near(bounds.max.x - bounds.min.x, spec.width, .035);
      assert.ok(bounds.max.y < 2 * spec.radius + .006);
      assert.ok(bounds.max.y > 2 * spec.radius - .006);
    }
    // Supply the local GLB to the model adapter without a browser or renderer.
    const original = GLTFLoader.prototype.loadAsync;
    GLTFLoader.prototype.loadAsync = async () => gltf;
    const root = new THREE.Group();
    try {
      const car = new Offroader(vehicle);
      root.add(car.group);
      await Promise.resolve();
      assert.equal(car.loadError, false);
      assert.equal(car.wheels[0].children[0], hubs[0]);
      const track = new Track(MOUNTAIN);
      const race = new Race(track, vehicle);
      const timeline = new RaceTimeline(race);
      race.phase = 'racing';
      for (let n = 0; n < 180; n++) timeline.advance(step, { ...idleControls(), throttle: true, steering: .12 });
      const pose = timeline.pose;
      car.group.rotation.set(pose.pitch, pose.heading + pose.driftAngle, pose.suspension!.roll, 'YXZ');
      car.group.position.copy(pose.position);
      car.articulate(pose, (x, z) => track.surfaceHeight(x, z));
      car.update(5, 1, 0, false, false, step);
      for (const i of corners) {
        const caliper = car.hubs[i].getObjectByName(vehicle.id + '_caliper' + i)!;
        assert.equal(caliper.parent, car.hubs[i]);
        near(caliper.position.x, side(i) * spec.width * .371 / 2);
        near(caliper.position.y, 0);
        near(caliper.position.z, 0);
        near(caliper.rotation.x, 0);
        assert.ok(car.wheels[i].rotation.x < 0);
      }
      assert.ok(car.hubs[1].rotation.y < car.hubs[0].rotation.y);
      if (vehicle.id === 'titan') {
        assert.ok(car.hubs[3].rotation.y > 0);
        car.update(22, 1, 0, false, false, step);
        near(car.hubs[3].rotation.y, 0);
        for (const [name, i] of [['front-axle', 0], ['rear-axle', 2]] as const) {
          const beam = car.group.getObjectByName(name)!;
          beam.updateMatrix();
          for (const sign of [-1, 1]) {
            const end = new THREE.Vector3(0, sign * .5, 0).applyMatrix4(beam.matrix);
            near(end.distanceTo(car.hubs[sign < 0 ? i : i+1].position), 0);
          }
        }
      } else if (spec.rearSteer) assert.ok(car.hubs[3].rotation.y > 0);
      else near(car.hubs[3].rotation.y, 0);
      for (const sign of [-1, 1]) {
        car.update(4, sign, sign * .9, false, false, step);
        const inner = sign > 0 ? 1 : 0;
        near(car.hubs[inner].rotation.y, -sign * OFFROAD_INNER_LOCK);
        assert.ok(Math.abs(car.hubs[inner ^ 1].rotation.y) < OFFROAD_INNER_LOCK);
      }
      for (const hub of car.hubs) {
        const p = hub.getWorldPosition(new THREE.Vector3());
        assert.ok(p.y - spec.radius >= track.surfaceHeight(p.x, p.z) - .001);
      }
      race.pause();
      const before = structuredClone(pose.suspension);
      timeline.advance(.09, idleControls());
      assert.deepEqual(pose.suspension, before);
      race.resume(); race.recover(); timeline.reset();
      assert.deepEqual(pose.suspension!.travel, race.suspension!.travel);
      near(race.suspension!.velocity, 0);
    } finally {
      GLTFLoader.prototype.loadAsync = original;
      disposeObject(root);
    }
  });
}

test('approaching the pass records the climb without ending free exploration', () => {
  const race = new Race(new Track(MOUNTAIN));
  race.phase = 'racing';
  race.position.z = SUMMIT_Z;
  race.position.x = trailX(SUMMIT_Z);
  race.suspension!.reset(race.position, 0);
  race.update(step, idleControls());
  assert.equal(race.reachedPass, true);
  assert.equal(race.phase, 'racing');
  race.recover();
  assert.equal(race.reachedPass, true);
  near(race.position.z, 0);
  race.reset();
  assert.equal(race.reachedPass, false);
});

test('marked climb stays supported at 72 km/h while the suspension works over the gravel', () => {
  const track = new Track(MOUNTAIN);
  for (const vehicle of OFFROAD_VEHICLES) {
    const suspension = new Suspension(vehicle.suspension!, track);
    const p = { x: 0, y: 0, z: 0 };
    suspension.reset(p, 0);
    let maxDifferential = 0;
    while (p.z > SUMMIT_Z) {
      const gradient = (trailX(p.z + 1) - trailX(p.z - 1)) / 2;
      p.z -= 20 * step / Math.hypot(1, gradient);
      p.x = trailX(p.z);
      const yaw = Math.atan((trailX(p.z + 1) - trailX(p.z - 1)) / 2);
      suspension.update(step, p, yaw, 0, 0);
      assert.ok(suspension.contacts >= 2, vehicle.id + ' lost support near ' + p.z);
      maxDifferential = Math.max(maxDifferential, Math.abs(suspension.travel[0] - suspension.travel[1]));
    }
    assert.ok(maxDifferential > .03);
  }
});
