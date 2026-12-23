// Offline conversion of CC BY road bodies. The donor directory
// contains <source-key>.glb or, for --showroom, the unmodified <source-key>.zip
// specified by the corresponding cc-*-sources.json manifest.
// node --import tsx scripts/build-cc-road.mjs [--sports|--touring|--concept|--showroom] DONORS [OUTPUT_DIRECTORY] [KEYS]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import { showroomModels, showroomPaths } from '../src/ui/showroom-catalog.ts';
import { getVehicle, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { packRoadBody } from './pack-road-body.mjs';
import { sportsFits, sportsDetails, grilleInserts } from './cc-sports-fits.mjs';

import { execFileSync } from 'node:child_process';
import { finishRoadPanels } from './panel-normals.mjs';
import { showroomFits, showroomDetails } from './cc-showroom-fits.mjs';
import { conceptFits, canopy, archLiners } from './cc-concept-fits.mjs';
import { touringFits, fitSafetyTrim, fitAudiTrim, smoothPaint } from './cc-touring-fits.mjs';

const sports = process.argv[2]==='--sports';
const touring = process.argv[2]==='--touring';
const concept = process.argv[2]==='--concept';
const showroom = process.argv[2]==='--showroom';
const [sourceDir,out,only] = process.argv.slice(sports||touring||concept||showroom?3:2);
assert(sourceDir,'Supply a directory of verified source GLBs');
const read = path => JSON.parse(readFileSync(path,'utf8'));
const marks = read('showroom-satisfied.json');
assert(marks && typeof marks==='object' && !Array.isArray(marks));
const sources = read('scripts/cc-'+(sports?'sports':touring?'touring':concept?'concept':showroom?'showroom':'road')+'-sources.json');
const names = new Set(), keys = new Set();
for (const [key,entry] of Object.entries(marks)) {
  assert(typeof entry.name==='string' && Array.isArray(entry.vehicleIds));
  names.add(entry.name);
  for(const id of [key,...entry.vehicleIds]) keys.add(id);
}
function protectedFamily(ids) {
  const paths = new Set(ids.map(id=>roadAssetPath(getVehicle(id))));
  const members = showroomModels.flatMap((v,i)=>paths.has(roadAssetPath(v)) ? [i] : []);
  assert(ids.every(id=>members.some(i=>showroomModels[i].id===id)));
  return members.some(i=>{
    const {brand,model}=showroomPaths[i], v=showroomModels[i];
    return keys.has(v.id) || keys.has(model.id) || names.has(v.name) ||
      names.has(model.name) || names.has(brand.name+' '+model.name);
  });
}

// Source coordinates, scaled to a 5000-unit reference box. Z points
// towards the nose on all four exports. Axle heights come from tyre hubs.
// Materials/primitive indices refer to the SHA-pinned source scene.
const fits = {
  ae86: {ids:['ae86'],scale:11.8844356965, front:1456.5,rear:-1383,hub:377,roof:1522,
    width:1002, hinge:-.65, paint:[10,11], glass:[9], skip:[0,4], last:20,
    finish:{5:'Graphite',7:'Recess',8:'Forged',12:'Recess',13:'Bright rim',14:'Polished chrome',15:'Recess',16:'Graphite'}},
  huracan: {ids:['huracan'],scale:2240.66617, x:-6.5, front:2952,rear:-24,hub:314,roof:1246,
    width:1094, hinge:-.873, paint:[20,26],glass:[6,7],skip:[0,8,19],last:28,
    finish:{1:'Recess',2:'Forged',3:'Bright rim',4:'Forged',5:'Recess',9:'Bright rim',10:'Smoked',
      11:'Daylight',12:'Recess',13:'Recess',14:'Polished chrome',15:'Garnet lens',16:'Brake',
      17:'Brake',18:'Garnet lens',21:'Graphite',22:'Daylight',23:'Forged',24:'Graphite',25:'Recess'}},
  senna: {ids:['senna'],scale:214.13672945,front:356.5,rear:-438.5,hub:97,roof:359,
    width:290,hinge:-.986,paint:[4,5],glass:[7],skip:[1,3,13,15,16,19],last:27,
    finish:{0:'Graphite',2:'Forged',6:'Recess',8:'Smoked',9:'Forged',10:'Daylight',
      11:'Brake',12:'Bright rim',14:'Graphite',17:'Graphite',18:'Recess',20:'Graphite',21:'Recess',22:'Forged'}},
  gtr: {ids:['gtr','r35zero'],scale:1.95628094181,front:651,rear:-625,hub:109,roof:569,
    width:435,hinge:-.47,paint:[35],glass:[25],skip:[0,8,10,12,14,15,18,24,26,29,32,33,36,44],
    finish:{1:'Recess',2:'Bright rim',3:'Forged',4:'Graphite',5:'Recess',7:'Forged',17:'Brake',
      20:'Bright rim',23:'Graphite',28:'Brake',30:'Bright rim',31:'Graphite',37:'Bright rim',
      38:'Daylight',39:'Bright rim',40:'Bright rim',42:'Daylight',43:'Garnet lens',
      47:'Recess',50:'Polished chrome',51:'Daylight',52:'Brake',53:'Polished chrome',56:'Recess'}},
};
const loader = new GLTFLoader();
const parse = bytes=>JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
async function load(bytes) {
  const {scene} = await loader.parseAsync(Uint8Array.from(bytes).buffer,'');
  scene.updateMatrixWorld(true);
  return scene;
}
async function donor(key,fit) {
  const info=sources[key], file=join(sourceDir,key+(showroom?'.zip':'.glb'));
  const bytes=readFileSync(file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256,key);
  // Read only the two geometry entries from the pinned archive. Ignore
  // textures, scripts and any other files bundled by the uploader.
  const entry=name=>execFileSync('unzip',['-p',file,name],{maxBuffer:128*1024*1024});
  const doc=showroom?JSON.parse(entry('scene.gltf')):parse(bytes), meta=doc.asset.extras;
  for(const field of ['author','source','license','title']) assert.equal(meta[field],info[field]);
  assert.match(meta.license,/^CC-BY-4\.0 /);
  // Strip textures and animation before loading. Keep the binary chunk and
  // accessor offsets intact and identify each donor material by its slot.
  doc.materials=doc.materials.map((_,i)=>({name:String(i)}));
  delete doc.images;
  delete doc.textures;
  delete doc.animations;
  let geometry=bytes;
  if(showroom) {
    const bin=entry('scene.bin');
    assert.deepEqual(doc.buffers,[{uri:'scene.bin',byteLength:bin.length}]);
    delete doc.buffers[0].uri;
    const json=Buffer.from(JSON.stringify(doc));
    const header=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)]);
    const padded=Buffer.concat([bin,Buffer.alloc((-bin.length)&3)]);
    const words=(...values)=>Buffer.from(new Uint32Array(values).buffer);
    geometry=Buffer.concat([words(0x46546c67,2,28+header.length+padded.length,header.length,0x4e4f534a),
      header,words(padded.length,0x004e4942),padded]);
  } else {
    const json=Buffer.from(JSON.stringify(doc)),end=20+bytes.readUInt32LE(12);
    assert(json.length+20<=end);
    json.copy(bytes,20);
    bytes.fill(32,20+json.length,end);
  }
  const scene=await load(geometry), meshes=[];
  scene.traverse(m=>{if(m.isMesh) meshes.push(m);});
  const pieces=[],grilles=new Map();
  for (const [idx,m] of meshes.entries()) {
    const k=Number(m.material.name);
    if(idx>(fit.last??Infinity) || fit.skip.includes(k) || fit.omit?.(idx))continue;
    // Use the game's exhaust mouths and light the outside of both rear
    // lenses directly. Omit hidden lamp internals and interior hardware.
    if(key==='gtr' && ([1,8,20,81,148,184].includes(idx) || [6,13,16,21,27,34,45,55].includes(k)))continue;
    if(key==='huracan' && k===23)continue;
    const g=showroom?m.geometry.clone():m.geometry;
    // The P1 includes a skeletal rig. Use its closed bind pose without
    // the exported animation tracks or their small opening offsets.
    assert(g.index && g.attributes.normal && (!m.isSkinnedMesh || key==='p1'));
    g.applyMatrix4(m.matrixWorld);
    if(fit.reverseShell) {
      // The 488 archive has an inside-out shell after its mirrored transform.
      const a=g.index.array;
      for(let j=0;j<a.length;j+=3)[a[j+1],a[j+2]]=[a[j+2],a[j+1]];
      const normals=g.attributes.normal.array;
      for(let j=0;j<normals.length;j++)normals[j]*=-1;
    }
    if(fit.yaw)g.rotateY(fit.yaw);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) {
      pos.setXYZ(i,pos.getX(i)*fit.scale-(fit.x??0),pos.getY(i)*fit.scale,pos.getZ(i)*fit.scale);
    }
    if(fit.grille?.(idx)) {
      for(let i=0;i<pos.count;i+=47) {
        const p=new T.Vector3().fromBufferAttribute(pos,i);
        const opening=idx<=74?'side':idx<=96?'centre':'front';
        const group=opening==='centre'?opening:opening+Math.sign(p.x);
        if(!grilles.has(group))grilles.set(group,[]);
        if(opening==='side')p.x*=.993;
        else p.z-=10;
        grilles.get(group).push(p);
      }
      continue;
    }
    g.computeBoundingBox();
    const mat = fit.paint.includes(k)?'paint':fit.glass.includes(k)?'Tinted glass':fit.finish[k]??'Graphite';
    pieces.push({g,idx,k,mat,box:g.boundingBox});
  }
  return pieces.concat(grilleInserts(grilles));
}

const {clamp,smoothstep}=T.MathUtils;
function mapper(key,fit,spec,pieces) {
  const all = new T.Box3();
  for(const {box} of pieces) all.union(box);
  const sx=spec.bodyWidth/(2*fit.width);
  const sy=showroom ? ((key==='slsgt3'||fit.addWing?spec.roofHeight:spec.height)-spec.radius)/((fit.top??all.max.y)-fit.hub)
    : ((spec.roofHeight??spec.height)-spec.radius)/(fit.roof-fit.hub);
  const sz=2*spec.halfBase/(fit.front-fit.rear);
  const centre=(fit.front+fit.rear)/2;
  return (p,idx)=>{
    const z=(centre-p.z)*sz;
    const end=(centre-(z<0?all.max.z:all.min.z))*sz;
    // Leave room for the raised safety-car lettering at the rear.
    const extra=(z<0?-spec.nose:spec.tail-(key==='amggtcc'?.009:0))-end;
    const x=-p.x*sx;
    const y=(p.y-fit.hub)*sy;
    p.set(x,y,z+extra*smoothstep(Math.abs(z),spec.halfBase+.245,Math.abs(end)));
    // Flare the mirror housings about their stalks.
    if(key==='veyron' && (idx>=161 && idx<=165 || idx>=175 && idx<=179)) {
      p.x+=Math.sign(p.x)*.118*smoothstep(Math.abs(p.x),.746,.93);
    }
    if(key==='gtr') {
      const w=spec.bodyWidth/2;
      if(Math.abs(x)>w) p.x=Math.sign(x)*(w+(Math.abs(x)-w)*.0625/(all.max.x*sx-w));
      // Align the pillar between the hinged window and the fixed quarter.
      p.z-=.072*smoothstep(p.y,.5,.62)*(1-smoothstep(Math.abs(p.z-.65),.14,.42));
      // Elevate the fixed rear wing over the boot, leaving the deck untouched.
      if([124,167,174].includes(idx))p.y+=.176*smoothstep(p.y,.61,.715);
    }
    if (key==='senna' && p.z>1.47) {
      p.y+=.12*smoothstep(p.y,.5,.756)*smoothstep(p.z,1.47,1.76);
    }
    if(key==='senna') {
      // Lower the sliding-window rail out of the driver's line of sight.
      p.y-=.051*smoothstep(Math.abs(p.x),.46,.57)*(1-smoothstep(Math.abs(p.y-.608),.032,.146))*
        (1-smoothstep(Math.abs(p.z),.22,.42));
    }
    return p;
  };
}

// Expand only the inner arch lips in the tyre sweep. Retain the local
// shoulder and use the separate GT-R rear tyre dimensions.
function clearArch(p,spec) {
  const axle=p.z>0 && spec.rearAxle || spec;
  const dx=Math.abs(p.x)-axle.halfTrack,dy=p.y+spec.radius-axle.radius;
  const dz=Math.abs(p.z)-spec.halfBase;
  if (Math.abs(dz)>.46 || Math.abs(dx)>.32 || Math.abs(dy)>axle.radius)return;
  const half=axle.width*.47, span=Math.sqrt(axle.radius**2-dy**2);
  const n=p.z<0?6:0;
  for(let i=-n;i<=n;i++) {
    const c=Math.cos(.52*i/6),s=Math.sin(.52*i/6);
    if(Math.abs(dx*c+dz*s)>=half || Math.abs(dz*c-dx*s)>=span)continue;
    const depth=n?Math.sqrt(Math.max(0,span**2+half**2-dx**2)):span;
    p.z=Math.sign(p.z)*(spec.halfBase+Math.sign(dz)*(Math.max(depth,Math.abs(dz))+.001));
    break;
  }
}

function reduce(g,rate,error=.004) {
  const pos=g.attributes.position,normal=g.attributes.normal;
  const index=Uint32Array.from(g.index.array);
  // Collisions in a seam-free patch are common after dropping the donor's
  // texture UVs. Keep normal discontinuities on the panel edges.
  const remap=new Map(), cached=new Uint32Array(pos.count).fill(0xffffffff);
  for (let i=0;i<index.length;i++) {
    const j=index[i];
    if(cached[j]!==0xffffffff) {index[i]=cached[j];continue;}
    const key=[...pos.array.subarray(j*3,j*3+3),...normal.array.subarray(j*3,j*3+3)]
      .map((v,k)=>Math.round(v*(k<3?100000:50))).join();
    if(!remap.has(key))remap.set(key,j);
    index[i]=cached[j]=remap.get(key);
  }
  if(index.length<900 || rate>=1)return index;
  const [reduced]=MeshoptSimplifier.simplifyWithAttributes(index,pos.array,3,normal.array,3,
    [.004,.004,.004],null,3*Math.max(72,Math.floor(index.length*rate/3)),error,
    ['ErrorAbsolute','Permissive','Prune']);
  return reduced;
}
function build(key,fit,pieces,id,spec) {
  const point=mapper(key,fit,spec,pieces);
  const batches=new Map(),paint='Paint_'+id;
  const mirror=new T.Box3();
  function add(g,mat,idx,rate=1) {
    const {position,normal}=g.attributes;
    const pts=Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(position,i));
    const indices=reduce(g,rate,fit.error?.(idx)),maps=new Map();
    const c=new T.Vector3(),n=c.clone(),tri=new T.Triangle();
    for(let j=0;j<indices.length;j+=3) {
      tri.set(pts[indices[j]],pts[indices[j+1]],pts[indices[j+2]]);
      tri.getMidpoint(c);
      tri.getNormal(n);
      const h=c.y+spec.radius,w=Math.abs(c.x);
      let name=fit.surface ? fit.surface(idx,mat,c,h) : mat;
      if(name===null)continue;
      if(key==='jesko' && c.z>1.48 && h>.9 && mat==='paint')name='Graphite';
      if(key==='p1' && idx===210)name='Brake';
      if(key==='veyron') {
        if(idx===100 || idx===101)name='Forged';
        if([75,154,157,168,171].includes(idx))name='Forged';
        if(idx===31 || idx===33)name='Bright rim';
      }
      if(key==='gtr' && (idx===82 || idx===194)) name='Brake';
      if(key==='ae86') {
        if(idx===6) name=c.z>0 ? (w<.59?'Brake':'Garnet lens') : w>.51?'Amber':'Daylight';
        if(idx===18) name='Daylight';
      }
      if(key==='senna' && mat==='paint' && c.z>1.5 && h>.97)name='Graphite';
      if(key==='senna' && idx===13 && c.z>0)name='Garnet lens';
      const cap=fit.mirrorInk && idx!=='atlas' && w>spec.bodyWidth*.481 && h>.777 && c.z>fit.hinge && c.z<.119;
      if(cap)name='paint';
      const row=cap?3:name!=='paint'?-1:idx!=='board' && Math.abs(n.y)>.58 && h>.34 &&
        (w<spec.bodyWidth*.34 || h>spec.height*.78)?2:Number(c.x>0);
      const target=row<0?name:paint;
      if(!batches.has(target))batches.set(target,{positions:[],normals:[],colors:[],uv:[],indices:[],bounds:new T.Box3()});
      if(!maps.has(target))maps.set(target,new Map());
      const verts=maps.get(target),b=batches.get(target);
      for(let t=0;t<3;t++) {
        const i=indices[j+t],v=i*4+row;
        if(!verts.has(v)) {
          const p=pts[i];
          verts.set(v,b.positions.length/3);
          b.bounds.expandByPoint(p);
          b.positions.push(...p.toArray());
          n.fromBufferAttribute(normal,i).normalize();
          b.normals.push(...n.toArray().map(a=>Math.round(a*32767)),0);
          const shade=Math.round(255*(.78+.22*smoothstep(p.y+spec.radius,.03,.45)));
          b.colors.push(shade,shade,shade,255);
          if(cap){
            b.uv.push(Math.round(65535*1518/1536),Math.round(65535*1600/1664));
          } else if(idx==='atlas'){
            const uv=g.attributes.uv;
            b.uv.push(Math.round(65535*uv.getX(i)),Math.round(65535*uv.getY(i)));
          } else if(row>=0){
            // Place both digits of the GTS-R number behind the front arch.
            const shift=key==='tomahawkr' && row!==2 ? .094*(1-smoothstep(Math.abs(p.z+1.05),.14,.74)) : 0;
            const u=clamp((p.z+spec.nose-shift)/(spec.nose+spec.tail),.001,.999);
            const v=clamp(row===2?.5-p.x/spec.bodyWidth:(p.y+spec.radius)/(spec.roofHeight??spec.height),.007,.993);
            b.uv.push(Math.round(65535*(row===1?1-u:u)),Math.round(65535*(row+1-v)*512/1664));
          }
        }
        b.indices.push(verts.get(v));
      }
    }
  }
  for(const {g,idx,k,mat} of pieces) {
    const geo=g.clone(),pos=geo.attributes.position,n=geo.attributes.normal;
    const wheel=fit.omitWheel && new Uint8Array(pos.count);
    const p=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      point(p.fromBufferAttribute(pos,i),idx);
      if(key==='aventador' && (k===30 || k===9 || k===10)) {
        p.z+=p.z<0?-.004:.004;
        p.y+=.002;
      }
      fit.shape?.(p,spec);
      if(showroom)p.y=Math.max(p.y,.033-spec.radius);
      if(wheel && fit.omitWheel(p))wheel[i]=1;
      clearArch(p,spec);
      if(p.x>spec.bodyWidth*.5 && p.z>=fit.hinge && p.z<(key==='amggtcc'?.29:.1) && p.y>.34)mirror.expandByPoint(p);
      pos.setXYZ(i,p.x,p.y,p.z);
      n.setXYZ(i,-n.getX(i),n.getY(i),-n.getZ(i));
    }
    if(wheel) {
      const kept=[],a=geo.index.array;
      for(let i=0;i<a.length;i+=3) {
        if(wheel[a[i]] && wheel[a[i+1]] && wheel[a[i+2]])continue;
        kept.push(a[i],a[i+1],a[i+2]);
      }
      if(!kept.length)continue;
      geo.setIndex(kept);
    }
    if(fit.smoothPaint && (fit.smoothTrim || mat==='paint' || (key==='amggtcc' && (k===2 || k===3))))smoothPaint(geo,key==='a7');
    const rate=fit.rate?fit.rate(mat,geo.index.count/3,k):key==='senna'?(mat==='paint'?.134:mat==='Tinted glass'?.12:.055):
      key==='ae86'?(mat==='paint'?.61:idx<=4?.048:.167):key==='huracan'?(mat==='paint'?.345:.125):
      mat==='paint'?.64:.31;
    if(fit.split)fit.split(geo,reduce(geo,rate,fit.error(idx)),add);
    else add(geo,mat,idx,rate);
  }
  if(key==='ae86') {
    // Black side moulding above the narrow white reveal in the wrap.
    for(const side of [-1,1]) {
      const strip=new T.BoxGeometry(.016,.045,1.768,1,1,24);
      const p=strip.attributes.position;
      for(let i=0;i<p.count;i++) {
        const z=p.getZ(i);
        p.setX(i,p.getX(i)+side*(.873-.011*z*z+.003*z));
      }
      strip.computeVertexNormals();
      add(strip.translate(0,.562-spec.radius,0),'Recess');
    }
  }
  if(key==='senna') {
    // The original No. 12 spans the joint between the leading door skin
    // and the lower glass. Roll a number panel onto that return.
    for(const side of [-1,1]) {
      const board=new T.PlaneGeometry(1,1,30,14);
      const pos=board.attributes.position;
      for(let i=0;i<pos.count;i++) {
        const z=-.968+(pos.getX(i)+.5)*.377,h=.321+(pos.getY(i)+.5)*.287;
        const reach=.961-.072*(.59-h)-.089*smoothstep(z,-.75,-.59);
        pos.setXYZ(i,side*reach,h-spec.radius,z);
      }
      board.computeVertexNormals();
      if(side>0) {
        const index=board.index.array;
        for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
        board.computeVertexNormals();
      }
      add(board,'paint','board');
    }
  }
  if(key==='huracan') {
    // Retain the fixed high wing of the JUMBO edition above the new deck.
    const y=spec.height-spec.radius;
    for(const side of [-1,1]) {
      add(new T.BoxGeometry(.027,.263,.105).rotateX(.37).translate(side*.56,y-.201,1.881),'Graphite');
      add(new T.BoxGeometry(.017,.154,.322).rotateX(-.135).translate(side*.861,y-.098,1.978),'Graphite');
    }
    const blade=new T.BoxGeometry(1.724,.028,.267,32,1,6);
    const p=blade.attributes.position;
    for(let i=0;i<p.count;i++) {
      const z=p.getZ(i)/.134;
      p.setY(i,p.getY(i)*(1-.72*z*z)+.026*z+.016*z*z-.053);
    }
    blade.computeVertexNormals();
    add(blade.translate(0,y,1.982),'Graphite');
  }
  // Fit deployed mirrors after decimation so the surviving outer vertices
  // retain the documented span, even with asymmetric detail on the donor.
  if(fit.mirrorWidth) {
    const bounds=new T.Box3(),half=spec.bodyWidth/2;
    for(const b of batches.values())bounds.union(b.bounds);
    const left=(fit.mirrorWidth/2-half)/(-bounds.min.x-half);
    const right=(fit.mirrorWidth/2-half)/(bounds.max.x-half);
    assert(left>0 && right>0);
    for(const b of batches.values()) {
      b.bounds.makeEmpty();
      const point=new T.Vector3();
      for(let i=0;i<b.positions.length;i+=3) {
        const x=b.positions[i];
        if(Math.abs(x)>half)b.positions[i]=Math.sign(x)*(half+(Math.abs(x)-half)*(x<0?left:right));
        b.bounds.expandByPoint(point.fromArray(b.positions,i));
      }
    }
  }
  if(key==='bugattivgt')archLiners(spec,add);
  if(key==='valkyrie')canopy(spec,add,mirror);
  if(key==='amggtcc')fitSafetyTrim(batches,spec,add);
  if(key==='a7')fitAudiTrim(batches,spec,add);
  if(sports)sportsDetails(key,spec,add);
  if(showroom) {
    archLiners(spec,add);
    showroomDetails(key,spec,add,mirror,batches);
  }
  const outlets=spec.exhaustX===undefined || (showroom && spec.sideExhaust) ? [] :
    key==='f458' ? [-spec.exhaustX,0,spec.exhaustX] :
    spec.exhaustX===0 ? [0] : key==='gtr' ? [-.69,-spec.exhaustX,spec.exhaustX,.69] :
    key==='amggtcc'?[-.705,-spec.exhaustX,spec.exhaustX,.705]:
    spec.exhaustLayout==='left'?[-spec.exhaustX]:[-spec.exhaustX,spec.exhaustX];
  for (const x of outlets) {
    const y=spec.exhaustY-spec.radius,z=spec.tail-spec.exhaustInset;
    const length=(key==='amggtcc' || concept || showroom) ? .39 : .156;
    add(new T.CylinderGeometry(.054,.054,length,32,1,true).rotateX(Math.PI/2).translate(x,y,z-(length/2-.003)),'Forged');
    add(new T.RingGeometry(.047,.054,32).translate(x,y,z+.002),key==='amggtcc'?'Polished chrome':'Bright rim');
    add(new T.CircleGeometry(.048,32).translate(x,y,z),'Recess');
  }
  finishRoadPanels(key,batches.get(paint),batches.get('Tinted glass'),spec.radius);
  return {batches,mirror};
}
await MeshoptSimplifier.ready;
if(out)mkdirSync(out,{recursive:true});
for (const [key,fit] of Object.entries(sports?sportsFits:touring?touringFits:concept?conceptFits:showroom?showroomFits:fits)) {
  if(only && !only.split(',').includes(key))continue;
  const family=key==='amggtcc' ? ['amggt', ...fit.ids] : fit.ids;
  // Archived fits must never resolve to the default car through getVehicle.
  if(!family.some(id=>showroomModels.some(v=>v.id===id)))continue;
  if(protectedFamily(family)) { console.log('Protected',key);continue; }
  const pieces=await donor(key,fit);
  for(const vehicleId of fit.ids) {
    const id=fit.body ?? vehicleId;
    const v=getVehicle(vehicleId),spec=roadSpec(v),name='public'+roadAssetPath(v)+'.glb';
    const bytes=readFileSync(name),doc=parse(bytes),body=doc.nodes.find(n=>n.name===id+'_body');
    assert(!doc.skins && !doc.animations && !doc.images && doc.buffers.length===1);
    const {batches,mirror}=build(key,fit,pieces,id,spec);
    assert(!mirror.isEmpty(),id);
    for(const name of ['Paint_'+id,'Tinted glass','Daylight','Brake'])assert(batches.has(name),id+' '+name);
    for(const b of batches.values())assert(b.indices.every(i=>i<b.positions.length/3));
    const info=sources[key];
    const data=packRoadBody(bytes,doc,body,batches,()=>{
      body.extras={ccRoad:key,doorFront:fit.hinge,glassEnd:fit.glassEnd,mirrorTop:[mirror.min.z,mirror.max.z,mirror.max.y]};
      doc.asset.copyright=[info.title,info.author,info.source,info.license,
        'Adapted for Dustline: mesh reduction, dimensions, materials, lighting, wheels and livery mapping.'].join('\n');
    });
    const result=await load(data);
    const box=new T.Box3().setFromObject(result,true);
    assert(Math.abs(box.min.y)<.001 && Math.abs(box.max.y-spec.height)<.004,id+' height '+[box.min.y,box.max.y]);
    assert(Math.abs(box.min.z+spec.nose)<.004 && Math.abs(box.max.z-spec.tail)<.004,id+' length '+[box.min.z,box.max.z]);
    console.log(id,data.length,[...box.min.toArray(),...box.max.toArray()].map(v=>Math.round(1000*v)).join(),
      body.extras.mirrorTop.map(v=>Math.round(v*1000)).join(),[...batches.values()].reduce((sum,b)=>sum+b.indices.length/3,0));
    const dest=out?join(out,id+'.glb'):name;
    assert.deepEqual(read('showroom-satisfied.json'),marks);
    assert(bytes.equals(readFileSync(name)));
    writeFileSync(dest+'.tmp',data);
    renameSync(dest+'.tmp',dest);
  }
}
