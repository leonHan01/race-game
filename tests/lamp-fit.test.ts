import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, OFFROAD_VEHICLES, roadAssetPath, VEHICLES } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { addLampCovers } from '../src/render/lamp-covers.ts';
import { fitLampAssemblies, lampBodyId, lampEnd } from '../src/render/lamp-fit.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';
import { finishLamp } from '../src/render/vehicle-lamps.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

test('bezels and emitters move together, leaving the cabin and hubs in place', () => {
  const group = new THREE.Group();
  const light = new THREE.Mesh(new THREE.PlaneGeometry(.32,.12).translate(.63,.55,-2.1),
    new THREE.MeshStandardMaterial({name:'Daylight'}));
  const trim = new THREE.Mesh(light.geometry.clone());
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1,1,1));
  const hub = new THREE.Mesh(light.geometry.clone());
  hub.position.set(.8,0,-1.3);
  group.add(light,trim,cabin,hub);
  const cabinBefore = cabin.geometry.attributes.position.clone();
  const original = light.geometry.attributes.position.clone();
  fitLampAssemblies(group,getVehicle('m4'));
  const {position,normal} = light.geometry.attributes;
  assert.ok(position.getX(0)<original.getX(0)-.01 && position.getY(0)>original.getY(0)+.009);
  assert.deepEqual(position.array,trim.geometry.attributes.position.array);
  assert.deepEqual(cabinBefore.array,cabin.geometry.attributes.position.array);
  assert.deepEqual(hub.geometry.attributes.position.array,original.array);
  assert.ok(Math.abs(normal.getZ(0)-1)<1e-6);
  const once = position.clone();
  fitLampAssemblies(group,getVehicle('m4'));
  assert.deepEqual(once.array,position.array);
  disposeObject(group);
});

test('split headlamps retain their own centres and a continuous upper light bar', () => {
  const body = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.64,.025,16).translate(0,.75,-2.2),
    new THREE.MeshStandardMaterial({name:'Daylight'}));
  const lower = new THREE.Mesh(new THREE.PlaneGeometry(.22,.09).translate(.7,.51,-2.15),
    new THREE.MeshStandardMaterial({name:'Beam'}));
  body.add(bar,lower);
  fitLampAssemblies(body,getVehicle('g6'));
  for (const [mesh,y,minHeight] of [[bar,.75,.030],[lower,.51,.102]] as const) {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    assert.ok(Math.abs(box.getCenter(new THREE.Vector3()).y-y)<1e-5);
    assert.ok(box.max.y-box.min.y>minHeight);
  }
  assert.equal(bar.geometry.attributes.position.getX(8),0);
  disposeObject(body);
});

test('round lenses span the empty centre of the luminous ring and turn back into its seat', () => {
  const body = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(.07,.09,48).translate(.67,.75,2),
    new THREE.MeshStandardMaterial({name:'Brake'}));
  body.add(ring);
  finishLamp(ring.material,ring.geometry);
  addLampCovers(body,getVehicle('gtr'));
  const cover = body.getObjectByName('lamp-covers') as THREE.Mesh;
  const ray = new THREE.Raycaster(new THREE.Vector3(.671,.751,2.1),new THREE.Vector3(0,0,-1));
  assert.equal(ray.intersectObject(ring).length,0);
  const hit = ray.intersectObject(cover)[0];
  assert.ok(hit && hit.point.z>2.009 && hit.point.z<2.0096);
  cover.geometry.computeBoundingBox();
  assert.ok(cover.geometry.boundingBox!.min.z<2);
  disposeObject(body);
});

// Trace from the observer to sampled triangle centres, in body coordinates.
// Check the transparent outer surface lies between the source and the eye.
function covered(body: THREE.Object3D, cover: THREE.Mesh, side: number, end: number, angle: number) {
  const theta = angle*Math.PI/180;
  const eye = new THREE.Vector3(side*Math.sin(theta),0,end*Math.cos(theta));
  const ray = new THREE.Raycaster(new THREE.Vector3(),eye.clone().negate(),0,.08);
  const point = new THREE.Vector3(), vertex = point.clone();
  let hits = 0, samples = 0;
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh) || lampEnd(mesh)!==end) continue;
    const {index,attributes:{position}} = mesh.geometry;
    const step = 3*Math.max(1,Math.floor(index.count/480));
    for (let i=0; i<index.count; i+=step) {
      point.set(0,0,0);
      for (let k=0; k<3; k++) point.add(vertex.fromBufferAttribute(position,index.getX(i+k)));
      point.divideScalar(3);
      if (point.x*side<.3 || point.z*end<1.1) continue;
      samples++;
      ray.ray.origin.copy(point).addScaledVector(eye,.08);
      const hit = ray.intersectObject(cover,false)[0];
      if (hit && hit.distance>.025 && hit.distance<.079) hits++;
    }
  }
  return hits/samples;
}

async function loadLampBody(id:string) {
  const vehicle = [...VEHICLES,...OFFROAD_VEHICLES].find(v=>lampBodyId(v)===id);
  assert.ok(vehicle,id);
  const path = vehicle.suspension ? '/offroad/'+vehicle.id : roadAssetPath(vehicle);
  const file = readFileSync(new URL('../public'+path+'.glb',import.meta.url));
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
  if (vehicle.velocity) fitVelocityBody(scene,vehicle);
  const assetId = vehicle.edition ?? vehicle.id;
  const body = scene.getObjectByName(assetId+'_body')!;
  finishCoachwork(body,assetId,vehicle.bodyAsset);
  for (const mesh of body.children) if (mesh instanceof THREE.Mesh) finishLamp(mesh.material,mesh.geometry);
  return {scene,body,vehicle};
}

test('quarter views put the clear face ahead of the reflector lips and the side flutes', async () => {
  const wraps = ['grsupra','s13drift','landcruiser'];
  for (const id of [...wraps,'su7','f458','p911','gt3rs','model3','aventador','p1','gtr']) {
    const {scene,body,vehicle} = await loadLampBody(id);
    try {
      fitLampAssemblies(body,vehicle);
      shapeSideProfile(body,vehicle);
      addLampCovers(body,vehicle);
      assert.equal(body.children.filter(m=>m.name==='lamp-chambers').length,1,id);
      const glass = body.getObjectByName('lamp-covers')!;
      const insert = body.getObjectByName('lamp-chambers') as THREE.Mesh;
      const {position,color} = insert.geometry.attributes;
      const p = new THREE.Vector3(), ray = new THREE.Raycaster(p.clone(),p.clone(),0,.22);
      for (const end of wraps.includes(id) ? [-1,1] : [-1]) {
        for (const angle of [45,85]) for (const side of [-1,1]) {
          const theta = angle*Math.PI/180;
          ray.ray.direction.set(-side*Math.sin(theta),0,-end*Math.cos(theta));
          let tested = 0, covered = 0;
          for (let i=0;i<position.count;i+=3) {
            p.fromBufferAttribute(position,i);
            if (side*p.x<=0 || end*p.z<=0) continue;
            // Exclude the dark backing and barrel walls on the front.
            if (end<0 && color.getX(i)<.22) continue;
            ray.ray.origin.copy(p).addScaledVector(ray.ray.direction,-.18);
            const hit = ray.intersectObject(glass,false)[0];
            tested++;
            if (hit && hit.distance<.18) covered++;
          }
          // At grazing angles the observer can see past the end wall.
          const minimum = angle===85 ? .77 : .94;
          assert.ok(covered/tested>minimum,[id,side,end,angle,covered,tested].join(' '));
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('both front and rear lenses cover the optics from the quarter and near the flank', async () => {
  for (const id of ['swift','m4','gtr','one1','g6','dbs','m570s','a6l','a7','veyron']) {
    const vehicle = getVehicle(id);
    const scene = new THREE.Group();
    try {
      let body: THREE.Object3D;
      if (id==='swift') {
        body = buildVehicleBody(vehicle,createVehicleMaterials('#fff','#222'),'player',undefined,true);
        scene.add(body);
      } else {
        const asset = await loadLampBody(id);
        scene.add(asset.scene);
        body = asset.body;
      }
      fitLampAssemblies(body,vehicle);
      if (id!=='swift') shapeSideProfile(body,vehicle);
      addLampCovers(body,vehicle);
      addLampCovers(body,vehicle);
      assert.equal(body.children.filter(m=>m.name==='lamp-covers').length,1);
      const cover = body.getObjectByName('lamp-covers') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
      assert.ok(cover.material.transparent && !cover.material.depthWrite);
      const {normal,color} = cover.geometry.attributes;
      const v = new THREE.Vector3();
      let low = 1, high = 0;
      for (let i=0; i<normal.count; i++) {
        assert.ok(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.001);
        low = Math.min(low,color.getW(i));
        high = Math.max(high,color.getW(i));
      }
      assert.ok(low<.07 && high>.8);
      for (const side of [-1,1]) for (const end of [-1,1]) for (const angle of [45,85]) {
        const fraction = covered(body,cover,side,end,angle);
        assert.ok(fraction>.4,[id,side,end,angle,fraction].join(' '));
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('the four bare guides receive one opaque assembly with mirrored bowls and intact normals', async () => {
  for (const id of ['one1','m570s','dbs','r8','a7']) {
    const {scene,body,vehicle} = await loadLampBody(id);
    try {
      fitLampAssemblies(body,vehicle);
      shapeSideProfile(body,vehicle);
      addLampCovers(body,vehicle);
      addLampCovers(body,vehicle);
      const assemblies = body.children.filter(m=>m.name==='lamp-chambers');
      assert.equal(assemblies.length,id==='a7' ? 0 : 1,id);
      if (!assemblies.length) continue;
      const chamber = assemblies[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
      assert.ok(chamber.material.vertexColors && !chamber.material.transparent);
      const {position,normal,color} = chamber.geometry.attributes;
      const p = new THREE.Vector3(), bowls = [0,0], prisms = [0,0];
      for (let i=0;i<position.count;i++) {
        assert.ok(Math.abs(p.fromBufferAttribute(normal,i).length()-1)<.001,id);
        p.fromBufferAttribute(position,i);
        assert.ok(Math.abs(p.x)>.25 && Math.abs(p.z)>1.1 && Number.isFinite(p.y));
        if (p.z<0 && color.getZ(i)>.5) bowls[Number(p.x>0)]++;
        if (p.z>0 && color.getX(i)>.25) prisms[Number(p.x>0)]++;
      }
      assert.ok(bowls[0]>0 && bowls[0]===bowls[1],id);
      assert.equal(prisms[0],prisms[1],id);
      assert.equal(prisms[0]>0,id!=='r8',id);
    } finally {
      disposeObject(scene);
    }
  }
});

test('Defender rear glass clears all four guides with a shallow crown', async () => {
  const {scene,body,vehicle} = await loadLampBody('defender');
  try {
    fitLampAssemblies(body,vehicle);
    shapeSideProfile(body,vehicle);
    addLampCovers(body,vehicle);
    const glass = body.getObjectByName('lamp-covers')!;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1));
    for (const side of [-1,1]) for (const y of [.483,.748]) {
      const depth = (x:number) => {
        ray.ray.origin.set(x*side,y,2.5);
        return ray.intersectObject(glass,false)[0].point.z;
      };
      const edge = depth(.837), centre = depth(.75);
      assert.ok(edge>2.419 && centre<2.431);
      assert.ok(centre>edge && centre-edge<.005);
    }
  } finally {
    disposeObject(scene);
  }
});
