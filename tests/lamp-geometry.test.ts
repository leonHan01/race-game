import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../src/render/dispose.ts';
import { addProjector } from '../src/render/lamp-geometry.ts';
import { mapLampProfiles } from '../src/render/lamp-profile.ts';
import { vehicleSurface } from '../src/render/vehicle-geometry.ts';
import { finishLamp } from '../src/render/vehicle-lamps.ts';

test('projector glass meets the retaining ring and stands proud of the recessed reflector', () => {
  const parts: THREE.BufferGeometry[] = [];
  addProjector((_,g) => parts.push(g),.71,.93,.05,-2.18);
  const [housing,bowl,collar,glass] = parts;
  const vertex = (g: THREE.BufferGeometry,i: number,key='position') =>
    new THREE.Vector3().fromBufferAttribute(g.attributes[key],i);
  for (let i=0; i<=16; i++) {
    assert.ok(vertex(housing,i*3).distanceTo(vertex(bowl,i*4+3))<1e-6);
    assert.ok(vertex(bowl,i*4).distanceTo(vertex(collar,i*3+2))<1e-6);
    assert.ok(vertex(glass,51+((24-i)%16)).distanceTo(vertex(collar,i*3))<1e-6);
  }
  assert.ok(vertex(glass,0).z < vertex(bowl,3).z-.004);
  assert.ok(vertex(bowl,0).z > vertex(bowl,3).z+.012);
  for (const g of [housing,bowl,collar]) {
    const stride = g.attributes.position.count/17;
    for (let j=0; j<stride; j++) {
      assert.ok(vertex(g,j,'normal').distanceTo(vertex(g,j+16*stride,'normal'))<1e-6);
    }
  }
  for (const part of parts) part.dispose();
});

test('thin annular bevels and solid polygon caps without a centre vertex remain distinct', () => {
  const ring = new THREE.RingGeometry(.095,.1,48);
  const cap = new THREE.ShapeGeometry(new THREE.Shape(Array.from({length:13},(_,i) =>
    new THREE.Vector2(.1*Math.cos(i*2*Math.PI/13),.1*Math.sin(i*2*Math.PI/13)))));
  for (const g of [ring,cap]) {
    mapLampProfiles(g);
    assert.equal(g.attributes.lampProfile.getZ(0),1);
    assert.ok(Math.abs(g.attributes.lampProfile.getW(0)-(g===ring ? .95 : 0))<.005);
    g.dispose();
  }
});

test('four-rail rear bridges retain a bright centre through a bend and at both ends', () => {
  const g = vehicleSurface(18,3,(u,v) => [1.6*u-.8,.75+.04*v+.003*Math.sin(2*Math.PI*u),2-.17*(2*u-1)**4]);
  mapLampProfiles(g);
  const q = g.attributes.lampProfile;
  for (let i=0; i<q.count; i++) {
    assert.ok(Math.abs(q.getZ(i)-.25)<.005);
    assert.ok(Math.abs(q.getX(i)-(2*(i%4)/3-1))<.005);
  }
  g.dispose();
});

test('M4 LMGT3 authored LED strips retain their mesh and per-vertex colours on both sides', async () => {
  const file = readFileSync(new URL('../public/sports/m4.glb',import.meta.url));
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
  try {
    const found = new Set<string>();
    scene.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh) || !['Daylight','Brake'].includes(mesh.material.name)) return;
      const g: THREE.BufferGeometry = mesh.geometry;
      const {position:raw,color} = g.attributes;
      const before = raw.clone(), oldCount = g.index!.count;
      finishLamp(mesh.material,g);
      const {position,normal,lampProfile} = g.attributes;
      for (const attr of Object.values(g.attributes)) assert.equal(attr.count,position.count);
      // The import already contains the curved lens surfaces. Adding a
      // second skin over those triangles would obscure the LED guides.
      assert.equal(g.index!.count,oldCount,mesh.material.name);
      assert.deepEqual(position.array,before.array);
      assert.deepEqual(g.attributes.color.array,color.array);
      const sides = new Set<number>();
      const v = new THREE.Vector3();
      for (let i=0; i<position.count; i++) {
        assert.ok(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001,'M4 lamp normal');
        assert.ok(Number.isFinite(lampProfile.getX(i)+lampProfile.getY(i)),'M4 lamp profile');
        if (Math.abs(position.getX(i))>.3) sides.add(Math.sign(position.getX(i)));
      }
      assert.equal(sides.size,2);
      finishLamp(mesh.material,g);
      assert.equal(g.attributes.position,position);
      found.add(mesh.material.name);
    });
    assert.deepEqual(found,new Set(['Daylight','Brake']));
  } finally {
    disposeObject(scene);
  }
});

test('a flat rear ribbon gains depth between its original end caps only', () => {
  const strip = vehicleSurface(8,1,(u,v) => [.3+u*.3,.71+.018*v,2]);
  const brake = new THREE.MeshStandardMaterial({name:'Brake'});
  finishLamp(brake,strip);
  const {position:p} = strip.attributes;
  assert.equal(p.count,27);
  for (let i=0; i<9; i++) {
    assert.equal(p.getZ(2*i),2);
    assert.equal(p.getZ(2*i+1),2);
    assert.ok(Math.abs(p.getZ(18+i)-(i===0 || i===8 ? 2 : 2.0016))<1e-6);
  }
  strip.dispose();
  brake.dispose();
});
