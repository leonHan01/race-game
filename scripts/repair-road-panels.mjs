// Offline pass on the packed fleet, including Blender and third-party exports.
// node --import tsx scripts/repair-road-panels.mjs [staging-directory]
// With no output directory, report defects without writing any assets.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { fitLampAssemblies } from '../src/render/lamp-fit.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';
import { roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { showroomModels, showroomPaths } from '../src/ui/showroom-catalog.ts';
import { repairPanelHighlights } from './panel-highlights.mjs';
import { repairPanelSeams } from '../src/render/panel-seams.ts';

const output=process.argv[2];
const marks=JSON.parse(readFileSync('showroom-satisfied.json','utf8'));
assert(marks && typeof marks==='object' && !Array.isArray(marks));
// Browser-only approvals are absent from the project JSON.
const protectedIds=new Set(['broncor','wrangler318']);
const protectedNames=new Set(['福特烈马 R #2069','Jeep 牧马人 318']);
for (const [key,entry] of Object.entries(marks)) {
  assert(typeof entry.name==='string' && Array.isArray(entry.vehicleIds));
  protectedNames.add(entry.name);
  for (const id of [key,...entry.vehicleIds]) protectedIds.add(id);
}

const files=new Map(), excluded=new Set();
showroomModels.forEach((v,i)=>{
  const {model,brand}=showroomPaths[i];
  const path=v.suspension ? '/offroad/'+v.id : roadSpec(v) ? roadAssetPath(v) : null;
  if (!path) return;
  const file='public'+path+'.glb';
  if (!files.has(file)) files.set(file,new Map());
  files.get(file).set(v.velocity ? v.id : 'base',v);
  if (protectedIds.has(model.id) || model.variants.some(({vehicle})=>
    protectedIds.has(vehicle.id) || protectedNames.has(vehicle.name)) ||
    protectedNames.has(model.name) || protectedNames.has(brand.name+' '+model.name)) excluded.add(file);
});

// Record only changed vertex directions, with the original packed precision.
// A split always appends a copy, so no positions or artwork need storing.
function difference(before,after) {
  const count=after.index.count, vertices=after.attributes.position.count;
  const copies=[],indices=[],normals=[];
  const a=before.attributes.normal,b=after.attributes.normal;
  for (let i=0;i<count;i++) {
    const u=before.index.getX(i),v=after.index.getX(i);
    if (u===v) continue;
    indices.push(i,v);
    if (v>=a.count) copies[v-a.count]=u;
  }
  for (let i=0;i<vertices;i++) {
    const j=i<a.count?i:copies[i-a.count];
    if (a.getX(j)===b.getX(i) && a.getY(j)===b.getY(i) && a.getZ(j)===b.getZ(i)) continue;
    normals.push(i,Math.round(b.getX(i)*32767),Math.round(b.getY(i)*32767),Math.round(b.getZ(i)*32767));
  }
  return {count,vertices,copies,indices,normals};
}

// The D14 donor is missing the right cab skin above the front wheel.
// Mirror just the surviving outer pressing and its folded rim. The separate
// door, back of the cab and sill already exist on both sides.
function restoreCarryWing(g) {
  const p=g.attributes.position;
  const coversWing=x=>{
    const ray=new THREE.Ray(new THREE.Vector3(x,.42,-1.19),new THREE.Vector3(-Math.sign(x),0,0));
    const triangle=new THREE.Triangle(),hit=new THREE.Vector3();
    for (let i=0;i<g.index.count;i+=3) {
      triangle.setFromAttributeAndIndices(p,...g.index.array.subarray(i,i+3));
      if (ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,hit) && hit.x*x>.66) return true;
    }
    return false;
  };
  if (coversWing(1)) return false;
  assert(coversWing(-1) && g.index.count===26808 && p.count===12094,'Check D14 donor topology');
  const copies=new Map(),faces=[];
  const mirror=i=>{
    if (!copies.has(i)) copies.set(i,p.count+copies.size);
    return copies.get(i);
  };
  // Triangle ranges in the packed export, before any seam splits.
  for (const [first,last] of [[1867,1914],[1969,1969],[2001,2016],[2019,2021],
    [2041,2044],[2092,2093],[2096,2097],[2106,2107],[2110,2111],[2118,2119],
    [2136,2151],[2164,2171],[2188,2195],[3296,3306],[3365,3365]]) {
    for (let f=first;f<=last;f++) {
      const [a,b,c]=g.index.array.subarray(3*f,3*f+3);
      for (const j of [a,b,c]) {
        assert(p.getX(j)<-.63 && p.getZ(j)<-.55 && p.getZ(j)>-1.53 && p.getY(j)<.81);
      }
      faces.push(mirror(a),mirror(c),mirror(b));
    }
  }
  for (const [key,attr] of Object.entries(g.attributes)) {
    const size=attr.itemSize;
    const data=new attr.array.constructor((attr.count+copies.size)*size);
    data.set(attr.array);
    for (const [i,j] of copies) {
      data.set(attr.array.subarray(i*size,(i+1)*size),j*size);
      if (key==='position' || key==='normal') data[j*size]*=-1;
    }
    g.setAttribute(key,new THREE.BufferAttribute(data,size,attr.normalized));
  }
  g.setIndex([...g.index.array,...faces]);
  return true;
}

// Only replace the body paint/glass attribute streams. Leave rig buffers,
// node metadata, material assignments and primitive order intact.
async function repair(bytes,variants) {
  const size=bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.subarray(20,20+size));
  assert.equal(doc.buffers.length,1);
  const chunks=doc.bufferViews.map(v=>bytes.subarray(28+size+(v.byteOffset??0),
    28+size+(v.byteOffset??0)+v.byteLength));
  const body=doc.nodes.find(n=>n.name?.endsWith('_body'));
  const types={5126:Float32Array,5122:Int16Array,5123:Uint16Array,5121:Uint8Array};
  function attribute(id,stride) {
    const a=doc.accessors[id], ArrayType=types[a.componentType];
    const data=chunks[a.bufferView];
    assert(!a.byteOffset && !a.sparse && data.length===a.count*stride*ArrayType.BYTES_PER_ELEMENT);
    return new THREE.BufferAttribute(new ArrayType(data.buffer.slice(data.byteOffset,data.byteOffset+data.length)),stride,a.normalized);
  }
  let repaired=0;
  const source=body.extras?.panelSource??{};
  for (const p of doc.meshes[body.mesh].primitives) {
    const name=doc.materials[p.material].name;
    if (name!=='Paint_'+body.name.slice(0,-5) && name!=='Tinted glass') continue;
    const g=new THREE.BufferGeometry();
    g.setIndex(attribute(p.indices,1));
    for (const [key,id] of Object.entries(p.attributes)) {
      // Normal XYZ has one padding component in these packed files.
      const stride={POSITION:3,NORMAL:4,COLOR_0:4,TEXCOORD_0:2}[key];
      g.setAttribute(key.toLowerCase(),attribute(id,stride));
    }
    const restored=name==='Paint_wpld14' && restoreCarryWing(g);
    const before=g.clone();
    const changed=repairPanelSeams(g).length;
    if (!changed && !restored) continue;
    assert(!source[name], 'Re-export the model before changing its standalone geometry');
    source[name]=difference(g,before);
    repaired+=changed+Number(restored);
    for (const [key,id] of Object.entries({...p.attributes,indices:p.indices})) {
      const attr=key==='indices' ? g.index : g.getAttribute(key.toLowerCase());
      const a=doc.accessors[id];
      a.count=attr.count;
      chunks[a.bufferView]=Buffer.from(attr.array.buffer);
    }
  }
  if (Object.keys(source).length) {
    body.extras??={};
    body.extras.panelSource=source;
  }
  const previous=body.extras?.panelCorners;
  if (previous) delete body.extras.panelCorners;
  const bin=[];
  let length=0;
  for (const [i,data] of chunks.entries()) {
    const pad=Buffer.alloc((4-data.length%4)%4);
    Object.assign(doc.bufferViews[i],{byteOffset:length,byteLength:data.length});
    bin.push(data,pad);
    length+=data.length+pad.length;
  }
  doc.buffers[0].byteLength=length;
  function encode() {
    const json=Buffer.from(JSON.stringify(doc));
    const header=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
    const words=(...a)=>Buffer.from(new Uint32Array(a).buffer);
    const glb=Buffer.concat([words(0x46546c67,2,28+header.length+length,header.length,0x4e4f534a),
      header,words(length,0x004e4942),...bin]);
    return glb;
  }

  // Some vehicles share a base asset but have a distinct fit. Record
  // packed normal edits after each fit. Only apply those edits at load.
  const glb=encode(), patches={};
  for (const [variant,v] of variants) {
    const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'');
    const id=v.edition??v.id, root=scene.getObjectByName(id+'_body');
    if (v.velocity) fitVelocityBody(scene,v);
    finishCoachwork(root,id,v.bodyAsset);
    if (!root.userData.ccRoad && !root.userData.sartheGT3) fitLampAssemblies(root,v);
    shapeSideProfile(root,v);
    for (const part of root.children) {
      const name=part.material?.name;
      if (name!=='Paint_'+id && name!=='Tinted glass') continue;
      const before=part.geometry.clone();
      const offsets=repairPanelSeams(part.geometry);
      const highlights=repairPanelHighlights(part.geometry);
      if (!offsets.length && !highlights) continue;
      patches[variant]??={};
      patches[variant][name]=difference(before,part.geometry);
    }
  }
  const hasPatches=Object.keys(patches).length>0;
  if (!repaired && JSON.stringify(previous)===JSON.stringify(hasPatches?patches:undefined)) return;
  if (hasPatches) {
    body.extras??={};
    body.extras.panelCorners=patches;
  }
  return {glb:hasPatches ? encode() : glb,repaired};
}

let changed=0;
for (const [file,variants] of files) {
  if (excluded.has(file)) continue;
  const bytes=readFileSync(file);
  const result=await repair(bytes,variants);
  if (!result) continue;
  console.log(file,result.repaired,result.glb.length-bytes.length);
  changed++;
  if (output) {
    const dest=join(output,file);
    assert.deepEqual(JSON.parse(readFileSync('showroom-satisfied.json','utf8')),marks);
    mkdirSync(dirname(dest),{recursive:true});
    writeFileSync(dest,result.glb,{flag:'wx'});
  }
}
console.log({checked:files.size-excluded.size,changed,protected:excluded.size});
