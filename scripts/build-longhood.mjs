// Stage the rig, materials and starting surfaces for blender_longhood.py.
// node --import tsx scripts/build-longhood.mjs DONOR_DIRECTORY STAGE_DIRECTORY [ID ...]
// Input filenames are listed in longhood-fits.mjs. All dimensions in metres.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as T from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle } from '../src/content/vehicles.ts';
import { hinges, protectedModel } from './longhood-models.mjs';
import { doorFrame } from '../src/render/door-frame.ts';
import { packRoadBody } from './pack-road-body.mjs';
import { finishPanelNormals } from './panel-normals.mjs';
import { fits } from './longhood-fits.mjs';
import { readModel } from './longhood-source.mjs';
import { wheelFace } from './longhood-wheels.mjs';
import { coachwork } from './longhood-coachwork.mjs';

const [dir,stage,...only]=process.argv.slice(2);
assert(dir && stage, "Supply donor and staging directories");
// node --import tsx scripts/build-longhood.mjs --pack EDITED_DIRECTORY [ID ...]
// Blender owns the finished body. Rebuild the compact runtime buffers and
// wheel rig without needing to download the original donors again.
const packing=dir==='--pack';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const sources=read('scripts/longhood-sources.json');
const {clamp,smoothstep}=T.MathUtils;
async function importBody(id,s,add) {
  const fit=fits[id], {parts}=await readModel(join(dir,fit.file),sources[id]);
  const bounds=new T.Box3();
  for(const {g} of parts) {
    if(fit.yaw)g.rotateY(fit.yaw);
    g.computeBoundingBox();bounds.union(g.boundingBox);
  }
  const scale=4600/(bounds.max.z-bounds.min.z), center=(fit.front+fit.rear)/2;
  const sign=Math.sign(fit.rear-fit.front), sz=s.halfBase*2/(fit.rear-fit.front);
  const sy=(s.height-s.radius)/((fit.roof??bounds.max.y*scale)-fit.hub);
  for(const [i,{g,k}] of parts.entries()) {
    const mat=fit.slots[fit.byIndex?i:k];
    if(!mat||fit.omit?.(i,k))continue;
    // SLR stores an immediately reversed copy behind every face. Keeping
    // both during reduction leaves intersecting panels and speckled paint.
    if(id==='slrmclaren') {
      const a=g.index.array;
      assert.equal(a.length%6,0);
      g.setIndex(new T.BufferAttribute(a.filter((_,j)=>j%6<3),1));
    }
    const pos=g.attributes.position,n=g.attributes.normal;
    for(let j=0;j<pos.count;j++){
      const x=(pos.getX(j)*scale-fit.x)*sign*s.bodyWidth/(2*fit.width);
      let y=(pos.getY(j)*scale-fit.hub)*sy+s.radius;
      const z=(pos.getZ(j)*scale-center)*sz;
      // The Sagaris SE measurements include a tall track wing. Lower its
      // envelope before the road lip and supports are rebuilt in Blender.
      if(fit.roof && z>1.72) y=Math.min(y,.876+.125*(y-.876));
      const edge=((z*sign<0?bounds.min.z:bounds.max.z)*scale-center)*sz;
      const dz=(z<0?-s.nose:s.tail)-edge;
      pos.setXYZ(j,x,Math.max(.05,y),z+dz*smoothstep(Math.abs(z),s.halfBase+.29,Math.abs(edge)));
      n.setXYZ(j,sign*n.getX(j),n.getY(j),sign*n.getZ(j));
    }
    add(g,mat,fit.surface && (p=>fit.surface(k,mat,p)),true);
  }
}

// Make clearance inside the fender for the whole steering sweep.
function wheelWell(p,s) {
  const x=Math.abs(p.x)-s.halfTrack,y=p.y,z=Math.abs(p.z)-s.halfBase;
  if(Math.abs(y)>=s.radius||Math.abs(z)>.48||Math.abs(x)>.36)return;
  const h=Math.sqrt(s.radius*s.radius-y*y),w=s.width*.47;
  const steps=p.z<0?6:0;
  for(let i=-steps;i<=steps;i++) {
    const c=Math.cos(.52*i/6),t=Math.sin(.52*i/6);
    if(Math.abs(x*c+z*t)>=w||Math.abs(z*c-x*t)>=h)continue;
    const reach=steps?Math.sqrt(Math.max(0,h*h+w*w-x*x)):h;
    p.z=Math.sign(p.z)*(s.halfBase+(Math.sign(z)||1)*(reach+.001));
    break;
  }
}
function hardware(s,add){
  for(const side of [-1,1]) {
    for(const z of [-s.halfBase,s.halfBase]){
      // Close the well inboard of the entire steering envelope. Clip the
      // backing at the sill so there is no false tyre below the floor.
      const liner=new T.CircleGeometry(s.radius+.063,56).rotateY(side*Math.PI/2);
      const position=liner.attributes.position;
      for(let i=0;i<position.count;i++)position.setY(i,clamp(position.getY(i),.126-s.radius,s.radius-.018));
      add(liner.translate(side*(s.halfTrack-s.width*.55-(z<0 ? .165:.028)),s.radius,z),'Recess');
    }
    if(s.blenderPipes)continue;
    const angle=s.sideExhaust?side*Math.PI/2:0;
    const x=side*(s.exhaustX-(s.sideExhaust?s.exhaustInset:0)),z=s.sideExhaust?.z??s.tail-s.exhaustInset;
    const at=(g,mat)=>add(g.rotateY(angle).translate(x,s.exhaustY,z),mat);
    at(new T.CylinderGeometry(.054,.052,.29,32,1,true).rotateX(Math.PI/2).translate(0,0,-.142),'Forged');
    at(new T.RingGeometry(.046,.054,32).translate(0,0,.003),'Bright rim');
    at(new T.CircleGeometry(.047,32),'Recess');
  }
}
await MeshoptSimplifier.ready;
const rig=readFileSync('public/sports/amggtcc.glb');
for(const [id,doorFront] of Object.entries(hinges)){
  if(only.length&&!only.includes(id))continue;
  const v=getVehicle(id);assert.equal(v.id,id);
  if(protectedModel(v)){console.log('Protected',id);continue}
  const s={...v.sports,doorFront,doorEnd:doorFrame(v,[]).back};
  const batches=new Map(),mirror=new T.Box3();
  const paint='Paint_'+id;
  function add(g,material,select,reduce=false) {
    const {position,normal}=g.attributes;
    let index=g.index.array;
    if(reduce&&index.length>2700){
      const rate=material==='paint'? (index.length<36000 ? .96:.38)
        :material==='Tinted glass' ? .74:index.length<9000 ? .56:.095;
      const target=3*Math.max(360,Math.min(material==='paint'?16000:3450,Math.floor(index.length/3*rate)));
      [index]=MeshoptSimplifier.simplify(Uint32Array.from(index),position.array,3,target,material==='paint' ? .004:.011,
        ['ErrorAbsolute','Permissive','Prune']);
    }
    const points=Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(position,i));
    const maps=new Map(),tri=new T.Triangle(),c=new T.Vector3(),n=c.clone(),normalAt=c.clone();
    for(let j=0;j<index.length;j+=3) {
      tri.set(points[index[j]],points[index[j+1]],points[index[j+2]]);
      tri.getNormal(n);
      if(!n.lengthSq())continue;
      tri.getMidpoint(c);
      // Some donors batch hub centres with the bumper or chrome trim.
      // Drop these faces before expanding the lip around the steering sweep.
      if(reduce && Math.abs(c.x)>s.halfTrack-s.width*.62 &&
        Math.hypot(Math.abs(c.z)-s.halfBase,c.y-s.radius)<s.radius*.95)continue;
      const mat=select?select(c):material;
      if(!mat)continue;
      const name=mat==='paint'?paint:mat;
      const row=name===paint?(Math.abs(n.y)>.58&&Math.abs(c.x)<s.bodyWidth*.39?2:Number(c.x>0)):-1;
      if(!batches.has(name))batches.set(name,{positions:[],normals:[],indices:[],colors:[],uv:[],bounds:new T.Box3()});
      if(!maps.has(name))maps.set(name,new Map());
      const map=maps.get(name),b=batches.get(name);
      for(let l=0;l<3;l++){
        const i=index[j+l],key=4*i+row;
        if(!map.has(key)){
          const p=points[i].clone();
          p.y-=s.radius;
          wheelWell(p,s);
          if(p.x>s.bodyWidth*.485&&p.z>doorFront&&p.z<.19&&p.y>.39)mirror.expandByPoint(p);
          map.set(key,b.positions.length/3);
          b.positions.push(p.x,p.y,p.z);b.bounds.expandByPoint(p);
          normalAt.fromBufferAttribute(normal,i).normalize();
          if(!normalAt.lengthSq())normalAt.copy(n);
          b.normals.push(...normalAt.toArray().map(a=>Math.round(a*32767)),0);
          const shade=Math.round(255*(.69+.31*smoothstep(p.y+s.radius,.07,.48)));
          b.colors.push(shade,shade,shade,255);
          if(row!==-1){
            const u=clamp((p.z+s.nose)/(s.nose+s.tail),.001,.999);
            const t=clamp(row===2 ? .5-p.x/s.bodyWidth:(p.y+s.radius)/s.height,.006,.994);
            b.uv.push(Math.round(65535*(row===1?1-u:u)),Math.round(65535*(row+1-t)*512/1664));
          }
        }
        b.indices.push(map.get(key));
      }
    }
  }
  if (packing) {
    const bytes=readFileSync(join(stage,id+'.glb'));
    const edited=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    assert.match(edited.asset.generator,/Blender/);
    assert(edited.scene.getObjectByName(id+'_body'),id);
    edited.scene.updateMatrixWorld(true);
    edited.scene.traverse(obj=>{
      if (!obj.isMesh) return;
      const geometry=obj.geometry.clone().applyMatrix4(obj.matrixWorld);
      const name=obj.material.name;
      assert(!name.startsWith('Paint_') || name===paint);
      add(geometry,name===paint?'paint':name);
    });
  } else {
    if(fits[id])await importBody(id,s,add);
    else coachwork(id,s,add);
    if (id === 'z4e86') {
      // Back the open lower intakes without carrying the donor's full honeycomb mesh.
      add(new T.BoxGeometry(1.06, .175, .075).translate(0, .272, -1.807), 'Recess');
      for (const y of [.225, .26, .295, .33]) {
        add(new T.BoxGeometry(.94, .008, .018).translate(0, y, -1.85), 'Forged');
      }
    }
    // Keep the donor SLR pipes and the Blender transverse outlets unobstructed.
    if(!fits[id]||['slrmclaren','sagaris','f12berlinetta'].includes(id))hardware({...s,blenderPipes:true},add);
    else hardware(s,add);
  }
  const required=[paint,'Tinted glass'];
  if(packing||fits[id])required.push('Daylight','Brake');
  for(const name of required)assert(batches.has(name),id+' '+name);
  for(const name of [paint,'Tinted glass'])finishPanelNormals(batches.get(name));
  const bounds=new T.Box3();
  for(const b of batches.values())bounds.union(b.bounds);
  // Match the final extremities after simplification. Leave the hubs fixed.
  for(const b of batches.values()){
    b.bounds.makeEmpty();
    for(let j=0;j<b.positions.length;j+=3){
      const p=new T.Vector3().fromArray(b.positions,j);
      p.y+=(s.height-s.radius-bounds.max.y)*smoothstep(p.y,.55,bounds.max.y);
      const edge=p.z<0?bounds.min.z:bounds.max.z;
      p.z+=((p.z<0?-s.nose:s.tail)-edge)*smoothstep(Math.abs(p.z),s.halfBase+.42,Math.abs(edge));
      p.toArray(b.positions,j);b.bounds.expandByPoint(p);
    }
  }
  // Reuse only the game's wheel and caliper meshes, never the template body.
  const doc=JSON.parse(rig.subarray(20,20+rig.readUInt32LE(12)));
  const body=doc.nodes[0];
  const source=sources[id];
  doc.asset.copyright=source?[source.title,source.author,source.source,source.license,
    'Adapted geometry, dimensions, paint, glazing, lights, wheels and exhaust.'].join('\n'):'Dustline / '+v.name;
  body.name=id+'_body';body.translation=[0,s.radius,0];
  body.extras={bodySections:1,doorFront,glassEnd:s.doorEnd,mirrorTop:mirror.isEmpty()?
    [doorFront,doorFront+.32,.69]:[mirror.min.z,mirror.max.z,mirror.max.y]};
  if(packing){
    doc.asset.generator='Blender / Dustline long-hood coachwork';
    body.extras.blenderSource='art/longhood/'+id+'.blend';
  }
  if(source)body.extras.ccRoad=id;
  else body.extras.profileCoupe=true;
  for(const node of doc.nodes.slice(1)){
    const i=Number(node.name.at(-1)),caliper=node.name.includes('caliper');
    node.name=node.name.replace('amggtcc',id);
    node.translation=[(i%2?1:-1)*(s.halfTrack+(caliper?s.width*.371/2:0)),s.radius,(i<2?-1:1)*s.halfBase];
    node.scale=[s.width/.285,s.radius/.35,s.radius/.35];
  }
  for(const mesh of doc.meshes)mesh.name=mesh.name.replace('amggtcc',id);
  const ivory=doc.materials.find(m=>m.name==='Ivory');
  if(id==='devongtx')ivory.pbrMetallicRoughness.baseColorFactor=[.86,.89,.93,1];
  const enamel=doc.materials.find(m=>m.name==='Paint_amggtcc');
  enamel.name=paint;
  enamel.pbrMetallicRoughness.baseColorFactor=[...new T.Color('#'+s.color).toArray(),1];
  const data=packRoadBody(rig,doc,body,batches,({primitive})=>wheelFace(id,doc,primitive));
  if(protectedModel(v))continue;
  writeFileSync(join(packing?'public/sports':stage,id+'.glb'),data);
  console.log(id,Math.round(data.length/1024)+' KiB',...Array.from(batches.values(),b=>b.indices.length/3));
}
