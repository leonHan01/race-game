// Offline geometry only. Run with node --import tsx scripts/check-lamp-fit.ts [body ...]
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES, OFFROAD_VEHICLES, roadSpec, roadAssetPath, type VehicleDefinition } from '../src/content/vehicles';
import { fitVelocityBody } from '../src/render/velocity-body';
import { fitLampAssemblies, lampBodyId, lampEnd } from '../src/render/lamp-fit';
import { addLampCovers } from '../src/render/lamp-covers';
import { finishLamp } from '../src/render/vehicle-lamps';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model';
import { shapeSideProfile } from '../src/render/side-profile';
import { finishCoachwork } from '../src/render/finish-panels';
import { disposeObject } from '../src/render/dispose';

async function load(v: VehicleDefinition) {
  if (!roadSpec(v) && !v.suspension) {
    const body = buildVehicleBody(v,createVehicleMaterials('#fff','#222'),'player',undefined,true);
    return {body,scene:body};
  }
  const path = v.suspension ? '/offroad/'+v.id : roadAssetPath(v);
  const bytes = readFileSync(new URL('../public'+path+'.glb',import.meta.url));
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  if (v.velocity) fitVelocityBody(scene,v);
  const id = v.edition ?? v.id;
  const body = scene.getObjectByName(id+'_body')!;
  finishCoachwork(body,id,v.bodyAsset);
  for (const mesh of body.children) if (mesh instanceof THREE.Mesh) finishLamp(mesh.material,mesh.geometry);
  return {body,scene};
}

// Project the right-hand emitter triangles on the end, quarter and side
// planes. This measures surface enlargement, not occlusion or brightness.
function areas(body: THREE.Object3D, end: number) {
  const sum = [0,0,0];
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh) || lampEnd(mesh)!==end) continue;
    const {index,attributes:{position:p}} = mesh.geometry;
    for (let i=0; i<index.count; i+=3) {
      a.fromBufferAttribute(p,index.getX(i));
      if (a.x<.18 || a.z*end<1.1) continue;
      b.fromBufferAttribute(p,index.getX(i+1)).sub(a);
      c.fromBufferAttribute(p,index.getX(i+2)).sub(a);
      b.cross(c);
      sum[0]+=Math.abs(b.z);
      sum[1]+=Math.abs(b.x+end*b.z)*Math.SQRT1_2;
      sum[2]+=Math.abs(b.x);
    }
  }
  return sum;
}

const seen = new Set<string>();
const filter = process.argv.slice(2);
console.log('body,front_0_pct,front_45_pct,front_90_pct,rear_0_pct,rear_45_pct,rear_90_pct,front_cover_triangles,rear_cover_triangles,front_insert_triangles,rear_insert_triangles');
for (const v of [...VEHICLES,...OFFROAD_VEHICLES]) {
  if (v.mode!=='car') continue;
  const id = lampBodyId(v);
  if (seen.has(id) || (filter.length && !filter.includes(id))) continue;
  seen.add(id);
  const {body,scene} = await load(v);
  try {
    const before = [-1,1].flatMap(end=>areas(body,end));
    fitLampAssemblies(body,v);
    const after = [-1,1].flatMap(end=>areas(body,end));
    if (roadSpec(v) || v.suspension) shapeSideProfile(body,v);
    addLampCovers(body,v);
    const triangles = [0,0];
    const inserts = [0,0];
    for (const name of ['lamp-covers','lamp-chambers']) {
      const mesh = body.getObjectByName(name) as THREE.Mesh|undefined;
      if (!mesh) continue;
      const counts = name==='lamp-covers' ? triangles : inserts;
      const {index,attributes:{position:p,normal:n}} = mesh.geometry;
      const point = new THREE.Vector3();
      for (let i=0; i<p.count; i++) {
        if (!Number.isFinite(point.fromBufferAttribute(p,i).lengthSq()) ||
            !(Math.abs(point.fromBufferAttribute(n,i).lengthSq()-1)<.001)) {
          throw new Error(id+' invalid '+name+' vertex '+i);
        }
      }
      for (let i=0; i<index!.count; i+=3) {
        const z = p.getZ(index!.getX(i));
        if (!Number.isFinite(z)) throw new Error(id+' invalid '+name);
        counts[Number(z>0)]++;
      }
    }
    const change = after.map((value,i)=>before[i]>.00001 ? ((value/before[i]-1)*100).toFixed(1) : '');
    if ((v.edition ?? v.id)!=='kite' && (triangles.includes(0) || change.some(pct=>Number(pct)<=0))) {
      console.error(id+' missing cover or growth at one or more angles');
      process.exitCode = 1;
    }
    console.log([id,...change,...triangles,...inserts].join(','));
  } finally {
    disposeObject(scene);
  }
}
