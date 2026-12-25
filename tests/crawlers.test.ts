import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { getOffroader, OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { climbTrails, climbGates, climbPosts } from '../src/simulation/climb-trails.ts';
import { freeDialog } from '../src/ui/free-ui.ts';
import { mountainRock } from '../src/simulation/mountain.ts';
import { CrawlDrive } from '../src/simulation/crawling.ts';
import { rearSteering, Suspension } from '../src/simulation/suspension.ts';
import { Offroader } from '../src/render/offroader.ts';
import { WheelTravel } from '../src/render/wheel-travel.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { showroomLights } from '../src/render/showroom-lights.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

const ids = ['scorpion','raptor','gecko','behemoth','cobra','wildcat'];
const dt = 1/60;
const throttle = { ...idleControls(), throttle: true };
const rig = (id: string) => {
  const race = new Race(new Track(MOUNTAIN), getOffroader(id));
  race.phase = 'racing';
  return race;
};

test('all six crawlers can negotiate all eighteen low-range runs without a reset', () => {
  assert.deepEqual(OFFROAD_VEHICLES.filter(v => v.suspension?.crawler).map(v=>v.id).sort(), ids.slice().sort());
  for (const id of ids) {
    const race = rig(id);
    race.mountainAction('front-lock');
    race.mountainAction('rear-lock');
    for (const lane of climbTrails) {
      race.mountainAction('climb-trail');
      assert.equal(race.position.x,lane.x);
      assert.equal(race.lowRange,true);
      let articulation = 0;
      for (let n=0; n<2400 && race.crawl.gates<climbGates.length; n++) {
        race.update(dt,throttle);
        const wheels = race.suspension!.travel;
        articulation = Math.max(articulation, Math.abs(wheels[0]-wheels[1]));
        assert.ok(race.speed <= 2.501 && race.suspension!.contacts >= 2, id+' '+lane.name);
      }
      assert.equal(race.crawl.gates,climbGates.length,id+' '+lane.name);
      if (lane === climbTrails[0]) assert.ok(articulation > .18,id);
    }
    race.recover();
    assert.equal(race.crawl.completed,7);
    race.reset();
    assert.equal(race.crawl.completed,0);
  }
});

test('the garage offers all six crawlers and the map lists each climb', () => {
  const race = new Race(new Track(MOUNTAIN), getOffroader('behemoth'));
  const garage = freeDialog('garage', race)!;
  const map = freeDialog('stage', race)!;
  for (const id of ids) {
    assert.ok(garage.includes(`data-vehicle="${id}"`));
    assert.ok(garage.includes(`/offroad/${id}.png`));
  }
  for (const lane of climbTrails) assert.ok(map.includes(lane.name));
});

test('a large solid rock releases the hook before the bumper hits it', () => {
  const drive = new CrawlDrive();
  const track = new Track(MOUNTAIN);
  const rock = mountainRock(14,0)!;
  const nose = getOffroader('scorpion').suspension!.nose;
  const p = {x: rock.x, z: rock.z+15, y: track.surfaceHeight(rock.x,rock.z+15)};
  drive.toggleWinch(p,0,track,nose,0);
  assert.ok(drive.anchor && drive.anchor.z > rock.z && drive.anchor.z < rock.z+rock.radius);
  assert.equal(drive.anchor.x,rock.x);
  p.z = rock.z + rock.radius + nose + .1;
  assert.equal(drive.pullHeading(p,0,nose),undefined);
  assert.equal(drive.anchor,undefined);
});

test('wrong lanes, missing a gate and approaching backwards cannot award a climb', () => {
  const drive = new CrawlDrive();
  const [a,b] = climbTrails;
  drive.cross(a.x,-7,-5);
  drive.cross(a.x,-17,-19);
  assert.equal(drive.gates,0);
  drive.cross(a.x,-5,-7);
  drive.cross(b.x,-17,-19);
  drive.cross(a.x,-29,-31);
  assert.equal(drive.gates,1);
  assert.equal(drive.completed,0);
});

test('the middle pair supports the six-wheeler even when the end axles miss a step', () => {
  const s = new Suspension(getOffroader('behemoth').suspension!, {
    surfaceHeight: (x,z) => Math.abs(z)<.61 && x>0 ? .195 : 0,
  });
  s.reset({x:0,y:0,z:0},0);
  assert.equal(s.travel.length,6);
  assert.ok(s.travel[5] - s.travel[4] > .17);
  assert.ok(s.travel[5] > s.travel[1] && s.travel[5] > s.travel[3]);
  assert.equal(s.contacts,6);
});

test('front and rear lockers separately restore drive when a wheel is unloaded', () => {
  const s = rig('cobra').suspension!;
  s.travel.fill(0);
  s.travel[0] = -s.spec.droop;
  assert.equal(s.traction(false,false,0),.5);
  assert.equal(s.traction(false,true,0),.5);
  assert.equal(s.traction(true,false,0),1);
  s.travel[3] = -s.spec.droop;
  assert.equal(s.traction(true,false,0),.5);
  assert.equal(s.traction(true,true,0),1);
  assert.ok(s.traction(true,true,1) > s.traction(false,false,1));
});

test('crab steers across the slope without yaw, counter-steer tightens the turn and fades at speed', () => {
  const race = rig('cobra');
  race.lowRange = true;
  race.mountainAction('steer-mode');
  assert.equal(race.crawl.steering,'crab');
  for (let i=0;i<132;i++) race.update(dt,{...throttle,steering:1});
  assert.ok(race.position.x>1.4 && Math.abs(race.heading)<1e-7);
  const s=race.suspension!.spec;
  assert.equal(Math.abs(rearSteering(s,18,'crab')),0);
  race.mountainAction('steer-mode');
  assert.equal(race.crawl.steering,'front');
  const compare = rig('cobra');
  compare.lowRange=true;
  race.recover();
  for (const car of [race,compare]) for (let i=0;i<72;i++) car.update(dt,{...throttle,steering:1});
  assert.ok(Math.abs(compare.heading)>Math.abs(race.heading)*1.6);
});

test('winch pulls towards an actual eye, releases on brake, manual release, recovery and arrival', () => {
  const race = rig('wildcat');
  race.mountainAction('climb-trail');
  race.mountainAction('winch');
  const hook = race.crawl.anchor!;
  assert.ok(climbPosts.some(p=>p.x===hook.x && p.z===hook.z));
  const initial = race.crawl.ropeLength(race.position);
  for (let i=0;i<120;i++) race.update(dt,idleControls());
  assert.ok(race.crawl.ropeLength(race.position)<initial-2);
  race.update(dt,{...idleControls(),brake:true});
  assert.equal(race.crawl.anchor,undefined);
  race.mountainAction('winch'); race.mountainAction('winch');
  assert.equal(race.crawl.anchor,undefined);
  race.mountainAction('winch'); race.recover();
  assert.equal(race.crawl.anchor,undefined);
  race.mountainAction('climb-trail'); race.mountainAction('winch');
  for (let i=0;i<1200 && race.crawl.anchor;i++) race.update(dt,idleControls());
  assert.equal(race.crawl.anchor,undefined);
  assert.ok(race.position.z < -11);
  race.speed=10.1/3.6;
  race.mountainAction('winch');
  assert.equal(race.crawl.anchor,undefined);
});

test('SCORPION X keeps the spare below the sail and swings both half-doors clear of the tyres', async t => {
  const vehicle = getOffroader('scorpion');
  const bytes = readFileSync(new URL('../public/offroad/scorpion.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.after(() => disposeObject(scene));
  const body = scene.getObjectByName('scorpion_body')!;
  const spare = scene.getObjectByName('scorpion_cargo')!;
  const roof = new THREE.Box3().setFromObject(body,true).max.y;
  assert.ok(new THREE.Box3().setFromObject(spare,true).max.y < roof-.14);
  const open = showroomDoors(scene,vehicle);
  const { radius, width } = vehicle.suspension!;
  const triangle = new THREE.Triangle(), centre = new THREE.Vector3(), nearest = centre.clone();
  for (const [i,side] of ['left','right'].entries()) {
    const hub = scene.getObjectByName('scorpion_hub'+i)!;
    assert.ok(hub.children.some(m => m instanceof THREE.Mesh && m.material.name === 'Scorpion lime'));
    const door = body.getObjectByName('showroom-door-front-'+side)!;
    const parts = door.children[0].children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
    const skin = parts.find(m => m.material.name === 'Paint_scorpion')!;
    assert.ok(skin.geometry.hasAttribute('uv'));
    assert.ok(skin.geometry.boundingBox!.min.z < -1 && skin.geometry.boundingBox!.max.z < 0);
    assert.ok(parts.every(m => m.material.name !== 'Graphite'), 'the cage stays fixed');
    const { index, attributes: {position} } = skin.geometry;
    for (const amount of [.1,.25,.5,.75,1]) {
      open(amount,1);
      scene.updateMatrixWorld(true);
      // Sweep the rolling radius along the front spindle, including the inner shoulder.
      for (let j=0; j<index!.count; j+=3) {
        triangle.setFromAttributeAndIndices(position,index!.getX(j),index!.getX(j+1),index!.getX(j+2));
        for (const p of [triangle.a,triangle.b,triangle.c]) p.applyMatrix4(skin.matrixWorld);
        for (const offset of [-.5,-.25,0,.25,.5]) {
          centre.copy(hub.position);
          centre.x += offset*width;
          assert.ok(triangle.closestPointToPoint(centre,nearest).distanceTo(centre) > radius,side+' '+amount);
        }
      }
    }
  }
  const hood = body.getObjectByName('showroom-hood')!;
  assert.ok(hood.children[0].children.every(m => !(m instanceof THREE.Mesh) || m.material.name !== 'Daylight'));
});

test('COBRA carries the spare below the roof and opens the skins clear of the cage and lights', async t => {
  const vehicle = getOffroader('cobra');
  const bytes = readFileSync(new URL('../public/offroad/cobra.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.after(() => disposeObject(scene));
  const body = scene.getObjectByName('cobra_body')!;
  const spare = scene.getObjectByName('cobra_cargo')!;
  const roof = new THREE.Box3().setFromObject(body,true).max.y;
  assert.ok(new THREE.Box3().setFromObject(spare,true).max.y < roof-.06);
  const axis = new THREE.Vector3(1,0,0).applyQuaternion(spare.quaternion);
  assert.ok(axis.z > .23 && axis.y > .92);

  const lights = showroomLights(scene,vehicle)!;
  lights(true,true,false);
  const open = showroomDoors(scene,vehicle);
  open(1,1);
  for (const side of ['left','right']) {
    const door = body.getObjectByName('showroom-door-front-'+side)!;
    const parts = door.children[0].children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
    const skin = parts.find(m => m.material.name === 'Paint_cobra')!;
    const box = skin.geometry.boundingBox!;
    assert.ok(box.min.z < -.79 && box.max.z > .76 && box.max.y < .72);
    assert.ok(skin.geometry.hasAttribute('uv'));
    assert.ok(parts.every(m => m.material.name !== 'Graphite'), 'fixed cage and window net');
  }
  const hood = body.getObjectByName('showroom-hood')!;
  const parts = hood.children[0].children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
  assert.ok(parts.some(m => m.material.name === 'Graphite' && m.geometry.boundingBox!.min.y > .68));
  assert.ok(parts.every(m => m.material.name !== 'Daylight'), 'fixed headlamps');
  open(0,0);
  assert.ok(!hood.visible);
});

test('GECKO has independent front hubs and an offset live rear axle through cross articulation', async t => {
  const vehicle = getOffroader('gecko');
  const { bump, droop } = vehicle.suspension!;
  const bytes = readFileSync(new URL('../public/offroad/gecko.glb', import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const car = new Offroader(vehicle);
  const root = new THREE.Group();
  root.add(car.group);
  t.after(() => disposeObject(root));
  await Promise.resolve();
  assert.equal(car.loadError, false);
  assert.ok(car.wheels[0].getObjectByName('gecko_hub0'));
  assert.equal(car.group.getObjectByName('front-axle'), undefined);
  const beam = car.group.getObjectByName('rear-axle')!;
  const diff = car.group.getObjectByName('rear-differential')!;
  const rod = car.group.getObjectByName('rear-panhard')!;
  const end = (part: THREE.Object3D, y: number) => {
    part.updateMatrix();
    return new THREE.Vector3(0, y, 0).applyMatrix4(part.matrix);
  };
  const pin = new THREE.Vector3(.48, .157, 1.169);
  for (const travel of [[0,0,0,0], [bump,-droop,-droop,bump], [-droop,bump,bump,-droop]]) {
    car.articulate({position: {x:0,y:0,z:0}, airHeight:0, suspension: {roll:0, travel}}, () => 0);
    assert.ok(end(beam, -.5).distanceTo(car.hubs[2].position) < 1e-6);
    assert.ok(end(beam, .5).distanceTo(car.hubs[3].position) < 1e-6);
    assert.ok(end(beam, .24).distanceTo(diff.position) < 1e-6);
    assert.ok(end(rod, -.5).distanceTo(pin) < 1e-6);
    assert.ok(end(rod, .5).distanceTo(end(beam, -.352)) < .067);
    assert.equal(car.hubs[0].rotation.z, 0);
    assert.equal(car.hubs[2].rotation.z, car.hubs[3].rotation.z);
  }
});

test('six racks align in crab, locked shafts spin together, and the cable ends at the anchor', async () => {
  const bytes=readFileSync(new URL('../public/offroad/behemoth.glb',import.meta.url));
  const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const load = GLTFLoader.prototype.loadAsync;
  GLTFLoader.prototype.loadAsync=async()=>gltf;
  const root=new THREE.Group();
  try {
    const car=new Offroader(getOffroader('behemoth'));
    root.add(car.group);
    await Promise.resolve();
    car.steeringMode='crab';
    car.update(2,1,0,false,false,dt);
    assert.equal(car.hubs.length,6);
    car.articulate({position:{x:0,y:0,z:0},airHeight:0},()=>0);
    for (const i of [4,5]) {
      const z = car.hubs[i].position.z;
      assert.ok(Math.abs(z-.58)<1e-6);
      assert.ok(car.hubs[i-2].position.z-z < z-car.hubs[i-4].position.z, 'rear tandem spacing');
    }
    assert.ok(car.hubs.every(h=>h.rotation.y<0 && h.rotation.y===car.hubs[0].rotation.y));
    car.steeringMode='counter';
    car.frontLocked=true;
    car.update(2,1,0,false,false,dt);
    assert.equal(car.wheels[0].rotation.x,car.wheels[1].rotation.x);
    assert.notEqual(car.wheels[2].rotation.x,car.wheels[3].rotation.x);
    const motion = new WheelTravel();
    motion.sample({x:0,y:0,z:0},0,false);
    motion.sample({x:0,y:0,z:-.03},-.004,false);
    car.update(2,1,0,false,false,dt,false,motion);
    assert.equal(car.wheels[0].rotation.x,car.wheels[1].rotation.x);
    const stopped = car.wheels.map(w => w.rotation.x);
    motion.sample({x:0,y:0,z:-.03},-.004,false);
    car.treadSlip[4] = 1;
    car.update(0,0,0,false,false,dt,false,motion);
    assert.equal(car.wheels[4].rotation.x, stopped[4] - dt / car.vehicle.suspension!.radius);
    assert.equal(car.wheels[5].rotation.x, stopped[5]);
    car.group.rotation.set(.24,-.56,.32,'YXZ');
    car.group.position.set(1,0,2);
    car.articulate({position:{x:1,y:0,z:2},suspension:{roll:.32,travel:Array(6).fill(0)},airHeight:0},()=>0);
    car.setAnchor({x:38,y:3,z:-35},-32,24);
    const cable=car.group.getObjectByName('recovery-cable')!;
    assert.ok(cable.visible);
    assert.ok(cable.localToWorld(new THREE.Vector3(0,.5,0)).distanceTo(new THREE.Vector3(6,3,-11))<1e-6);
    car.setAnchor(undefined,0,0);
    assert.equal(cable.visible,false);
  } finally {
    GLTFLoader.prototype.loadAsync=load;
    disposeObject(root);
  }
});
