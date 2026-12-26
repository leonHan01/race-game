import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getOffroader, getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { fitLampAssemblies } from '../src/render/lamp-fit.ts';
import { repairPanelHighlights } from '../scripts/panel-highlights.mjs';
import { repairPanelSeams } from '../src/render/panel-seams.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

test('a shallow UV cut can share normals without blending the welded return or changing artwork', () => {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, 1,0,0, 0,1,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1,
  ],3));
  g.setAttribute('normal',new T.Float32BufferAttribute([
    0,0,1, 0,0,1, 0,0,1, .6,0,.8, .6,0,.8, .6,0,.8, 0,1,0,
  ],3));
  g.setAttribute('uv',new T.Uint16BufferAttribute(Array.from({length:14},(_,i)=>i),2,true));
  g.setIndex([0,1,2, 3,4,5, 0,6,1]);
  const uv=()=>Array.from(g.index!.array,i=>new T.Vector2().fromBufferAttribute(g.attributes.uv,i));
  const normal=(j:number)=>new T.Vector3().fromBufferAttribute(g.attributes.normal,g.index!.getX(j));
  const original=uv();
  const offsets=repairPanelSeams(g);
  assert(offsets.length);
  assert.deepEqual(uv(),original);
  assert.deepEqual(normal(1),normal(3));
  assert.deepEqual(normal(2),normal(5));
  assert.ok(normal(6).y>.999 && normal(8).y>.999);
  assert.equal(repairPanelSeams(g,offsets).length,0);
  g.dispose();
});

test('Vulcan paint and glass remain continuous after the showroom fit', async t=>{
  const v=getVehicle('vulcan');
  const bytes=readFileSync(new URL('../public'+roadAssetPath(v)+'.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  t.after(()=>disposeObject(scene));
  const body=scene.getObjectByName('vulcan_body')!;
  finishCoachwork(body,v.id,v.bodyAsset);
  fitLampAssemblies(body,v);
  shapeSideProfile(body,v);
  for (const name of ['Paint_vulcan','Tinted glass']) {
    const part=body.children.find(p=>p instanceof T.Mesh && p.material.name===name) as T.Mesh;
    assert.equal(repairPanelSeams(part.geometry).length,0,name);
  }
});

test('both Relay shell resolutions keep continuous paint around the nose and arches', ()=>{
  for (const detail of ['player','rival'] as const) {
    const body=buildVehicleBody(getVehicle('relay'),createVehicleMaterials('#ddd','#eee',detail),detail);
    try {
      const paint=body.getObjectByName('vehicle-paint') as T.Mesh;
      assert.equal(repairPanelSeams(paint.geometry).length,0,detail);
    } finally { disposeObject(body); }
  }
});

test('repairs retain authored shoulders, crease contrast and flat highlights', async () => {
  // Indexed triangle offsets are stable across normal splits and UV seams.
  // Angles measured before the batch were 0°, 33.5°, 30° and 2.7° respectively.
  for (const [id,left,right,min,max] of [
    ['countach',4332,4333,0,5],
    ['svj',15379,15396,22,45],
    ['vulcan',2268,5558,19,39],
    ['p911',9774,9774,0,18],
  ] as const) {
    const bytes=readFileSync(new URL('../public/sports/'+id+'.glb',import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    try {
      const body=scene.getObjectByName(id+'_body')!;
      const mesh=body.children.find(p=>p instanceof T.Mesh && p.material.name==='Paint_'+id) as T.Mesh;
      const check=(lower:number)=>{
        const {index,attributes:{position,normal}}=mesh.geometry;
        const corners=(face:number)=>[0,1,2].map(k=>index!.getX(3*face+k));
        const point=(i:number)=>new T.Vector3().fromBufferAttribute(position,i);
        const direction=(i:number)=>new T.Vector3().fromBufferAttribute(normal,i);
        function midpoint(a:number,b:number) {
          const edge=corners(a).filter(i=>corners(b).some(j=>point(i).equals(point(j))));
          assert.equal(edge.length,2,id);
          return direction(edge[0]).add(direction(edge[1]));
        }
        const angle=left===right
          ? Math.max(...corners(left).flatMap(i=>corners(left).map(j=>direction(i).angleTo(direction(j)))))
          : midpoint(left,right).angleTo(midpoint(right,left));
        const degrees=T.MathUtils.radToDeg(angle);
        assert.ok(degrees>=lower && degrees<=max,id+' at '+left+' measured '+degrees+'°');
      };
      check(min);
      const v=getVehicle(id);
      finishCoachwork(body,id,v.bodyAsset);
      fitLampAssemblies(body,v);
      shapeSideProfile(body,v);
      // The fitted Vulcan crease starts at 26.5°.
      check(id==='vulcan'?16:min);
      const vertices=mesh.geometry.attributes.position.count;
      shapeSideProfile(body,v);
      assert.equal(mesh.geometry.attributes.position.count,vertices);
      check(id==='vulcan'?16:min);
    } finally { disposeObject(scene); }
  }
});

test('a highlight correction follows the UV split and restores the perpendicular return',()=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, 1,0,0, 0,1,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 0,0,0,
  ],3));
  g.setAttribute('normal',new T.Float32BufferAttribute([
    0,0,1, 0,.6,.8, 0,0,1, 0,.6,.8, 0,0,1, 0,0,1, 0,1,0, 0,1,0,
  ],3));
  g.setIndex([0,1,2, 3,4,5, 7,6,1]);
  const normal=(j:number)=>new T.Vector3().fromBufferAttribute(g.attributes.normal,g.index!.getX(j));
  assert.ok(repairPanelHighlights(g)>0);
  assert.ok(normal(1).z>.99);
  assert.deepEqual(normal(1),normal(3));
  assert.ok(normal(8).y>.99);
  assert.ok(normal(1).dot(normal(8))<.2);
  g.dispose();
});

for (const [id,material,face,limit] of [
  ['db7zagato','Paint_db7zagato',3177,17],
  ['one77','Paint_one77',3134,15],
  ['supraa90','Paint_supraa90',15236,11],
  ['rxvision','Paint_rxvision',29379,5],
  ['alfa8c','Paint_alfa8c',28797,15],
  ['corvettec7','Paint_corvettec7',7991,15],
  ['sagaris','Paint_sagaris',19676,12],
  ['miniz787','Paint_miniz787',14668,2],
  ['tt02delta','Paint_tt02delta',667,2],
  ['r8lms','Paint_r8lms',34727,12],
  ['z4gt3','Paint_z4gt3',30348,12],
  ['m570s','Tinted glass',952,9],
  ['a3sport','Paint_a3sport',22582,19],
  // A broad adjacent surface previously picked up a new 18° spike.
  ['a3sport','Paint_a3sport',24088,13],
  // Competing normals on opposite sides of the same point must not
  // improve one highlight by increasing the existing 26.8° deviation.
  ['nsx90','Paint_nsx90',6731,27],
] as const) test(id+' triangle '+face+' keeps a single corner from twisting the fitted highlight',async t=>{
  const v=getVehicle(id);
  const bytes=readFileSync(new URL('../public'+roadAssetPath(v)+'.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  t.after(()=>disposeObject(scene));
  const body=scene.getObjectByName(id+'_body')!;
  finishCoachwork(body,id,v.bodyAsset);
  if (!body.userData.ccRoad && !body.userData.sartheGT3) fitLampAssemblies(body,v);
  shapeSideProfile(body,v);
  const part=body.children.find(p=>p instanceof T.Mesh && p.material.name===material) as T.Mesh;
  const {index,attributes:{position,normal}}=part.geometry;
  const ids=[0,1,2].map(k=>index!.getX(3*face+k));
  const triangle=new T.Triangle(...ids.map(i=>new T.Vector3().fromBufferAttribute(position,i)));
  const direction=triangle.getNormal(new T.Vector3());
  const tilt=Math.max(...ids.map(i=>T.MathUtils.radToDeg(direction.angleTo(new T.Vector3().fromBufferAttribute(normal,i)))));
  assert.ok(tilt<limit,id+' corner tilted '+tilt.toFixed(2)+'°');
  assert.equal(repairPanelSeams(part.geometry).length,0);
});

test('D14 cab covers both front wings without closing the wheel openings', async t => {
  const v=getOffroader('wpld14');
  const bytes=readFileSync(new URL('../public/offroad/wpld14.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  t.after(()=>disposeObject(scene));
  const body=scene.getObjectByName('wpld14_body')!;
  finishCoachwork(body,v.id);
  fitLampAssemblies(body,v);
  shapeSideProfile(body,v);
  body.updateWorldMatrix(true,true);
  const paint=body.children.find(c=>c instanceof T.Mesh && c.material.name==='Paint_wpld14')!;
  const {halfBase,bump,radius,width,halfTrack}=v.suspension!;
  const ray=new T.Raycaster();
  for (const [height,start,end] of [[.42,-1.46,-.70],[.29,-1.46,-1.23],[.19,-1.46,-1.26]]) {
    for (let z=start;z<end;z+=.02) {
      const depths=[1,-1].map(side=>{
        ray.set(new T.Vector3(side,body.position.y+height,z),new T.Vector3(-side,0,0));
        return ray.intersectObject(paint)[0]?.distance;
      });
      assert.ok(depths.every(d=>d<.33) && Math.abs(depths[0]-depths[1])<.002,'cab gap at '+z);
    }
  }
  const p=(paint as T.Mesh).geometry.attributes.position;
  const up=new T.Vector3(0,1,0), point=new T.Vector3();
  for (let i=0;i<p.count;i++) {
    const z=p.getZ(i)+halfBase;
    if (Math.abs(z)>radius+width) continue;
    for (const turn of [-.45,0,.45]) {
      point.set(Math.abs(p.getX(i))-halfTrack,p.getY(i)-bump,z).applyAxisAngle(up,turn);
      assert.ok(Math.abs(point.x)>=width*.455 || Math.hypot(point.y,point.z)>=radius*.96);
    }
  }
});
