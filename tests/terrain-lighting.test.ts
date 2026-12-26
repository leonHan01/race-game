import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { freeStage, OFFROAD_STAGES } from '../src/content/free-roam.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { slopeCover, softenTerrain, terrainGeometry } from '../src/render/landforms.ts';
import { terrainSampler } from '../src/render/roadside.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { rootPatch, understoryMaterial, understoryPatch } from '../src/render/ecology.ts';
import { roadsideCanopy, sapling } from '../src/render/vegetation.ts';
import { getStage } from '../src/content/stages.ts';
import { marshSurface, terrainSurface } from '../src/simulation/free-roam.ts';
import { commitInstances } from '../src/render/instance-batch.ts';

test('recycled batches only upload populated instances and retain the full quality prefix', () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 8);
  mesh.setColorAt(0, new THREE.Color());
  try {
    commitInstances(mesh, 5);
    mesh.count = 2;
    assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: 80 }]);
    assert.deepEqual(mesh.instanceColor!.updateRanges, [{ start: 0, count: 15 }]);
    const range = mesh.instanceMatrix.updateRanges[0];
    mesh.instanceMatrix.clearUpdateRanges(); // WebGL consumes the range after upload.
    const version = mesh.instanceMatrix.version;
    commitInstances(mesh, 0);
    assert.equal(mesh.instanceMatrix.version, version);
    assert.ok(mesh.boundingSphere!.isEmpty());
    commitInstances(mesh, 1);
    assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: 16 }]);
    assert.equal(mesh.instanceMatrix.updateRanges[0], range);
    assert.deepEqual(mesh.instanceColor!.updateRanges, [{ start: 0, count: 3 }]);
    commitInstances(mesh, 8);
    assert.deepEqual(mesh.instanceMatrix.updateRanges, []);
    assert.deepEqual(mesh.instanceColor!.updateRanges, []);
    assert.ok(!mesh.boundingSphere!.isEmpty());
  } finally { disposeObject(mesh); }
});

test('terrain diagonals follow the contour and prop heights match both triangle splits', () => {
  const positions = [0, 0, 1, 1, 8, 1, 2, 3, 1, 0, 1, 0, 1, 0, 0, 2, 1, 0];
  const geometry = terrainGeometry(positions, positions.map(() => 1), 2, 1, new Float32Array(6).fill(1));
  try {
    assert.deepEqual([...geometry.index!.array], [0, 1, 4, 0, 4, 3, 1, 2, 4, 2, 5, 4]);
    const height = terrainSampler(geometry, 2, 1, 0, 1, 2, 1);
    const { position, normal } = geometry.attributes;
    const direction = new THREE.Vector3();
    for (let i = 0; i < geometry.index!.count; i += 3) {
      const sample = new THREE.Vector3(), expected = new THREE.Vector3();
      for (let j = 0; j < 3; j++) {
        const k = geometry.index!.getX(i + j), weight = [.17, .32, .51][j];
        sample.addScaledVector(new THREE.Vector3().fromBufferAttribute(position, k), weight);
        expected.addScaledVector(new THREE.Vector3().fromBufferAttribute(normal, k), weight);
      }
      const slope = new THREE.Vector2();
      assert.ok(Math.abs(height(sample.x, sample.z, undefined, direction, slope) - sample.y) < 1e-6);
      const shifted = height(sample.x + .01, sample.z - .015);
      assert.ok(Math.abs(shifted - sample.y - .01 * slope.x + .015 * slope.y) < 1e-6);
      assert.ok(direction.distanceTo(expected.normalize()) < 1e-6);
      assert.ok(direction.y > 0);
    }
  } finally { geometry.dispose(); }
});

test('yawed ground cover follows both halves of free terrain cells with upright stems', () => {
  const slope = new THREE.Vector2(), pose = new THREE.Object3D();
  pose.rotation.y = 1.31;
  pose.scale.set(1.4, .82, 1.6);
  for (const surface of [marshSurface, ...[false, true].map(pass =>
    (x: number, z: number, s?: THREE.Vector2) => terrainSurface(x, z, false, pass, s))]) {
    for (const [x, z] of [[.21, -31.63], [-.21, -32.37], [10.17, -63.91], [-7.65, -116.72]]) {
      const y = surface(x, z, slope);
      assert.ok(Math.abs(surface(x + .001, z - .002) - y - .001*slope.x + .002*slope.y) < 1e-7);
      pose.position.set(x, y, z);
      pose.updateMatrix();
      const matrix = rootPatch(pose.matrix, slope);
      const tip = new THREE.Vector3(0, 1, 0).applyMatrix4(matrix);
      assert.equal(tip.x, x);
      assert.equal(tip.z, z);
      const base = new THREE.Vector3(.33, 0, -.47).applyMatrix4(matrix);
      assert.ok(Math.abs(base.y - y - ((base.x - x) * slope.x + (base.z - z) * slope.y)
        / Math.max(1, slope.length() / .95)) < 1e-8);
    }
  }
});

test('atlas foliage has continuous outward lighting on both sides of the crown', () => {
  for (const geometry of [sapling(), roadsideCanopy(getStage('pine')), roadsideCanopy(getStage('valley')),
    understoryPatch(0), understoryPatch(2), understoryPatch(3)]) {
    try {
      const { position, normal } = geometry.attributes;
      const axis = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        axis.fromBufferAttribute(normal, i);
        assert.ok(Math.abs(axis.length() - 1) < 1e-6 && axis.y > 0);
        assert.ok(axis.x * position.getX(i) + axis.z * position.getZ(i) >= 0);
      }
    } finally { geometry.dispose(); }
  }
});

test('grass lighting ignores root shear and thin leaves receive filtered sunlight', () => {
  const sky = new ScenicSky(), grass = understoryMaterial(130);
  try {
    sky.bindSurface(grass);
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    grass.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.match(shader.vertexShader, /normalize\(instanceMatrix\[0\].xz\)/);
    assert.match(shader.vertexShader, /smoothstep\(0\., 1\.15, position.y\)/);
    assert.match(shader.fragmentShader, /normal \*= faceDirection/);
    assert.match(shader.fragmentShader, /if \(!lightweight\)[\s\S]*totalEmissiveRadiance \+= diffuseColor.rgb \* sunlight/);
    assert.ok(shader.uniforms.sunDirection && shader.uniforms.sunlight);
  } finally { grass.dispose(); disposeObject(sky); }
});

test('slope filtering spreads isolated peaks diagonally while preserving road anchors', () => {
  const points = Array(5 * 5 * 3).fill(0);
  const mask = new Float32Array(25).fill(1);
  points[12 * 3 + 1] = 35;
  points[13 * 3 + 1] = 2;
  mask[13] = 0;
  softenTerrain(points, mask, 4, 4, false);
  assert.equal(points[13 * 3 + 1], 2);
  assert.ok(points[12 * 3 + 1] < 20);
  assert.ok(points[6 * 3 + 1] > 0);
});

test('shared tile normals stay continuous across both axes, including after recycling', () => {
  for (const stage of [freeStage(false), freeStage(true), ...OFFROAD_STAGES]) {
    const root = new THREE.Group(), world = buildFreeWorld(root, stage);
    const tiles = root.children.filter(o => o.name === 'free-terrain') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[];
    const buffers = tiles.map(t => t.geometry.attributes.normal);
    const { width, widthSegments: last } = tiles[0].geometry.parameters;
    try {
      const grid = tiles[0].geometry.index!;
      const original = grid.array.slice();
      assert.ok(tiles.every(t => t.geometry.index === grid && t.geometry.attributes.uv === tiles[0].geometry.attributes.uv));
      assert.equal(new Set(buffers).size, tiles.length);
      assert.equal(tiles[0].material.flatShading, false);
      for (const offset of [0, 1]) {
        world.update(-width * offset, -width * offset, !!offset);
        assert.deepEqual(grid.array, original);
        const shared = new Map<string, THREE.Vector3>();
        const trailEdges = new Map<string, THREE.Vector3>();
        let trailSeams = 0;
        let seams = 0, tilted = 0;
        for (const [index, tile] of tiles.entries()) {
          const { position, normal } = tile.geometry.attributes;
          assert.equal(normal, buffers[index]);
          for (let j = 0; j <= last; j++) for (let i = 0; i <= last; i++) {
            if (i && j && i < last && j < last) continue;
            const n = j * (last + 1) + i;
            const axis = new THREE.Vector3().fromBufferAttribute(normal, n);
            assert.ok(axis.y > 0 && Math.abs(axis.length() - 1) < 1e-6);
            if (axis.y < .999) tilted++;
            const key = [position.getX(n) + tile.position.x, position.getZ(n) + tile.position.z].join(',');
            const prior = shared.get(key);
            if (prior) { assert.ok(axis.equals(prior), stage.id + ' seam at ' + key); seams++; }
            else shared.set(key, axis);
          }
          const patch = tile.getObjectByName('granite-roadbed') as THREE.Mesh | undefined;
          if (!patch) {
            assert.deepEqual(tile.geometry.index!.array, original);
            continue;
          }
          assert.notEqual(tile.geometry.index, grid);
          const { position: p, normal: normals } = patch.geometry.attributes;
          for (let i = 0; i < p.count; i++) {
            if (Math.abs(p.getX(i)) !== width / 2 && Math.abs(p.getZ(i)) !== width / 2) continue;
            const key = [p.getX(i) + tile.position.x, p.getZ(i) + tile.position.z].join(',');
            const axis = new THREE.Vector3().fromBufferAttribute(normals, i);
            const previous = trailEdges.get(key);
            if (previous) {
              assert.ok(previous.distanceTo(axis) < 1e-6, 'trail seam at ' + key);
              trailSeams++;
            } else trailEdges.set(key, axis);
          }
        }
        assert.ok(seams > 1500 && tilted > 100, stage.id);
        if (stage.offroad === 'granite') assert.ok(trailSeams > 0);
      }
    } finally { disposeObject(root); }
  }
});

test('cliffs and boulders reuse filtered terrain samples for relief before lighting', () => {
  const sky = new ScenicSky();
  try {
    for (const material of [new THREE.MeshStandardMaterial({ name: 'road-cut' }), new THREE.MeshLambertMaterial({ name: 'bedrock' })]) {
      material.userData.landscape = 'wasteland';
      sky.bindSurface(material);
      const base = material instanceof THREE.MeshStandardMaterial ? THREE.ShaderLib.standard : THREE.ShaderLib.lambert;
      const shader = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      const source = shader.fragmentShader;
      assert.equal(source.match(/texture2D\(groundTile,/g)?.length, 3);
      assert.match(source, /if \(!lightweight\)[\s\S]*if \(detailReady\)[\s\S]*dFdx\(surfaceHeight\)/);
      assert.ok(source.indexOf('dFdx(surfaceHeight)') < source.indexOf('#include <lights_fragment_begin>'));
      assert.match(shader.vertexShader, /inverseTransformDirection\(transformedNormal, viewMatrix\)/);
      material.dispose();
    }
  } finally { disposeObject(sky); }
});

test('grove shade and scree stay anchored in separate channels on a non-square hillside', () => {
  const trees = new THREE.InstancedMesh(undefined, undefined, 1);
  const rocks = new THREE.InstancedMesh(undefined, undefined, 1);
  trees.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-26, 50, -16));
  rocks.setMatrixAt(0, new THREE.Matrix4().makeScale(7, 4, 5).setPosition(26, 10, -108));
  const { map, bounds } = slopeCover(-50, 20, 100, 160, trees, rocks);
  try {
    const { width, height, data } = map.image;
    function sample(x: number, z: number) {
      const col = Math.floor((x - bounds.x) * bounds.z * width);
      const row = Math.floor((z - bounds.y) * bounds.w * height);
      const k = 2 * (row * width + col);
      return [data[k], data[k+1]];
    }
    const tree = sample(-26, -16), rock = sample(26, -108);
    assert.ok(tree[0] > 150 && tree[1] === 0);
    assert.ok(rock[0] === 0 && rock[1] > sample(34, -108)[1] && sample(34, -108)[1] > 0);
    assert.deepEqual(sample(0, -60), [0, 0]);
  } finally {
    map.dispose(); disposeObject(trees); disposeObject(rocks);
  }
});
