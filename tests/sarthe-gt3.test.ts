import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EDITION_VEHICLES, getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { driverSeat } from '../src/render/driver.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { disposeObject } from '../src/render/dispose.ts';

const models = ['amggt3','f296','gt3r','m720gt3','mustanggt3','rcfgt3','vantagegt3','z06gt3'];

test('all 35 team wraps keep their atlas and Jet V8 retains its independent chassis', () => {
  const variants = EDITION_VEHICLES.filter(v=>models.includes(v.edition!));
  assert.equal(variants.length,35);
  for (const v of variants) {
    const data = readFileSync(new URL('../public/editions/'+v.id+'.webp',import.meta.url));
    assert.equal(data.toString('ascii',8,12),'WEBP',v.id);
    const thumbnail = readFileSync(new URL('../public/editions/'+v.id+'.png',import.meta.url));
    assert.equal(thumbnail.readUInt32BE(16),528,v.id);
    assert.equal(thumbnail.readUInt32BE(20),254,v.id);
  }
  const jet = roadAssetPath(getVehicle('jetv8'));
  assert.equal(jet,'/editions/jetv8');
  const data = readFileSync(new URL('../public'+jet+'.glb',import.meta.url));
  const doc = JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  const body = doc.nodes.find((n:{name:string})=>n.name==='mustanggt3_body');
  assert.ok(body && !body.extras?.sartheGT3);
});

// Only the mirror cap uses this swatch in the door region.
function mirrorIndices(group: THREE.Object3D, id: string) {
  let total = 0;
  group.traverse(m => {
    if (!(m instanceof THREE.Mesh) || m.material.name !== 'Paint_'+id) return;
    const {position,uv} = m.geometry.attributes;
    const index = m.geometry.index.array;
    const {start,count} = m.geometry.drawRange;
    for (let i=start;i<Math.min(index.length,start+count);i++) {
      const j = index[i];
      if (Math.abs(position.getZ(j))<.85 && Math.abs(uv.getX(j)*1536-1518)<1 &&
          Math.abs(uv.getY(j)*1664-1600)<1) total++;
    }
  });
  return total;
}

for (const id of models) test(id+' keeps the mirrors on the doors and the cage clear of the driver', async t => {
  const variants = EDITION_VEHICLES.filter(v=>v.edition===id);
  assert.deepEqual(new Set(variants.map(roadAssetPath)),new Set(['/editions/'+id]));
  const bytes = readFileSync(new URL('../public/editions/'+id+'.glb',import.meta.url));
  const {scene,asset} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  t.after(()=>disposeObject(scene));
  assert.match(asset.copyright!,/Oliver Perrin/);
  const cage = scene.getObjectByName('Sarthe_cage') as THREE.Mesh;
  assert.equal(cage.parent,scene);
  const {position,normal} = cage.geometry.attributes;
  const index = cage.geometry.index!;
  assert(index.count>0 && index.count<=9000);
  const triangle = new THREE.Triangle(), nearest = new THREE.Vector3();
  const head = driverSeat(variants[0]);
  for (let i=0;i<normal.count;i++) {
    assert(Math.abs(nearest.fromBufferAttribute(normal,i).length()-1)<.001);
  }
  for (let i=0;i<index.count;i+=3) {
    triangle.setFromAttributeAndIndices(position,index.getX(i),index.getX(i+1),index.getX(i+2));
    triangle.closestPointToPoint(head,nearest);
    assert(nearest.distanceTo(head)>.17,'Cage too close to helmet centre');
  }
  const body = scene.getObjectByName(id+'_body')!;
  assert.ok(body.userData.sartheGT3,id+' missing imported shell');
  assert.equal(body.userData.bodySections,undefined,id+' stale procedural panel references');
  assert.ok(Number.isFinite(body.userData.doorFront));
  for(let i=0;i<4;i++) {
    assert.ok(scene.getObjectByName(id+'_hub'+i));
    assert.ok(scene.getObjectByName(id+'_caliper'+i));
  }
  const total = mirrorIndices(body,id);
  assert(total>0);
  const open = showroomDoors(scene,variants[0]);
  open(1);
  for (const side of ['left','right']) {
    const door = body.getObjectByName('showroom-door-front-'+side)!;
    assert.equal(mirrorIndices(door,id),total/2);
  }
  assert.equal(mirrorIndices(body,id),total);
  assert.equal(cage.parent,scene);
});
