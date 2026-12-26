import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const bytes = readFileSync(new URL('../public/electric/mf01bug.glb', import.meta.url));
const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
const shell = scene.getObjectByName('mf01bug_body')!;
const source = shell.children.find(c => c instanceof T.Mesh && c.material.name === 'Paint_mf01bug') as T.Mesh;
const paint = new T.Mesh(source.geometry, source.material);

// Work in axle coordinates. Cull distant faces once per strip to keep the
// millimetre-spaced ray tests inexpensive even on the full-resolution body.
function strip(min: T.Vector3, max: T.Vector3) {
  const bounds = new T.Box3(min, max);
  const box = new T.Box3(), v = new T.Vector3();
  const { position, normal } = paint.geometry.attributes;
  const index = paint.geometry.index!.array, ids: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    box.makeEmpty();
    for (let j = 0; j < 3; j++) box.expandByPoint(v.fromBufferAttribute(position, index[i+j]));
    if (box.intersectsBox(bounds)) ids.push(index[i], index[i+1], index[i+2]);
  }
  const geometry = new T.BufferGeometry().setAttribute('position', position).setAttribute('normal', normal);
  geometry.setIndex(ids);
  return new T.Mesh(geometry, paint.material);
}

test('the Beetle has continuous highlights above all four wheel openings', () => {
  for (const side of [-1, 1]) {
    const ray = new T.Raycaster(undefined, new T.Vector3(-side, 0, 0));
    for (const [start, end, low] of [[-1300, -1000, .404], [1010, 1370, .394]]) {
      const wing = strip(new T.Vector3(-1, low, start/1000), new T.Vector3(1, .43, end/1000));
      for (const height of [low, .410, .430]) {
        let previous: T.Intersection | undefined;
        for (let mm = start; mm <= end; mm += 2) {
          ray.ray.origin.set(side, height, mm/1000);
          const hit = ray.intersectObject(wing)[0];
          assert.ok(hit?.normal && Math.abs(hit.point.x) > .72, 'missing wing surface');
          if (previous) {
            const bend = T.MathUtils.radToDeg(hit.normal.angleTo(previous.normal!));
            assert.ok(bend < 6, 'abrupt reflection at ' + mm + ' mm, ' + bend + ' degrees');
            assert.ok(Math.abs(hit.point.x - previous.point.x) < .004, 'step at ' + mm + ' mm');
          }
          previous = hit;
        }
      }
    }
  }
});

test('the roof meets both window frames and continues to the rear vents', () => {
  const ray = new T.Raycaster();
  for (const side of [-1,1]) {
    for (const [z,y] of [[-.19,1.03],[-.11,1.04],[.10,1.066],[.26,1.069]]) {
      ray.set(new T.Vector3(side,y,z), new T.Vector3(-side,0,0));
      assert.ok(ray.intersectObject(paint)[0]?.distance < .42, 'open rain channel at ' + z);
    }
  }
  for (const x of [-.22,-.1,0,.1,.22]) {
    ray.set(new T.Vector3(x,.81,2), new T.Vector3(0,0,-1));
    assert.ok(ray.intersectObject(paint)[0]?.point.z > 1.40, 'missing rear skin at ' + x);
  }
});
