import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOUNTAIN } from '../src/content/free-roam.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { bankDistance, SUMMIT_Z, trailX } from '../src/simulation/mountain.ts';
import { climbPosts, climbTrails, inClimbPark } from '../src/simulation/climb-trails.ts';
import { terrainSurface } from '../src/simulation/free-roam.ts';

test('Granite Pass markers, trail shading and recycled vegetation stay anchored to the mountain', () => {
  const root = new THREE.Group(), sky = new ScenicSky();
  const world = buildFreeWorld(root, MOUNTAIN);
  const mesh = (name: string) => root.getObjectByName(name) as THREE.InstancedMesh;
  const m = new THREE.Matrix4();
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < .0001);
  try {
    world.update(0, 0, false);
    const flags = mesh('granite-pennants');
    assert.equal(flags.count, 2 * (1 - SUMMIT_Z / 27));
    assert.equal(mesh('climb-pennants').count, climbPosts.length);
    assert.equal(mesh('winch-eyes').count, climbPosts.length);
    for (let i = 0; i < flags.count; i++) {
      flags.getMatrixAt(i, m);
      const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(m);
      near(Math.abs(x - trailX(z)), 5.8);
      near(y, terrainSurface(x, z, false, true));
    }
    for (const name of ['granite-refuge', 'granite-station']) {
      const site = mesh(name);
      site.getMatrixAt(0, m);
      const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(m);
      near(y, terrainSurface(x, z, false, true));
      assert.ok(Math.abs(x - trailX(z)) > 9 && bankDistance(x, z) > 4);
    }
    const material = mesh('free-terrain').material as THREE.MeshStandardMaterial;
    sky.bindSurface(material);
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.match(shader.vertexShader, /roadSection = trail/);
    assert.match(shader.fragmentShader, /float rutMask/);
    const trees = root.children.filter(o => o.name === 'mountain-spruce') as THREE.InstancedMesh[];
    const first = trees.map(t => t.instanceMatrix.array.slice(0, t.count * 16));
    assert.ok(first.some(row => row.length));
    for (const z of [0, -193, SUMMIT_Z, 2750, 0]) {
      world.update(trailX(z), z, true);
      for (const t of trees) for (let i = 0; i < t.count; i++) {
        t.getMatrixAt(i, m);
        const p = new THREE.Vector3().setFromMatrixPosition(m).add(t.position);
        assert.ok(!inClimbPark(p.x, p.z) && Math.abs(p.x - trailX(p.z)) > 9);
      }
      for (const tile of root.children.filter(o => o.name === 'free-terrain') as THREE.Mesh[]) {
        const { position, trail } = tile.geometry.attributes;
        for (let i = 0; i < position.count; i += 64) {
          const x = position.getX(i) + tile.position.x, z = position.getZ(i) + tile.position.z;
          near(trail.getX(i), x - trailX(z));
          near(trail.getY(i), bankDistance(x, z));
        }
      }
    }
    world.update(0, 0, false);
    trees.forEach((t, i) => assert.deepEqual(t.instanceMatrix.array.slice(0, t.count * 16), first[i]));
  } finally { disposeObject(root); disposeObject(sky); }
});

test('rock faces meet across tile edges and the roadside forest survives detail changes', () => {
  const root = new THREE.Group(), world = buildFreeWorld(root, MOUNTAIN);
  const batches = (name: string) => root.children.filter(o => o.name === name) as THREE.InstancedMesh[];
  const total = (name: string) => batches(name).reduce((n, o) => n + o.count, 0);
  const point = new THREE.Vector3(), m = new THREE.Matrix4();
  try {
    world.update(0, -1, false);
    const tiles = root.children.filter(o => o.name === 'free-terrain') as THREE.Mesh<THREE.PlaneGeometry>[];
    const shared = new Map<string, number[]>();
    let steep = 0, seams = 0;
    for (const tile of tiles) {
      const { position, color } = tile.geometry.attributes;
      const last = tile.geometry.parameters.widthSegments, stride = last + 1;
      for (let j = 0; j <= last; j++) for (let i = 0; i <= last; i++) {
        const n = j * stride + i;
        if (i && Math.abs(position.getY(n) - position.getY(n - 1)) > 3) steep++;
        if (i && i < last && j && j < last) continue;
        point.fromBufferAttribute(position, n).add(tile.position);
        const key = point.x + ',' + point.z;
        const samples = [point.y, color.getX(n), color.getY(n), color.getZ(n)];
        const other = shared.get(key);
        if (other) { assert.deepEqual(samples, other); seams++; }
        else shared.set(key, samples);
      }
    }
    assert.ok(seams > 2000 && steep > 2000);
    const layers = ['free-vegetation', 'mountain-spruce', 'mountain-talus', 'mountain-scarp'];
    const counts = layers.map(total);
    assert.ok(counts[0] > 4000 && counts[1] > 350 && counts[2] > 300 && counts[3] > 100);
    for (const name of ['free-vegetation', 'mountain-talus', 'mountain-scarp']) {
      for (const mesh of batches(name)) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        point.setFromMatrixPosition(m).add(mesh.position);
        const d = Math.abs(point.x - trailX(point.z));
        if (name === 'mountain-scarp') {
          assert.ok(d > 22);
          if (inClimbPark(point.x, point.z)) assert.equal(point.x, (climbTrails[0].x + climbTrails[1].x) / 2);
        } else {
          assert.ok(!inClimbPark(point.x, point.z));
          assert.ok(d > (name === 'free-vegetation' ? 9.9 : 5.4));
        }
      }
    }
    world.update(0, -1, true);
    const light = layers.map(total);
    assert.ok(light.every((n, i) => n > 0 && n < counts[i]));
    world.update(0, SUMMIT_Z, true);
    world.update(0, -1, false);
    assert.deepEqual(layers.map(total), counts);
  } finally { disposeObject(root); }
});
