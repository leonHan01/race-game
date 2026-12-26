import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { railBounds } from '../src/simulation/track-collision.ts';
import { ImpactDebris } from '../src/render/impact-debris.ts';
import { EngineEffects } from '../src/render/engine-effects.ts';

const front = getVehicle('m4'), rear = getVehicle('p911');
const track = new Track({...getStage('pine'),closed:false,venue:undefined,jumps:[],points:[
  {x:0,y:0,z:0},{x:0,y:0,z:-500},{x:0,y:0,z:-1000},
]});
const bounds = railBounds(front);

function setup(side = 0, vehicle = front, road = track) {
  const race = new Race(road,vehicle);
  race.phase = 'racing';
  race.placeOnTrack(100,0,0);
  for (const car of race.opponents.cars) car.active = false;
  const end = vehicle === rear ? 1 : -1;
  race.damage.wall('player',vehicle,0,82,side*.6,end*.8);
  const site = race.damage.engine('player')!.critical!.origin;
  const rival = (index:number,x:number,z = 0,heading = 0,y = 0) => {
    const car = race.opponents.cars[index];
    const scale = road.vehicleScale;
    Object.assign(car,{vehicle:front,active:true,heading,driftAngle:0,pitch:0,finishTime:null,
      speed:0,lane:x*scale,targetLane:x*scale,distance:100-z*scale,planIn:99});
    const p = race.position;
    car.position = {x:p.x+x*scale,y:p.y+y*scale,z:p.z+z*scale};
    return car;
  };
  const tick = (t:number) => race.damage.advance(t,race);
  return {race,site,rival,tick,damage:race.damage};
}

test('the near side of each shell receives a single distance-graded pressure hit from the actual breach', () => {
  for (const road of [track,new Track({...track.definition,id:'mini-home'})]) {
    const {site,rival,tick,damage} = setup(1,front,road);
    const close = rival(0,2.65), far = rival(1,site.x+7.1), farther = rival(2,site.x+8.6);
    const high = rival(3,2.65,0,0,13), outside = rival(4,site.x+25);
    tick(6);
    const dent = damage.get(close.id)![0];
    assert.equal(dent.x,-bounds.halfWidth);
    assert.ok(Math.abs(dent.z-site.z)<1e-6 && dent.nx === -1);
    assert.ok(damage.engine(close.id)?.burning && !damage.engine(close.id)?.critical);
    assert.equal(damage.get(far.id),undefined);
    tick(6.22);
    const first = damage.get(far.id)!;
    assert.ok(first[0].strength > damage.get(farther.id)![0].strength);
    assert.ok(!damage.engine(far.id));
    tick(6.23);
    assert.equal(damage.get(far.id),first);
    tick(10);
    assert.ok(!damage.get(high.id) && !damage.get(outside.id));
  }
});

test('rear engine, yaw, drift and nose versus tail determine which car ignites', () => {
  const {race,site,rival,tick,damage} = setup(-1,rear);
  race.heading = Math.PI/2;
  const near = rival(0,site.z+3.2,-site.x);
  near.driftAngle = Math.PI/2;
  const tail = rival(1,site.z-3.4,-site.x,Math.PI/2);
  tick(6);
  const burst = damage.engine('player')!.blast!.burst!;
  assert.ok(Math.abs(burst.center.x-race.position.x-site.z)<1e-6);
  assert.equal(damage.get(near.id)![0].z,-bounds.nose);
  assert.equal(damage.get(tail.id)![0].z,bounds.tail);
  assert.ok(damage.engine(near.id)?.critical);
  assert.ok(!damage.engine(tail.id));
});

test('a three-car chain waits for each new fire and never detonates a wreck again', () => {
  const {site,rival,tick,damage} = setup(1);
  const b = rival(0,2.16), c = rival(1,5.7,site.z,Math.PI/2);
  tick(6);
  assert.equal(damage.engine(b.id)!.critical!.at,12);
  tick(11.99);
  assert.ok(!damage.engine(b.id)!.blast && !damage.engine(c.id)?.critical);
  tick(12);
  assert.ok(damage.engine(b.id)!.blast);
  assert.ok(!damage.engine(c.id)?.blast);
  assert.equal(damage.engine(c.id)!.critical!.at,18);
  tick(18);
  tick(30);
  for (const id of ['player',b.id,c.id]) {
    assert.equal(damage.get(id)!.filter(d => d.blast).length,1);
    assert.equal(damage.engine(id)!.output,0);
  }
});

test('a slightly larger gap keeps the same secondary fire below the detonation threshold', () => {
  const {site,rival,tick,damage} = setup(1);
  rival(0,2.16);
  const c = rival(1,6.35,site.z,Math.PI/2);
  tick(6);
  tick(12);
  tick(12.05);
  assert.ok(damage.engine(c.id)?.burning);
  assert.equal(damage.engine(c.id)?.critical,undefined);
  tick(20);
  assert.equal(damage.engine(c.id)?.blast,undefined);
});

test('a flying metal shard strikes the first body on its swept trajectory, then deflects', () => {
  const {site,rival,tick,damage} = setup();
  const far = rival(0,10,site.z), near = rival(1,7,site.z);
  tick(6);
  const burst = damage.engine('player')!.blast!.burst!;
  const metal = burst.fragments[0];
  tick(6.35);
  assert.ok(!metal.spent);
  const old = damage.get(near.id);
  tick(6.44);
  assert.ok(metal.spent);
  const hit = damage.get(near.id)!.find(d => d.cause === 'fragment')!;
  assert.ok(hit && hit.x === -bounds.halfWidth && Math.abs(hit.z)<.001);
  assert.notEqual(damage.get(near.id),old);
  const x = metal.motion.x;
  tick(6.7);
  assert.ok(metal.motion.x < x);
  assert.equal(damage.get(far.id),undefined);
});

test('the pressure shell stays at the world epicenter and reaches a target in sync with damage', () => {
  const {race,rival,site,tick,damage} = setup();
  const target = rival(0,bounds.halfWidth+5,site.z);
  const fx = new EngineEffects(), root = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  root.position.copy(race.position);
  const draw = (t:number) => {
    tick(t);
    fx.begin(track,t,camera,false,false);
    fx.emit(root,front,damage.engine('player'),0,false);
    fx.end();
  };
  draw(6);
  assert.equal(fx.explosions.wave.count,1);
  root.position.x += 3;
  draw(6.09);
  assert.equal(damage.get(target.id),undefined);
  draw(6.11);
  const matrix = new THREE.Matrix4();
  fx.explosions.wave.getMatrixAt(0,matrix);
  assert.ok(Math.abs(matrix.elements[0]-5.3)<.001);
  assert.ok(Math.abs(matrix.elements[12]-race.position.x)<.001);
  assert.equal(damage.get(target.id)![0].cause,'pressure');
  draw(6.3);
  assert.equal(fx.explosions.wave.count,0);
  fx.dispose();
});

test('a moving target crosses a flight path between ticks after the pressure front has passed', () => {
  const {site,rival,tick,damage} = setup();
  const car = rival(0,7,site.z-6);
  tick(6);
  tick(6.34);
  const shard = damage.engine('player')!.blast!.burst!.fragments[0];
  assert.ok(!shard.spent);
  car.position.z += 10;
  tick(6.49);
  assert.ok(shard.spent && damage.get(car.id)!.some(d => d.time > 6.34));
});

test('player damage runs in race ticks, with no source replay on pause or restart', () => {
  const {race,rival,damage} = setup();
  damage.clear();
  const ai = rival(0,2.6);
  damage.wall(ai.id,front,0,82,-.6,-.8);
  race.elapsed = 5.99;
  race.update(.02,idleControls());
  assert.ok(race.integrity < 100 && damage.engine('player')?.burning && !damage.engine('player')?.critical);
  const health = race.integrity, list = damage.get('player');
  const shard = damage.engine(ai.id)!.blast!.burst!.fragments[0];
  const x = shard.motion.x;
  race.phase = 'paused';
  race.update(.5,idleControls());
  assert.equal(shard.motion.x,x);
  assert.equal(damage.get('player'),list);
  assert.equal(race.integrity,health);
  race.start();
  damage.advance(15,race);
  assert.ok(!damage.hasEngineDamage && !damage.get('player'));
});

test('spectators, finished cars and inactive entrants are excluded from the blast', () => {
  const {race,rival,tick,damage} = setup();
  damage.clear();
  race.spectating = true;
  const source = rival(0,2.55), inactive = rival(1,5), done = rival(2,2.5,3);
  inactive.active = false;
  done.finishTime = 5;
  damage.wall(source.id,front,0,82,-.6,-.8);
  tick(6);
  tick(10);
  for (const id of ['player',inactive.id,done.id]) assert.equal(damage.get(id),undefined);
});

test('low-detail shard and large door follow the physics step even across camera rebases', () => {
  const {tick,damage} = setup(1);
  tick(6);
  const blast = damage.engine('player')!.blast!, burst = blast.burst!;
  const debris = new ImpactDebris(), root = new THREE.Group();
  debris.beginFrame(track,6,true);
  debris.launch(root,front,blast,new Map(),0);
  const geometry = new THREE.BoxGeometry(.1,1,1).translate(1,.75,0);
  debris.launch(root,front,blast,new Map([['door',geometry]]),0);
  tick(6.13);
  debris.beginFrame(track,6.13,true,200,-300);
  const door = debris.group.getObjectByName('detached-door')!;
  const m = burst.fragments.find(f => f.part === 'door-right')!.motion;
  const chips = debris.group.getObjectByName('impact-shards') as THREE.InstancedMesh;
  for (let i=0;i<2;i++) {
    debris.draw(.05);
    assert.equal(door.position.x,m.x);
    assert.equal(door.position.z,m.z);
    const mat = new THREE.Matrix4();
    chips.getMatrixAt(chips.count-1,mat);
    assert.ok(Math.abs(mat.elements[12]-burst.fragments[0].motion.x)<.001);
    assert.equal(debris.group.position.x,200);
  }
  debris.dispose();
});

test('a bumper following a weaker wave can breach the engine without starting a fire', () => {
  const {rival,damage,tick} = setup(-1);
  const target = rival(0,6.2,-3,Math.PI/2);
  tick(6);
  const burst = damage.engine('player')!.blast!.burst!;
  const bumper = burst.fragments.find(f => f.part === 'bumper')!;
  assert.ok(bumper && !burst.fragments.some(f => f.part === 'hood'));
  tick(6.08);
  assert.ok(!damage.engine(target.id)?.burning);
  target.position.x = bounds.nose+1.86;
  tick(6.1);
  assert.ok(bumper.spent);
  const engine = damage.engine(target.id)!;
  const breach = engine.sites.find(s => s.hit.cause === 'fragment')!;
  assert.equal(breach.hit.z,-bounds.nose);
  assert.equal(breach.level,2);
  assert.ok(!engine.burning && !engine.critical);
});

test('a flying bumper can still ignite a separate breach in an already burning vehicle', () => {
  const {rival,damage,tick} = setup(-1);
  const target = rival(0,5.8,-3,Math.PI/2);
  target.vehicle = getVehicle('sagaris');
  damage.wall(target.id,target.vehicle,0,58,.6,-.8);
  tick(6);
  tick(6.08);
  assert.ok(damage.engine(target.id)?.burning && !damage.engine(target.id)?.critical);
  target.position.x = railBounds(target.vehicle).nose+1.86;
  tick(6.1);
  const fire = damage.engine(target.id)!.critical!;
  assert.equal(fire.origin.hit.cause,'fragment');
  assert.ok(fire.at > 12.08 && fire.at <= 12.1);
  tick(fire.at);
  assert.ok(damage.engine(target.id)?.blast);
});

test('recovery cannot sweep the player through debris between the old and rescued poses', () => {
  const {race,rival,tick,damage} = setup();
  damage.clear();
  const ai = rival(0,0);
  damage.wall(ai.id,front,0,82,0,-1);
  race.position.x = 7;
  race.position.z = ai.position.z-8;
  tick(6);
  tick(6.34);
  const shard = damage.engine(ai.id)!.blast!.burst!.fragments[0];
  assert.ok(!shard.spent);
  race.recover();
  race.position.x = 7;
  race.position.z = ai.position.z+2;
  tick(6.44);
  assert.equal(shard.spent,false);
});
