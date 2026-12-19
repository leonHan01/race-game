import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { landscapeStage } from '../src/content/landscapes.ts';
import { getStage } from '../src/content/stages.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { DustCell } from '../src/render/dust-atlas.ts';
import { DustTrail } from '../src/render/dust-trail.ts';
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
  const step = (dt: number, low = false, weather?: Weather, sampleGround?: ReturnType<typeof freeGroundSampler>) =>
    dust.update(race, pose, frame, left, right, camera, dt, low, weather, sampleGround);
  const matrix = new THREE.Matrix4();
  const instance = (i: number) => {
    dust.mesh.getMatrixAt(i, matrix);
    return { x: matrix.elements[12], y: matrix.elements[13], cell: dust.mesh.geometry.getAttribute('dustCell').getX(i), z: matrix.elements[14], size: new THREE.Vector3().setFromMatrixScale(matrix).x,
      opacity: dust.mesh.geometry.getAttribute('color').getW(i) };
  };
  return { dust, mesh: dust.mesh, camera, race, pose, left, right, step, instance };
}

test('dry sand stays dense at both quality levels while hardpack, gravel and spray remain lighter', () => {
  const opacity = (surface: string, low = false, rain = false, slip = 0) => {
    const f = fixture(surface);
    Object.assign(f.race, { rearWheelSlip: slip });
    f.step(.05, low, { rain, night: false });
    assert.ok(f.mesh.count > 0);
    return f.instance(0).opacity;
  };
  const sand = getStage('dune-ring').surfaceCode;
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
  for (const id of ['dune-ring', 'dune-switchbacks', 'crescent-dunes']) {
    for (const { r, g, b } of tint(id)) assert.ok(r > g && g > r * .55 && g > b * 4);
  }
  for (const { r, g } of tint('mesa-ring')) assert.ok(g < r * .55);
  for (const { r, b } of tint('dune-ring', true)) assert.ok(b > r);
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
  Object.assign(race, { isMountain: true, position });
  Object.assign(pose, { speed: 2.5, position: { x: 0, z: 0 } });
  step(.1);
  assert.equal(mesh.count, 0);
  position.z = -51;
  position.x = creekX(position.z);
  pose.suspension = { roll: 0, travel: [0, 0, -.3, 0] };
  step(.1);
  assert.ok(mesh.count > 0);
  for (let i = 0; i < mesh.count; i++) assert.ok(instance(i).x > 0);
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
  let spin = 0;
  Object.assign(f.race, { isMarsh: true, isMountain: true, position: { x: 48, z: -30 },
    crawl: { rearLock: false }, suspension: { wheelSpin: () => spin } });
  Object.assign(f.pose, { speed: 0, position: { x: 0, z: 0 } });
  f.step(.1);
  assert.equal(f.mesh.count, 0);
  spin = 6;
  f.step(.1);
  assert.ok(f.mesh.count > 0);
  spin = 0;
  f.step(1);
  assert.equal(f.mesh.count, 0);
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
