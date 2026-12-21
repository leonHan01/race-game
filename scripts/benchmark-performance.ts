// CPU-only scene/query benchmark. No browser, WebGL context, audio or game loop.
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { buildWorld } from '../src/render/world.ts';
import { disposeObject } from '../src/render/dispose.ts';

const context = new Proxy({}, { get: () => () => {} });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } as unknown as Document;
const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const results = [];
for (const id of ['pine', 'canyon-staircase', 'triple-jump-ring'] as const) {
  const track = new Track(getStage(id));
  const queries = Array.from({ length: 2000 }, (_, i) => track.position(track.length * i / 2000, Math.sin(i) * 30));
  let checksum = 0;
  const queryTimes = [];
  for (let round = 0; round < 6; round++) {
    const start = performance.now();
    for (const point of queries) checksum += track.project(point.x, point.z).distance;
    if (round) queryTimes.push(performance.now() - start);
  }
  const buildTimes = []; const views = [];
  for (let round = 0; round < 3; round++) {
    const scene = new THREE.Group();
    const start = performance.now();
    const scenery = buildWorld(scene, track) as ReturnType<typeof buildWorld> & { chunks?: { update(camera: THREE.Camera, far: number): void } };
    buildTimes.push(performance.now() - start);
    scene.updateMatrixWorld(true);
    if (round === 2) for (const fraction of [0, 0.25, 0.5]) {
      const p = track.sample(track.length * fraction); const ahead = track.position(track.length * fraction + 30);
      const camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.12, 6500);
      camera.position.set(p.x - p.tx * 9.5, p.y + 3.9, p.z - p.tz * 9.5);
      camera.lookAt(ahead.x, p.y + 1.1, ahead.z); camera.updateMatrixWorld(true);
      scenery.chunks?.update(camera, 800);
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let meshes = 0; let triangles = 0;
      scene.traverseVisible(object => {
        if (!(object instanceof THREE.Mesh) || (object.frustumCulled && !frustum.intersectsObject(object))) return;
        meshes++;
        triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3 * (object instanceof THREE.InstancedMesh ? object.count : 1);
      });
      views.push({ fraction, meshes, triangles });
    }
    disposeObject(scene);
  }
  results.push({ stage: id, queryCount: queries.length, queryMs: +median(queryTimes).toFixed(2), buildMs: +median(buildTimes).toFixed(2), checksum: +checksum.toFixed(3), views });
}
console.log(JSON.stringify(results, null, 2));
