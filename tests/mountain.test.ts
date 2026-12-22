import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOUNTAIN, OFFROAD_STAGES } from '../src/content/free-roam.ts';
import { eventSelection, raceSelection } from '../src/content/modes.ts';
import { OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Offroader, OFFROAD_INNER_LOCK } from '../src/render/offroader.ts';
import { SUMMIT_Z, trailX } from '../src/simulation/mountain.ts';
import { idleControls, Race } from '../src/simulation/race.ts';
import { Suspension, side, axle, axleZ, wheelIndices } from '../src/simulation/suspension.ts';
import { Track } from '../src/simulation/track.ts';
import { freeDialog } from '../src/ui/free-ui.ts';

const near = (a: number, b: number, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const step = 1 / 60;

test('mountain selection isolates the garage and leaves classic routes intact', () => {
  const selection = eventSelection('free', 'mountain', MOUNTAIN.id, 'falcon');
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

const productionSUVs = ['wrangler', 'bronco', 'jimny', 'g63', 'defender', 'landcruiser'];

test('hardtop 4x4s and wagons are selectable on both off-road maps', () => {
  for (const id of productionSUVs) {
    const vehicle = OFFROAD_VEHICLES.find(v => v.id === id);
    assert.ok(vehicle?.suspension, id);
    for (const map of OFFROAD_STAGES) {
      const selection = eventSelection('free', 'mountain', map.id, id);
      assert.equal(selection.stage, map);
      assert.equal(selection.vehicle, vehicle);
    }
  }
});

test('broncor keeps its spare on the body and its LED bars ahead of the cockpit', async t => {
  const truck = OFFROAD_VEHICLES.find(v => v.id === 'broncor')!;
  for (const stage of OFFROAD_STAGES) {
    assert.equal(eventSelection('free', 'mountain', stage.id, 'broncor').vehicle, truck);
  }
  const data = readFileSync(new URL('../public/offroad/broncor.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '');
  t.after(() => disposeObject(scene));
  const body = scene.getObjectByName('broncor_body')!;
  const bounds = (name: string) => {
    const part = body.children.find(o => o instanceof THREE.Mesh && o.material.name === name);
    assert.ok(part instanceof THREE.Mesh, name);
    return part.geometry.boundingBox as THREE.Box3;
  };
  const spare = bounds('Mud');
  near(spare.max.x, truck.suspension!.radius, .002);
  near(spare.min.x, -truck.suspension!.radius, .002);
  assert.ok(spare.min.z > 1.2 && spare.min.y > .45 && spare.max.z < bounds('Baja cage').max.z);
  assert.ok(bounds('Daylight').max.z < -.4);
  // The H12P profile has a tyre diameter about 40% of its wheelbase.
  const { radius, halfBase } = truck.suspension!;
  near(radius/halfBase, .4, .015);
  assert.ok(spare.getCenter(new THREE.Vector3()).z > halfBase + radius);
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,0,1));
  for (const y of [.575,.822]) for (const x of [-.51,0,.51]) {
    ray.ray.origin.set(x,body.position.y+y,-4);
    const lamp = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
    assert.equal(lamp?.object.material.name, 'Daylight', 'obstructed grille light');
  }
});

test('SUV overhangs stay compact and each wheel fits its nominal rim and rolling radius', async () => {
  // Length includes the spare. Height includes the Defender bars and Jimny basket.
  const sizes = [
    ['g63', 4.91, 1.97, 22], ['defender', 5.05, 2.08, 20], ['landcruiser', 5.02, 1.96, 20],
    ['wrangler', 4.91, 1.93, 17], ['bronco', 4.50, 1.94, 17], ['jimny', 3.81, 1.90, 15],
  ] as const;
  for (const [id, length, height, inches] of sizes) {
    const spec = OFFROAD_VEHICLES.find(v => v.id === id)!.suspension!;
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(scene, true);
    near(bounds.max.z - bounds.min.z, length, .045);
    near(bounds.max.y, height, .035);
    const wheel = scene.getObjectByName(id + '_hub0')!;
    let flange = 0, tyre = 0;
    for (const part of wheel.children) {
      assert.ok(part instanceof THREE.Mesh);
      const rubber = ['Sidewall', 'Mud', 'Moulded type'].includes(part.material.name);
      const p = part.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const r = Math.hypot(p.getY(i), p.getZ(i));
        if (rubber) tyre = Math.max(tyre, r);
        else flange = Math.max(flange, r);
      }
    }
    near(tyre, spec.radius, .001);
    // The rolled outer flange sits just beyond the nominal tyre bead.
    const lip = flange - inches * .0254 / 2;
    assert.ok(lip > .007 && lip < .017, id + ' rim flange');
    disposeObject(scene);
  }
});

test('SUV door skins have a lower return and model-specific bonnet and tail stampings', async () => {
  for (const id of productionSUVs) {
    const { radius, halfBase } = OFFROAD_VEHICLES.find(v => v.id === id)!.suspension!;
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const sample = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, radius + y, z), new THREE.Vector3(dx, dy, dz));
      const hit = ray.intersectObject(body)[0];
      assert.ok(hit, id + ' open panel');
      return hit.point;
    };
    const hood = (x: number) => sample(x, 3, -halfBase, 0, -1, 0).y;
    for (const sign of [-1, 1]) {
      const door = (y: number) => Math.abs(sample(2 * sign, y, 0, -sign, 0, 0).x);
      assert.ok(door(.51) > door(.33) + .004, id + ' flat door');
      if (id === 'landcruiser' || id === 'bronco') {
        assert.ok(hood(sign * .68) > hood(0) + .03, id + ' recessed bonnet');
      } else if (id === 'g63' || id === 'wrangler') {
        assert.ok(hood(0) > hood(sign * .68) + .04, id + ' raised bonnet');
      }
      if (id === 'landcruiser') {
        const gate = (x: number) => sample(x * sign, .435, 4, 0, 0, -1).z;
        assert.ok(gate(.405) - gate(.26) > .025, 'LC 300 rear plate pocket');
      }
    }
    // Sample above the Suzuki emblem and between the Wrangler's grille ribs.
    const vents = {
      wrangler: { count: 7, pitch: .112, lip: .042, y: .671 },
      bronco: { count: 7, pitch: .144, lip: .066, y: .779 },
      jimny: { count: 5, pitch: .116, lip: .041, y: .638 },
    };
    if (id === 'wrangler' || id === 'bronco' || id === 'jimny') {
      const { count, pitch, lip, y } = vents[id];
      const grille = (x: number) => sample(x, y, -4, 0, 0, 1).z;
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * pitch;
        assert.ok(grille(x) - grille(x + lip) > .01, id + ' blocked vent ' + i);
      }
    }
    // The spoiler-mounted brake strip replaces the light under the gutter.
    const brake = body.children.find(o => o instanceof THREE.Mesh && o.material.name === 'Brake');
    assert.ok(brake instanceof THREE.Mesh);
    const pos = brake.geometry.attributes.position;
    const strip: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 1 && pos.getZ(i) > halfBase && Math.abs(pos.getX(i)) < .32) strip.push(pos.getY(i));
    }
    assert.ok(strip.length && Math.max(...strip) - Math.min(...strip) < .05, id + ' high stop strip');
    disposeObject(scene);
  }
});

test('SUV glass faces outside and circular filler caps clear the rear wheel flares', async () => {
  for (const id of productionSUVs) {
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    const body = scene.getObjectByName(id + '_body')!;
    scene.updateMatrixWorld(true);
    const pane = body.children.find(child => child instanceof THREE.Mesh && child.material.name === 'Tinted glass');
    assert.ok(pane instanceof THREE.Mesh, id);
    // The renderer uses FrontSide glass. Test the outward normals on each pane.
    const { position, normal } = pane.geometry.attributes;
    const faces = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      const side = Math.abs(normal.getX(i)) > .5;
      const n = side ? normal.getX(i) : normal.getZ(i);
      const p = side ? position.getX(i) : position.getZ(i);
      assert.ok(n * p > 0, id + ' inverted glass');
      faces.add((side ? 'side' : 'screen') + Math.sign(n));
    }
    assert.equal(faces.size, 4, id);
    if (id === 'jimny' || id === 'wrangler') {
      const spec = OFFROAD_VEHICLES.find(v => v.id === id)!.suspension!;
      const y = spec.radius + (id === 'jimny' ? .654 : .764);
      const z = spec.tail - (id === 'jimny' ? .134 : .155);
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        const origin = new THREE.Vector3(-2, y + .053 * Math.cos(a), z + .053 * Math.sin(a));
        const hit = new THREE.Raycaster(origin, new THREE.Vector3(1,0,0)).intersectObject(body)[0];
        assert.ok(hit?.object instanceof THREE.Mesh && hit.object.material.name === 'Forged', id + ' filler ring');
      }
    }
    disposeObject(scene);
  }
});

test('Wrangler front wings sit below the hood and LC 300 quarter windows rise towards the tail', async () => {
  for (const id of ['wrangler', 'landcruiser']) {
    const spec = OFFROAD_VEHICLES.find(v => v.id === id)!.suspension!;
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    if (id === 'wrangler') {
      const height = (x: number) => {
        const from = new THREE.Vector3(x, 3, -spec.halfBase);
        const hit = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0)).intersectObject(body)[0];
        assert.ok(hit, 'missing front panel');
        return hit.point.y;
      };
      for (const x of [-spec.halfTrack, spec.halfTrack]) {
        const wing = height(x);
        assert.ok(wing > 2 * spec.radius + spec.bump && height(0) - wing > .12);
      }
    } else {
      const pane = body.children.find(o => o instanceof THREE.Mesh && o.material.name === 'Tinted glass');
      assert.ok(pane instanceof THREE.Mesh);
      const pos = pane.geometry.attributes.position;
      for (const side of [-1, 1]) {
        const sill = (z: number) => {
          let y = Infinity;
          for (let i = 0; i < pos.count; i++) {
            if (side * pos.getX(i) > .78 && Math.abs(pos.getZ(i) - z) < .15) y = Math.min(y, pos.getY(i));
          }
          assert.ok(Number.isFinite(y), 'missing quarter glass');
          return y;
        };
        assert.ok(sill(spec.tail - .4) - sill(spec.halfBase) > .055);
      }
    }
    disposeObject(scene);
  }
});

test('exposed tailgate spares share the wheel mesh and stay separate from the rolling hubs', async () => {
  for (const id of ['wrangler', 'bronco', 'jimny', 'defender']) {
    const vehicle = OFFROAD_VEHICLES.find(v => v.id === id);
    assert.ok(vehicle?.suspension, id);
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    const hub = scene.getObjectByName(id + '_hub0')!;
    const spare = scene.getObjectByName(id + '_spare')!;
    assert.equal(spare.parent, hub.parent);
    assert.ok(spare.position.z > vehicle.suspension.tail);
    assert.equal(spare.children.length, hub.children.length);
    for (const [i, part] of spare.children.entries()) {
      assert.ok(part instanceof THREE.Mesh && part.geometry === (hub.children[i] as THREE.Mesh).geometry);
    }
    disposeObject(scene);
  }
});

test('bed spares use the hub mesh and follow the rear rack slope', async () => {
  for (const id of ['bison', 'scorpion', 'cobra', 'raptor']) {
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    const spare = scene.getObjectByName(id + '_cargo')!;
    const hub = scene.getObjectByName(id + '_hub0')!;
    assert.equal(spare.parent, hub.parent, id);
    assert.equal(spare.children.length, hub.children.length, id);
    for (const [i, part] of spare.children.entries()) {
      assert.ok(part instanceof THREE.Mesh && part.geometry === (hub.children[i] as THREE.Mesh).geometry, id);
    }
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(spare.quaternion);
    near(axis.x, 0);
    assert.ok(axis.y > .92, id + ' rim faces upwards');
    if (id === 'bison') {
      near(axis.z, 0);
      assert.ok(spare.position.x < -.1, 'offset from the filler necks');
    } else {
      near(spare.position.x, 0);
      assert.ok(axis.z > .15, id + ' rack slopes down towards the tail');
    }
    disposeObject(scene);
  }
});

test('touring roofs flow into the rear glass and RIDGE bed rails stay level', async () => {
  for (const id of ['oryx', 'aero', 'ridge']) {
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const height = (x: number, z: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(body)[0];
      assert.ok(hit, id + ' missing surface at ' + [x, z]);
      return hit.point.y - body.position.y;
    };
    if (id === 'ridge') {
      // Sample the tops of the rails just outside the two supports.
      for (const side of [-1, 1]) {
        const rail = Array.from({ length: 14 }, (_, i) => height(side * .872, 1.255 + .1 * i));
        assert.ok(rail[0] > 1 && Math.max(...rail) - Math.min(...rail) < .002, id + ' rail');
      }
    } else {
      // Follow the same section on both sides of the roof. Over 100 mm
      // intervals the slope should change gradually with no second crest.
      const roof = Array.from({ length: 25 }, (_, i) => {
        const z = -.85 + .1 * i;
        const y = height(.54, z);
        near(y, height(-.54, z), .002);
        return y;
      });
      const crest = roof.indexOf(Math.max(...roof));
      for (let i = 1; i < roof.length; i++) {
        const rise = roof[i] - roof[i - 1];
        assert.ok(i <= crest ? rise >= -.001 : rise <= .001, id + ' roof reversal');
        if (i > 1) assert.ok(Math.abs(rise - (roof[i - 1] - roof[i - 2])) < .026, id + ' roof kink');
      }
    }
    disposeObject(scene);
  }
});

test('wrangler318 leaves the tyre shoulders open and carries gear on both levels behind the seats', async t => {
  const bytes = readFileSync(new URL('../public/offroad/wrangler318.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.after(() => disposeObject(scene));
  const body = scene.getObjectByName('wrangler318_body')!;
  body.updateWorldMatrix(true,true);
  const { halfTrack, halfBase, width } = OFFROAD_VEHICLES.find(v => v.id === 'wrangler318')!.suspension!;
  for (const sign of [-1,1]) {
    for (const axle of [-halfBase,halfBase]) {
      // The inboard tread edge must have sky above it on both axles.
      const ray = new THREE.Raycaster(new THREE.Vector3(sign*(halfTrack-width/2), body.position.y+.32, axle),
        new THREE.Vector3(0,1,0), 0, .44);
      assert.equal(ray.intersectObject(body).length,0);
    }
    for (const height of [.96,1.325]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(0,body.position.y+height,halfBase-.61),
        new THREE.Vector3(sign,0,0), .56, .67);
      assert.ok(ray.intersectObject(body).length, 'missing cargo at height ' + height);
    }
  }
});

test('wrangler318 keeps both solid axles at the hubs with opposite wheels fully articulated', async t => {
  const vehicle = OFFROAD_VEHICLES.find(v => v.id === 'wrangler318')!;
  const spec = vehicle.suspension!;
  for (const map of OFFROAD_STAGES) {
    assert.equal(eventSelection('free', 'mountain', map.id, vehicle.id).vehicle, vehicle);
  }
  const bytes = readFileSync(new URL('../public/offroad/wrangler318.glb', import.meta.url));
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
  const car = new Offroader(vehicle);
  const root = new THREE.Group();
  root.add(car.group);
  t.after(() => disposeObject(root));
  await Promise.resolve();
  assert.equal(car.loadError, false);
  const travel = [spec.bump, -spec.droop, -spec.droop, spec.bump];
  car.articulate({position:{x:0,y:0,z:0}, airHeight:0, suspension:{roll:0,travel}}, () => 0);
  for (const [i,hub] of car.hubs.entries()) {
    const beam = car.group.getObjectByName(i < 2 ? 'front-axle' : 'rear-axle')!;
    beam.updateMatrix();
    const pin = new THREE.Vector3(0, side(i)*.5, 0).applyMatrix4(beam.matrix);
    near(pin.distanceTo(hub.position), 0);
    near(pin.y, travel[i]);
    assert.ok(hub.getObjectByName('wrangler318_hub' + i));
  }
});

for (const id of ['scorpion', 'cobra']) {
  test('Ultra4 ' + id + ' wishbones, bypasses and four links follow cross-axle travel', async t => {
    const vehicle = OFFROAD_VEHICLES.find(v => v.id === id)!;
    const { bump, droop, halfBase, halfTrack, tower } = vehicle.suspension!;
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const asset = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
    const car = new Offroader(vehicle);
    const root = new THREE.Group();
    root.add(car.group);
    t.after(() => disposeObject(root));
    await Promise.resolve();
    assert.equal(car.loadError, false);
    const end = (part: THREE.Object3D, y: number) => {
      part.updateMatrix();
      return new THREE.Vector3(0,y,0).applyMatrix4(part.matrix);
    };
    const beam = car.group.getObjectByName('rear-axle')!;
    assert.ok(beam && !car.group.getObjectByName('front-axle'));
    assert.equal(car.group.getObjectByName('rear-panhard'), undefined);
    for (const travel of [[0,0,0,0], [bump,-droop,-droop,bump], [-droop,bump,bump,-droop]]) {
      car.articulate({position:{x:0,y:0,z:0}, airHeight:0, suspension:{roll:0,travel}}, () => 0);
      for (const [i,hub] of car.hubs.entries()) {
        const rear = i >= 2;
        const links = car.group.children.filter(p => p.name.startsWith('link-' + i + '-'));
        assert.equal(links.length, rear ? 2 : 4);
        const onAxle = (x: number) => end(beam, side(i)*x/(2*halfTrack));
        if (rear) near(onAxle(halfTrack).distanceTo(hub.position), 0);
        for (const [j,link] of links.entries()) {
          const outboard = id === 'scorpion' ? j === 0 : j === 1;
          const joint = rear ? onAxle(outboard ? .852 : .151) : hub.position.clone();
          joint.y += rear ? (j ? .063 : -.048) : (j%2 ? .128 : -.043);
          near(end(link,.5).distanceTo(joint), 0);
        }
        const dampers = car.group.children.filter(p => p.name === 'damper-' + i);
        const pistons = car.group.children.filter(p => p.name === 'piston-' + i);
        assert.equal(dampers.length, 2);
        assert.equal(pistons.length, 2);
        const pin = rear ? onAxle(.852) : end(links[0],.12).lerp(end(links[2],.12),.5);
        for (const [j, damper] of dampers.entries()) {
          const top = end(damper,-.5);
          near(top.y,tower);
          near(top.z,axle(i)*(halfBase-j*.202));
          near(end(damper,.5).distanceTo(end(pistons[j],-.5)),0);
          pin.z = top.z;
          near(end(pistons[j],.5).distanceTo(pin),0);
        }
      }
    }
  });
}

test('TITAN damper pairs stay seated and steering rams follow both axles at opposite travel limits', async t => {
  const vehicle = OFFROAD_VEHICLES.find(v => v.id === 'titan')!;
  const spec = vehicle.suspension!;
  const bytes = readFileSync(new URL('../public/offroad/titan.glb', import.meta.url));
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
  const car = new Offroader(vehicle);
  const root = new THREE.Group();
  root.add(car.group);
  t.after(() => disposeObject(root));
  await Promise.resolve();
  assert.equal(car.loadError, false);
  const end = (part: THREE.Object3D, y: number) => {
    part.updateMatrix();
    return new THREE.Vector3(0,y,0).applyMatrix4(part.matrix);
  };
  const { bump, droop, halfBase, halfTrack, width, tower } = spec;
  for (const travel of [[0,0,0,0], [bump,-droop,-droop,bump], [-droop,bump,bump,-droop]]) {
    car.articulate({position:{x:0,y:0,z:0}, airHeight:0, suspension:{roll:0,travel}}, () => 0);
    for (let i = 0; i < 4; ++i) {
      const dampers = car.group.children.filter(p => p.name === 'damper-' + i);
      const pistons = car.group.children.filter(p => p.name === 'piston-' + i);
      assert.equal(dampers.length, 2);
      assert.equal(pistons.length, 2);
      const pin = car.hubs[i].position.clone().lerp(car.hubs[i^1].position, (width/2+.032)/(2*halfTrack));
      for (const [j, damper] of dampers.entries()) {
        const top = end(damper, -.5);
        near(top.y, tower);
        near(top.z, axle(i)*halfBase + (j ? .109 : -.109));
        near(end(damper, .5).distanceTo(end(pistons[j], -.5)), 0);
        const foot = end(pistons[j], .5);
        near(foot.x, pin.x);
        near(foot.y, pin.y);
        near(foot.z, top.z);
      }
    }
    for (const side of ['front', 'rear']) {
      const beam = car.group.getObjectByName(side + '-axle')!;
      const ram = car.group.getObjectByName(side + '-steering-ram')!;
      near(beam.quaternion.angleTo(ram.quaternion), 0);
      near(ram.position.y, beam.position.y);
      near(ram.position.z - beam.position.z, side === 'front' ? -.27 : .27);
      // In the steering assembly's local frame, +X points down and Y
      // runs along the axle. The guard and upper truss roll with the ram.
      const mesh = ram as THREE.Mesh;
      mesh.geometry.computeBoundingBox();
      const bounds = mesh.geometry.boundingBox!;
      assert.ok(bounds.max.x > .18 && bounds.min.x < -.31);
      const z = (side === 'front' ? bounds.max.z : bounds.min.z) + ram.position.z;
      assert.ok(Math.abs(z - beam.position.z) < .05);
    }
  }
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
        const outer = Math.abs(z-spec.halfBase);
        const dz = spec.axles === 3 ? Math.min(outer,Math.abs(pos.getZ(j)-axleZ(spec,4))) : outer;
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
    const hubs = wheelIndices(spec).map(i => gltf.scene.getObjectByName(vehicle.id + '_hub' + i)!);
    for (const i of wheelIndices(spec)) {
      for (const [part, child] of hubs[i].children.entries()) {
        assert.ok(child instanceof THREE.Mesh && child.geometry === (hubs[0].children[part] as THREE.Mesh).geometry);
      }
      near(hubs[i].position.x, side(i) * spec.halfTrack);
      near(hubs[i].position.z, axleZ(spec,i));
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
      if (vehicle.id === 'g63') {
        // Check the effect against the actual rolled lip in the exported body.
        const body = gltf.scene.getObjectByName('g63_body')!;
        body.updateWorldMatrix(true, true);
        const jets = car.exhaust.group.children;
        assert.equal(jets.length, 4);
        assert.equal(new Set(jets.map(jet => jet.position.toArray().join(','))).size, 4);
        for (const jet of jets) {
          const out = new THREE.Vector3(0, 0, 1).applyQuaternion(jet.quaternion);
          near(out.x, Math.sign(jet.position.x));
          const lip = jet.position.clone().addScaledVector(out, .05);
          lip.z += .05;
          const hit = new THREE.Raycaster(lip, out.negate(), 0, .06).intersectObject(body)[0];
          assert.ok(hit && (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name === 'Polished chrome');
          near(hit.distance, .05, .002);
        }
      }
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
