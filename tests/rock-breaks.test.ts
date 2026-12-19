import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOUNTAIN, MUD_FLATS } from '../src/content/free-roam.ts';
import { getOffroader } from '../src/content/vehicles.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { mountainRock } from '../src/simulation/mountain.ts';
import { passObstacles, treadHeight } from '../src/simulation/pass-obstacles.ts';
import { RockBreaks, marshBoulders, BLOCK_COUNT } from '../src/simulation/rock-breaks.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';

const vehicle = getOffroader('scorpion');
const spec = vehicle.suspension!;
const boulder = mountainRock(14,0)!;
const fieldRock = passObstacles.find(o => o.x > 27 && o.z === -11)!;

test('boulders fracture only on approach, once, with no position correction', () => {
  const rocks = new RockBreaks(false);
  const p = { x:boulder.x, z:boulder.z + spec.nose + boulder.radius - .06 };
  const start = {...p};
  for (const [speed, clearance] of [[0,0], [-3,0], [10,boulder.height+.01]]) {
    assert.equal(rocks.collide(p,spec,0,0,speed,clearance), speed);
    assert.equal(rocks.piles.size,0);
  }
  const v = rocks.collide(p,spec,0,0,10,0);
  assert.ok(v > 8 && v < 10);
  assert.deepEqual(p,start);
  assert.ok(rocks.broken(boulder));
  assert.equal(rocks.collide(p,spec,0,0,v,0),v);
  assert.equal(rocks.piles.size,1);
  rocks.reset();
  p.z = boulder.z - spec.tail - boulder.radius + .06;
  assert.ok(rocks.collide(p,spec,0,0,-2,0) > -2);
  assert.ok(rocks.broken(boulder));
});

test('each rock pile supports the front then rear tyres and survives recovery only within that run', () => {
  for (const stage of [MOUNTAIN,MUD_FLATS]) {
    const rock = stage === MOUNTAIN ? fieldRock : marshBoulders[0];
    const race = new Race(new Track(stage),vehicle);
    race.phase = 'racing';
    race.lowRange = true;
    const chassis = race.suspension!, rocks = chassis.rocks;
    let start: { x:number; z:number; axes:number[] }[] = [];
    race.position.x = rock.x - spec.halfTrack;
    race.position.z = rock.z + spec.nose + 2;
    chassis.reset(race.position,0);
    let front = false, rear = false;
    for (let i = 0; i < 420 && race.position.z > rock.z - 3; i++) {
      race.update(1/60,{ ...idleControls(), throttle:true });
      if (!rocks.broken(rock)) continue;
      if (!start.length) start = [...rocks.piles.values()][0].blocks.map(b => ({x:b.x,z:b.z,axes:b.axes.slice()}));
      const dz = race.position.z-rock.z;
      if (Math.abs(dz-spec.halfBase)<.9 && chassis.travel[1]>.03) front = true;
      if (front && Math.abs(dz+spec.halfBase)<.9 && chassis.travel[3]>.03) rear = true;
    }
    assert.ok(race.position.z < rock.z - 2.5, stage.id);
    assert.ok(front && rear, stage.id);
    const blocks = [...rocks.piles.values()][0].blocks;
    assert.equal(blocks.length,BLOCK_COUNT);
    assert.equal(new Set(blocks.map(o => o.shape)).size,4);
    assert.ok(blocks.some((o,i) => Math.hypot(o.x-start[i].x,o.z-start[i].z) > .12 &&
      Math.abs(o.axes[4]/start[i].axes[4]-1) > .05), stage.id + ' rolling');
    assert.ok(blocks.some(o => o.revision === 0), 'unloaded neighbours stay in place');
    for (let i = 0; i < 360; i++) rocks.advance(1/60);
    const stopped = rocks.motion;
    for (let i = 0; i < 90; i++) rocks.advance(1/60);
    assert.equal(rocks.motion,stopped,'motion should settle without jitter');
    for (const o of blocks) {
      assert.ok(rocks.under(o.x,o.z)?.includes(o));
      const top = treadHeight(o.x,o.z,0,1,spec.radius,spec.width,0,o.base,rocks);
      assert.ok(top >= o.base + o.height - 1e-6);
    }
    const settled = blocks.map(o => [o.x,o.z,...o.axes]);
    race.recover();
    assert.deepEqual(blocks.map(o => [o.x,o.z,...o.axes]),settled);
    assert.ok(rocks.broken(rock));
    race.reset();
    assert.equal(rocks.piles.size,0);
    assert.equal(rocks.under(rock.x,rock.z),undefined);
  }
});

test('rubble replaces the intact instance at rest, after streaming and in low quality', () => {
  for (const stage of [MOUNTAIN,MUD_FLATS]) {
    const marsh = stage === MUD_FLATS;
    const root = new THREE.Group();
    const world = buildFreeWorld(root,stage);
    const rocks = new RockBreaks(marsh);
    const rock = marsh ? marshBoulders[0] : boulder;
    const {x,z} = rock;
    const mesh = (name: string) => root.getObjectByName(name) as THREE.InstancedMesh;
    const rubble = () => root.children.reduce((n,m) => n + (m.name === 'rock-rubble'
      ? (m as THREE.InstancedMesh).count : 0),0);
    const count = () => root.children.reduce((n,m) => n + (m.name === (marsh ? 'marsh-boulders' : 'mountain-rocks')
      ? (m as THREE.InstancedMesh).count : 0),0);
    try {
      world.update(x,z,false,rocks);
      const before = count();
      assert.ok(before > 0);
      rocks.collide({x,z:z+rock.radius+spec.nose-.04},spec,0,0,7,0);
      world.update(x,z,false,rocks);
      assert.equal(count(),before-1);
      assert.ok(mesh('rock-splinters').count>0);
      rocks.time = 2;
      world.update(x,z,false,rocks);
      assert.equal(mesh('rock-splinters').count,0);
      const block = [...rocks.piles.values()][0].blocks.at(-1)!;
      const batch = root.children.filter(o => o.name === 'rock-rubble')[block.shape] as THREE.InstancedMesh;
      const read = () => {
        const m = new THREE.Matrix4();
        batch.getMatrixAt(batch.count-1,m);
        return m;
      };
      const beforeRoll = read(), version = rocks.version;
      rocks.press(block,block.x,block.z+block.radius,0,4,1,1/60);
      for (let i=0; i<12; i++) rocks.advance(1/60);
      world.update(x,z,false,rocks);
      assert.equal(rocks.version,version);
      assert.equal(count(),before-1);
      const moved = read();
      assert.notDeepEqual(moved.elements.slice(0,12),beforeRoll.elements.slice(0,12));
      assert.ok(Math.abs(moved.elements[14]+batch.position.z-block.z)<.00001);
      assert.ok(Math.abs(moved.elements[13]-block.centreY)<.00001);
      world.update(x+800,z,true,rocks);
      assert.equal(rubble(),0);
      world.update(x,z,true,rocks);
      assert.equal(count(),before-1);
      assert.equal(rubble(),BLOCK_COUNT);
      assert.deepEqual(read(),moved);
      if (!marsh) {
        const old = mesh('pass-rock').count;
        rocks.collide({x:fieldRock.x,z:fieldRock.z+spec.nose+fieldRock.width-.03},spec,0,0,5,0);
        world.update(fieldRock.x,fieldRock.z,true,rocks);
        assert.equal(mesh('pass-rock').count,old-1);
      }
      rocks.reset();
      world.update(x,z,true,rocks);
      assert.equal(count(),before);
      assert.equal(rubble(),0);
    } finally { disposeObject(root); }
  }
});

test('loose stone rolls across cells in both directions, without leaving a phantom contact', () => {
  for (const sign of [-1,1]) {
    const rocks = new RockBreaks(true);
    rocks.fracture({x:0,z:-24,height:1.6,radius:1.5},0,8);
    const block = [...rocks.piles.values()][0].blocks.reduce((best,o) => sign*o.z > sign*best.z ? o : best);
    const z = block.z, x = block.x;
    const press = (speed:number, load:number) => rocks.press(block,block.x,block.z-sign*block.radius,0,speed,load,1/60);
    press(0,1);
    press(-sign*3,0);
    rocks.advance(1/60);
    assert.equal(rocks.motion,0);
    for (let i=0; i<420; i++) {
      press(-sign*5,1);
      rocks.advance(1/60);
    }
    assert.ok(sign*(block.z-z) > 13);
    assert.ok(!rocks.under(x,z)?.includes(block));
    assert.equal(rocks.under(block.x,block.z)?.filter(o => o===block).length,1);
    assert.ok(block.axes.every(Number.isFinite));
    rocks.reset();
    const motion = rocks.motion;
    rocks.advance(1/60);
    assert.equal(rocks.motion,motion);
  }
});
