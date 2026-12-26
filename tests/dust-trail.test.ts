import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { landscapeStage } from '../src/content/landscapes.ts';
import { getStage } from '../src/content/stages.ts';
import { BodyDamage } from '../src/simulation/body-damage.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { DustCell, SMOKE_FLAG, TYRE_FLAG } from '../src/render/dust-atlas.ts';
import { DustTrail, type HelmetPlumes } from '../src/render/dust-trail.ts';
import { FragmentMotion } from '../src/simulation/fragment-motion.ts';
import { freeGroundSampler } from '../src/render/free-ground.ts';
import { creekX } from '../src/simulation/mountain.ts';
import type { Race } from '../src/simulation/race.ts';
import type { VehiclePose } from '../src/presentation.ts';
import type { Weather } from '../src/settings.ts';

// Only CPU-side instance buffers, with synthetic wheel contacts and no game loop.
function fixture(surfaceCode = 'GRAVEL') {
  const dust = new DustTrail();
  const camera = new THREE.PerspectiveCamera();
  camera.position.z = 15;
  const frame = { x: 0, y: 0, z: 0, rx: 1, rz: 0, tx: 0, tz: -1, heading: 0 };
  const definition = { surfaceCode, roadWidth: 10, theme: { road: '#bc875e', shoulder: '#a47556' } };
  const race = { track: { definition }, vehicle: { suspension: { droop: 0.3 } }, rearWheelSlip: 0 } as Race;
  const pose = { speed: 36, travelHeading: 0, driftAngle: 0, airborne: false } as VehiclePose;
  const left = new THREE.Vector3(-1, 0, 0), right = new THREE.Vector3(1, 0, 0);
  const step = (dt: number, low = false, weather?: Weather, sampleGround?: ReturnType<typeof freeGroundSampler>, jet?: HelmetPlumes) =>
    dust.update(race, pose, frame, left, right, camera, dt, low, weather, sampleGround, undefined, undefined, jet);
  const matrix = new THREE.Matrix4();
  const instance = (i: number) => {
    dust.mesh.getMatrixAt(i, matrix);
    return { x: matrix.elements[12], y: matrix.elements[13], cell: dust.mesh.geometry.getAttribute('dustCell').getX(i), z: matrix.elements[14], size: new THREE.Vector3().setFromMatrixScale(matrix).x,
      opacity: dust.mesh.geometry.getAttribute('color').getW(i) };
  };
  return { dust, mesh: dust.mesh, camera, race, pose, left, right, step, instance };
}

test('drifting cars leave two expanding white trails that fade after grip returns', () => {
  function trail(surface: string, low: boolean) {
    const { race, pose, mesh, step, instance, left, right } = fixture(surface);
    Object.assign(race, { vehicleMode: 'car' });
    step(.1, low);
    assert.equal(mesh.count, 0);
    Object.assign(race, { drifting: true, rearWheelSlip: 1 });
    pose.driftAngle = -.6;
    for (let i = 0; i < 12; i++) {
      left.z = right.z = -i * .6;
      step(1/60, low);
    }
    const count = mesh.count, colors = mesh.geometry.getAttribute('color');
    assert.ok(count >= 4);
    const puffs = Array.from({ length: count }, (_, i) => instance(i));
    for (const side of [-1, 1]) assert.ok(puffs.some(p => p.x * side > .9 && p.z < -5));
    for (const [i, p] of puffs.entries()) {
      assert.ok(p.cell & SMOKE_FLAG);
      assert.deepEqual([colors.getX(i), colors.getY(i), colors.getZ(i)], [1, 1, 1]);
      assert.ok(p.opacity > .5);
    }
    Object.assign(race, { drifting: false, rearWheelSlip: 0 });
    pose.driftAngle = 0;
    step(0, low);
    assert.deepEqual(instance(0), puffs[0]);
    step(.5, low);
    assert.equal(mesh.count, count);
    assert.ok(instance(0).size > puffs[0].size && instance(0).opacity < puffs[0].opacity);
    step(1, low);
    assert.equal(mesh.count, 0);
    return count;
  }
  for (const surface of ['ASPHALT', 'CONCRETE']) assert.ok(trail(surface, true) < trail(surface, false));
});

test('tyre smoke starts flat, rolls up with the original slip and thins on the unloaded side', () => {
  const { race, pose, mesh, step, instance } = fixture('ASPHALT');
  Object.assign(race, { vehicleMode: 'car', drifting: true, rearWheelSlip: 1, ride: { load: [1, 1, .16, 1.2] } });
  pose.driftAngle = .6;
  const aspect = () => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(1, matrix);
    const scale = new THREE.Vector3().setFromMatrixScale(matrix);
    return scale.y / scale.x;
  };
  step(.001);
  assert.equal(mesh.count, 2);
  assert.ok(instance(1).cell & TYRE_FLAG);
  assert.ok(instance(1).y < .1 && aspect() < .7);
  assert.ok(instance(1).opacity > instance(0).opacity);
  pose.airborne = true;
  pose.travelHeading = Math.PI;
  pose.driftAngle = -.6;
  step(.4);
  assert.ok(instance(1).y > .5 && aspect() > .8);
  assert.ok(instance(1).x > 1.8 && instance(1).z > 0);
});

test('car smoke respects rear tyre contact and mixes with dry dust only', () => {
  function cells(surface: string, rain = false, airborne = false) {
    const { race, pose, step, instance, mesh } = fixture(surface);
    Object.assign(race, { vehicleMode: 'car', drifting: true, rearWheelSlip: 1, ride: { load: [1, 1, 0, 1] } });
    Object.assign(pose, { driftAngle: .55, airborne });
    step(.1, false, { rain, night: false });
    return Array.from({ length: mesh.count }, (_, i) => instance(i));
  }
  const dust = cells('HARDPACK');
  assert.ok(dust.some(p => p.cell & SMOKE_FLAG));
  assert.ok(dust.some(p => !(p.cell & SMOKE_FLAG)));
  assert.ok(dust.every(p => p.x > 0));
  assert.equal(cells('ASPHALT', false, true).length, 0);
  for (const spray of [cells('ASPHALT', true), cells('SNOW')]) {
    assert.ok(spray.length && spray.every(p => !(p.cell & SMOKE_FLAG)));
  }
});

test('cross slide emits dense white smoke from four wheel contacts, then leaves the wake to fade', () => {
  const trail = (low: boolean) => {
    const { dust, mesh, race, pose, left, right, camera, instance } = fixture('ASPHALT');
    const frame = { x: 0, y: 0, z: 0, rx: 1, rz: 0, tx: 0, tz: -1, heading: 0 };
    Object.assign(race, { isLongboard: true, longboard: { crossBraking: true } });
    Object.assign(pose, { position: new THREE.Vector3(), speed: 24 });
    const wheels = [-.5, -.36, .36, .5].map(x => new THREE.Vector3(x, 0, x * .45));
    const step = (dt: number, emitting = true, reduced = false, helmet?: HelmetPlumes) => dust.update(race, pose, frame, left, right, camera,
      dt, low, undefined, undefined, undefined, undefined, helmet, reduced, emitting ? wheels : undefined);
    step(1/60);
    assert.equal(mesh.count, 0, 'no lateral slip');
    pose.driftAngle = 1.18;
    step(1/60, true, true);
    assert.equal(mesh.count, 0);
    step(.001);
    assert.equal(mesh.count, 4);
    for (let i = 0; i < 4; i++) {
      const p = instance(i);
      assert.ok(Math.abs(p.x - wheels[i].x) < .01 && Math.abs(p.z - wheels[i].z) < .01 && p.y < .06);
    }
    for (let i = 0; i < 12; i++) {
      for (const wheel of wheels) wheel.z -= .4;
      step(1/60);
    }
    const count = mesh.count;
    assert.ok(count >= 24 && instance(0).size > 1);
    const colors = mesh.geometry.getAttribute('color');
    for (let i = 0; i < count; i++) {
      assert.ok(instance(i).cell & SMOKE_FLAG);
      assert.equal(new THREE.Color().fromBufferAttribute(colors, i).getHex(), 0xffffff);
    }
    const frozen = mesh.instanceMatrix.array.slice();
    step(0);
    assert.deepEqual(mesh.instanceMatrix.array, frozen);
    const jet = { point: new THREE.Vector3(0, 1.2, -5), color: new THREE.Color('#00c4ff'), outward: new THREE.Vector3(1, 0, 0) };
    step(.001, true, false, { right: jet });
    assert.equal(new THREE.Color().fromBufferAttribute(colors, mesh.count - 1).getHex(), jet.color.getHex());
    const combined = mesh.count;
    step(0, false);
    assert.equal(mesh.count, combined - 1, 'turning off helmet smoke leaves wheel smoke intact');
    step(.1, false);
    assert.ok(mesh.count > 0 && mesh.count < combined);
    step(1.2, false);
    assert.equal(mesh.count, 0);
    return count;
  };
  assert.ok(trail(false) > trail(true));
});

test('longboard wheel and foot braking keep white smoke across the high-speed threshold', () => {
  for (const low of [false, true]) {
    const { dust, mesh, race, pose, left, right, camera, instance } = fixture('ASPHALT');
    const frame = { x: 0, y: 0, z: 0, rx: 1, rz: 0, tx: 0, tz: -1, heading: 0 };
    const motion = { crossBraking: true };
    Object.assign(race, { isLongboard: true, longboard: motion });
    Object.assign(pose, { position: new THREE.Vector3(), speed: 50, driftAngle: 1.18 });
    const wheels = [-.5, -.36, .36, .5].map(x => new THREE.Vector3(x, 0, 0));
    const shoe = [new THREE.Vector3(.28, 0, -.15)];
    const step = (contacts?: THREE.Vector3[], dt = .001, reduced = false) =>
      dust.update(race, pose, frame, left, right, camera, dt, low, undefined, undefined, undefined, undefined, undefined, reduced, contacts);
    const color = mesh.geometry.getAttribute('color');
    const checkWhite = (i: number) => {
      assert.ok(instance(i).cell & SMOKE_FLAG);
      assert.equal(new THREE.Color().fromBufferAttribute(color, i).getHex(), 0xffffff);
    };
    step();
    step(wheels, .01, true);
    assert.equal(mesh.count, 0);
    step(wheels);
    assert.equal(mesh.count, 4);
    for (let i = 0; i < 4; i++) {
      checkWhite(i);
      assert.ok(instance(i).opacity > .95 && instance(i).size > .48);
    }
    for (const speed of [110 / 3.6, 24]) {
      pose.speed = speed;
      for (const wheel of wheels) wheel.z -= 2;
      const previous = mesh.count;
      step(wheels, .08);
      assert.ok(mesh.count > previous);
      for (let i = 0; i < mesh.count; i++) checkWhite(i);
    }
    motion.crossBraking = false;
    dust.reset();
    step(wheels);
    step(shoe);
    assert.equal(mesh.count, 0, 'no smoke from low-speed hand slides or footbrakes');
    pose.speed = 50;
    pose.driftAngle = .4;
    step(wheels);
    assert.equal(mesh.count, 4);
    checkWhite(0);
    pose.driftAngle = 0;
    step(shoe);
    assert.equal(mesh.count, 5);
    checkWhite(4);
    assert.ok(Math.abs(instance(4).x - shoe[0].x) < .01);
    step(undefined, 1.3);
    assert.equal(mesh.count, 0);
  }
});

test('helmet smoke keeps the selected color along the rider path, freezes and clears without a new batch', () => {
  const { step, mesh, instance, dust } = fixture('ASPHALT');
  const jet = { point: new THREE.Vector3(0, 1.2, 0), color: new THREE.Color(), outward: new THREE.Vector3(1, 0, 0) };
  const colors = mesh.geometry.getAttribute('color');
  function trail(low: boolean) {
    dust.reset();
    jet.point.z = 0;
    jet.color.set(low ? '#32d8ff' : '#ff237a');
    step(1/60, low, undefined, undefined, { right: jet });
    jet.point.z = -5;
    step(.08, low, undefined, undefined, { right: jet });
    assert.ok(instance(0).z > -.1 && instance(mesh.count - 1).z < -4.5);
    assert.ok(instance(0).size > instance(mesh.count - 1).size);
    assert.ok(instance(0).x > .08 && instance(mesh.count - 1).x < .03);
    assert.ok(mesh.count > 6);
    for (let i = 0; i < mesh.count; i++) {
      const p = instance(i);
      assert.ok(p.y >= 1.19 && p.y < 1.35);
      if (i) assert.ok(Math.abs(p.z - instance(i-1).z) < .6);
      assert.equal(new THREE.Color().fromBufferAttribute(colors, i).getHex(), jet.color.getHex());
    }
    const frozen = mesh.instanceMatrix.array.slice();
    step(0, low, undefined, undefined, { right: jet });
    assert.deepEqual(mesh.instanceMatrix.array, frozen);
    const count = mesh.count;
    const opacity = instance(0).opacity;
    for (let i = 0; i < 6; i++) step(.1, low, undefined, undefined, { right: jet });
    assert.ok(instance(0).opacity < opacity * .5);
    assert.equal(new THREE.Color().fromBufferAttribute(colors, 0).getHex(), jet.color.getHex());
    step(1/60, low);
    assert.equal(mesh.count, 0);
    return count;
  }
  assert.ok(trail(false) > trail(true));
});

test('two distinct plumes stay dense near the chase camera and can be cleared independently', () => {
  const { step, mesh, instance, camera } = fixture('ASPHALT');
  const left = { point: new THREE.Vector3(-.07, 1, 0), outward: new THREE.Vector3(-1, 0, 0), color: new THREE.Color('#ff487d') };
  const right = { point: new THREE.Vector3(.07, 1, 0), outward: new THREE.Vector3(1, 0, 0), color: new THREE.Color('#32d8ff') };
  camera.position.set(0, 1, 4.15);
  step(.001, false, undefined, undefined, { left, right });
  assert.equal(mesh.count, 2);
  assert.ok(instance(0).size < right.point.x - left.point.x, 'new smoke starts narrower than the gap between vents');
  // Keep the camera behind the rider long enough to wrap the shared ring.
  for (let i = 0; i < 120; i++) {
    left.point.z = right.point.z = -i * .6;
    camera.position.z = left.point.z + 4.15;
    step(1/60, false, undefined, undefined, { left, right });
  }
  const colors = mesh.geometry.getAttribute('color'), ages = mesh.geometry.getAttribute('dustAge');
  const read = () => Array.from({ length: mesh.count }, (_, i) => {
    const puff = instance(i);
    assert.equal(new THREE.Color().fromBufferAttribute(colors, i).getHex(), (puff.x < 0 ? left : right).color.getHex());
    assert.ok(Math.abs(puff.x) >= .069 && ages.getX(i) !== 0);
    return puff;
  });
  const both = read();
  for (const sign of [-1, 1]) {
    const trail = both.filter(p => p.x * sign > 0);
    assert.ok(trail.some(p => p.opacity > .7 && p.size >= .33));
    assert.ok(trail.some(p => p.size > .7 && p.opacity < .5));
    assert.deepEqual(new Set(trail.map(p => p.cell)),
      new Set([DustCell.plume, DustCell.curl, DustCell.veil].map(cell => cell | SMOKE_FLAG)));
  }
  step(0, false, undefined, undefined, { left });
  assert.deepEqual(read(), both.filter(p => p.x < 0));
  step(0);
  assert.equal(mesh.count, 0);
});

test('clearing helmet smoke leaves tyre puffs intact in the shared particle buffer', () => {
  const { step, mesh, instance } = fixture('GRAVEL');
  step(.08, false, undefined, undefined, { right: { point: new THREE.Vector3(0, 1.5, 0),
    color: new THREE.Color('#ec52ff'), outward: new THREE.Vector3(1, 0, 0) } });
  const before = mesh.count;
  assert.ok(instance(before - 1).y > 1.4);
  step(0);
  assert.ok(mesh.count > 0 && mesh.count < before);
  for (let i = 0; i < mesh.count; i++) assert.ok(instance(i).y < 1.4);
});

test('dry sand stays dense at both quality levels while hardpack, gravel and spray remain lighter', () => {
  const opacity = (surface: string, low = false, rain = false, slip = 0) => {
    const f = fixture(surface);
    Object.assign(f.race, { rearWheelSlip: slip });
    f.step(.05, low, { rain, night: false });
    assert.ok(f.mesh.count > 0);
    return f.instance(0).opacity;
  };
  const sand = getStage('crescent-dunes').surfaceCode;
  assert.ok(opacity('HARDPACK') < opacity('GRAVEL'));
  assert.ok(opacity('GRAVEL') < opacity('TRAIL'));
  assert.ok(opacity('TRAIL') < opacity(sand));
  assert.ok(opacity(sand) > .9 && opacity(sand, true) > .9);
  assert.ok(opacity(sand, false, false, 1) <= 1);
  assert.ok(opacity(sand, false, true) < .45);
});

test('dry dunes kick up yellow ochre on the road and shoulders without recoloring red dirt or rain', () => {
  const tint = (id: string, rain = false) => {
    const f = fixture();
    Object.assign(f.race.track, { definition: getStage(id) });
    f.right.x = f.race.track.definition.roadWidth / 2 + 1;
    f.step(.1, false, { night: false, rain });
    const colors = f.mesh.geometry.getAttribute('color');
    assert.ok(f.mesh.count > 1);
    return Array.from({ length: f.mesh.count }, (_, i) => new THREE.Color().fromBufferAttribute(colors, i));
  };
  for (const { r, g, b } of tint('crescent-dunes')) assert.ok(r > g && g > r * .55 && g > b * 4);
  for (const { r, g } of tint('red-mesa')) assert.ok(g < r * .55);
  for (const { r, b } of tint('crescent-dunes', true)) assert.ok(b > r);
});

test('free-roam contacts follow the gravel track, desert sand and grass after origin shifts', () => {
  const stage = getStage('open-range');
  const desert = freeGroundSampler(landscapeStage(stage, 'desert'));
  const prairie = freeGroundSampler(landscapeStage(stage, 'prairie'));
  const f = fixture();
  const position = { x: 380 * 30, z: 0 };
  Object.assign(f.race, { position });
  Object.assign(f.pose, { position: { x: 0, z: 0 } });
  Object.assign(f.race.track, { definition: stage });
  const sample = (ground: typeof desert) => {
    f.dust.reset();
    f.step(.1, false, undefined, ground);
    assert.ok(f.mesh.count);
    const colors = f.mesh.geometry.getAttribute('color');
    return { opacity: f.instance(0).opacity, yellow: colors.getY(0) / colors.getZ(0) };
  };
  const gravel = sample(desert);
  position.x += 40;
  const sand = sample(desert);
  const grass = sample(prairie);
  assert.ok(sand.opacity > .9 && sand.opacity > gravel.opacity);
  assert.ok(sand.yellow > 4 && sand.yellow > gravel.yellow);
  assert.ok(grass.opacity < gravel.opacity / 2);
});

test('mountain dust samples the marked trail, dry snow and creek bank independently', () => {
  const stage = getStage('granite-pass');
  const ground = freeGroundSampler(stage);
  const tint = new THREE.Color();
  assert.equal(ground(0, 0, 0, tint), 'TRAIL');
  assert.equal(tint.getHexString(), stage.theme.road.slice(1));
  assert.equal(ground(80, 175, 0, tint), 'SNOW');
  assert.equal(ground(creekX(0), 0, 0, tint), 'GRAVEL');
  assert.equal(tint.getHexString(), '464e47');
});

test('at crawling speed only submerged tyres spray water, even with a shifted render origin', () => {
  const { race, pose, step, mesh, instance } = fixture('TRAIL');
  const position = { x: 0, z: 0 };
  Object.assign(race, { isMountain: true, isPass: true, position });
  Object.assign(pose, { speed: 2.5, position: { x: 0, z: 0 } });
  step(.1);
  assert.equal(mesh.count, 0);
  position.z = -51;
  position.x = creekX(position.z);
  pose.suspension = { roll: 0, travel: [0, 0, -.3, 0] };
  step(.1);
  assert.ok(mesh.count > 0);
  for (let i = 0; i < mesh.count; i++) assert.ok(instance(i).x > 0);
  Object.assign(race, { vehicleMode: 'car', drifting: true, rearWheelSlip: 1 });
  Object.assign(pose, { speed: 14, driftAngle: .5 });
  step(.1);
  for (let i = 0; i < mesh.count; i++) assert.equal(instance(i).cell & SMOKE_FLAG, 0);
});

test('slow frames distribute new dust along both tyre paths and respect individual suspension contact', () => {
  const { dust, mesh, pose, left, right, step, instance } = fixture();
  step(0);
  left.z = right.z = -3.6;
  step(0.1);
  const points = Array.from({ length: mesh.count }, (_, i) => instance(i));
  for (const side of [-1, 1]) {
    const z = points.filter(p => Math.sign(p.x) === side).map(p => p.z);
    assert.ok(Math.max(...z) - Math.min(...z) > 1);
  }
  dust.reset();
  assert.equal(mesh.count, 0);
  assert.equal(mesh.visible, false);
  pose.suspension = { roll: 0, travel: [0, 0, -0.3, 0] };
  step(0.1);
  assert.ok(mesh.count > 0);
  for (let i = 0; i < mesh.count; i++) assert.ok(instance(i).x > 0);
});

test('dust expands and fades after takeoff, freezes on pause and disappears near the camera', () => {
  const { mesh, pose, step, instance, camera } = fixture();
  step(0.1);
  const start = instance(0);
  const count = mesh.count;
  pose.airborne = true;
  step(0);
  assert.deepEqual(instance(0), start);
  step(0.6);
  assert.equal(mesh.count, count);
  assert.ok(instance(0).size > start.size);
  assert.ok(instance(0).opacity < start.opacity);
  camera.position.z = 1;
  step(0);
  assert.equal(mesh.count, 0);
  camera.position.z = 15;
  step(1.2);
  assert.equal(mesh.visible, false);
});

test('surface, slip and low quality control emission, with independent road shoulders', () => {
  const count = (surface: string, slip = 0, low = false) => {
    const { race, step, mesh } = fixture(surface);
    Object.assign(race, { rearWheelSlip: slip });
    for (let i = 0; i < 5; i++) step(0.1, low);
    return mesh.count;
  };
  assert.equal(count('ASPHALT'), 0);
  assert.ok(count('CONCRETE', 0.8) > 0);
  assert.ok(count('HARDPACK') < count('GRAVEL'));
  assert.ok(count('GRAVEL') < count('LOOSE DIRT'));
  assert.ok(count('GRAVEL', 1) > count('GRAVEL'));
  assert.ok(count('GRAVEL', 1, true) < count('GRAVEL', 1) / 2);
  const { right, step, mesh, instance } = fixture('ASPHALT');
  right.x = 5.2;
  step(0.1);
  assert.ok(mesh.count > 0);
  for (let i = 0; i < mesh.count; i++) assert.ok(instance(i).x > 5);
});

test('wet asphalt produces spray without slip and changing back clears it immediately', () => {
  const { step, mesh, pose } = fixture('ASPHALT');
  const wet = { night: true, rain: true };
  step(0.1, false, wet);
  assert.ok(mesh.count > 0);
  pose.airborne = true;
  step(0.6, false, wet);
  assert.equal(mesh.count, 0);
  pose.airborne = false;
  step(0.1, false, wet);
  assert.ok(mesh.count > 0);
  step(0, false, { night: true, rain: false });
  assert.equal(mesh.count, 0);
});

test('sustained drift reuses the bounded batch and a reset clears contacts and live particles', () => {
  const { dust, mesh, race, pose, left, right, step, instance } = fixture('LOOSE DIRT');
  Object.assign(race, { rearWheelSlip: 1 });
  pose.driftAngle = 0.6;
  pose.speed = 65;
  const buffer = mesh.instanceMatrix;
  const solids = dust.fragments.mesh;
  assert.equal(buffer.count + solids.instanceMatrix.count, 500);
  for (const key of ['dustCell', 'dustAge', 'color']) assert.equal(mesh.geometry.getAttribute(key).count, buffer.count);
  for (let i = 0; i < 60; i++) {
    step(0.1);
    assert.equal(mesh.instanceMatrix, buffer);
    assert.ok(mesh.count + solids.count <= 500);
  }
  assert.ok(mesh.count > 160);
  dust.reset();
  pose.speed = 36;
  left.z = right.z = -8;
  step(0.1);
  assert.ok(mesh.count > 0 && mesh.count <= 9);
  for (let i = 0; i < mesh.count; i++) assert.ok(instance(i).z < -7);
});

test('stationary tyres only throw mud while spinning in the trench', () => {
  const f = fixture('MUD');
  const coating = f.dust.bodyMud;
  coating.bind(new THREE.Group(), getVehicle('relay'));
  let spin = 0;
  Object.assign(f.race, { isMarsh: true, isMountain: true, position: { x: 48, z: -30 },
    crawl: { rearLock: false }, suspension: { wheelSpin: () => spin } });
  Object.assign(f.pose, { speed: 0, position: { x: 0, z: 0 } });
  f.step(.1);
  assert.equal(f.mesh.count, 0);
  assert.ok(coating.map.image.data.every(v => !v));
  spin = 6;
  f.step(.1);
  assert.ok(f.mesh.count > 0);
  assert.ok(coating.map.image.data.some(v => v > 0));
  const version = coating.map.version;
  spin = 0;
  f.step(1);
  assert.equal(f.mesh.count, 0);
  assert.equal(coating.map.version, version);
});

test('one instanced draw separates the ground sheet, rolled plumes, drifting veil and chips', () => {
  const f = fixture('LOOSE DIRT');
  const shader = { ...THREE.ShaderLib.basic } as THREE.WebGLProgramParametersWithUniforms;
  f.mesh.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.match(shader.vertexShader, /attribute float dustCell/);
  assert.match(shader.vertexShader, /vMapUv = .*mod\(dustCell/);
  assert.equal(f.mesh.material.map!.name, 'tyre-debris-atlas');
  const cells = () => Array.from({ length: f.mesh.count }, (_, i) => f.instance(i).cell);
  for (let i = 0; i < 4; i++) f.step(.1);
  assert.deepEqual(new Set(cells()), new Set([DustCell.plume, DustCell.curl, DustCell.veil, DustCell.sheet, DustCell.grit]));
  f.dust.reset();
  for (let i = 0; i < 4; i++) f.step(.1, true);
  assert.ok(!cells().includes(DustCell.grit) && cells().includes(DustCell.veil));
});

test('an unloaded rear wheel emits nothing and a loaded tyre throws chips sooner', () => {
  const f = fixture('GRAVEL');
  Object.assign(f.race, { ride: { load: [1, 1, 0, 2] } });
  f.step(.1);
  const points = Array.from({ length: f.mesh.count }, (_, i) => f.instance(i));
  assert.ok(points.every(p => p.x > 0));
  assert.ok(points.some(p => p.cell === DustCell.grit));
  const flat = fixture('GRAVEL');
  flat.step(.1);
  assert.ok(Array.from({ length: flat.mesh.count }, (_, i) => flat.instance(i)).every(p => p.cell !== DustCell.grit));
});

test('mud clumps follow gravity while splatters separate from the tread', () => {
  const f = fixture('MUD');
  Object.assign(f.race, { isMarsh: true, isMountain: true, position: { x: 48, z: -30 },
    crawl: { rearLock: false }, suspension: { wheelSpin: () => 6 } });
  Object.assign(f.pose, { speed: 0, position: { x: 0, z: 0 } });
  f.step(.1);
  assert.equal(f.instance(0).cell, DustCell.clump);
  assert.equal(f.instance(1).cell, DustCell.spatter);
  f.pose.airborne = true;
  const start = f.instance(0).y;
  f.step(.08);
  const middle = f.instance(0).y;
  f.step(.08);
  assert.ok(middle > start);
  assert.ok(Math.abs(f.instance(0).y - 2 * middle + start + 9.81 * .08 ** 2) < .00001);
  f.step(1);
  assert.equal(f.mesh.count, 0);
});

test('nearby cars on asphalt emit white smoke only while drifting at standard quality', () => {
  const { race, pose, step, mesh, instance } = fixture('ASPHALT');
  const car = { position: { x: 0, y: 0, z: -6 }, speed: 28, heading: 0, driftAngle: .4, drifting: false };
  Object.assign(race, { opponents: { cars: [{ active: true, vehicle: getVehicle('falcon') }] } });
  Object.assign(pose, { rivals: [car] });
  step(.25);
  assert.equal(mesh.count, 0);
  car.drifting = true;
  step(.25, true);
  assert.equal(mesh.count, 0);
  step(.25);
  assert.ok(mesh.count > 0 && (instance(0).cell & SMOKE_FLAG));
});

test('traffic only contributes near the camera on dry unpaved roads at standard quality', () => {
  function count(z: number, low = false, airborne = false, rain = false) {
    const f = fixture('GRAVEL');
    Object.assign(f.race, { opponents: { cars: [{ active: true, vehicle: getVehicle('falcon') }] } });
    Object.assign(f.pose, { speed: 0, rivals: [{ position: { x: 0, y: 0, z }, speed: 28, airborne, heading: 0, driftAngle: 0 }] });
    for (let i = 0; i < 5; i++) f.step(.1, low, { rain, night: false });
    return f.mesh.count;
  }
  assert.ok(count(-5) > 0);
  assert.equal(count(-100), 0);
  assert.equal(count(-5, true), 0);
  assert.equal(count(-5, false, true), 0);
  assert.equal(count(-5, false, false, true), 0);
});

test('dry mineral dust stays orange-gold even on a grey road and rolls in opposite directions', () => {
  for (const surface of ['GRAVEL', 'CLAY', 'HARDPACK', 'LOOSE DIRT', 'TRAIL']) {
    for (const low of [true, false]) {
      const f = fixture(surface);
      Object.assign(f.race.track.definition.theme, { road: '#7e8997', shoulder: '#818490' });
      f.right.x = 5.3;
      for (let i = 0; i < 4; i++) f.step(.1, low);
      const colors = f.mesh.geometry.getAttribute('color');
      const age = f.mesh.geometry.getAttribute('dustAge');
      let left = false, right = false;
      for (let i = 0; i < f.mesh.count; i++) {
        const r = colors.getX(i), g = colors.getY(i), b = colors.getZ(i);
        assert.ok(r > g && g > .24*r && g > 5*b, surface);
        left ||= age.getX(i) < 0;
        right ||= age.getX(i) > 0;
      }
      assert.ok(left && right);
      const start = age.getX(0);
      f.pose.airborne = true;
      f.step(0, low);
      assert.equal(age.getX(0), start);
      f.step(.1, low);
      assert.ok(Math.abs(age.getX(0)) > Math.abs(start));
    }
  }
});

test('only dry dust uses the warm edge gradient and the entire batch shares one texture lookup', () => {
  for (const surface of ['SNOW', 'ASPHALT', 'GRAVEL']) {
    const f = fixture(surface);
    Object.assign(f.race, { rearWheelSlip: 1 });
    f.step(.1, false, { rain: surface === 'GRAVEL', night: false });
    assert.ok(f.mesh.count > 0);
    const ages = f.mesh.geometry.getAttribute('dustAge');
    for (let i = 0; i < f.mesh.count; i++) assert.equal(ages.getX(i), 0);
  }
  const shader = { ...THREE.ShaderLib.basic } as THREE.WebGLProgramParametersWithUniforms;
  fixture().mesh.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.match(shader.fragmentShader, /if \(vDustAge > 0\.\)/);
  assert.equal(shader.fragmentShader.match(/texture2D\(map,/g)?.length, 1);
});

test('dry slides build a denser amber wake with a lingering, bounded veil', () => {
  for (const low of [false, true]) {
    const straight = fixture('LOOSE DIRT'), slide = fixture('LOOSE DIRT');
    for (const f of [straight, slide]) f.camera.position.z = 32;
    slide.pose.driftAngle = .6;
    Object.assign(slide.race, { rearWheelSlip: 1, drifting: true });
    for (let i = 0; i < 90; i++) {
      straight.step(1/60, low);
      slide.step(1/60, low);
    }
    const coverage = (f: typeof slide) => {
      let area = 0;
      for (let i = 0; i < f.mesh.count; i++) {
        const p = f.instance(i);
        area += p.size * p.size * p.opacity;
      }
      return area;
    };
    assert.ok(coverage(slide) > 1.5 * coverage(straight));
    assert.ok(slide.mesh.count <= (low ? 120 : 500));
    for (const f of [straight, slide]) {
      f.pose.speed = 0;
      f.pose.driftAngle = 0;
      Object.assign(f.race, { rearWheelSlip: 0, drifting: false });
      f.step(2.15, low);
    }
    assert.equal(straight.mesh.count, 0);
    assert.ok(slide.mesh.count > 0);
    const color = slide.mesh.geometry.getAttribute('color');
    for (let i = 0; i < slide.mesh.count; i++) {
      assert.ok(color.getX(i) > color.getY(i) && color.getY(i) > 4 * color.getZ(i));
    }
    const frozen = slide.instance(0);
    slide.step(0, low);
    assert.deepEqual(slide.instance(0), frozen);
    slide.step(.85, low);
    assert.equal(slide.mesh.count, 0);
  }
});

test('a drift lobe lifts, rolls back across the travel axis and expands after the tyre leaves the ground', () => {
  const f = fixture('LOOSE DIRT');
  Object.assign(f.race, { rearWheelSlip: 1, ride: { load: [1, 1, 1, 0] } });
  f.pose.driftAngle = .6;
  f.step(.015);
  assert.equal(f.mesh.count, 1);
  const start = f.instance(0);
  f.pose.airborne = true;
  f.pose.travelHeading = Math.PI;
  f.step(.16);
  const outward = f.instance(0);
  f.step(.64);
  const folded = f.instance(0);
  assert.ok(outward.x < start.x && folded.x > outward.x);
  assert.ok(outward.y > start.y && folded.y > outward.y);
  assert.ok(outward.size > start.size && folded.size > outward.size);
});

test('offscreen drift dust skips the instance upload and returns at the same age on pause', () => {
  const f = fixture('GRAVEL');
  f.pose.driftAngle = -.6;
  Object.assign(f.race, { rearWheelSlip: 1 });
  f.step(.1);
  const count = f.mesh.count, version = f.mesh.instanceMatrix.version;
  assert.ok(count > 0);
  f.camera.position.x = 100;
  f.step(0);
  assert.equal(f.mesh.count, 0);
  assert.equal(f.mesh.instanceMatrix.version, version);
  f.camera.position.x = 0;
  f.step(0);
  assert.equal(f.mesh.count, count);
});

test('nearby rivals leave a longer rolling trail when drifting, within their separate budget', () => {
  const f = fixture('GRAVEL');
  const rival = { position: { x: 0, y: 0, z: -8 }, speed: 30, airborne: false, heading: 0, driftAngle: -.55, drifting: true };
  Object.assign(f.race, { opponents: { cars: [{ active: true, vehicle: getVehicle('falcon') }] } });
  Object.assign(f.pose, { speed: 0, rivals: [rival] });
  for (let i = 0; i < 10; i++) f.step(.1);
  rival.speed = 0;
  f.step(1);
  assert.ok(f.mesh.count > 0 && f.mesh.count <= 24);
  f.step(.5);
  assert.equal(f.mesh.count, 0);
});

test('drifting ejects independently tumbling solids on dirt, with fewer on low quality and none from unloaded tyres', () => {
  function drift(surface: string, low: boolean, load = 1) {
    const f = fixture(surface);
    f.pose.driftAngle = .65;
    Object.assign(f.race, { drifting: true, rearWheelSlip: 1, ride: { load: [1, 1, load, load] } });
    for (let i = 0; i < 10; i++) f.step(.05, low);
    return f;
  }
  const hot = drift('LOOSE DIRT', false), solids = hot.dust.fragments.mesh;
  assert.ok(solids.count >= 20 && solids.count <= solids.instanceMatrix.count);
  const low = drift('LOOSE DIRT', true).dust.fragments.mesh.count;
  assert.ok(low > 0 && low < solids.count / 2);
  assert.equal(drift('GRAVEL', false, 0).dust.fragments.mesh.count, 0);
  assert.equal(drift('ASPHALT', false).dust.fragments.mesh.count, 0);
  const mesh = solids.instanceMatrix;
  // Older, low throws may have already come to rest.
  const last = (solids.count - 1) * 16;
  const initial = mesh.array.slice(last, last + 16);
  hot.step(.03);
  assert.equal(mesh, solids.instanceMatrix);
  assert.notDeepEqual(mesh.array.slice(last, last + 16), initial);
  hot.dust.reset();
  assert.equal(solids.count, 0);
  assert.equal(solids.visible, false);
});

function singleThrow(clod: boolean, wet = false) {
  const f = fixture();
  f.pose.speed = 0;
  f.step(0);
  f.dust.fragments.emit(0, 0, 0, 3, 0, 1.55, 1, clod, wet);
  return f;
}

test('slow pickup sticks to the wheel, later rotation flings droplets and leaves fading non-recursive tread prints', () => {
  const f = fixture(), point = new THREE.Vector3(-.1, .46, 0);
  const coating = f.dust.bodyMud;
  coating.bind(new THREE.Group(), getVehicle('relay'));
  f.pose.speed = 0;
  const stains = f.dust.fragments.stains, drop = new FragmentMotion();
  const ground = () => 0;
  drop.launch(0, 0, 0, 0, 1, .05, .9, ground);
  stains.stamp(drop, new THREE.Vector3(1, 0, 0), true, 0, ground);
  stains.update(0);
  function move(x: number, turns: number, dt: number) {
    point.x = x;
    f.dust.pressTyre(1, point, .34, 1, 0, dt, false, -turns*2*Math.PI, .46);
    f.step(dt);
  }
  move(-.1, 0, .1);
  move(.01, .04, .2);
  assert.equal(f.mesh.count, 0);
  assert.equal(f.dust.carryingMud, true);
  assert.ok(coating.map.image.data.every(v => !v));
  move(.75, .30, .05);
  const pixels = coating.map.image.data;
  assert.ok(pixels.subarray(0, pixels.length/2).every(v => !v));
  assert.ok(pixels.subarray(pixels.length/2).some(v => v > 0));
  assert.equal(f.mesh.count, 1);
  assert.equal(f.instance(0).cell, DustCell.spatter);
  assert.ok(f.instance(0).y > .3);
  move(1.6, .6, .05);
  move(3.1, 1.1, .1);
  const wear = stains.mesh.geometry.getAttribute('stainWear');
  assert.equal(stains.mesh.count, 3);
  assert.ok(wear.getX(1) < wear.getX(2) && wear.getX(2) < 0);
  const matrix = new THREE.Matrix4();
  stains.mesh.getMatrixAt(1, matrix);
  assert.ok(matrix.elements[12] > .75 && matrix.elements[12] < 1.6);
  stains.press(3, 1, 0, .34, 1, 1, .6, .1);
  assert.equal(stains.press(3, 3.5, 0, .34, 1, 1, .7, .1), undefined);
  f.dust.reset();
  assert.equal(f.dust.carryingMud, false);
  assert.equal(stains.mesh.count, 0);
});

test('arch spray travels with the car, then transfers to the body map without adding a particle batch', () => {
  const f = fixture();
  f.pose.speed = 0;
  const root = new THREE.Group();
  const wheels = Array.from({ length: 4 }, () => new THREE.Group().add(new THREE.Group()));
  f.dust.prepareTyres(wheels, .46, root, getVehicle('relay'));
  const mud = f.dust.bodyMud, pixels = mud.map.image.data, buffer = f.mesh.instanceMatrix;
  mud.splash(0, 1, true, false);
  f.step(.01);
  assert.equal(f.mesh.count, 1);
  assert.ok(pixels.every(x => x === 0));
  const start = f.instance(0);
  assert.equal(start.cell, DustCell.spatter);
  assert.ok(start.x < 0 && start.z < 0);
  root.position.x = 2;
  root.updateMatrixWorld();
  f.step(.04);
  const mid = f.instance(0);
  assert.ok(mid.x > start.x + 1.9 && mid.y > start.y);
  f.step(0);
  assert.deepEqual(f.instance(0), mid);
  assert.ok(pixels.every(x => x === 0));
  f.step(.045);
  assert.equal(f.mesh.count, 0);
  assert.ok(pixels.subarray(0, pixels.length/2).some(x => x > 0));
  assert.ok(pixels.subarray(pixels.length/2).every(x => x === 0));
  assert.equal(f.mesh.instanceMatrix, buffer);
  assert.equal(buffer.count + f.dust.fragments.mesh.instanceMatrix.count, 500);
});

test('one tyre crossing a cluster flicks mud out of the tread without creating a chain of new stains', () => {
  for (const low of [false, true]) {
    const f = fixture(), point = new THREE.Vector3(-1, 0, 0);
    f.pose.speed = 0;
    const stains = f.dust.fragments.stains, drop = new FragmentMotion();
    const axis = new THREE.Vector3(1, 0, 0), ground = () => 0;
    drop.launch(0, 0, 0, 0, 1, .04, .9, ground);
    for (let i = 0; i < 9; i++) {
      drop.x = i*.06;
      stains.stamp(drop, axis, true, 0, ground);
    }
    stains.update(0);
    f.dust.pressTyre(0, point, .34, 1, .8, .1, low);
    f.step(.1, low);
    point.x = 1;
    f.dust.pressTyre(0, point, .34, 1, .8, .1, low);
    f.step(.1, low);
    assert.equal(f.mesh.count, low ? 1 : 2);
    assert.equal(f.instance(0).cell, DustCell.spatter);
    assert.ok(f.instance(0).y > .028 && f.instance(0).x < 0);
    if (!low) assert.ok(f.instance(0).z * f.instance(1).z < 0);
    const paused = f.instance(0);
    f.dust.pressTyre(0, point, .34, 1, .8, 0, low);
    f.step(0, low);
    assert.deepEqual(f.instance(0), paused);
    f.step(.8, low);
    assert.equal(f.mesh.count, 0);
    assert.equal(stains.mesh.count, 9);
  }
});

test('each gravel bounce raises a smaller amber puff, with no extra dust while rolling or paused', () => {
  const f = singleThrow(false);
  f.step(.32);
  assert.equal(f.mesh.count, 0);
  f.step(.28);
  assert.equal(f.mesh.count, 3);
  const colors = f.mesh.geometry.getAttribute('color');
  for (let i = 0; i < 3; i++) {
    assert.equal(f.instance(i).cell, DustCell.curl);
    assert.ok(colors.getX(i) > colors.getY(i) && colors.getY(i) > 5 * colors.getZ(i));
    if (i) assert.ok(f.instance(i).size < f.instance(i-1).size);
  }
  const last = f.instance(2);
  f.step(0);
  assert.equal(f.mesh.count, 3);
  assert.deepEqual(f.instance(2), last);
  f.step(.45);
  assert.equal(f.mesh.count, 0);
  assert.equal(f.dust.fragments.mesh.count, 1);
  assert.equal(f.dust.fragments.stains.mesh.visible, false);
});

test('clods split once into opposing sprays and a smaller rolling core at the first impact', () => {
  for (const wet of [false, true]) {
    const f = singleThrow(true, wet);
    const solids = f.dust.fragments.mesh, matrix = new THREE.Matrix4();
    f.step(.32);
    solids.getMatrixAt(0, matrix);
    const volume = matrix.determinant();
    f.step(.06);
    solids.getMatrixAt(0, matrix);
    assert.ok(matrix.determinant() < volume * .4);
    assert.equal(f.mesh.count, 3);
    const puff = f.instance(0), crumbs = f.instance(1), flecks = f.instance(2);
    assert.equal(puff.cell, DustCell.curl);
    assert.equal(crumbs.cell, DustCell.clump);
    assert.equal(flecks.cell, DustCell.spatter);
    assert.ok(crumbs.z * flecks.z < 0 && crumbs.y > 0 && flecks.y > 0);
    f.step(.08);
    assert.equal(f.mesh.count, wet ? 3 : 4);
    if (!wet) assert.equal(f.instance(3).cell, DustCell.curl);
    f.step(.6);
    assert.equal(f.mesh.count, 0);
  }
});

test('low quality keeps one spray, and distant or expired impacts never spawn fresh effects', () => {
  const f = singleThrow(true);
  f.step(.38, true);
  assert.equal(f.mesh.count, 2);
  assert.equal(f.dust.fragments.mesh.count, 2);
  assert.equal(f.dust.fragments.stains.mesh.count, 1);
  f.dust.reset();
  f.step(.01);
  assert.equal(f.mesh.count, 0);
  assert.equal(f.dust.fragments.stains.mesh.count, 0);
  const distant = singleThrow(true);
  distant.camera.position.z = 32;
  distant.step(.38);
  assert.equal(distant.mesh.count, 0);
  const late = singleThrow(true);
  late.camera.position.z = 80;
  late.step(1);
  late.camera.position.z = 12;
  late.step(0);
  assert.equal(late.mesh.count, 0);
});

test('simultaneous splashes wrap within the contact ring and fade only near the camera', () => {
  const f = fixture();
  f.pose.speed = 0;
  f.step(0);
  const fragments = f.dust.fragments;
  for (let i = 0; i < fragments.mesh.instanceMatrix.count; i++) {
    fragments.emit(0, 0, 0, 0, 2, 1.55, 1, true, false);
  }
  f.camera.position.z = 3;
  f.step(.38);
  assert.equal(f.mesh.count, 32);
  assert.equal(fragments.mesh.count, fragments.mesh.instanceMatrix.count);
  assert.equal(fragments.mesh.instanceMatrix.count + f.mesh.instanceMatrix.count, 500);
  assert.ok(f.instance(0).opacity > .6);
  f.camera.position.z = 1;
  f.step(0);
  assert.equal(f.mesh.count, 0);
  f.camera.position.z = 3;
  f.step(0);
  assert.equal(f.mesh.count, 32);
});

test('crumbs separate, rebound, roll and leave individual marks after the solids disappear', () => {
  const f = singleThrow(true);
  const solids = f.dust.fragments.mesh, stains = f.dust.fragments.stains.mesh;
  const matrix = (i: number) => {
    const m = new THREE.Matrix4();
    solids.getMatrixAt(i, m);
    return m;
  };
  f.step(.38);
  assert.equal(solids.count, 3);
  assert.equal(stains.count, 1);
  assert.ok(matrix(1).elements[14] * matrix(2).elements[14] < 0);
  f.step(.32);
  assert.equal(stains.count, 3);
  const times = stains.geometry.getAttribute('stainBirth');
  for (let i = 1; i <= 2; i++) {
    assert.ok(times.getX(i) > times.getX(0) + .25);
    // Both crumbs are airborne again after touching down.
    assert.ok(matrix(i).elements[13] > .016);
  }
  const version = stains.instanceMatrix.version;
  f.step(.11);
  const rolling = matrix(1);
  f.step(.012);
  const next = matrix(1);
  assert.ok(next.elements[12] > rolling.elements[12]);
  assert.notDeepEqual(next.elements.slice(0, 12), rolling.elements.slice(0, 12));
  f.step(1);
  assert.equal(solids.count, 0);
  assert.equal(stains.count, 3);
  assert.equal(stains.instanceMatrix.version, version);
  f.step(8);
  assert.equal(stains.visible, false);
});

test('a missing rear tyre stops only its own dust trail', () => {
  const f = fixture('LOOSE DIRT'), damage = new BodyDamage();
  damage.wall('player',getVehicle('m4'),0,72,.6,.8);
  assert.ok(damage.wheels('player')?.wheels[3]?.lost);
  Object.assign(f.race,{damage});
  f.step(.1);
  assert.ok(f.mesh.count > 0);
  for (let i=0;i<f.mesh.count;i++) assert.ok(f.instance(i).x < 0);
});
