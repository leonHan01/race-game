// Offline post-process for the existing packed Blender exports.
// node --import tsx scripts/build-sarthe-gt3.mjs [INPUT_DIR OUTPUT_DIR]
import { packRoadBody } from './pack-road-body.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { showroomPaths, showroomModels } from '../src/ui/showroom-catalog.ts';
import { roadAssetPath } from '../src/content/vehicles.ts';

const source = 'assets/sarthe-gt3';
const [input='public/editions', output=input] = process.argv.slice(2);
const hashes = JSON.parse(readFileSync('scripts/sarthe-gt3-sha256.json'));
const credits = readFileSync('public/gt3-credits.txt','utf8');
const read = file => JSON.parse(readFileSync(file,'utf8'));
const marks = read('showroom-satisfied.json');
assert(marks && typeof marks === 'object' && !Array.isArray(marks));
const protectedIds = new Set(), protectedNames = new Set();
for (const [id, entry] of Object.entries(marks)) {
  assert(typeof entry.name === 'string' && Array.isArray(entry.vehicleIds));
  protectedNames.add(entry.name);
  for (const key of [id,...entry.vehicleIds]) protectedIds.add(key);
}

function protectedAsset(id) {
  const aliases = showroomModels.flatMap((v,i) =>
    !v.velocity && v.edition && roadAssetPath(v) === '/editions/'+id ? [i] : []);
  assert(aliases.length);
  return protectedIds.has(id) || aliases.some(i => {
    const {brand,model} = showroomPaths[i];
    return protectedNames.has(brand.name+' '+model.name) || protectedNames.has(model.name) ||
      protectedIds.has(model.id) || protectedIds.has(showroomModels[i].id);
  });
}

// Dimensions in metres. The axle stations are measured back from the
// source nose. The other stations locate print regions in the original
// model before the axle/overhang conversion (Y up, +Z towards the tail).
const models = read('src/content/editions.json');
const fits = {
  mustanggt3: { name:'ford', doorFront:-.695,     axles:[4.85,1.014,3.764], mirror:[800,820,-470,1000,955,-200],
    screen:-.412, side:[.505,1.016], rear:1.42, plate:.414, nose:[.74,.416], wing:[.968,2.34,1.177] },
  amggt3:     { name:'mercedes', doorFront:-.205, axles:[4.75,1.045,3.675], mirror:[785,835,-70,1025,970,120],
    screen:-.086, side:[.60,.984], rear:1.48, plate:.507, nose:[.484,.556], wing:[.934,2.16,1.103] },
  gt3r:       { name:'porsche', doorFront:-.63,  axles:[4.62,1.053,3.56], mirror:[795,735,-530,1010,905,-270],
    screen:-.49, side:[.246,.915], rear:1.43, plate:.576, nose:[.714,.413], wing:[.953,2.20,1.091] },
  f296:       { name:'296', doorFront:-.865,      axles:[4.60,1.116,3.776], mirror:[885,635,-625,1210,910,-400],
    screen:-.65, side:[.202,.88], rear:1.33, plate:.409, nose:[.72,.38], wing:[.931,2.226,1.04] },
  m720gt3:    { name:'mclaren', doorFront:-.90,  axles:[4.60,1.063,3.759], mirror:[715,755,-700,1060,900,-500],
    screen:-.62, side:[.513,.904], rear:1.26, plate:.568, nose:[.530,.36], wing:[.922,2.145,.998] },
  z06gt3:     { name:'corvette', doorFront:-.77, axles:[4.70,1.117,3.837], mirror:[785,750,-565,1100,850,-390],
    screen:-.59, side:[.27,.914], rear:1.65, plate:.567, nose:[.692,.484], wing:[.857,2.184,1.025] },
  rcfgt3:     { name:'lexus', doorFront:-.57,    axles:[4.75,1.017,3.747], mirror:[825,795,-390,1045,920,-255],
    screen:-.374, side:[.375,1.014], rear:1.56, plate:.561, nose:[.762,.412], wing:[.869,2.264,1.145] },
  vantagegt3: { name:'vantage', doorFront:-.443,  axles:[4.55,.959,3.659], mirror:[870,685,-285,1100,925,-75],
    screen:-.26, side:[.437,.907], rear:1.174, plate:.548, nose:[.714,.373], wing:[.926,2.117,1.03] },
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function scene(bytes) {
  const {scene} = await loader.parseAsync(Uint8Array.from(bytes).buffer,'');
  scene.updateMatrixWorld(true);
  return scene;
}
async function donor(file) {
  const bytes = readFileSync(join(source,file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes[file],file);
  const group = await scene(bytes);
  group.rotation.y = Math.PI/2;
  group.updateMatrixWorld(true);
  return group;
}

// Weld only for island detection. The actual vertices keep all UV and
// normal seams. Select connected pieces, never slice triangles at box edges.
function islands(mesh) {
  const p = mesh.geometry.attributes.position, index = mesh.geometry.index.array;
  const parent = new Uint32Array(p.count), weld = new Map();
  const positions = Array.from({length:p.count},(_,i) => {
    const v = new T.Vector3().fromBufferAttribute(p,i);
    const key = v.toArray().join();
    parent[i] = weld.get(key) ?? i;
    weld.set(key,i);
    return v.applyMatrix4(mesh.matrixWorld);
  });
  function root(i) {
    while (parent[i]!==i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i=0; i<index.length; i+=3) {
    const a = root(index[i]);
    parent[root(index[i+1])] = a;
    parent[root(index[i+2])] = a;
  }
  const parts = new Map();
  for (let i=0; i<index.length; i+=3) {
    const a = root(index[i]);
    if (!parts.has(a)) parts.set(a,{box:new T.Box3(), faces:[]});
    const part = parts.get(a);
    part.faces.push(i);
    for (let j=0;j<3;j++) part.box.expandByPoint(positions[index[i+j]]);
  }
  return [...parts.values()];
}

function collect(mesh, match) {
  const indices = mesh.geometry.index.array;
  const selection = new Set();
  for (const {box,faces} of islands(mesh)) {
    const {min:a,max:b} = box;
    if (a.x < 0 && b.x < 0) [a.x,b.x] = [-b.x,-a.x];
    if (match(a,b,faces.length)) for (const face of faces) selection.add(face);
  }
  const kept = [], picked = [];
  for (let i=0; i<indices.length; i+=3) {
    (selection.has(i) ? picked : kept).push(indices[i],indices[i+1],indices[i+2]);
  }
  return {kept,picked};
}

function batch() {
  return {positions:[], normals:[], uv:[], colors:[], indices:[], bounds:new T.Box3()};
}
const {clamp, smoothstep} = T.MathUtils;

function prepare(id, fit, exterior) {
  const {spec} = models[id];
  const shell = exterior.getObjectByName('bodyshell');
  const bounds = new T.Box3();
  for (const mesh of exterior.children) {
    if (!/^(wheel|brakes|engine|bodytrim|lightslens)/.test(mesh.name)) bounds.expandByObject(mesh,true);
  }
  const [length,front,rear] = fit.axles;
  const origin = (front+rear-length)/2, half = (rear-front)/2;
  const stretch = spec.halfBase/half;
  const roof = new T.Box3().setFromObject(shell,true).max.y;
  const sy = (spec.roofHeight-spec.radius)/(roof-.35);
  const width = Math.max(...islands(shell).filter(a=>a.faces.length>7000).map(a=>a.box.max.x));
  const sx = spec.bodyWidth/2/width;
  // Match the two wheel centres first. Blend in the difference in overhang
  // outside the arches, so the openings are not stretched with the splitter.
  function depth(z) {
    const d = (z-origin)*stretch;
    const end = z<0 ? bounds.min.z : bounds.max.z;
    const delta = (z<0 ? -spec.nose : spec.tail)-(end-origin)*stretch;
    return d+delta*smoothstep(Math.abs(d)-spec.halfBase,.26,Math.abs((end-origin)*stretch)-spec.halfBase);
  }
  const height = y=>y<.35 ? y*spec.radius/.35 : spec.radius+(y-.35)*sy;
  const wingTop = Math.max(...exterior.children.filter(m=>m.name.startsWith('wing'))
    .map(m=>new T.Box3().setFromObject(m,true).max.y));
  function point(p, name) {
    p.x *= sx;
    p.z = depth(p.z);
    p.y = height(p.y);
    if (name.startsWith('wing')) {
      p.y += (spec.height-height(wingTop))*smoothstep(p.y,.92,Math.min(1.13,height(wingTop)-.01));
    }
    if (name==='bodytrim' && p.y>spec.roofHeight) {
      // Shorten the radio whip to the remaining headroom above the roof.
      const span=spec.height-spec.roofHeight-.002;
      p.y=spec.roofHeight+span*Math.tanh((p.y-spec.roofHeight)/span);
    }
    p.y -= spec.radius;
    return p;
  }
  return {sx,sy,stretch,point,depth,height};
}

const finishes = {
  bodyglass:'Tinted glass', bodyfrit:'Recess', bodydark:'Recess', bodyrubber:'Recess',
  bodyalloy:'Forged', bodysteel:'Forged', bodychrome:'Bright rim', bodycast:'Forged',
  bodyplastic:'Graphite', bodytrim:'Graphite', bodymesh:'Recess', bodycarbon:'Graphite',
  bodyfins:'Graphite', bodylamp_black:'Smoked', bodyred:'Recovery red', bodyanodised_blue:'Forged',
  floorcarbon:'Graphite', floordark:'Recess', floorsteel:'Forged', floortrim:'Graphite',
  wingcarbon:'Graphite', wingtrim:'Forged', wingshell:'Graphite',
  lightschrome:'Bright rim', lightslamp_black:'Smoked', lightslamp_rear:'Brake',
  lightsreflector:'Recovery red', lightsdark:'Recess', lightscarbon:'Graphite',
  lightsmesh:'Recess', lightstrim:'Forged', lightsred:'Recovery red',
};

// The tyre sweeps an elliptical section at each height. Only the concealed
// inner lip and tubs sit inside this envelope on the static display meshes.
function clearance(p, spec) {
  const z = Math.abs(p.z)-spec.halfBase;
  if (Math.abs(z)>.41 || Math.abs(p.y)>=spec.radius || Math.abs(p.x)<.48) return;
  const x = Math.abs(p.x)-spec.halfTrack;
  const span = Math.sqrt(spec.radius**2-p.y**2);
  const limit = p.z<0 ? 6 : 0;
  let d = Math.abs(z);
  for (let j=-limit;j<=limit;j++) {
    const a=j*.52/6, s=Math.sin(a), c=Math.cos(a);
    if (Math.abs(x*c+d*s)<spec.width*.48 && Math.abs(d*c-x*s)<span) {
      d = Math.max(d,Math.min((span+x*s)/c,Math.hypot(span,spec.width*.48))+.001);
    }
  }
  p.z = Math.sign(p.z)*(spec.halfBase+(z<0?-d:d));
}

function vertex(b,p,n,shade,uv) {
  const i=b.positions.length/3;
  b.bounds.expandByPoint(p);
  b.positions.push(p.x,p.y,p.z);
  b.normals.push(...n.toArray().map(v=>Math.round(v*32767)),0);
  b.colors.push(shade,shade,shade,255);
  if (uv) for (const v of uv) b.uv.push(Math.round(clamp(v,0,1)*65535));
  return i;
}

function carBody(id,fit,exterior,cabin) {
  const {spec,rearPrint} = models[id];
  const {sx,sy,stretch,point,depth,height}=prepare(id,fit,exterior);
  const paint='Paint_'+id, batches=new Map();
  function get(name) {
    assert(name);
    if (!batches.has(name)) batches.set(name,batch());
    return batches.get(name);
  }
  const layers=new Map();
  const [x,y,z,X,Y,Z]=fit.mirror.map(mm=>mm/1000);
  const housing=new T.Box3();
  function add(mesh,material,indices=mesh.geometry.index.array,local=false) {
    const {position,normal,_ao}=mesh.geometry.attributes;
    const name=mesh.name;
    const mirror=new Set();
    if (/^body(shell|carbon|chrome|dark|trim)$/.test(name)) {
      const {picked}=collect(mesh,(a,b)=>a.x>x && a.y>y && a.z>z && b.x<X && b.y<Y && b.z<Z);
      for (const i of picked) mirror.add(i);
    }
    const positions=Array.from({length:position.count},(_,i)=>{
      const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      if (!local) {
        point(p,name);
        clearance(p,spec);
        if(mirror.has(i) && p.x>0)housing.expandByPoint(p);
      }
      return p;
    });
    const nm=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const face=new T.Triangle(), n=new T.Vector3(), c=new T.Vector3(), vertices=new Map();
    const cap=fit.name==='ford'||fit.name==='lexus'||fit.name==='corvette'||fit.name==='mclaren';
    for (let t=0;t<indices.length;t+=3) {
      const isMirror=mirror.has(indices[t]) && (material===paint || (cap && name==='bodycarbon'));
      const target=isMirror?paint:material;
      const b=get(target);
      let row=-1;
      if (target===paint) {
        face.set(positions[indices[t]],positions[indices[t+1]],positions[indices[t+2]]);
        face.getMidpoint(c);
        face.getNormal(n);
        const w=Math.abs(c.x), h=c.y+spec.radius;
        // Preserve a continuous side print across flared doors and buttresses.
        const edge = id==='mustanggt3' ? .61 : id==='gt3r' && c.z>-.5 ? .592 :
          id==='z06gt3' && c.z>.47 && c.z<1.48 ? .49 : spec.bodyWidth*.34;
        const top = Math.abs(n.y)>.59 && h>.34 && (w<edge || h>spec.roofHeight*.79);
        const back=rearPrint && c.z>spec.tail-.38 && n.z>.56 && h<.88 && w<spec.bodyWidth*.48;
        row=isMirror ? 3 : back ? 4 : top ? 2 : Number(c.x>0);
      }
      for(let k=0;k<3;k++) {
        const i=indices[t+k], key=i*6+row;
        if (!vertices.has(key)) {
          const p=positions[i], h=p.y+spec.radius;
          n.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
          if (!local) n.set(n.x/sx,n.y/sy,n.z/stretch).normalize();
          const shade=_ao?Math.round(255*(.30+.70*_ao.getX(i))):255;
          let uv;
          if(row===3) uv=[1518/1536,1600/1664];
          else if(row===4) uv=[(200+384*p.x/spec.bodyWidth)/1536,(8+116*clamp((.87-h)/.65,0,1))/1664];
          else if(row>=0) {
            const u=clamp((p.z+spec.nose)/(spec.nose+spec.tail),.001,.999);
            const v=clamp(row===2?.5-p.x/spec.bodyWidth:h/spec.roofHeight,.007,.993);
            uv=[row===1?1-u:u,(row+1-v)*512/1664];
          }
          vertices.set(key,vertex(b,p,n,shade,uv));
        }
        b.indices.push(vertices.get(key));
      }
    }
    if (!local && !name.startsWith('chassis')) {
      const surface=new T.BufferGeometry();
      surface.setAttribute('position',new T.Float32BufferAttribute(positions.flatMap(p=>p.toArray()),3));
      surface.setIndex(Array.from(indices));
      layers.set(name,new T.Mesh(surface,new T.MeshBasicMaterial({side:T.DoubleSide})));
    }
  }
  for (const mesh of exterior.children) {
    if (/^(wheel|brakes|engine|lightslens|lightsglass|bodylens)/.test(mesh.name)) continue;
    const material = mesh.name.endsWith('shell') && mesh.name!=='wingshell' ? paint :
      mesh.name==='lightslamp_front' ? id==='mustanggt3'?'Endurance lamps':'Daylight' : finishes[mesh.name];
    assert(material,mesh.name);
    add(mesh,material);
  }

  // Include the dashboard, bucket and cushion but not a second steering
  // wheel. The animated driver and the steering column belong to RoadCar.
  const carbon=cabin.getObjectByName('cockpitcarbon');
  const fabric=cabin.getObjectByName('cockpitfabric');
  add(carbon,'Graphite',collect(carbon,(a,b,n)=>n>=500).picked);
  add(fabric,'Recess',collect(fabric,(a,b,n)=>n===780).picked);
  const cage=cabin.getObjectByName('chassiscage');
  const {picked}=collect(cage,(a,b)=>a.z> -1.4 && !(a.y>.8 && a.x<0 && b.x>0 && b.z-a.z>.6));
  assert.equal(picked.length,5260*3);
  add(cage,'Roll cage',picked);
  const cell=batches.get('Roll cage');
  // The source A-pillar tubes are outside the curved windscreen on some
  // shells. Pull their shoulders in and leave room for the original driver.
  for(let i=0;i<cell.positions.length;i+=3) {
    const y=cell.positions[i+1]+spec.radius, z=cell.positions[i+2];
    const upper=smoothstep(y,.44,.78);
    const pillar=1-smoothstep(z,-.38,.14);
    const shoulder=({gt3r:.048,f296:.114,m720gt3:.088})[id]??0;
    cell.positions[i]*=1+upper*(shoulder*(1-smoothstep(Math.abs(z),.245,.41))*(1-smoothstep(Math.abs(cell.positions[i]),.54,.685))-.045-.116*pillar);
    if (id==='mustanggt3'||id==='gt3r') cell.positions[i+2]-=.098*upper*(1-smoothstep(z,-.15,.45));
    if (id==='m720gt3') {
      cell.positions[i+2]+=.103*smoothstep(z,-.6,.08);
      cell.positions[i]*=1+.145*upper*pillar*smoothstep(z,-.96,-.62);
      cell.positions[i+1]+=.069*smoothstep(y,.74,.96)*(1-smoothstep(z,-.35,.04));
    }
  }
  batches.delete('Roll cage');
  const graphics=get(paint);
  const ground=spec.radius;
  // Build small, temporary triangle lists per projection. Decals sample the
  // actual glass, wing and body, including the curve between panel edges.
  function surface(axis,sign,names,filter=()=>true) {
    const [u,v]=axis==='y'?['x','z']:axis==='x'?['z','y']:['x','y'];
    const grid=new Map(), ray=new T.Ray();
    ray.direction.setScalar(0)[axis]=-sign;
    for (const name of names) {
      const m=layers.get(name);
      if(!m) continue;
      const g=m.geometry, index=g.index.array, attr=g.attributes.position;
      const pos=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i));
      for(let i=0;i<index.length;i+=3) {
        const a=pos[index[i]],b=pos[index[i+1]],c=pos[index[i+2]];
        if(!filter(a,b,c)) continue;
        const lo=Math.floor(10*Math.min(a[u],b[u],c[u])),hi=Math.floor(10*Math.max(a[u],b[u],c[u]));
        const bottom=Math.floor(10*Math.min(a[v],b[v],c[v])),top=Math.floor(10*Math.max(a[v],b[v],c[v]));
        for(let j=lo;j<=hi;j++)for(let k=bottom;k<=top;k++) {
          const key=1000*j+k;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push([a,b,c]);
        }
      }
    }
    return (s,t)=>{
      ray.origin[axis]=sign*4;
      ray.origin[u]=s;
      ray.origin[v]=t;
      const q=new T.Vector3();
      let result;
      for (const [a,b,c] of grid.get(Math.floor(s*10)*1000+Math.floor(t*10))??[]) {
        if(ray.intersectTriangle(a,b,c,false,q)&&(!result||sign*q[axis]>sign*result[0][axis])) {
          const n=T.Triangle.getNormal(a,b,c,new T.Vector3());
          if(n[axis]*sign<0)n.negate();
          result=[q.clone(),n];
        }
      }
      return result;
    };
  }
  function patch(label,rect,sample,cols=12,rows=5,target=graphics) {
    const [x,y,w,h]=rect;
    const start=target.positions.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const u=i/cols,v=j/rows;
      const hit=sample(u,v);
      assert(hit,id+' '+label+' surface miss at '+[u,v]);
      const [p,n]=hit;
      const k=vertex(target,p,n,255,target===graphics?[(x+w*u)/1536,(y+h*v)/1664]:null);
      if (i && j) {
        const a=k-cols-2,b=k-1,d=k-cols-1;
        const pos=i=>new T.Vector3().fromArray(target.positions,i*3);
        assert(Math.max(pos(a).distanceTo(p),pos(b).distanceTo(pos(d)))<.076,id+' '+label+' crossed a gap');
        if (T.Triangle.getNormal(pos(a),pos(b),p,new T.Vector3()).dot(n)>0) target.indices.push(a,b,k,a,k,d);
        else target.indices.push(a,k,b,a,d,k);
      }
    }
    // Double-sided decals use averaged normals through the tessellation.
    const a=new T.Vector3(),b=a.clone(),normal=a.clone();
    const at=(i,j)=>3*(start+clamp(j,0,rows)*(cols+1)+clamp(i,0,cols));
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++) {
      const line=(i,j,k,l)=>a.fromArray(target.positions,at(i,j)).sub(b.fromArray(target.positions,at(k,l)));
      normal.copy(line(i+1,j,i-1,j)).cross(line(i,j+1,i,j-1)).normalize();
      const offset=at(i,j)*4/3;
      if(normal.dot(a.fromArray(target.normals,offset))<0)normal.negate();
      if(normal.lengthSq()>.5)for(let k=0;k<3;k++)target.normals[offset+k]=Math.round(normal.getComponent(k)*32767);
    }
  }
  function raised(hit,axis,amount=.003) {
    if(!hit)return;
    hit[0][axis]+=amount;
    return hit;
  }
  const top=surface('y',1,['bodyglass','bodyfrit','bodyshell','bodycarbon','bodymesh','bodydark','bodytrim']);
  const front=surface('z',-1,['bodyshell','bodycarbon','bodymesh','bodydark','bodytrim','bodyplastic','bodyfrit','bodylamp_black']);
  const back=surface('z',1,['bodyshell','bodycarbon','bodymesh','bodydark','bodytrim','bodyplastic','bodyfrit']);
  patch('header',[266,1542,679,116],(u,v)=>raised(top((.5-u)*1.06,depth(fit.screen+.068-.136*v)),'y',.005),32,6);
  patch('rear number',[6,1540,244,71],(u,v)=>raised(top((u-.5)*.302,depth(fit.rear+(v-.5)*.122)),'y',.005));
  function solid(geometry,name) {
    add(new T.Mesh(geometry),name,geometry.index.array,true);
  }
  // A rigid timing board bridges the rear grilles on the mid-engine cars.
  const plate=fit.plate-ground;
  const contact=Math.max(...[-.17,-.083,0,.083,.17].map(x=>back(x,plate)?.[0].z??0));
  const plateZ=Math.min(spec.tail-.003,contact+.013);
  assert(plateZ>1.65,id+' plate');
  solid(new T.BoxGeometry(.358,.134,.042).translate(0,plate,plateZ-.022),'Graphite');
  patch('class plate',[963,1542,263,116],(u,v)=>[
    new T.Vector3((u-.5)*.346,plate+(.5-v)*.122,plateZ),new T.Vector3(0,0,1)]);
  // The RC F donor only carries a high stop strip. Retain the clustered
  // rain light below the plate with the other rear emitters.
  if (id==='rcfgt3') {
    const y=.408-ground, z=back(0,y)[0].z+.012;
    solid(new T.BoxGeometry(.104,.072,.041).translate(0,y,z-.024),'Recess');
    for(const x of [-.033,-.011,.011,.033])for(const h of [-.021,0,.021]) {
      solid(new T.BoxGeometry(.019,.018,.006).translate(x,y+h,z),'Brake');
    }
  }
  const [span,station,high]=fit.wing;
  const endY=point(new T.Vector3(0,high,station),'wingcarbon').y;
  const blade=collect(exterior.getObjectByName('wingcarbon'),(a,b)=>a.x<-.7 && b.x>.7);
  const plane=new T.BufferGeometry();
  plane.setAttribute('position',layers.get('wingcarbon').geometry.attributes.position);
  plane.setIndex(blade.picked);
  layers.set('blade',new T.Mesh(plane));
  const face=surface('y',1,['blade']);
  for (const side of [-1,1]) {
    const glass=surface('x',side,['bodyglass','bodyfrit','bodyshell','bodytrim'],(a,b,c)=>a.x*side>0);
    patch('side number',[6,1540,244,71],(u,v)=>raised(glass(depth(fit.side[0]+side*(.5-u)*.18),
      height(fit.side[1]+(.5-v)*.071)-ground),'x',side*.004));
    if (id==='m720gt3') {
      // The forward vanes bisect the 03 and 59 door panels. Wrap a thin
      // number board over the vanes, easing its aft edge into the door.
      const skin=surface('x',side,['bodyshell','bodycarbon','bodytrim'],a=>a.x*side>.63);
      const start=-.934,end=-.436,low=.287,high=.586;
      const atlas=z=>1536*(.5-side*((z+spec.nose)/(spec.nose+spec.tail)-.5));
      const box=[atlas(start),512*((side>0?2:1)-high/spec.roofHeight),
        atlas(end)-atlas(start),512*(high-low)/spec.roofHeight];
      patch('race panel',box,(u,v)=>{
        const z=T.MathUtils.lerp(start,end,u), y=T.MathUtils.lerp(high,low,v);
        const under=skin(z,y-ground);
        if(!under)return;
        const edge=smoothstep(z,-.615,end)+(1-smoothstep(y,low,.34))+smoothstep(y,.549,high);
        const lip=1.001-.042*(z-start);
        under[0].x=side*(.002+T.MathUtils.lerp(lip,Math.abs(under[0].x),clamp(edge,0,1)));
        return under;
      },26,18);
    }
    const end=surface('x',side,['wingcarbon','wingshell'],a=>a.x*side>.74);
    patch('endplate',[1244,1542,246,65],(u,v)=>raised(end(depth(station+side*(.5-u)*.162),
      endY+(.5-v)*.055),'x',side*.003));
    const [lateral,level]=fit.nose;
    patch('front partner',[1242,1619,249,40],(u,v)=>raised(front(side*lateral+(.5-u)*.17,
      level+(.5-v)*.042-ground),'z',-.004));
    if(id==='gt3r') {
      for(let j=0;j<9;j++) {
        const x=.041+j*.08;
        patch('Pinky',[],(u,v)=>raised(front(side*(x+(u-.5)*(.068-.066*v)),
          .468-.053*x-(.127+.022*(j%2))*v-ground),'z',-.007),3,5,get('Pinky teeth'));
      }
    }
    if (rearPrint) {
      patch('wing top',[6,1622,244,37],(u,v)=>raised(face(side*(span*sx-.215)+(u-.5)*.35,
        depth(station+.088*(v-.5))),'y',.003));
    }
  }
  if (!rearPrint) patch('wing top',[6,1622,244,37],(u,v)=>raised(face((u-.5)*1.56,
    depth(station+.126*(v-.5))),'y',.004),48,6);
  if (rearPrint) {
    const edge=[];
    for(let i=0;i<=48;i++) {
      const x=(span*sx-.026)*(i/24-1);
      const hit=face(x,depth(station));
      assert(hit);
      let trailing=hit[0];
      for(let j=1;j<=80;j++) {
        const next=face(x,depth(station)+j*.004);
        if(!next)break;
        trailing=next[0];
      }
      edge.push(trailing);
    }
    patch('wing return',[1146,520,380,28],(u,v)=>{
      const p=edge[Math.round(u*48)].clone();
      p.z=Math.min(spec.tail-.001,p.z+.004);
      p.y-=.044*v;
      return [p,new T.Vector3(0,0,1)];
    },48,2);
  }

  // Keep the physical outlet centres aligned with the existing flame emitters.
  for(const s of [-1,1]) {
    const lateral=spec.sideExhaust;
    const outlet=new T.Vector3(s*spec.exhaustX,spec.exhaustY-ground,lateral?.z??spec.tail);
    const axis=lateral ? new T.Vector3(s,0,0) : new T.Vector3(0,0,1);
    function tip(g,inset) {
      g.rotateY(lateral?s*Math.PI/2:0);
      return g.translate(...outlet.clone().addScaledVector(axis,-inset).toArray());
    }
    const inset=spec.exhaustInset;
    solid(tip(new T.CylinderGeometry(.055,.055,.156,32,1,true).rotateX(Math.PI/2),inset+.074),'Forged');
    solid(tip(new T.RingGeometry(.048,.055,32),inset-.003),'Bright rim');
    solid(tip(new T.CircleGeometry(.049,32),inset),'Recess');
  }
  return {batches,cell,housing};
}


function simplifyCage(result, radius) {
  const positions=Float32Array.from(result.positions,(p,i)=>i%3===1?p+radius:p);
  result.positions=positions;
  const [simplified] = MeshoptSimplifier.simplify(Uint32Array.from(result.indices),positions,
    3,3000*3,.0015,['ErrorAbsolute']);
  const [map,count] = MeshoptSimplifier.compactMesh(simplified);
  // Recompute normals after bending and decimating, keeping the existing
  // splits at foot plates and tube ends.
  const rails = new T.BufferGeometry();
  rails.setIndex(new T.BufferAttribute(simplified,1));
  const compact = batch();
  for (let i=0;i<map.length;i++) {
    const j = map[i];
    if (j>=count) continue;
    for (const [field,n] of [['positions',3],['colors',4]]) {
      for (let c=0;c<n;c++) compact[field][n*j+c] = result[field][n*i+c];
    }
    compact.bounds.expandByPoint(new T.Vector3().fromArray(positions,3*i));
  }
  rails.setAttribute('position',new T.Float32BufferAttribute(compact.positions,3));
  rails.computeVertexNormals();
  const normal = rails.attributes.normal;
  for (let i=0;i<count;i++) {
    for (let j=0;j<3;j++) compact.normals.push(Math.round(normal.getComponent(i,j)*32767));
    compact.normals.push(0);
  }
  compact.indices = simplified;
  return compact;
}

// Keep all unrelated packed buffer views byte-for-byte, including the entire
// wheel rig. The cage is a scene sibling
// so the showroom door/lid cutter never detaches the side-impact bars.
function pack(bytes, doc, bodyNode, batches, cell, fit, housing) {
  return packRoadBody(bytes,doc,bodyNode,batches,({material,primitive})=>{
    bodyNode.extras = {sartheGT3:fit.name, doorFront:fit.doorFront, mirrorTop:[housing.min.z,housing.max.z,housing.max.y]};
    const cageMaterial=material('Roll cage',[.43,.49,.54,1],.48,.38);
    let cage=doc.nodes.find(n=>n.name==='Sarthe_cage');
    if(!cage) {
      cage={name:'Sarthe_cage',mesh:doc.meshes.length};
      doc.scenes[doc.scene].nodes.push(doc.nodes.push(cage)-1);
    }
    doc.meshes[cage.mesh]={primitives:[primitive(cell,cageMaterial)]};
    doc.asset.copyright=credits;
    doc.asset.extras={...doc.asset.extras,sartheGT3:fit.name};
  });
}

await MeshoptSimplifier.ready;
mkdirSync(output,{recursive:true});
for (const [id,fit] of Object.entries(fits)) {
  if (protectedAsset(id)) { console.log('Protected:',id); continue; }
  const bytes = readFileSync(join(input,id+'.glb'));
  const doc = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
  assert(!doc.animations && !doc.skins && !doc.images && doc.buffers.length===1);
  const body = doc.nodes.find(n=>n.name===id+'_body');
  const exterior = await donor(fit.name+'.glb');
  const cabin = await donor(fit.name+'.cabin.glb');
  const {batches,cell:rails,housing}=carBody(id,fit,exterior,cabin);
  const cell=simplifyCage(rails,models[id].spec.radius);
  const result = pack(bytes,doc,body,batches,cell,fit,housing);
  const check = await scene(result);
  const {min,max}=new T.Box3().setFromObject(check,true);
  const {spec}=models[id];
  assert(Math.abs(min.z+spec.nose)<.005 && Math.abs(max.z-spec.tail)<.005,id+' length');
  assert(Math.abs(min.y)<.001 && Math.abs(max.y-spec.height)<.005,id+' height');
  assert(!housing.isEmpty() && cell.indices.length<=9000,id+' mirror or cage');
  const file = join(output,id+'.glb');
  assert.deepEqual(read('showroom-satisfied.json'),marks,'Showroom flags changed during conversion');
  if (input===output) assert(bytes.equals(readFileSync(file)),'Source changed during conversion: '+id);
  writeFileSync(file+'.tmp',result);
  renameSync(file+'.tmp',file);
  console.log(id,cell.indices.length/3,'cage triangles,',result.length,'bytes');
}
