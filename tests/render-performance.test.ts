import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { capturePose } from '../src/presentation.ts';
import { buildWorld } from '../src/render/world.ts';
import { getStage } from '../src/content/stages.ts';

test('spatial chunks retain every triangle, normal and UV with tight local bounds', () => {
  const geometry = new THREE.PlaneGeometry(4000, 100, 2000, 1).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial();
  const source = new THREE.Mesh(geometry, material); source.name = 'road'; source.position.x = 23;
  const root = new THREE.Group(); root.add(source);
  const original = Array.from(geometry.index!.array);
  new SceneryChunks(root);
  const group = root.getObjectByName('road')!;
  assert.ok(group instanceof THREE.Group && group.children.length > 1);
  assert.equal(group.position.x, 23);
  const triangles: string[] = [];
  const point = new THREE.Vector3();
  for (const child of group.children) {
    assert.ok(child instanceof THREE.Mesh);
    const chunk = child.geometry as THREE.BufferGeometry;
    for (const name of ['position', 'normal', 'uv']) assert.equal(chunk.getAttribute(name), geometry.getAttribute(name), 'share vertex buffers without duplicating the full stage');
    assert.ok(chunk.boundingBox!.max.x - chunk.boundingBox!.min.x <= 516);
    for (let i = 0; i < chunk.index!.count; i += 3) {
      const ids = [chunk.index!.getX(i), chunk.index!.getX(i + 1), chunk.index!.getX(i + 2)];
      triangles.push(ids.join(','));
      for (const id of ids) assert.ok(chunk.boundingBox!.containsPoint(point.fromBufferAttribute(chunk.getAttribute('position'), id)));
    }
  }
  assert.deepEqual(triangles.sort(), Array.from({ length: original.length / 3 }, (_, i) => original.slice(i * 3, i * 3 + 3).join(',')).sort());
  root.updateMatrixWorld(true);
  for (const x of [-1700, -1024, -512, 0, 512, 1024, 1700]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x + 23, 10, 0), new THREE.Vector3(0, -1, 0));
    assert.ok(Math.abs(ray.intersectObject(group)[0].point.y) < 1e-8, 'chunk boundaries must have no road gaps');
  }
  disposeObject(root);
});

test('instanced quality changes retain the same original subset and restore all instances', () => {
  const geometry = new THREE.BoxGeometry(1, 2, 1); const material = new THREE.MeshStandardMaterial();
  const source = new THREE.InstancedMesh(geometry, material, 100); source.name = 'trees';
  const matrix = new THREE.Matrix4(); const color = new THREE.Color();
  for (let i = 0; i < 100; i++) {
    source.setMatrixAt(i, matrix.makeTranslation((i % 10) * 600, i, Math.floor(i / 10) * 600));
    source.setColorAt(i, color.setRGB(i / 100, 0.2, 0.3));
  }
  const root = new THREE.Group(); root.add(source); const chunks = new SceneryChunks(root);
  const group = root.getObjectByName('trees')!;
  for (const count of [58, 0, 100, 37, 100]) {
    chunks.setInstanceCount(source, count);
    const ids: number[] = [];
    for (const object of group.children) {
      assert.ok(object instanceof THREE.InstancedMesh);
      assert.equal(object.geometry, geometry); assert.equal(object.material, material);
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix); object.getColorAt(i, color);
        const id = matrix.elements[13]; ids.push(id);
        assert.ok(Math.abs(color.r - id / 100) < 1e-6);
      }
    }
    assert.deepEqual(ids.sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i));
  }
  let geometryDisposals = 0; let materialDisposals = 0;
  geometry.addEventListener('dispose', () => geometryDisposals++);
  material.addEventListener('dispose', () => materialDisposals++);
  disposeObject(root); assert.equal(geometryDisposals, 1); assert.equal(materialDisposals, 1);
});

test('fog culling follows camera depth and restores scenery after the camera moves', () => {
  const root = new THREE.Group();
  const side = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial()); side.position.set(500, 0, -700);
  const distant = side.clone(); distant.position.set(500, 0, -1000); root.add(side, distant);
  const chunks = new SceneryChunks(root); const camera = new THREE.PerspectiveCamera(100, 1.8, 0.1, 6500);
  chunks.update(camera, 800);
  assert.equal(side.visible, true, 'radial distance must not remove scenery before the fog plane');
  assert.equal(distant.visible, false);
  camera.position.set(500, 0, -900); chunks.update(camera, 800);
  assert.equal(distant.visible, true, 'free-camera movement brings distant chunks back');
  disposeObject(root);
});

test('hidden rivals skip wheel updates and resume using the current pose when visible', () => {
  const race = new Race(new Track()); race.phase = 'racing';
  const fleet = new RivalCars(); const poses = capturePose(race).rivals;
  const car = fleet.group.children[0];
  const wheels = car.children.filter((object): object is THREE.InstancedMesh => object instanceof THREE.InstancedMesh);
  fleet.update(race, poses, 1 / 60);
  const versions = wheels.map(wheel => wheel.instanceMatrix.version);
  poses[0].position.x += 1000;
  fleet.update(race, poses, 1 / 60);
  assert.equal(car.visible, false); assert.deepEqual(wheels.map(wheel => wheel.instanceMatrix.version), versions);
  poses[0].position.x -= 1000; poses[0].position.z -= 1;
  fleet.update(race, poses, 1 / 60);
  assert.equal(car.visible, true); assert.equal(car.position.z, poses[0].position.z);
  wheels.forEach((wheel, i) => assert.ok(wheel.instanceMatrix.version > versions[i]));
  disposeObject(fleet.group);
});

test('representative long-course views submit less than half the scene geometry within a bounded batch budget', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } as unknown as Document;
  const triangles = (mesh: THREE.Mesh) => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3
    * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
  try {
    for (const id of ['pine', 'canyon-staircase', 'cyclone-ring'] as const) {
      const root = new THREE.Group(); const track = new Track(getStage(id)); const scenery = buildWorld(root, track);
      root.updateMatrixWorld(true);
      let total = 0;
      root.traverse(object => { if (object instanceof THREE.Mesh) total += triangles(object); });
      try {
        for (const fraction of [0, 0.25, 0.5]) {
          const p = track.sample(track.length * fraction); const ahead = track.position(track.length * fraction + 30);
          const camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.12, 6500);
          camera.position.set(p.x - p.tx * 9.5, p.y + 3.9, p.z - p.tz * 9.5);
          camera.lookAt(ahead.x, p.y + 1.1, ahead.z); scenery.chunks!.update(camera, 800);
          const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
          let submitted = 0; let batches = 0;
          root.traverseVisible(object => {
            if (object instanceof THREE.Mesh && frustum.intersectsObject(object)) { submitted += triangles(object); batches++; }
          });
          assert.ok(submitted < total / 2, `${id}/${fraction}: distant geometry was not culled`);
          assert.ok(batches <= 110, `${id}/${fraction}: excessive spatial batches`);
        }
      } finally { disposeObject(root); }
    }
  } finally { globalThis.document = original; }
});
