import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import traces from '../src/content/door-traces.json' with {type:'json'};
import { getVehicle, roadAssetPath, PROCEDURAL_VEHICLES, VEHICLES, OFFROAD_VEHICLES } from '../src/content/vehicles.ts';
import { BodyMud } from '../src/render/body-mud.ts';
import { finishDoors } from '../src/render/door-finish.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { cutPath, partition } from '../src/render/showroom-cut.ts';
import { applySpray } from '../src/render/vehicle-spray.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

// Inspect Three's own shader templates and the indexed meshes on the CPU.
function shaderFor(material: THREE.Material) {
  const shader = {...THREE.ShaderLib.physical, uniforms:{}} as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  return shader;
}

async function load(id: string) {
  const vehicle = getVehicle(id);
  const path = vehicle.suspension ? '/offroad/'+id : roadAssetPath(vehicle);
  const bytes = readFileSync(new URL('../public'+path+'.glb',import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const key = vehicle.edition ?? id;
  const body = scene.getObjectByName(key+'_body')!;
  const batch = (name: string) => body.children.find(m => m instanceof THREE.Mesh &&
    m.material.name===name) as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  return {body,scene,batch,vehicle,paint:batch('Paint_'+key)};
}

test('door traces use local side views, ordered from belt to sill', () => {
  // Retired shells can still supply curve data for other bodies.
  const active = new Set<string>([...VEHICLES, ...OFFROAD_VEHICLES].map(v => v.edition ?? v.id));
  for (const [id,[wheels,...edges]] of Object.entries(traces)) {
    if (active.has(id)) assert.ok(readFileSync(new URL('../public/showroom/'+id+'-s.webp',import.meta.url)).length>0);
    assert.equal(wheels.length,2);
    assert.notEqual(wheels[0],wheels[1]);
    assert.ok(edges.length===2 || edges.length===3);
    for (const edge of edges) {
      assert.equal(edge.length,7,id);
      assert.ok(edge[1]>edge[0],id);
    }
    const direction = Math.sign(wheels[1]-wheels[0]);
    for (let i=2;i<7;i++) {
      const [front,back,post] = edges.map(edge=>edge[i]*direction);
      assert.ok(front<back && (!edges[2] || front<post && post<back),id);
    }
  }
});

test('photo curves retain their shoulders, smooth tangents and independent centre seams', async () => {
  for (const id of ['su7','m4','wrangler','gtr','veyron','mega','strata']) {
    const {body,scene,paint,vehicle} = await load(id);
    const shape = finishDoors(body,vehicle)!;
    const {front,back,curves,limits} = shape;
    if (id==='m4') assert.equal(shaderFor(paint.material).uniforms.doorCurve,undefined);
    const dt = [.2,.3,.3,.2];
    function knots(base: number) {
      const s = curves.slice(base,base+4);
      const z = s.map(c=>c.x);
      for (const [i,c] of s.entries()) {
        const at = (u: number)=>c.x+u*(c.y+u*(c.z+u*c.w));
        const end = at(1);
        if (i===3) z.push(end);
        else {
          assert.ok(Math.abs(end-s[i+1].x)<1e-8,id);
          assert.ok(Math.abs((c.y+2*c.z+3*c.w)/dt[i]-s[i+1].y/dt[i+1])<1e-7,id);
        }
        for (let j=1;j<20;j++) {
          const value = at(j/20);
          assert.ok(value>=Math.min(c.x,end)-1e-8 && value<=Math.max(c.x,end)+1e-8,id);
        }
      }
      return z;
    }
    const a = knots(0), b = knots(4), m = knots(8);
    assert.equal(a[0],front.y);
    assert.equal(b[0],back.y);
    assert.equal(m[0],limits.y);
    assert.ok(a.every((v,i)=>v<b[i] && (m[i]===10 || v<m[i] && m[i]<b[i])),id);
    if (id==='su7') {
      assert.ok(b[1]>b[0]+.035 && b[2]<b[0] && b[4]<b[0]-.35);
      assert.ok(m[2]<m[0]-.05 && m[4]>m[2]);
    }
    if (id==='gtr' || id==='m4') assert.ok(b[1]>b[0] && b[2]>b[3] && b[3]>b[4]);
    if (id==='wrangler') assert.ok(Math.abs(a[1]-a[3])<.005 && b[1]>b[2]);
    if (id==='mega') assert.ok(Math.max(...a)-Math.min(...a)<.06);
    if (id==='veyron') assert.ok(b[4]<b[0]-.25);
    if (id==='strata') assert.ok(b[2]<1.03 && b[3]<.91 && a[3]>-.91);
    disposeObject(scene);
  }
});

test('formed door skins follow the sill and belt in both procedural detail levels', () => {
  for (const vehicle of PROCEDURAL_VEHICLES.filter(v=>v.mode==='car')) {
    for (const detail of ['player','rival'] as const) {
      const body = buildVehicleBody(vehicle,createVehicleMaterials('#fff','#222',detail),detail);
      const paint = body.getObjectByName('vehicle-paint') as THREE.Mesh;
      const {uniforms} = shaderFor(paint.material);
      const a = uniforms.doorFront.value, b = uniforms.doorBack.value, q = uniforms.doorLimits.value;
      assert.ok(a.w>q.x && b.w>q.x && a.x<b.x && a.y<b.y,vehicle.id);
      const second = ['swift','coast','summit','relay'].includes(vehicle.id);
      assert.equal(q.y>a.y && q.y<b.y,second,vehicle.id);
      assert.ok(q.w>.002 && q.w<.004);
      disposeObject(body);
    }
  }
});

test('paired sweeps leave the trim batch without changing paint, UVs or intake trim', async () => {
  for (const id of ['aventador','m4','m4pixel','su7','g63','model3']) {
    const {body,scene,batch,vehicle,paint} = await load(id);
    const trim = batch(id==='su7' ? 'Satin trim' : 'Recess').geometry;
    const before = trim.index!, indices = paint.geometry.index, uv = paint.geometry.attributes.uv;
    const shape = finishDoors(body,vehicle)!;
    if (id.startsWith('m4') || body.userData.ccRoad) assert.ok(trim.index===before,id+' imported gaps');
    else assert.ok(trim.index!.count<before.count,id);
    assert.equal(trim.index!.count%3,0);
    assert.equal(paint.geometry.index,indices);
    assert.equal(paint.geometry.attributes.uv,uv);
    const kept = trim.index;
    finishDoors(body,vehicle);
    assert.equal(trim.index,kept);
    const {uniforms} = shaderFor(paint.material);
    const front = shape.front, back = shape.back;
    if (id.startsWith('m4') || body.userData.ccRoad) assert.equal(uniforms.doorFront,undefined,id);
    else assert.equal(uniforms.doorFront.value,front,id);
    assert.ok(front.y<0 && back.y>0 && front.x<back.x,id);
    if (id==='aventador') {
      assert.ok(back.y>.36 && back.y<.40 && Math.abs(back.x-.356)<.01);
      const p = trim.attributes.position;
      const intake = (i: number) => p.getZ(i)>.78 && p.getZ(i)<.9 && p.getY(i)>.25;
      assert.equal(kept!.array.filter(intake).length,before.array.filter(intake).length);
    }
    disposeObject(scene);
  }
});

test('door relief survives mud, decal and clearcoat composition without duplicate shader hooks', () => {
  const vehicle = getVehicle('swift');
  const materials = createVehicleMaterials('#fff','#123');
  const body = buildVehicleBody(vehicle,materials);
  const mud = new BodyMud();
  mud.bind(body,vehicle);
  const paint = (body.getObjectByName('vehicle-paint') as THREE.Mesh).material;
  applySpray(paint,'endurance',false,()=>new THREE.Texture());
  const {vertexShader,fragmentShader,uniforms} = shaderFor(paint);
  assert.match(vertexShader,/vDoorSkin = vec4\(position/);
  assert.ok(uniforms.bodyMudMap && uniforms.sprayMap && uniforms.doorLimits);
  assert.equal(fragmentShader.match(/float sealDoor =/g)?.length,1);
  assert.ok(fragmentShader.indexOf('float sealDoor =')>fragmentShader.indexOf('vec4 sprayInk ='));
  assert.match(fragmentShader,/normal-foldDoor/);
  assert.match(fragmentShader,/clearcoatNormal-foldDoor/);
  assert.match(fragmentShader,/material.clearcoat \*= 1.-sealDoor/);
  assert.notEqual(paint.customProgramCacheKey(),materials.paint.customProgramCacheKey());
  disposeObject(body);
  mud.map.dispose();
});

test('the exposed hem has a raised seal and the contact shadow returns on closing', () => {
  const vehicle = getVehicle('summit');
  const body = buildVehicleBody(vehicle,createVehicleMaterials('#fff','#112'));
  const paint = body.getObjectByName('vehicle-paint') as THREE.Mesh;
  const contact = shaderFor(paint.material).uniforms.doorClosed;
  const move = showroomDoors(body,vehicle);
  move(1);
  assert.equal(contact.value,0);
  const cards = body.getObjectsByProperty('name','showroom-door-trim') as THREE.Mesh[];
  assert.equal(cards.length,4);
  const bulb = new THREE.Color('#303438');
  for (const card of cards) {
    const {position,color} = card.geometry.attributes;
    assert.equal(position.count,color.count);
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(color.array.some((r,i)=>i%3===0 && Math.abs(r-bulb.r)<1e-6));
  }
  move(0);
  assert.equal(contact.value,1);
  disposeObject(body);
});

test('carbon and camouflage skins share the door profile, open tubes carry split collars', async () => {
  for (const [id,name] of [['one1','Graphite'],['broncor','Dazzle grey'],['raptor','']]) {
    const {body,scene,batch,vehicle,paint} = await load(id);
    finishDoors(body,vehicle);
    const {uniforms} = shaderFor(paint.material);
    if (name) {
      assert.ok(uniforms.doorLimits);
      const insert = batch(name);
      assert.equal(shaderFor(insert.material).uniforms.doorLimits.value,uniforms.doorLimits.value);
      if (id==='broncor') {
        showroomDoors(scene,vehicle)(1);
        for (const side of ['left','right']) {
          const panel = body.getObjectByName('showroom-door-front-'+side)!.children[0];
          const cards = panel.getObjectsByProperty('name','showroom-door-trim') as THREE.Mesh[];
          assert.equal(cards.length,1);
          const {position,color} = cards[0].geometry.attributes;
          const bulb = new THREE.Color('#303438');
          let high = -Infinity;
          for (let i=0;i<position.count;i++) {
            if (Math.abs(color.getX(i)-bulb.r)<1e-6) high = Math.max(high,position.getY(i));
          }
          // The painted lower panel ends well below the camouflage inserts.
          assert.ok(high>.85,side+' upper seal '+high);
        }
      }
    } else {
      assert.equal(uniforms.doorLimits,undefined);
      const collars = body.getObjectByName('gate-collars') as THREE.Mesh;
      collars.geometry.computeBoundingBox();
      const box = collars.geometry.boundingBox!;
      assert.ok(box.min.x<-.65 && box.max.x>.65 && box.min.z>-.55 && box.max.z<.49);
    }
    disposeObject(scene);
  }
});

test('the sedan has a second hinged door per side and single-seaters keep their sidepods', async () => {
  const {scene,body,vehicle,paint} = await load('su7');
  finishDoors(body,vehicle);
  const {doorLimits,doorBack} = shaderFor(paint.material).uniforms;
  assert.ok(doorBack.value.y-doorLimits.value.y>.6);
  showroomDoors(scene,vehicle)(1);
  assert.equal(body.getObjectsByProperty('name','showroom-door-trim').length,4);
  disposeObject(scene);
  const formula = await load('f12022');
  const original = formula.paint.material.onBeforeCompile;
  finishDoors(formula.body,formula.vehicle);
  assert.equal(formula.paint.material.onBeforeCompile,original);
  disposeObject(formula.scene);
});

test('a concave cut can enter and leave one coarse face without losing paint or UVs', () => {
  const source = new THREE.PlaneGeometry(2,2).rotateY(Math.PI/2);
  const edge = cutPath('y',1,[[-1,1.2],[-.5,0],[0,1.2],[.5,0],[1,1.2]]);
  const split = partition(source,[[]],0,undefined,[],[[edge]]);
  const uv = split.expand(source.attributes.uv);
  function area(indices: number[]) {
    let total = 0;
    for (let i=0;i<indices.length;i+=3) {
      const [a,b,c] = indices.slice(i,i+3).map(split.point);
      total += new THREE.Triangle(a,b,c).getArea();
    }
    return total;
  }
  assert.ok(Math.abs(area(split.parts[0])-5/6)<1e-6);
  assert.ok(Math.abs(area(split.parts[0])+area(split.fixed)-4)<1e-6);
  for (const v of split.parts[0]) {
    const p = split.point(v);
    assert.ok(Math.abs(uv.getX(v)-(1-p.z)/2)<1e-6 && Math.abs(uv.getY(v)-(1+p.y)/2)<1e-6);
  }
  source.dispose();
});

// Intersect the actual hinged triangles in their unrotated body coordinates.
function section(geometry: THREE.BufferGeometry, axis: 'y'|'z', at: number) {
  const index = geometry.index!.array, position = geometry.attributes.position;
  const a = new THREE.Vector3(), b = a.clone();
  const other = axis==='y' ? 'z' : 'y';
  let min = Infinity, max = -Infinity;
  for (let i=0;i<index.length;i++) {
    a.fromBufferAttribute(position,index[i]);
    b.fromBufferAttribute(position,index[i%3===2 ? i-2 : i+1]);
    if ((a[axis]>at)===(b[axis]>at)) continue;
    const value = THREE.MathUtils.lerp(a[other],b[other],(at-a[axis])/(b[axis]-a[axis]));
    min = Math.min(min,value);
    max = Math.max(max,value);
  }
  return [min,max];
}

test('open skins match the closed shader on both sides, including sliding doors and centre joints', async () => {
  for (const id of ['su7','m4','mega','aventador','g63']) {
    const {body,vehicle,scene,paint} = await load(id);
    const shape = finishDoors(body,vehicle)!;
    const {front:a,back:b,limits:q,corners:c,curves} = shape;
    if (id!=='m4' && !body.userData.ccRoad) assert.equal(shaderFor(paint.material).uniforms.doorCurve.value,curves,id);
    const divided = q.y!==10;
    const count = paint.geometry.index!.count;
    const move = showroomDoors(scene,vehicle);
    assert.equal(finishDoors(body,vehicle),shape);
    move(1);
    function jamb(base: number,y: number) {
      const top = base===0 ? a.w : base===4 ? b.w : c.w;
      const rise = base===0 ? 0 : base===4 ? c.x : c.x*THREE.MathUtils.smoothstep(q.y,a.y,b.y);
      const t = (top-y)/(top-q.x-rise);
      const band = t<.2 ? 0 : t<.5 ? 1 : t<.8 ? 2 : 3;
      const u = (t-[0,.2,.5,.8][band])/[.2,.3,.3,.2][band];
      const p = curves[base+band];
      return p.x+p.y*u+p.z*u*u+p.w*u*u*u;
    }
    for (const side of ['left','right']) {
      for (const name of divided ? ['front','rear'] : ['front']) {
        const pivot = body.getObjectByName('showroom-door-'+name+'-'+side)!;
        const panel = pivot.children[0].children.find(m=>m instanceof THREE.Mesh &&
          m.material===paint.material) as THREE.Mesh;
        assert.ok(panel.geometry.attributes.uv===paint.geometry.attributes.uv,id+' shared UVs');
        for (const t of [.29,.41,.56,.73,.87]) {
          const y = THREE.MathUtils.lerp(q.x,Math.min(a.w,b.w),t);
          const [first,last] = section(panel.geometry,'y',y);
          assert.ok(Math.abs(first-jamb(name==='rear' ? 8 : 0,y))<.001,id+' '+name+' hinge '+t);
          assert.ok(Math.abs(last-jamb(divided && name==='front' ? 8 : 4,y))<.001,id+' '+name+' latch '+t);
        }
        const z = name==='rear' ? (q.y+b.x)/2 : (a.x+(divided ? q.y : b.x))/2;
        const [bottom] = section(panel.geometry,'z',z);
        assert.ok(Math.abs(bottom-q.x-c.x*THREE.MathUtils.smoothstep(z,a.x,b.x))<.001,id+' '+name+' sill');
        for (const front of [true,false]) {
          if (divided && front!==(name==='front')) continue;
          const radius = front ? c.y : c.z, base = front ? 0 : 4;
          const y = q.x+(front ? 0 : c.x)+radius*.25;
          const edge = section(panel.geometry,'y',y)[front ? 0 : 1];
          const slope = (jamb(base,y+.0001)-jamb(base,y-.0001))/.0002;
          const dz = (front ? 1 : -1)*(edge-jamb(base,y))/Math.hypot(1,slope);
          const dy = y-q.x-c.x*THREE.MathUtils.smoothstep(edge,a.x,b.x);
          const corner = Math.min(dz,dy)-Math.max(0,radius-Math.abs(dz-dy))**2/(4*radius);
          assert.ok(Math.abs(corner)<.001,id+' '+name+' rounded corner '+corner);
        }
      }
    }
    move(0);
    assert.deepEqual(paint.geometry.drawRange,{start:0,count});
    disposeObject(scene);
  }
});
