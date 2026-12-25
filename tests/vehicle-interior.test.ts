import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { showroomModels, showroomPaths } from '../src/ui/showroom-catalog.ts';
import { keepOriginalCockpit, satisfactionStore } from '../src/ui/showroom-flags.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Driver, driverSeat } from '../src/render/driver.ts';
import { bayLayout } from '../src/render/showroom-bays.ts';
import { hasDoors, showroomDoors } from '../src/render/showroom-doors.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';
import { showroomInstruments } from '../src/render/showroom-interior.ts';
import { pressUndertray } from '../src/render/undertray.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

async function model(id: string) {
  const vehicle = showroomModels.find(v => v.id === id)!;
  const path = vehicle.suspension ? '/offroad/'+id : roadSpec(vehicle) ? roadAssetPath(vehicle) : undefined;
  if (!path) return { vehicle, root: buildVehicleBody(vehicle,createVehicleMaterials('#ddd','#222'),'player',undefined,true) };
  const bytes = readFileSync(new URL('../public'+path+'.glb',import.meta.url));
  const root = (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene;
  if (vehicle.velocity) fitVelocityBody(root,vehicle);
  shapeSideProfile(root.getObjectByName((vehicle.edition ?? id) + '_body')!, vehicle);
  return {vehicle, root};
}

test('the steering rim and gloves clear the dashboard through both locks', async () => {
  const seen = new Set<string>();
  const collisions: string[] = [];
  const triangle = new THREE.Triangle(), nearest = new THREE.Vector3();
  const bounds = new THREE.Box3(new THREE.Vector3(-.22,-.22,-.052),new THREE.Vector3(.22,.22,.052));
  // Test the tube all the way round, including the lower arc concealed inside
  // the Mustang dash. A ray from the driver's eyes misses that intersection.
  const ring = Array.from({length:96},(_,i) => new THREE.Vector3(
    .158*Math.cos(i*Math.PI/48), .158*Math.sin(i*Math.PI/48), 0));
  // Rotate each triangle into the glove's local frame and normalize the
  // three radii of the palm from Driver.buildGeometry to a unit sphere.
  const palm = new THREE.Triangle(), origin = new THREE.Vector3();
  const hands = Array.from({length:33},(_,i) => (i-16)*1.12/16).flatMap(turn =>
    [turn,turn+Math.PI].map(angle => {
      const c = Math.cos(angle), s = Math.sin(angle);
      return (v: THREE.Vector3, out: THREE.Vector3) =>
        out.set((v.x*c+v.y*s-.158)/.049,(v.y*c-v.x*s)/.062,v.z/.051);
    }));
  for (const [i,v] of showroomModels.entries()) {
    if (v.mode !== 'car') continue;
    const key = v.velocity ? v.id : v.edition ?? v.id;
    const cockpit = showroomPaths[i].model.id + '/' + key;
    if (seen.has(cockpit)) continue;
    seen.add(cockpit);
    const {vehicle,root} = await model(v.id);
    const driver = new Driver(vehicle);
    root.position.y = -(vehicle.suspension?.radius ?? 0);
    root.updateMatrixWorld(true);
    const body = root.getObjectByName((v.edition ?? v.id)+'_body') ?? root.getObjectByName('vehicle-paint')!.parent!;
    showroomInstruments(driver.mesh,body,vehicle);
    if (hasDoors(vehicle)) showroomDoors(root,vehicle)(1);
    root.updateMatrixWorld(true);
    driver.mesh.updateMatrixWorld(true);
    const inverse = driver.wheel.matrixWorld.clone().invert();
    function check(mesh: THREE.Object3D) {
      if (!(mesh instanceof THREE.Mesh)) return;
      const transform = inverse.clone().multiply(mesh.matrixWorld);
      const {index,attributes:{position},drawRange:{start,count}} = mesh.geometry;
      const end = Math.min(start+count,index?.count ?? position.count);
      for (let i=start; i<end; i+=3) {
        triangle.setFromAttributeAndIndices(position,index ? index.getX(i) : i,
          index ? index.getX(i+1) : i+1,index ? index.getX(i+2) : i+2);
        triangle.a.applyMatrix4(transform);
        triangle.b.applyMatrix4(transform);
        triangle.c.applyMatrix4(transform);
        if (!bounds.intersectsTriangle(triangle)) continue;
        if (ring.some(p => triangle.closestPointToPoint(p,nearest).distanceTo(p)<.017) || hands.some(local => {
          local(triangle.a,palm.a);
          local(triangle.b,palm.b);
          local(triangle.c,palm.c);
          return palm.closestPointToPoint(origin,nearest).lengthSq()<1;
        })) {
          collisions.push(key+' '+(mesh.material.name || mesh.name));
          return;
        }
      }
    }
    root.traverseVisible(check);
    check(driver.mesh.getObjectByName('showroom-instruments')!);
    disposeObject(driver.mesh);
    disposeObject(root);
  }
  assert.deepEqual(collisions,[]);
});

test('local approval protects all paint variants of the same cockpit', async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis,'window');
  const storage = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis,'window',original);
    else Reflect.deleteProperty(globalThis,'window');
    if (storage) Object.defineProperty(globalThis,'localStorage',storage);
    else Reflect.deleteProperty(globalThis,'localStorage');
  });
  Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
  const records = new Map([['dustline-showroom-satisfied','["mustanggt3","amgbull"]']]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem: (key:string) => records.get(key) ?? null,
    setItem: (key:string,value:string) => records.set(key,value),
  }});
  for (const id of ['mustanggt3','mustang63','mustang64','amgblk']) assert.ok(keepOriginalCockpit(id),id);
  assert.ok(!keepOriginalCockpit('jetv8'));
  const {vehicle,root} = await model('mustang64');
  const driver = new Driver(vehicle);
  const body = root.getObjectByName('mustanggt3_body')!;
  root.updateMatrixWorld(true);
  showroomInstruments(driver.mesh,body,vehicle);
  const gauges = driver.mesh.getObjectByName('showroom-instruments')!;
  assert.ok(Math.abs(gauges.position.z-driver.wheel.position.z+.084)<1e-6);
  const trim = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Graphite') as THREE.Mesh;
  const stock = new THREE.Raycaster(new THREE.Vector3(-.372,1,-.36),new THREE.Vector3(0,-1,0));
  assert.ok(stock.intersectObject(trim,false).some(hit => hit.point.y>.75 && hit.point.y<.79));
  assert.equal(records.size,1);
  const saved = await satisfactionStore().save('p911',true);
  assert.ok(saved.has('p911') && !keepOriginalCockpit('p911'));
  assert.ok(keepOriginalCockpit('mustang63'));
  disposeObject(driver.mesh);
  disposeObject(root);
});

test('wheel switches turn with the grips and the fixed dials clear the windscreen', async () => {
  for (const id of ['relay','p911','sl300','mustanggt3','wrangler318']) {
    const {vehicle,root} = await model(id);
    const driver = new Driver(vehicle);
    const body = root.getObjectByName(id+'_body') ?? root.getObjectByName('vehicle-paint')!.parent!;
    root.position.y = -(vehicle.suspension?.radius ?? 0);
    root.updateMatrixWorld(true);
    showroomInstruments(driver.mesh,body,vehicle);
    const switches = driver.wheel.getObjectByName('showroom-wheel-controls')!;
    const gauges = driver.mesh.getObjectByName('showroom-instruments')!;
    driver.mesh.updateMatrixWorld(true);
    const fixed = gauges.matrixWorld.clone(), rest = switches.matrixWorld.clone();
    for (const yaw of [-.5,.5]) {
      driver.update(yaw,0,0,false,false,0);
      driver.mesh.updateMatrixWorld(true);
      assert.ok(gauges.matrixWorld.equals(fixed) && !switches.matrixWorld.equals(rest),id);
    }
    const glass = body.children.filter(m => m instanceof THREE.Mesh &&
      (m.name === 'vehicle-glass' || m.material.name === 'Tinted glass'));
    for (const x of [-.162,0,.162]) {
      const lip = gauges.localToWorld(new THREE.Vector3(x,.076,-.082));
      const hit = new THREE.Raycaster(lip.clone().setY(4),new THREE.Vector3(0,-1,0)).intersectObjects(glass)[0];
      assert.ok(hit && hit.point.y > lip.y,id);
    }
    disposeObject(driver.mesh);
    disposeObject(root);
  }
});

test('the graphite deck clears both occupants on opening and returns intact on closing', async () => {
  for (const id of ['gt3rs','gt3rsmist','p911','g63','mustanggt3','mustang64','model3']) {
    const {vehicle,root} = await model(id);
    const body = root.getObjectByName((vehicle.edition ?? id)+'_body')!;
    const trim = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Graphite') as THREE.Mesh;
    const head = driverSeat(vehicle);
    root.position.y = -(vehicle.suspension?.radius ?? 0);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.54);
    function profile(x: number, dz: number) {
      ray.ray.origin.set(x,head.y+.07,head.z+dz);
      return ray.intersectObject(trim,false).map(hit => hit.distance);
    }
    const seating = () => [-.37,-.12,.12,.37].flatMap(x => profile(x,-.09));
    const closed = seating(), shelf = profile(.12,1.38);
    // Imported cabins already have an open seating well. The Porsche
    // and G63 shells still have a continuous sheet that must be cut.
    if (id.startsWith('mustang') || id==='model3') assert.deepEqual(closed,[],id);
    else assert.ok(closed.length >= 4 && shelf.length,id);
    const move = showroomDoors(root,vehicle);
    for (const t of [.01,.5,1]) {
      move(t);
      assert.deepEqual(seating(),[],id+' obstructed cabin');
      const rear = profile(.12,1.38);
      assert.equal(rear.length,shelf.length,id);
      assert.ok(rear.every((d,i) => Math.abs(d-shelf[i])<1e-6),id+' rear shelf');
    }
    move(0);
    assert.deepEqual(seating(),closed,id+' restored deck');
    disposeObject(root);
  }
});

test('open doors leave no horizontal body sheet over either seat row across the showroom', async () => {
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), normal = a.clone(), hit = a.clone();
  const ray = new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for (const {id} of showroomModels.filter(hasDoors)) {
    const {vehicle,root} = await model(id);
    const body = root.getObjectByName((vehicle.edition ?? id)+'_body') ?? root.getObjectByName('vehicle-paint')!.parent!;
    const head = driverSeat(vehicle);
    head.y += (vehicle.suspension?.radius ?? 0) - body.position.y;
    const shell = body.children.filter((m): m is THREE.Mesh => m instanceof THREE.Mesh &&
      m.visible && m.name !== 'vehicle-glass' && m.material.name !== 'Tinted glass');
    const graphite = shell.find(m => m.material.name === 'Graphite');
    if (graphite) pressUndertray(graphite.geometry,vehicle);
    const move = showroomDoors(root,vehicle);
    move(.5);
    const rear = body.getObjectByName('showroom-door-rear-left');
    const rows = [head.z-.15];
    if (rear) rows.push(rear.position.z+.25);
    // On open buggies the intrusion bars run beside the occupants.
    const margin = vehicle.suspension && vehicle.body === 'raid' ? .06 : .22;
    const half = Math.floor((Math.abs(head.x)+margin)/.05);
    const high = head.y+.08, low = head.y-.43;
    for (const z of rows) {
      // Sample both faces, including downward-facing underlays. A sheet
      // covers a rectangle, unlike a belt, dial or edge of a headrest.
      const mask = new Uint8Array(half*2+1);
      for (const {geometry:g} of shell) {
        const p = g.attributes.position, index = g.index?.array;
        const {start,count} = g.drawRange;
        const end = Math.min(start+count,index?.length ?? p.count);
        for (let i=start; i<end; i+=3) {
          a.fromBufferAttribute(p,index?.[i] ?? i);
          b.fromBufferAttribute(p,index?.[i+1] ?? i+1);
          c.fromBufferAttribute(p,index?.[i+2] ?? i+2);
          if (Math.max(a.z,b.z,c.z)<z-.1 || Math.min(a.z,b.z,c.z)>z+.1 ||
              Math.max(a.y,b.y,c.y)<low || Math.min(a.y,b.y,c.y)>high) continue;
          if (Math.abs(THREE.Triangle.getNormal(a,b,c,normal).y)<.85) continue;
          const left = Math.max(-half,Math.ceil(Math.min(a.x,b.x,c.x)/.05));
          const right = Math.min(half,Math.floor(Math.max(a.x,b.x,c.x)/.05));
          for (let x=left; x<=right; x++) for (let j=0; j<5; j++) {
            ray.origin.set(x*.05,high,z+(j-2)*.05);
            if (ray.intersectTriangle(a,b,c,false,hit) && hit.y>=low) mask[x+half] |= 1<<j;
          }
        }
      }
      for (let i=2; i<mask.length; i++) {
        const x = (i-half-1)*.05;
        // The centre console is only clear space on a single-seater.
        if (head.x && Math.abs(x)<.15) continue;
        assert.notEqual(mask[i]&mask[i-1]&mask[i-2],0b11111,id+' sheet at x='+x+' z='+z);
      }
    }
    move(1);
    for (const {geometry} of shell) {
      const {position} = geometry.attributes;
      assert.ok(position.array.every(Number.isFinite),id);
    }
    move(0);
    for (const {geometry} of shell) assert.equal(geometry.drawRange.start,0,id);
    disposeObject(root);
  }
});

test('door upholstery moves with each hinge while the seats and footwells stay on the body', async () => {
  for (const id of ['summit','mega','p911','huayra','wrangler318']) {
    const { vehicle,root } = await model(id);
    assert.equal(root.getObjectByName('showroom-interior'),undefined);
    const move = showroomDoors(root,vehicle);
    move(.4);
    root.updateMatrixWorld(true);
    const cabin = root.getObjectByName('showroom-interior') as THREE.Mesh;
    const cards = root.getObjectsByProperty('name','showroom-door-trim') as THREE.Mesh[];
    assert.equal(cards.length,id === 'summit' || id === 'mega' ? 4 : 2,id);
    const fixed = cabin.matrixWorld.clone();
    const initial = cards.map(card => card.matrixWorld.clone());
    move(1);
    root.updateMatrixWorld(true);
    assert.ok(cabin.visible && fixed.equals(cabin.matrixWorld),id);
    for (const [i,card] of cards.entries()) assert.ok(!initial[i].equals(card.matrixWorld),id);
    for (const mesh of [...cards,cabin]) {
      assert.equal(mesh.material,cabin.material);
      const { position, color } = mesh.geometry.attributes;
      assert.ok(position.array.every(Number.isFinite),id);
      assert.equal(position.count,color.count);
      const tones = new Set<number>();
      for (let i=0; i<color.count; i++) tones.add(color.getX(i));
      assert.ok(tones.size >= 6,id);
    }
    move(0);
    root.traverseVisible(node => assert.ok(node !== cabin && !cards.includes(node as THREE.Mesh),id));
    disposeObject(root);
  }
});

test('pressed floor channels retain ground clearance and packed GLB attributes', async () => {
  for (const id of ['falcon','comet','model3','mustanggt3','wrangler318']) {
    const { vehicle,root } = await model(id);
    const body = root.getObjectByName(id+'_body');
    const mesh = (body?.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Graphite')
      ?? root.getObjectByName('vehicle-trim')) as THREE.Mesh;
    const g = mesh.geometry;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,1,0));
    function bottom(x: number,z = 0) {
      ray.ray.origin.set(x,-1,z);
      return ray.intersectObject(mesh,false)[0].point.y;
    }
    if (body) {
      const original = bottom(0);
      const {normal,color} = g.attributes;
      pressUndertray(g,vehicle);
      assert.ok(bottom(0)-original > .019 && bottom(0)-original < .034,id);
      for (const [name,before] of Object.entries({normal,color})) {
        const after = g.attributes[name];
        assert.equal(after.normalized,before.normalized);
        assert.equal(after.array.constructor,before.array.constructor);
        assert.equal(after.count,g.attributes.position.count);
      }
    }
    const rib = bottom(.18);
    assert.ok(bottom(0) > rib+.015,id);
    assert.ok(Math.abs(rib-bottom(-.18)) < .0001,id);
    const width = {falcon:.75,comet:.73,model3:.52,mustanggt3:.51,wrangler318:.40}[id]!;
    for (const side of [-1,1]) {
      const channel = side*.715*width;
      assert.ok(bottom(channel)>rib+.01,id);
      const offsets = Array.from({length:12},(_,i) => -.05-i*.01);
      const bolt = Math.min(...offsets.map(z => bottom(channel,z)-bottom(.18,z)));
      assert.ok(bolt > .003 && bolt < .005,id);
    }
    disposeObject(root);
  }
});

test('underbody recesses follow the original rake and meet the side rails without a gap', async () => {
  for (const id of ['model3','mustanggt3','wrangler318','clipper','jaguarsv','rx7fd']) {
    const {vehicle,root} = await model(id);
    const body = root.getObjectByName((vehicle.edition ?? id)+'_body')!;
    const mesh = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Graphite') as THREE.Mesh;
    const g = mesh.geometry, base = g.attributes.position.count;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,1,0));
    function height(x: number,z: number) {
      ray.ray.origin.set(x,-1,z);
      return mesh.worldToLocal(ray.intersectObject(mesh,false)[0].point).y;
    }
    const floor = height(0,0), slope = height(0,.5)-height(0,-.5);
    pressUndertray(g,vehicle);
    const p = g.attributes.position;
    assert.ok(p.count>base,id+' missing undertray');
    let front = Infinity, back = -Infinity;
    for (let i=base; i<p.count; i++) {
      const z = p.getZ(i);
      assert.ok(p.getY(i)>=floor+slope*z-.00001,id+' reduced ground clearance');
      front = Math.min(front,z);
      back = Math.max(back,z);
    }
    const half = Math.abs(p.getX(base));
    function relief(x: number,t: number) {
      const z = front+(back-front)*t;
      return height(x*half,z)-floor-slope*z;
    }
    for (const side of [-1,1]) {
      const bay = relief(side*.4,.345);
      assert.ok(bay>.01 && relief(side*.4,.49)<.001,id+' pressed bay and crossmember');
      if (vehicle.electric) assert.ok(relief(side*.4,.36)<bay-.008,id+' battery bead');
      if (vehicle.suspension) assert.ok(bay>.032,id+' deep guard');
      if (id==='rx7fd') continue; // Keep the original outboard skins.
      assert.ok(Math.abs(relief(side*.999,.5)-relief(side*1.001,.5))<.003,id+' open seam');
    }
    assert.ok(relief(0,.38)>.022,id+' tunnel');
    disposeObject(root);
  }
});

test('hood and cargo hinges reveal fixed interiors independently and restore the original shell', async () => {
  for (const id of ['falcon','nomad','gtr','p911','svj','model3','wrangler318']) {
    const {vehicle,root} = await model(id);
    const body = root.getObjectByName((vehicle.edition ?? id)+'_body') ?? root.getObjectByName('vehicle-paint')!.parent!;
    const skin = body.children.find(m => m instanceof THREE.Mesh &&
      (m.name === 'vehicle-paint' || m.material.name.startsWith('Paint_'))) as THREE.Mesh;
    const count = skin.geometry.index.count;
    const frame = new THREE.Box3().setFromObject(root);
    const roof = frame.max.y;
    const move = showroomDoors(root,vehicle,frame);
    const [hood,trunk] = move.bays;
    const rear = id === 'p911' || id === 'svj';
    assert.equal(hood.z > 0,rear,id);
    assert.equal(trunk.z < 0,rear,id);
    assert.equal(bayLayout(vehicle).electric,id === 'model3');
    move(0,.5);
    root.updateMatrixWorld(true);
    const engine = body.getObjectByName('showroom-engine') as THREE.Mesh;
    assert.ok(engine.visible && hood.pivot.visible && !trunk.pivot.visible,id);
    assert.equal(body.getObjectByName('showroom-cargo'),undefined);
    const fixed = engine.matrixWorld.clone();
    const halfway = hood.panel.matrixWorld.clone();
    move(1,1,1);
    root.updateMatrixWorld(true);
    const cargo = body.getObjectByName('showroom-cargo') as THREE.Mesh;
    assert.ok(cargo.visible && trunk.pivot.visible && hood.pivot.visible,id);
    assert.ok(fixed.equals(engine.matrixWorld) && !halfway.equals(hood.panel.matrixWorld),id);
    for (const bay of [hood,trunk]) {
      assert.ok(!bay.bounds.isEmpty() && bay.pivot.quaternion.angleTo(new THREE.Quaternion()) > 1,id);
      const panel = bay.panel.children.find(m => m instanceof THREE.Mesh && m.material === skin.material);
      if (panel instanceof THREE.Mesh) assert.equal(panel.geometry.attributes.position,skin.geometry.attributes.position);
    }
    for (const mesh of [engine,cargo]) assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),id);
    // Look into the block from above. The closed deck must no longer cover it.
    const origin = body.localToWorld(new THREE.Vector3(.04,3,hood.z));
    const ray = new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0));
    const surfaces: THREE.Mesh[] = [];
    body.traverseVisible(node => { if (node instanceof THREE.Mesh) surfaces.push(node); });
    assert.equal(ray.intersectObjects(surfaces,false)[0]?.object.name,'showroom-engine',id);
    move(0,0,1);
    assert.ok(!engine.visible && !hood.pivot.visible && cargo.visible,id);
    move(0);
    assert.ok(!trunk.pivot.visible && !cargo.visible,id);
    assert.deepEqual(skin.geometry.drawRange,{start:0,count},id);
    assert.equal(frame.max.y,roof);
    disposeObject(root);
  }
  for (const v of showroomModels.filter(v => !hasDoors(v))) {
    assert.ok(!bayLayout(v).hood && !bayLayout(v).trunk,v.id);
  }
});
