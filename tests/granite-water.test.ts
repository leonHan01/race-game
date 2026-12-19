import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { terrainSurface } from '../src/simulation/free-roam.ts';
import { trailX } from '../src/simulation/mountain.ts';
import { hollows, trailWear } from '../src/simulation/trail-wear.ts';

const terrain = (x: number, z: number) => terrainSurface(x, z, false, true);
const near = (a: number, b: number) => assert.ok(Math.abs(a-b) < .0001, a + ' vs ' + b);

test('hollows retain water only below a closed rim and wheel contacts follow the replacement triangles', () => {
  const root = new THREE.Group(), world = buildFreeWorld(root, MOUNTAIN);
  const tiles = root.children.filter(o => o.name === 'free-terrain');
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
  try {
    const pools = (root.getObjectByName('granite-pools') as THREE.Mesh).geometry.attributes.position;
    assert.ok(pools.count > 0 && pools.count < hollows.length * 6);
    for (let i = 0; i < pools.count; i += 6) {
      const x = pools.getX(i), z = pools.getZ(i), level = pools.getY(i);
      let depth = 0;
      for (let j = 0; j <= 6; j++) for (let k = 0; k <= 8; k++) {
        const h = terrain(x+j/2, z+k/2);
        if (!j || !k || j === 6 || k === 8) assert.ok(h > level);
        depth = Math.max(depth,level-h);
      }
      assert.ok(depth > .01 && depth < .08);
    }
    for (const [s,d] of hollows) {
      const x = trailX(-s)+d;
      assert.ok(trailWear(x,-s) < -.055 && trailWear(x,-s,true) > .7);
    }
    for (const z of [-8.12,-17.24,-191.92,-192.07,-544.32,-692.18,952.31,-8.12]) {
      world.update(0,z,false);
      root.updateMatrixWorld();
      for (const d of [-8.1,-1.2,.07,1.1,5.3]) {
        const x = trailX(z)+d;
        ray.ray.origin.set(x,300,z);
        const hits = ray.intersectObjects(tiles);
        assert.equal(hits.length,1);
        near(hits[0].point.y,terrain(x,z));
      }
    }
  } finally { disposeObject(root); }
});

test('creek depth, boulder wakes and embedded shingle survive the quality switch', () => {
  const root = new THREE.Group(), world = buildFreeWorld(root, MOUNTAIN);
  const sky = new ScenicSky();
  try {
    world.update(0,-60,false);
    const water = root.children.filter(o => o.name === 'mountain-creek') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
    const mat = water[0].material;
    sky.bindSurface(mat);
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.match(shader.vertexShader,/streamInfo = hydro/);
    assert.match(shader.fragmentShader,/texture2D\(currentMap,/);
    assert.match(shader.fragmentShader,/diffuseColor.a \*=/);
    let wakes = 0, pools = 0;
    for (const mesh of water) {
      const { position: p, hydro } = mesh.geometry.attributes;
      for (let i = 0; i < p.count; i += 17) {
        near(hydro.getX(i),p.getY(i)-terrain(p.getX(i),p.getZ(i)+mesh.position.z));
        if (hydro.getX(i) > .22) pools++;
        if (hydro.getX(i) > 0 && hydro.getY(i) > .55) wakes++;
      }
    }
    assert.ok(wakes && pools);
    const batch = root.getObjectByName('granite-shingle') as THREE.InstancedMesh;
    const count = batch.count, m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (let i = 0; i < count; i += 11) {
      batch.getMatrixAt(i,m);
      v.setFromMatrixPosition(m).add(batch.position);
      near(v.y,terrain(v.x,v.z));
    }
    world.update(0,-60,true);
    assert.equal(batch.count,count/2);
  } finally { disposeObject(root); disposeObject(sky); }
});
