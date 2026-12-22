import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import sources from '../scripts/exotic_sources.json';
import parts from '../scripts/touring_sources.json';
import { VEHICLES, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { showroomSource } from '../src/ui/showroom-source.ts';
import { disposeObject } from '../src/render/dispose.ts';

const shells = Object.entries(sources).filter(([, src]) => 'touring' in src && src.touring);
const credits = readFileSync(new URL('../public/exotics-imports-credits.txt', import.meta.url), 'utf8');

for (const [id, src] of [...shells, ...Object.entries(parts)]) {
  test(id + ' uses its credited GLB in the garage', async () => {
    const cars = VEHICLES.filter(v => (v.edition ?? v.id) === id && (!v.velocity || v.id === id));
    assert.ok(cars.length);
    const path = roadAssetPath(cars[0]);
    for (const v of cars) {
      assert.equal(roadAssetPath(v), path);
      assert.equal(showroomSource(v), '开源改造');
    }
    const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    try {
      scene.updateMatrixWorld(true);
      const body = scene.getObjectByName(id + '_body')!;
      for (const line of [src.author, src.source, 'creativecommons.org/licenses/by/4.0/']) {
        assert.ok(body.userData.credits.includes(line));
        assert.ok(credits.includes(line));
      }
      if (!('touring' in src)) return;
      // Embedded rim caps can cover the moving hub even if the tread clears.
      const spec = roadSpec(cars[0])!;
      for (const side of [-1, 1]) for (const axle of [-1, 1]) {
        const wheel = axle === 1 ? cars[0].sports?.rearAxle ?? spec : spec;
        const origin = new THREE.Vector3(side * 2, wheel.radius, axle * spec.halfBase);
        const ray = new THREE.Raycaster(origin, new THREE.Vector3(-side, 0, 0), 0, 2 - wheel.halfTrack);
        assert.equal(ray.intersectObject(body).length, 0, 'static geometry covers the hub');
      }
    } finally {
      disposeObject(scene);
    }
  });
}
