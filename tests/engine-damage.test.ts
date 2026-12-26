import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getStage } from '../src/content/stages.ts';
import { getVehicle, roadSpec } from '../src/content/vehicles.ts';
import { BodyDamage } from '../src/simulation/body-damage.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { ImpactDebris } from '../src/render/impact-debris.ts';
import { EngineEffects } from '../src/render/engine-effects.ts';
import { applyBodyDamage, restoreBody } from '../src/render/body-damage.ts';
import { disposeObject } from '../src/render/dispose.ts';

const front = getVehicle('m4'), rear = getVehicle('p911'), ev = getVehicle('model3');
const track = new Track({ ...getStage('pine'), closed:false, venue:undefined, jumps:[], points:[
  {x:0,y:0,z:0}, {x:0,y:0,z:-500}, {x:0,y:0,z:-1000},
] });
const camera = new THREE.PerspectiveCamera();

test('only severe impacts at the engine end breach the power unit, including lateral intrusion', () => {
  for (const [car,end] of [[front,-1],[rear,1],[getVehicle('aventador'),1],[getVehicle('z4gt3'),-1]] as const) {
    const damage = new BodyDamage();
    const spec = roadSpec(car)!;
    damage.wall('a',car,1,80,0,-end);
    damage.wall('a',car,2,70,1,0);
    damage.wall('a',car,3,19,0,end);
    damage.wall('a',car,4,0,0,end,55);
    damage.hit('a',car,5,60,0,spec.height,end*spec.halfBase,0,end);
    assert.equal(damage.engine('a'),undefined,car.id);
    damage.hit('a',car,6,70,-spec.bodyWidth/2,.45,end*spec.halfBase,-1,0);
    const hit = damage.engine('a')!.sites[0];
    assert.ok(hit.x < 0 && hit.z*end > 0 && hit.level >= 2,car.id);
    assert.equal(damage.engine('other'),undefined);
  }
});

test('moderate engine impacts stay below ignition and contained fires need a much harder hit to explode', () => {
  for (const id of ['player','rival']) {
    const damage = new BodyDamage();
    const hit = (time:number,speed:number) => damage.wall(id,front,time,speed,0,-1);
    hit(0,28);
    assert.equal(damage.engine(id),undefined);
    hit(1,38);
    assert.equal(damage.engine(id)?.sites[0].level,1);
    hit(2,56);
    assert.equal(damage.engine(id)?.sites[0].level,2);
    assert.ok(!damage.engine(id)?.burning);
    hit(3,65);
    damage.advance(15);
    assert.ok(damage.engine(id)?.burning && !damage.engine(id)?.critical);
    hit(16,75);
    damage.advance(22);
    assert.ok(damage.engine(id)?.blast);
  }
});

test('two burning corners from the same collision do not count as two severe impacts', () => {
  const damage = new BodyDamage();
  damage.wall('player',front,1,68,-.6,-.8);
  damage.wall('player',front,1.05,68,.6,-.8);
  damage.advance(10);
  const engine = damage.engine('player')!;
  assert.deepEqual(engine.sites.map(site => site.level),[3,3]);
  assert.ok(engine.burning && !engine.critical && !engine.blast);
});

test('independent breaches survive saturation, duplicate contacts, transfer and reset', () => {
  const damage = new BodyDamage();
  for (let i=0;i<6;i++) damage.wall('player',front,i,15,-.6,-.8);
  assert.equal(damage.engine('player'),undefined);
  let last = 1;
  for (const [speed,level] of [[34,1],[47,2],[66,3]]) {
    damage.wall('player',front,speed,speed,-.6,-.8);
    const state = damage.engine('player')!;
    assert.equal(state.sites.length,1);
    assert.equal(state.sites[0].level,level);
    assert.ok(state.output < last && state.output > 0);
    assert.equal(state.burning,level===3);
    last = state.output;
    damage.wall('player',front,speed+.01,speed,-.6,-.8);
    assert.equal(damage.engine('player'),state);
  }
  damage.wall('player',front,70,34,.6,-.8);
  const both = damage.engine('player')!;
  assert.deepEqual(both.sites.map(s => [s.side,s.level]),[[-1,3],[1,1]]);
  assert.equal(both.output,last);
  const next = new BodyDamage();
  next.carryPlayer(damage);
  assert.equal(next.engine('player'),both);
  next.clear();
  assert.ok(!next.hasEngineDamage && damage.hasEngineDamage);
});

function running(severity: number) {
  const race = new Race(track,front);
  race.phase = 'racing';
  race.placeOnTrack(100,0,0);
  for (const rival of race.opponents.cars) rival.finishTime = 0;
  race.damage.wall('player',front,0,severity,0,-1);
  assert.ok(!race.damage.wheels('player'));
  return race;
}

test('engine damage progressively reduces forward and reverse thrust without weakening braking', () => {
  let forward = Infinity, reverse = Infinity, braking = 0;
  for (const severity of [0,32,43,60]) {
    const drive = running(severity), back = running(severity), stop = running(severity);
    stop.speed = 20;
    for (let i=0;i<10;i++) {
      drive.update(1/60,{...idleControls(),throttle:true});
      back.update(1/60,{...idleControls(),brake:true});
      stop.update(1/60,{...idleControls(),brake:true});
    }
    assert.ok(drive.speed > 0 && drive.speed < forward);
    assert.ok(back.speed < 0 && -back.speed < reverse);
    if (severity) assert.equal(stop.speed,braking);
    forward = drive.speed;
    reverse = -back.speed;
    braking = stop.speed;
  }
});

test('a fire locks out nitro, sheds excess speed gradually and persists through rescue only', () => {
  const race = running(60);
  race.speed = 51;
  race.nitro = 70;
  race.update(1/60,{...idleControls(),throttle:true,nitro:true});
  assert.ok(!race.boosting && race.nitro === 70);
  assert.ok(race.speed < 51 && race.speed > 50);
  race.recover();
  assert.ok(race.damage.engine('player')?.burning);
  race.start();
  assert.ok(!race.damage.hasEngineDamage);
});

test('burning rivals lose thrust independently of the player', () => {
  function simulate(hit: boolean) {
    const race = running(0), ai = race.opponents.cars[0];
    Object.assign(ai,{vehicle:front,distance:180,lane:0,targetLane:0,heading:0,speed:10,planIn:100,active:true,finishTime:null});
    Object.assign(ai.position,track.position(180,0));
    if (hit) race.damage.wall(ai.id,front,0,60,0,-1);
    for (let i=0;i<20;i++) race.opponents.update(1/60,race,i/60);
    assert.equal(race.damage.engine('player'),undefined);
    return ai.speed;
  }
  assert.ok(simulate(true) < simulate(false));
});

function center(mesh: THREE.InstancedMesh, i = 0) {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i,matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
}

test('the fire stays in the impacted half of the actual engine bay after the lid is torn away', async () => {
  for (const [car,end] of [[front,-1],[rear,1]] as const) {
    const bytes = readFileSync(new URL('../public/sports/'+car.id+'.glb',import.meta.url));
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    const damage = new BodyDamage(), fx = new EngineEffects();
    damage.wall('a',car,1,66,-.6,end*.8);
    scene.position.set(7,0,-80);
    scene.rotation.y = .71;
    applyBodyDamage(scene,car,damage.get('a'));
    assert.ok(!scene.getObjectByName('impact-hood')!.visible);
    const draw = (time:number) => {
      fx.begin(track,time,camera,false,false);
      fx.emit(scene,car,damage.engine('a'),12,false);
      fx.end();
    };
    const engine = scene.getObjectByName('showroom-engine') as THREE.Mesh;
    const {position,color} = engine.geometry.attributes;
    const before = position.array.slice(), clean = color.array.slice();
    draw(1);
    assert.notDeepEqual(before,position.array);
    assert.notDeepEqual(clean,color.array);
    const darkened = color.array.slice();
    assert.equal(fx.fire.count,1);
    assert.ok(fx.smoke.count && fx.slick.count && fx.drops.count);
    const fire = center(fx.fire), stain = center(fx.slick);
    const local = scene.worldToLocal(fire.clone());
    assert.ok(local.x < -.15 && local.z*end > .6 && local.y > .42);
    assert.ok(fire.distanceTo(center(fx.smoke)) < .001);
    assert.ok(Math.hypot(fire.x-stain.x,fire.z-stain.z)<.001);
    scene.position.x += 3;
    draw(1.2);
    assert.ok(Math.abs(center(fx.fire).x-fire.x-3) < .001);
    assert.ok(stain.distanceTo(center(fx.slick,1)) < .001);
    assert.ok(fx.smoke.count >= 2);
    const snapshot = fx.smoke.instanceMatrix.array.slice();
    draw(1.2);
    assert.deepEqual(fx.smoke.instanceMatrix.array,snapshot);
    assert.deepEqual(color.array,darkened);
    restoreBody(scene);
    fx.dispose();
    disposeObject(scene);
  }
});

test('electric leaks use coolant, airborne cars leave no stains and effects are bounded and resettable', () => {
  const root = new THREE.Group(), damage = new BodyDamage(), fx = new EngineEffects();
  damage.wall('a',ev,0,30,0,-1);
  const draw = (t:number,airborne=false,reduced=false) => {
    fx.begin(track,t,camera,true,reduced);
    fx.emit(root,ev,damage.engine('a'),25,airborne);
    fx.end();
  };
  draw(0);
  assert.ok(fx.smoke.visible && !fx.fire.visible && !fx.slick.visible);
  damage.wall('a',ev,1,41,0,-1);
  draw(1,true);
  assert.ok(!fx.slick.visible);
  draw(1.3);
  const tint = new THREE.Color();
  fx.slick.getColorAt(0,tint);
  assert.ok(tint.g > tint.r && !fx.fire.visible);
  for (let i=0;i<120;i++) {
    root.position.z -= 4;
    draw(2+i*.24);
  }
  assert.ok(fx.slick.count <= fx.slick.instanceMatrix.count && fx.smoke.count <= fx.smoke.instanceMatrix.count);
  draw(34,false,true);
  assert.ok(fx.smoke.count === 1 && !fx.drops.visible);
  const streams = [fx.smoke.instanceMatrix, ...['color', 'dustAge', 'dustCell'].map(name =>
    fx.smoke.geometry.getAttribute(name) as THREE.InstancedBufferAttribute)];
  const versions = streams.map(attribute => attribute.version);
  for (const attribute of streams) {
    assert.deepEqual(attribute.updateRanges, [{ start: 0, count: attribute.itemSize }]);
  }
  fx.begin(track,50,camera,true,true);
  fx.end();
  assert.ok(!fx.group.visible);
  assert.deepEqual(streams.map(attribute => attribute.version), versions);
  fx.reset();
  assert.equal(fx.slick.count,0);
  fx.dispose();
});

test('scaled fires track the moving car while smoke drifts and spills survive an origin rebase', () => {
  const scaled = new Track({...track.definition,id:'mini-home'});
  const damage = new BodyDamage(), fx = new EngineEffects(), root = new THREE.Group();
  damage.wall('a',front,0,66,.6,-.8);
  const state = damage.engine('a')!;
  root.position.set(8200,0,-80);
  root.scale.setScalar(scaled.vehicleScale);
  const draw = (t:number,offset:number) => {
    fx.begin(scaled,t,camera,false,false,offset,0);
    fx.emit(root,front,state,60,false);
    fx.end();
  };
  draw(0,0);
  const start = center(fx.fire), spill = center(fx.slick);
  assert.ok(Math.abs(start.x-8200-state.sites[0].x*scaled.vehicleScale)<.001);
  assert.ok(Math.abs(start.z+80-state.sites[0].z*scaled.vehicleScale)<.001);
  root.position.x -= 8192;
  root.position.z -= 3;
  draw(.05,-8192);
  const flame = center(fx.fire), plume = center(fx.smoke);
  assert.ok(Math.abs(flame.z-start.z+3)<.001);
  assert.ok(plume.z > flame.z && plume.z < start.z && plume.y > flame.y);
  assert.ok(center(fx.slick).distanceTo(spill)<.001);
  assert.equal(fx.group.position.x,-8192);
  draw(.1,-8192);
  assert.ok(fx.smoke.count >= 3);
  draw(0,-8192);
  assert.equal(fx.smoke.count,1);
  fx.dispose();
});

test('a contained fire can escalate at a second breach without restarting the clock or repeating a blast', () => {
  const damage = new BodyDamage();
  const hit = (time:number,force:number,side:number) =>
    damage.wall('a',front,time,force*Math.sqrt(front.durability)/.91,side*.6,-.8);
  hit(1,57,-1);
  damage.advance(30);
  assert.ok(damage.engine('a')!.burning && !damage.engine('a')!.critical);
  hit(31,57,1);
  const {at,origin} = damage.engine('a')!.critical!;
  assert.ok(origin.x > 0 && origin.z < 0);
  hit(32,70,-1);
  damage.advance(at-.01);
  assert.ok(!damage.engine('a')!.blast);
  damage.advance(at);
  const wreck = damage.engine('a')!;
  assert.equal(wreck.output,0);
  assert.equal(wreck.blast!.x,origin.x);
  assert.equal(wreck.blast!.z,origin.z);
  assert.equal(wreck.blast!.time,at);
  hit(at+1,75,-1);
  damage.advance(at+30);
  assert.equal(damage.engine('a')!.burning,false);
  assert.equal(damage.engine('a')!.output,0);
  assert.equal(damage.get('a')!.filter(d => d.blast).length,1);
  assert.equal(damage.engine('other'),undefined);
});

test('a stronger hit can escalate the same burning site even after the dent list fills up', () => {
  const damage = new BodyDamage();
  const hit = (time:number,force:number) => damage.wall('player',front,time,force*Math.sqrt(front.durability),0,-1);
  hit(0,57);
  const site = damage.engine('player')!.sites[0];
  for (let i=0;i<24;i++) {
    const side = i%2 ? 1 : -1;
    damage.hit('player',front,1,5,side,.35+Math.floor(i/12)*.6,Math.floor(i%12/2)*.6-1.5,side,0);
  }
  assert.equal(damage.get('player')!.length,24);
  hit(2,70);
  hit(3,75);
  const critical = damage.engine('player')!.critical!;
  assert.equal(critical.origin,site);
  assert.equal(critical.at,8);
  const carried = new BodyDamage();
  carried.carryPlayer(damage);
  carried.advance(30);
  assert.equal(carried.get('player')!.filter(d => d.blast).length,1);
  assert.equal(carried.engine('player')!.output,0);
  assert.equal(damage.engine('player')!.blast,undefined);
});

test('race time controls ignition and the burnt shell cannot accelerate, reverse or boost', () => {
  const race = running(75);
  const at = race.damage.engine('player')!.critical!.at;
  race.elapsed = at-.01;
  race.phase = 'paused';
  race.update(1,idleControls());
  assert.equal(race.damage.engine('player')!.blast,undefined);
  race.phase = 'racing';
  race.speed = 5;
  race.update(.02,idleControls());
  assert.ok(race.damage.engine('player')!.blast);
  assert.equal(race.integrity,0);
  assert.ok(race.speed > 0);
  for (let i=0;i<90;i++) race.update(1/60,{...idleControls(),throttle:true,nitro:true});
  assert.equal(race.speed,0);
  race.elapsed = at+20;
  race.recover();
  for (const brake of [false,true]) race.update(.02,{...idleControls(),brake,throttle:!brake,nitro:true});
  assert.ok(!race.boosting && !race.damage.engine('player')!.burning);
  assert.equal(race.speed,0);
  race.start();
  assert.ok(!race.damage.engine('player'));
  assert.equal(race.integrity,100);
});

test('a wrecked rival rolls to rest and stays stopped after the fire goes out', () => {
  const race = running(0), car = race.opponents.cars[0];
  Object.assign(car,{vehicle:front,distance:180,lane:0,targetLane:0,heading:0,speed:3,planIn:100,active:true,finishTime:null});
  Object.assign(car.position,track.position(180,0));
  race.damage.wall(car.id,front,0,75,0,-1);
  race.damage.advance(25);
  for (let i=0;i<60;i++) race.opponents.update(1/60,race,25+i/60);
  assert.equal(car.speed,0);
  assert.ok(!car.boosting && car.distance > 180 && car.distance < 182);
});

test('flames reach the near flank first and the blast stays at the ignition site as the wreck moves', () => {
  for (const [vehicle,end,side] of [[front,-1,-1],[rear,1,1]] as const) {
    const damage = new BodyDamage(), fx = new EngineEffects(), root = new THREE.Group();
    damage.wall('a',vehicle,0,82,.6*side,.8*end);
    const material = new THREE.MeshStandardMaterial({color:0xcc5500});
    const body = new THREE.Mesh(new THREE.BoxGeometry(),material);
    const sibling = body.clone();
    root.add(body);
    root.rotation.y = .92;
    root.position.set(4,0,-60);
    const draw = (time:number, offset = 0) => {
      damage.advance(time);
      fx.begin(track,time,camera,false,false,offset,0);
      fx.emit(root,vehicle,damage.engine('a'),3,false);
      fx.end();
    };
    draw(0);
    const source = center(fx.fire);
    assert.equal(fx.fire.count,1);
    draw(1.45);
    assert.equal(fx.fire.count,2);
    const second = root.worldToLocal(center(fx.fire,1));
    assert.ok(second.x*side > 0 && second.z*end > 0);
    draw(5.9);
    const anchors = Array.from({length:fx.fire.count},(_,i) => root.worldToLocal(center(fx.fire,i)));
    assert.ok(anchors.some(p => p.z*end < -.6 && p.x*side < 0));
    assert.equal(body.material,material);
    draw(6);
    assert.equal(fx.explosions.mesh.count,1);
    assert.ok(source.distanceTo(center(fx.explosions.mesh)) < .001);
    assert.equal(body.material.name,'burnt-metal');
    assert.equal(sibling.material,material);
    assert.equal(fx.drops.count,0);
    root.position.x += 1004;
    draw(6.1,1000);
    assert.equal(fx.explosions.mesh.count,1);
    assert.ok(Math.abs(center(fx.explosions.mesh).x-source.x)<.001);
    assert.ok(Math.abs(center(fx.fire).x-source.x-4)<.001);
    draw(7,1000);
    assert.equal(fx.explosions.mesh.count,0);
    assert.ok(fx.smoke.count > 1);
    draw(19,1000);
    assert.ok(!fx.fire.count && !fx.smoke.count && body.material.name === 'burnt-metal');
    fx.reset();
    assert.equal(body.material,material);
    fx.dispose();
    body.geometry.dispose();
    material.dispose();
  }
});

test('blast tears off the ignition-side door once, leaving the opposite door and spent hinges alone', async () => {
  for (const [vehicle,end] of [[front,-1],[rear,1]] as const) {
    const bytes = readFileSync(new URL('../public/sports/'+vehicle.id+'.glb',import.meta.url));
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    const damage = new BodyDamage(), debris = new ImpactDebris(), fx = new EngineEffects();
    damage.wall('a',vehicle,0,82,-.6,.8*end);
    applyBodyDamage(scene,vehicle,damage.get('a'));
    damage.advance(6);
    const frame = (time:number) => {
      debris.beginFrame(track,time,false);
      applyBodyDamage(scene,vehicle,damage.get('a'),debris);
      debris.draw(0);
    };
    frame(6);
    const door = debris.group.getObjectByName('detached-door')!;
    assert.ok(door && door.position.x < 0);
    assert.ok(!scene.getObjectByName('impact-door-front-left')!.visible);
    assert.ok(!scene.getObjectByName('impact-door-front-right'));
    assert.ok(!debris.group.getObjectByName('detached-hood'));
    const chips = debris.group.getObjectByName('impact-shards') as THREE.InstancedMesh;
    assert.equal(chips.count,32);
    assert.ok(center(chips).x < 0 && center(chips).z*end > 0);
    fx.begin(track,6,camera,false,false);
    fx.emit(scene,vehicle,damage.engine('a'),0,false);
    fx.end();
    assert.ok(center(chips).distanceTo(center(fx.explosions.mesh)) < .001);
    fx.finish.restore();
    frame(6.01);
    assert.equal(debris.group.getObjectsByProperty('name','detached-door').length,1);
    const before = door.position.clone();
    debris.draw(.1);
    assert.ok(door.position.x < before.x && door.position.y > before.y);
    restoreBody(scene);
    debris.reset();
    fx.reset();
    frame(12);
    assert.ok(!debris.group.visible && !scene.getObjectByName('impact-door-front-left')!.visible);
    for (const reduced of [true,false]) {
      fx.begin(track,reduced ? 6 : 12,camera,true,reduced);
      fx.emit(scene,vehicle,damage.engine('a'),0,false);
      fx.end();
      assert.equal(fx.explosions.mesh.count,0);
      assert.ok(fx.fire.count > 1);
    }
    fx.dispose();
    restoreBody(scene);
    debris.dispose();
    disposeObject(scene);
  }
});

test('spectators see the last rival burn out before the race ends without a false finish time', () => {
  const race = running(0);
  race.spectatorMode = 'ai';
  const car = race.opponents.cars[0];
  Object.assign(car,{vehicle:front,distance:180,lane:0,targetLane:0,heading:0,speed:0,planIn:100,active:true,finishTime:null});
  Object.assign(car.position,track.position(180,0));
  race.damage.wall(car.id,front,0,75,0,-1);
  race.elapsed = 6;
  race.update(.01,idleControls());
  race.update(.01,idleControls());
  assert.ok(race.damage.engine(car.id)?.blast);
  assert.equal(race.phase,'racing');
  race.elapsed = 15;
  race.update(.01,idleControls());
  race.update(.01,idleControls());
  assert.equal(race.phase,'finished');
  assert.equal(car.finishTime,null);
});
