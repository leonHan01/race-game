import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { driverSeat } from '../src/render/driver.ts';
import { finishRoadPanels } from '../scripts/panel-normals.mjs';
import roadSources from '../scripts/cc-road-sources.json' with {type:'json'};
import sportsSources from '../scripts/cc-sports-sources.json' with {type:'json'};
import showroomSources from '../scripts/cc-showroom-sources.json' with {type:'json'};
import conceptSources from '../scripts/cc-concept-sources.json' with {type:'json'};
import touringSources from '../scripts/cc-touring-sources.json' with {type:'json'};
const sources = {...roadSources,...sportsSources,...touringSources,...conceptSources,...showroomSources};
type Part = T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;

test('panel finishing joins reflections across UV seams and preserves a right angle', () => {
  // Two shallow triangles have duplicated vertices along the diagonal.
  // The return shares two indices with the outer skin before processing.
  const paint={
    positions:[0,0,0, 1,0,0, 0,1,0, 1,0,0, 1,1,.08, 0,1,0, 0,0,1],
    indices:[0,1,2, 3,4,5, 0,6,1],
    normals:Array(7).fill([0,0,32767,0]).flat(),
    colors:Array(28).fill(255),
    uv:Array.from({length:14},(_,i)=>i),
  };
  const artwork=()=>paint.indices.map(i=>paint.uv.slice(i*2,i*2+2));
  const before=artwork();
  finishRoadPanels('p1',paint);
  const normal=(corner:number)=>new T.Vector3().fromArray(paint.normals,paint.indices[corner]*4).normalize();
  assert.deepEqual(artwork(),before);
  assert.deepEqual(normal(1),normal(3));
  assert.deepEqual(normal(2),normal(5));
  assert(Math.abs(normal(0).dot(normal(6)))<.1);
  assert(Math.abs(normal(1).dot(normal(8)))<.1);
});

// Compare both ends of geometrically shared edges, even when a UV seam
// requires two indices. Similar face directions rule out real panel folds.
function checkPanelEdges(mesh: Part, id: string) {
  const {index,attributes:{position,normal}}=mesh.geometry;
  assert(index);
  const points=Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(position,i));
  const byPosition=new Map<string,number>();
  const keys=points.map((p,i)=>{
    const key=p.toArray().join();
    if(!byPosition.has(key))byPosition.set(key,i);
    return byPosition.get(key)!;
  });
  const edges=new Map<number,{a:number,b:number,n:T.Vector3,face:number}[]>();
  const triangle=new T.Triangle(), u=new T.Vector3(), v=new T.Vector3();
  for(let i=0;i<index.count;i+=3) {
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    triangle.set(points[ids[0]],points[ids[1]],points[ids[2]]);
    const area=triangle.getArea();
    if(!area)continue;
    const n=triangle.getNormal(new T.Vector3());
    for(const j of ids)assert(u.fromBufferAttribute(normal,j).dot(n)>=0,
      `${id} ${mesh.material.name} reversed normal on face ${i/3} vertex ${j}`);
    for(let k=0;k<3;k++) {
      let a=ids[k],b=ids[(k+1)%3];
      if(keys[a]>keys[b])[a,b]=[b,a];
      const key=keys[a]*position.count+keys[b], adjacent=edges.get(key)??[];
      for(const other of adjacent) {
        if(n.dot(other.n)<.96)continue;
        for(const [s,t] of [[a,other.a],[b,other.b]]) {
          if(s===t)continue;
          const angle=u.fromBufferAttribute(normal,s).angleTo(v.fromBufferAttribute(normal,t));
          assert(angle<T.MathUtils.degToRad(1),
            `${id} ${mesh.material.name} reflection jump between faces ${other.face} and ${i/3}`);
        }
      }
      adjacent.push({a,b,n,face:i/3});
      edges.set(key,adjacent);
    }
  }
}

// A bevel normal shared with a large triangle spreads a small crease over
// the entire panel. Ignore tiny hardware and check both paint and glazing.
function checkPanelNormals(mesh: Part, id: string) {
  const {index,attributes:{position,normal}} = mesh.geometry;
  const triangle = new T.Triangle(), face = new T.Vector3(), n = new T.Vector3();
  assert(index);
  for (let i=0; i<index.count; i+=3) {
    triangle.a.fromBufferAttribute(position,index.getX(i));
    triangle.b.fromBufferAttribute(position,index.getX(i+1));
    triangle.c.fromBufferAttribute(position,index.getX(i+2));
    if (triangle.getArea()<.002) continue;
    triangle.getNormal(face);
    let min=1, max=-1;
    for (let j=i; j<i+3; j++) {
      const dot=n.fromBufferAttribute(normal,index.getX(j)).dot(face);
      min=Math.min(min,dot);
      max=Math.max(max,dot);
    }
    assert(!(max>.89 && min<Math.SQRT1_2), `${id} ${mesh.material.name} folded highlight on triangle ${i/3}`);
  }
}
// Centre of each door inscription or racing number on the 1000 x 300 artwork.
const marks = {ae86:[482,133],huracan:[346,142],senna:[347,183],r35zero:[517,167],gtr:[],aventador:[],p1:[],jesko:[],veyron:[],model3:[],a7:[],amggtcc:[],
  f488gt3:[401,184], kz1r:[412,176],
  bentleygt3:[403,181], bentleysilver:[], rs01:[661,164],
  missionx:[], f458:[], slsgt3:[], grgt3:[], a3sport:[], fvision:[], fvision75:[]};
for (const [vehicleId,[cx,cy]] of Object.entries(marks)) test(vehicleId+' keeps its fitted body, lights and original door artwork', async t => {
  const vehicle = getVehicle(vehicleId), spec = roadSpec(vehicle)!;
  const id = vehicle.edition ?? vehicleId;
  const url = '../public'+roadAssetPath(vehicle);
  const bytes = readFileSync(new URL(url+'.glb',import.meta.url));
  assert(bytes.length < 2250000);
  const {scene,asset} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  t.after(()=>disposeObject(scene));
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName(id+'_body')!;
  const key = (id==='r35zero' ? 'gtr' : id==='fvision75' ? 'fvision' : id) as keyof typeof sources;
  assert.equal(body.userData.ccRoad,key);
  for (const field of ['author','source','license'] as const) assert(asset.copyright!.includes(sources[key][field]));
  for (let i=0;i<4;i++) for (const part of ['hub','caliper']) assert(scene.getObjectByName(id+'_'+part+i));
  let triangles = 0;
  for (const mesh of body.children as Part[]) {
    const {index,attributes} = mesh.geometry;
    assert(index && index.array.every(i=>i<attributes.position.count));
    triangles += index.count/3;
  }
  assert(triangles>0 && triangles<80000);
  const box = new T.Box3().setFromObject(scene,true);
  assert(Math.abs(box.min.y)<.001 && Math.abs(box.max.y-spec.height)<.005);
  assert(Math.abs(box.min.z+spec.nose)<.005 && Math.abs(box.max.z-spec.tail)<.005);
  const paint = (body.children as Part[]).find(m=>m.material.name==='Paint_'+id)!;
  checkPanelNormals(paint,id);
  const glass=(body.children as Part[]).find(m=>m.material.name==='Tinted glass')!;
  checkPanelNormals(glass,id);
  checkPanelEdges(paint,id);
  checkPanelEdges(glass,id);
  // [height in metres, start and end in mm, max change per 5 mm in degrees]
  const strips = id==='slsgt3' ? [[.50,280,525,3]]
    : id==='grgt3' ? [[.76,1000,1500,3],[.966,1025,1205,1]]
    : id==='a7' ? [[.74,-120,130,3],[.74,880,1120,3],[1.37,320,510,3]]
    // Stop at the outer skin. At 850 mm the ray hits the rear door jamb.
    : id==='a3sport' ? [[.42,760,845,3]] : [];
  for (const [height,start,end,limit] of strips) {
    const probe = new T.Raycaster();
    for (const side of [-1,1]) {
      let previous: T.Vector3 | undefined;
      probe.ray.direction.set(-side,0,0);
      for (let mm=start; mm<=end; mm+=5) {
        probe.ray.origin.set(2*side,height,mm/1000);
        const normal = probe.intersectObject(paint,false)[0]?.normal;
        assert(normal, `${id} missing paint at ${side}, ${mm} mm`);
        if (previous) assert(previous.angleTo(normal)<T.MathUtils.degToRad(limit),
          `${id} abrupt reflection at ${side}, ${mm} mm`);
        previous = normal;
      }
    }
  }
  if (id in sportsSources || id in touringSources || id in conceptSources) {
    assert.equal(paint.material.color.getHexString(),spec.color);
    assert.equal(body.userData.bodySections,undefined);
    if (id==='jesko') assert(body.children.some(m=>(m as Part).material.name==='Acid green'));
  }
  if (id==='amggtcc') {
    const vinyl = (body.children as Part[]).find(m=>m.material.name==='Safety car vinyl')!;
    assert.equal(vinyl.geometry.index!.count,2008*3);
  }
  const ray = new T.Raycaster();
  const hit = () => ray.intersectObject<Part>(body)[0];
  for (const axis of [new T.Vector3(0,0,1),new T.Vector3(1,0,0),new T.Vector3(-1,0,0)]) {
    ray.set(driverSeat(vehicle).addScaledVector(axis,-4),axis);
    assert.equal(hit()?.object.material.name,'Tinted glass');
  }
  for (const side of [-1,1]) {
    if (id==='grgt3') {
      for (const z of [.107,.423]) {
        ray.ray.origin.set(side*2,.176,z);
        ray.ray.direction.set(-side,0,0);
        assert.equal(hit()?.object.material.name,paint.material.name,'Fastener showing through the GR side skirt');
      }
    }
    // An opaque cover must not obscure an entire lamp on either side.
    for (const name of ['Daylight','Brake']) {
      const lamp = (body.children as Part[]).find(m=>m.material.name===name)!;
      const p = lamp.geometry.attributes.position;
      const end = name==='Brake' ? 1 : -1;
      ray.ray.direction.set(0,-.18,-end).normalize();
      let visible = false;
      for (let j=0;j<p.count;j+=Math.ceil(p.count/80)) {
        const point = ray.ray.origin.fromBufferAttribute(p,j).applyMatrix4(lamp.matrixWorld);
        if (point.x*side<.18 || point.z*end<0) continue;
        point.addScaledVector(ray.ray.direction,-1.5);
        if (hit()?.object===lamp) { visible=true; break; }
      }
      assert(visible,name+' on side '+side);
    }
    if (spec.sideExhaust && spec.exhaustX!==undefined) {
      if (spec.sideExhaust.rightOnly && side<0) continue;
      ray.ray.origin.set(side*2,spec.exhaustY,spec.sideExhaust.z);
      ray.ray.direction.set(-side,0,0);
      assert.equal(hit()?.object.material.name,'Recess');
    } else if (spec.exhaustX!==undefined && (side<0 || spec.exhaustLayout!=='left')) {
      ray.ray.origin.set(side*spec.exhaustX,spec.exhaustY,3);
      ray.ray.direction.set(0,0,-1);
      assert.equal(hit()?.object.material.name,'Recess');
    }
    if (!cx) continue;
    for (const x of [cx-18,cx,cx+18]) for (const y of [cy-8,cy,cy+8]) {
      const u = x/1000, v = y/300;
      ray.ray.origin.set(side*2,(1-v)*(spec.roofHeight??spec.height),u*(spec.nose+spec.tail)-spec.nose);
      ray.ray.direction.set(-side,0,0);
      const mark = hit();
      assert.equal(mark?.object.material.name,'Paint_'+id);
      assert(mark.uv && Math.abs(mark.uv.x-(side<0?u:1-u))<.002);
      assert(Math.abs(mark.uv.y*1664/512-(side<0?0:1)-v)<.002);
    }
  }
  // With the doors open, neither mirror cap nor the glass at eye level
  // should stay on the fixed body. Inspect only the active index ranges.
  const fixed = body.children.slice() as Part[];
  const move = showroomDoors(scene,vehicle);
  move(1);
  for (const side of ['left','right']) {
    if (id==='a7' || id==='model3' || id==='a3sport') {
      const rear = body.getObjectByName('showroom-door-rear-'+side)!;
      const panes = rear.children[0].children as Part[];
      for (const name of ['Paint_'+id,'Tinted glass']) assert(panes.some(p=>p.material.name===name));
    }
    const door = body.getObjectByName('showroom-door-front-'+side)!;
    const parts = door.children[0].children as Part[];
    for (const name of ['Paint_'+id,'Tinted glass']) assert(parts.some(p=>p.material.name===name));
  }
  if (id in sportsSources || id in touringSources || id in conceptSources) {
    scene.updateMatrixWorld(true);
    const glass = fixed.find(m=>m.material.name==='Tinted glass')!;
    const eye = driverSeat(vehicle);
    for (const side of [-1,1]) {
      ray.ray.origin.set(2*side,eye.y,eye.z);
      ray.ray.direction.set(-side,0,0);
      assert.equal(ray.intersectObject(glass,false).length,0,id+' fixed driver glass');
    }
    for (const mesh of fixed) {
      const {index,attributes,drawRange} = mesh.geometry;
      const end = Math.min(index!.count,drawRange.start+drawRange.count);
      const p = attributes.position;
      for (let i=drawRange.start;i<end;i++) {
        const j = index!.getX(i);
        if (p.getZ(j)<-1 || p.getZ(j)>-.09 || p.getY(j)<.34) continue;
        assert(Math.abs(p.getX(j))<=spec.bodyWidth/2+.015,id+' fixed mirror fragment');
      }
    }
  }
  move(0);
});
