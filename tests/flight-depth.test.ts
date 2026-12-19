import { ScenicSky } from '../src/render/scenic-sky.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { RallyRenderer } from '../src/render/renderer.ts';
import { buildFlightLandscape } from '../src/render/flight-landscape.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Exercise the real stage configuration without constructing a WebGLRenderer.
function themeView(track: Track) {
  const view = Object.assign(Object.create(RallyRenderer.prototype), {
    track, camera: new THREE.PerspectiveCamera(64, 16 / 9, 0.12, 6500),
    scene: new THREE.Scene(), sceneryRoot: new THREE.Group(),
    sky: new ScenicSky(),
    hemisphere: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(),
    dustMesh: { material: { color: new THREE.Color() } },
  });
  view.scene.fog = new THREE.Fog('#ffffff', 140, 800);
  view.applyTheme();
  return view;
}

const DEPTH_MAX = 2 ** 24 - 1;
const f32 = Math.fround;
function transform(p: number[], matrix: number[]) {
  return [0, 1, 2, 3].map(row => {
    let value = f32(p[0] * matrix[row]);
    for (let column = 1; column < 4; column++) value = f32(value + f32(p[column] * matrix[column * 4 + row]));
    return value;
  });
}

/** Emulate Float32 vertex transforms, triangle depth interpolation and a 24-bit buffer.
 * Nearby surface layers must survive the same rounding as GPU vertex inputs. */
function pixelDepth(hit: THREE.Intersection, camera: THREE.PerspectiveCamera, pixel: THREE.Vector3) {
  const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const vertices = mesh.geometry.getAttribute('position'); const index = mesh.geometry.index!;
  const modelView = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements.map(f32);
  const projection = camera.projectionMatrix.elements.map(f32);
  const triangle = [0, 1, 2].map(i => {
    const n = index.getX(hit.faceIndex! * 3 + i);
    const clip = transform(transform([vertices.getX(n), vertices.getY(n), vertices.getZ(n), 1], modelView), projection);
    return new THREE.Vector3(clip[0] / clip[3], clip[1] / clip[3], clip[2] / clip[3]);
  });
  const bary = THREE.Triangle.getBarycoord(new THREE.Vector3(pixel.x, pixel.y, 0),
    ...triangle.map(p => new THREE.Vector3(p.x, p.y, 0)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], new THREE.Vector3());
  assert.ok(bary);
  const z = bary.x * triangle[0].z + bary.y * triangle[1].z + bary.z * triangle[2].z;
  return Math.round((z * 0.5 + 0.5) * DEPTH_MAX);
}

test('river pixels stay above the ground and shore as the real flight camera moves', () => {
  for (const stage of FLIGHT_STAGES) {
    const track = new Track(stage); const root = new THREE.Group(); buildFlightLandscape(root, track); root.updateMatrixWorld(true);
    const view = themeView(track); const camera: THREE.PerspectiveCamera = view.camera;
    const surfaces = ['flight-ground', 'flight-shore', 'flight-water'].map(name => root.getObjectByName(name)!);
    try {
      let checked = 0; const failures: string[] = [];
      for (const [fov, aspect] of [[64, 16 / 9], [90, 9 / 16]]) for (const altitude of [36, 80, 500]) {
        camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix();
        for (let at = 0; at < track.length; at += 120) for (const move of [0, 0.2, 0.4]) {
          const p = track.sample(at + move);
          camera.position.set(p.x - p.tx * 13, stage.flight!.floor + altitude, p.z - p.tz * 13);
          camera.lookAt(p.x + p.tx * 55, camera.position.y - 2.6, p.z + p.tz * 55); camera.updateMatrixWorld(true);
          for (const ahead of [60, 180, 350, 700, 1000]) {
            const point = track.sample(at + ahead); const target = new THREE.Vector3(point.x, stage.flight!.floor + 0.08, point.z);
            const pixel = target.clone().project(camera);
            if (Math.abs(pixel.x) > 1 || Math.abs(pixel.y) > 1 || pixel.z < -1 || pixel.z > 1) continue;
            const ray = new THREE.Raycaster(camera.position, target.clone().sub(camera.position).normalize(), camera.near, view.scene.fog.far);
            const hits = ray.intersectObjects(surfaces, true);
            if (!hits.length || hits[0].object.name !== 'flight-water') continue;
            // Match opaque material ordering and the default LessEqualDepth comparison.
            const draw = hits.slice().sort((a, b) => (a.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.id
              - (b.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.id);
            let depth = DEPTH_MAX; let winner = '';
            for (const hit of draw) {
              const value = pixelDepth(hit, camera, pixel);
              if (value <= depth) { depth = value; winner = hit.object.name; }
            }
            checked++;
            if (winner !== 'flight-water' && failures.length < 5) failures.push(`${at + move}+${ahead}m / ${altitude}m / ${fov}°: ${winner}`);
          }
        }
      }
      assert.ok(checked > 1000, `${stage.id}: too few visible river samples`);
      assert.deepEqual(failures, [], `${stage.id}: underlying surfaces must not flash through the river`);
    } finally { disposeObject(root); view.scene.environment?.dispose(); disposeObject(view.sky); }
  }
});

test('switching back to ground courses restores the close camera range and updates both projection matrices', () => {
  const view = themeView(new Track(getStage('pine'))); const original = view.camera.projectionMatrix.clone();
  try {
    view.track = new Track(FLIGHT_STAGES[0]); view.applyTheme();
    assert.notDeepEqual(view.camera.projectionMatrix.elements, original.elements);
    const identity = new THREE.Matrix4().elements;
    view.camera.projectionMatrix.clone().multiply(view.camera.projectionMatrixInverse).elements
      .forEach((value: number, i: number) => assert.ok(Math.abs(value - identity[i]) < 1e-12));
    const point = new THREE.Vector3(0, 0, -3).project(view.camera);
    assert.ok(point.z > -1 && point.z < 1, 'nearby fighter details remain inside the view');
    view.track = new Track(getStage('pine')); view.applyTheme();
    assert.deepEqual(view.camera.projectionMatrix.elements, original.elements);
  } finally { view.scene.environment?.dispose(); disposeObject(view.sky); }
});
