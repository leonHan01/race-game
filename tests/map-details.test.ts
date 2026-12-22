import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OFFROAD_STAGES, freeStage } from '../src/content/free-roam.ts';
import { STAGES, DOWNHILL_STAGES } from '../src/content/stages.ts';
import { ARCHIVED_STAGES } from '../src/content/archived-stages.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { mapGeometry, roadsideDetails } from '../src/render/map-details.ts';
import { freeDetails } from '../src/render/free-details.ts';
import { buildIndoorVenue } from '../src/render/venue.ts';
import { buildFlightLandscape } from '../src/render/flight-landscape.ts';
import { roadsideCanopy } from '../src/render/vegetation.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import models from '../src/render/generated/map-details.json' with { type: 'json' };

test('map collection keeps Blender exports indexed, coloured and within their source dimensions', () => {
  for (const key of Object.keys(models) as (keyof typeof models)[]) {
    const g = mapGeometry(key);
    const { position, color } = g.attributes;
    assert.equal(position.count,color.count);
    assert.ok(position.array.every(Number.isFinite) && color.array.every(Number.isFinite));
    assert.ok(g.index!.count > 0 && g.index!.count % 3 === 0);
    assert.ok(g.index!.array.every(n => n < position.count));
    g.computeBoundingBox();
    if (['sandbar','shelf','reedbed'].includes(key)) assert.ok(g.boundingBox!.max.y < 1);
    if (['generator','pallet','seat'].includes(key)) assert.ok(g.boundingBox!.max.x < .55);
    g.dispose();
  }
});

test('map details cover all routes and avoid the other side of tight bends', () => {
  const used = new Set<string>();
  const matrix = new THREE.Matrix4();
  // The depot, volcanic rocks and park marquee now only appear on archived layouts.
  for (const source of [...STAGES, ...DOWNHILL_STAGES, ...FLIGHT_STAGES, ...ARCHIVED_STAGES]) {
    const stage = landscapeStage(source,'auto');
    const track = new Track(source), root = new THREE.Group();
    try {
      if (source.venue) buildIndoorVenue(root,track);
      else if (source.flight) buildFlightLandscape(root,track);
      else {
        // A level test bed isolates clearance from slope and bridge exclusions.
        const batches = roadsideDetails(root,track,stage,()=>0,()=>Infinity,()=>{});
        for (const {mesh,count} of batches) {
          assert.ok(count && count <= mesh.instanceMatrix.count, stage.id);
          const pos = mesh.geometry.attributes.position;
          let radius = 0;
          for (let i=0; i<pos.count; i++) radius = Math.max(radius,Math.hypot(pos.getX(i),pos.getZ(i)));
          for (let i=0; i<count; i+=7) {
            mesh.getMatrixAt(i,matrix);
            const [x,,z] = matrix.elements.slice(12);
            const p = track.project(x,z);
            const scale = new THREE.Vector3().setFromMatrixScale(matrix);
            assert.ok(Math.hypot(x-p.x,z-p.z) >= track.shoulderEdge + radius*scale.x,stage.id);
          }
        }
      }
      const parts = new Set<string>();
      root.traverse(o => {
        if (o instanceof THREE.InstancedMesh && o.count && Object.hasOwn(models,o.geometry.name))
          parts.add(o.geometry.name);
      });
      assert.ok(parts.size,stage.id);
      parts.forEach(p=>used.add(p));
    } finally { disposeObject(root); }
  }
  for (const stage of [...OFFROAD_STAGES,freeStage(true),freeStage(false)]) {
    const root = new THREE.Group(), update = freeDetails(root,stage);
    try {
      const snapshot = () => root.children.map(o => {
        const mesh = o as THREE.InstancedMesh;
        if (mesh.count) used.add(mesh.geometry.name);
        return mesh.instanceMatrix.array.slice(0,mesh.count*16);
      });
      update(0,-32,false);
      const before = snapshot();
      assert.ok(before.some(a=>a.length),stage.id);
      update(0,-32,true);
      snapshot().forEach((a,i)=>assert.ok(a.length<=before[i].length));
      update(10000000,-5000000,false);
      update(0,-32,false);
      assert.deepEqual(snapshot(),before);
    } finally { disposeObject(root); }
  }
  assert.deepEqual(used,new Set(Object.keys(models)));
});

test('Blender habitat shaders keep seasonal crowns and flight ripples separate from spruce and cascades', () => {
  const stage = landscapeStage(STAGES.find(s=>s.id==='meadow')!,'auto');
  const crown = roadsideCanopy(stage);
  assert.equal(crown.name,'broadleaf');
  assert.equal(crown.attributes.uv.count,crown.attributes.position.count);
  assert.ok(crown.index!.count/3 <= 140);
  crown.dispose();
  const sky = new ScenicSky();
  try {
    for (const [name,key,sampler] of [['water','aerial','currentMap'],['foliage','broadleaf','branchAtlas']]) {
      const mat = new THREE.MeshStandardMaterial({name});
      mat.userData[key] = true;
      sky.bindSurface(mat);
      const shader = {...THREE.ShaderLib.standard, uniforms:{}} as THREE.WebGLProgramParametersWithUniforms;
      mat.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
      assert.ok(shader.uniforms[sampler]);
      assert.ok(shader.fragmentShader.includes('texture2D('+sampler+','));
      assert.ok(!shader.vertexShader.includes('attribute vec4 hydro'));
      mat.dispose();
    }
  } finally { disposeObject(sky); }
});
