import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fairWingSurface } from '../src/render/wing-surface.ts';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../src/render/dispose.ts';
import { finishCoachwork, finishPaintNormals } from '../src/render/finish-panels.ts';

const segments = 24;
const stride = segments+1;
function wing(end: number) {
  const g = new THREE.PlaneGeometry(.6,.6,segments,segments);
  const p = g.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    // A curved shoulder with a diagonal ripple spanning several triangles.
    const wave = .004*Math.sin(65*x+39*y)*Math.exp(-16*(x*x+y*y));
    p.setXYZ(i,.75+x,.7+y,end*(2.1-.5*x*x+wave));
  }
  g.computeVertexNormals();
  return g;
}

// Compare changes of slope along entire strips, including both diagonals.
// A locally quadratic shoulder has constant second differences.
function ripple(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  let energy = 0;
  for (let y=4; y<segments-3; y++) for (let x=4; x<segments-3; x++) {
    for (const step of [1,stride,stride+1,stride-1]) {
      const i = y*stride+x;
      energy += (p.getZ(i-step)-3*p.getZ(i)+3*p.getZ(i+step)-p.getZ(i+2*step))**2;
    }
  }
  return energy;
}

test('fairing removes short ripples across a whole wing and holds the perimeter', () => {
  for (const end of [-1,1]) {
    const g = wing(end);
    const p = g.attributes.position, original = p.clone(), uv = g.attributes.uv.clone();
    const strength = new Float32Array(p.count).fill(1);
    const before = ripple(g);
    fairWingSurface(g,strength,[6,6]);
    assert.ok(ripple(g)<before*.5);
    const delta = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i=0; i<p.count; i++) {
      const x = i%stride, y = Math.floor(i/stride);
      delta.fromBufferAttribute(p,i).sub(v.fromBufferAttribute(original,i));
      assert.ok(delta.length()<.00601);
      if (!x || !y || x===segments || y===segments) assert.equal(delta.length(),0);
    }
    assert.deepEqual(g.attributes.uv.array,uv.array);
    g.dispose();
  }
});

test('closed and open ends respect independent travel limits and preserve the lens opening', () => {
  for (const end of [-1,1]) {
    const g = wing(end);
    const p = g.attributes.position, before = p.clone();
    const hole = 10*stride+11;
    const index = g.index!.array, triangles: number[] = [];
    const lip = new Set<number>();
    for (let k=0; k<index.length; k+=3) {
      const face = [index[k],index[k+1],index[k+2]];
      if (face.includes(hole)) face.forEach(i=>lip.add(i));
      else triangles.push(...face);
    }
    g.setIndex(triangles);
    const strength = new Float32Array(p.count).fill(1);
    fairWingSurface(g,strength,[0,2]);
    finishPaintNormals(g,strength);
    let max = 0;
    for (let i=0; i<p.count; i++) {
      const distance = new THREE.Vector3().fromBufferAttribute(p,i)
        .distanceTo(new THREE.Vector3().fromBufferAttribute(before,i));
      if (lip.has(i)) assert.equal(distance,0);
      max = Math.max(max,distance);
      assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i).length()-1)<1e-6);
    }
    if (end<0) assert.equal(max,0);
    else assert.ok(max>.0001 && max<.00201);
    g.dispose();
  }
});

// Measure the bend across every neighbouring pair of triangles on the actual
// wings, independently of the shading normals and of any chosen camera.
test('P7 and SU7 have smoother adjoining faces on all four wings, without inverted faces', async () => {
  for (const id of ['p7','su7']) {
    const file = new URL('../public/electric/'+id+'.glb',import.meta.url);
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
    try {
      const body = scene.getObjectByName(id+'_body')!;
      const mesh = body.children.find(m=>m instanceof THREE.Mesh && m.material.name==='Paint_'+id) as THREE.Mesh;
      const p = mesh.geometry.attributes.position, original = p.clone(), index = mesh.geometry.index!.array;
      finishCoachwork(body,id);
      const edges = new Map<number,[THREE.Vector3, THREE.Vector3]>();
      const wings = Array.from({length:4},()=>({before:0,after:0,count:0}));
      const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
      function face(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number) {
        a.fromBufferAttribute(pos,index[k]);
        b.fromBufferAttribute(pos,index[k+1]);
        c.fromBufferAttribute(pos,index[k+2]);
        return new THREE.Vector3().crossVectors(b.sub(a),c.sub(a)).normalize();
      }
      for (let k=0; k<index.length; k+=3) {
        const before = face(original,k), after = face(p,k);
        if (!before.lengthSq()) continue;
        assert.ok(before.dot(after)>0,id+' inverted face '+k/3);
        for (let j=0; j<3; j++) {
          const i = index[k+j], l = index[k+(j+1)%3];
          const x = (original.getX(i)+original.getX(l))/2, z = (original.getZ(i)+original.getZ(l))/2;
          if (Math.abs(x)<.55 || Math.abs(z)<1.65) continue;
          const key = Math.min(i,l)*p.count+Math.max(i,l), other = edges.get(key);
          if (!other) { edges.set(key,[before,after]); continue; }
          if (before.dot(other[0])<.9) continue; // Intentional hard returns.
          const wing = wings[Number(x>0)+2*Number(z>0)];
          wing.before += before.distanceToSquared(other[0]);
          wing.after += after.distanceToSquared(other[1]);
          wing.count++;
        }
      }
      for (const wing of wings) {
        assert.ok(wing.count>100 && wing.after<wing.before,id+' adjacent faces');
      }
    } finally { disposeObject(scene); }
  }
});
