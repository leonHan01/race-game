import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OFFROAD_VEHICLES, VEHICLES, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import profiles from '../src/content/side-profiles.json' with { type: 'json' };
import { deckPositions, shapeSideProfile } from '../src/render/side-profile.ts';

const cars = [...VEHICLES, ...OFFROAD_VEHICLES].filter(v => v.mode === 'car');

test('side profiles keep every vertical section monotone, including procedural bodies', () => {
  for (const [id, profile] of Object.entries(profiles)) {
    const v = cars.find(v => (v.velocity ? v.id : v.edition ?? v.id) === id);
    assert.ok(v, id);
    const { height, nose, tail, crown, sill } = profile;
    assert.ok(nose > 0 && tail > 0 && height > 0, id);
    assert.equal(crown.length, sill.length, id);
    assert.ok(crown.length > 3 && [...crown, ...sill].every(Number.isInteger), id);
    assert.ok([...crown, ...sill].some(Boolean), id);
    // Peak derivative of smoothstep is 1.5. Test the shortest blend band.
    const procedural = !roadSpec(v) && !v.suspension;
    const high = procedural ? 390*v.scale[1] : .34*height;
    const low = procedural ? 290*v.scale[1] : .29*height;
    assert.ok(1 + 1.5*Math.min(...crown)/high > .3, id);
    assert.ok(1 - 1.5*Math.max(...sill)/low > .3, id);
    if ('canopy' in profile) {
      const { offsets, depth } = profile.canopy;
      assert.equal(offsets.length, crown.length);
      assert.ok(1 + 1.5*Math.min(...offsets)/depth > .3, id);
    }
  }
});

test('R35 shoulder runs straight from the front arch across the door to the rear quarter', async () => {
  for (const id of ['gtr', 'r35zero']) {
    const vehicle = cars.find(v => v.id === id)!;
    const file = new URL('../public' + roadAssetPath(vehicle) + '.glb', import.meta.url);
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
    try {
      const body = scene.getObjectByName(id + '_body')!;
      const paint = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Paint_' + id) as THREE.Mesh;
      const { position: p, normal: n } = paint.geometry.attributes;
      const original = p.clone();
      // Locate the crease on the actual mesh. The top skin and vertical
      // side share positions here, but their normals are split.
      const top = new Set<string>();
      const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].join(',');
      for (let i=0; i<p.count; i++) if (n.getY(i) > .73) top.add(key(i));
      const rail: number[] = [];
      for (let i=0; i<p.count; i++) {
        const x = Math.abs(p.getX(i)), y = p.getY(i)+body.position.y, z = p.getZ(i);
        if (x < .78 || x > .91 || y < .81 || y > 1.045 || z < -1.39 || z > 1.85) continue;
        if (n.getY(i) > -.4 && n.getY(i) < .26 && top.has(key(i))) rail.push(i);
      }
      shapeSideProfile(body, vehicle);
      for (const sign of [-1, 1]) {
        const side = rail.filter(i => p.getX(i)*sign > 0);
        for (const z of [-1.38, -.6, 0, .6, 1.39, 1.8]) {
          assert.ok(side.some(i => Math.abs(p.getZ(i)-z) < .08), id + ' missing shoulder at ' + z);
        }
        for (const i of side) {
          const z = p.getZ(i), target = .907 + .038*z;
          assert.ok(Math.abs(p.getY(i)+body.position.y-target) < .003, id + ' shoulder at ' + z);
        }
      }
      const deck = deckPositions(paint.geometry);
      for (let i=0; i<p.count; i++) {
        assert.ok(Math.abs(original.getY(i)-deck.getY(i)) < 1e-6, id + ' deck inverse at ' + i);
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('the same shell is shaped once per geometry and deck recognition sees its original coordinates', () => {
  const v = cars.find(v => v.id === 'mustang63')!;
  const scene = new THREE.Group(), body = new THREE.Group();
  body.position.y = roadSpec(v)!.radius;
  const g = new THREE.PlaneGeometry(4.9, 1.5, 64, 24).rotateY(Math.PI/2).translate(0, .75-body.position.y, 0);
  const tyre = new THREE.Mesh(new THREE.BoxGeometry());
  const wheel = tyre.geometry.attributes.position.array.slice();
  body.add(new THREE.Mesh(g), new THREE.Mesh(g));
  scene.add(body, tyre);
  const p = g.attributes.position, uv = g.attributes.uv.array.slice(), original = p.clone();
  shapeSideProfile(body, v);
  assert.notDeepEqual(p.array, original.array);
  const once = p.array.slice();
  shapeSideProfile(body, v);
  assert.deepEqual(p.array, once);
  assert.deepEqual(tyre.geometry.attributes.position.array, wheel);
  assert.deepEqual(g.attributes.uv.array, uv);
  const deck = deckPositions(g);
  for (let i=0; i<p.count; i++) {
    assert.equal(p.getX(i), original.getX(i));
    assert.equal(p.getZ(i), original.getZ(i));
    assert.ok(Math.abs(deck.getY(i)-original.getY(i)) < 1e-6);
    const normal = new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i);
    assert.ok(Math.abs(normal.length()-1) < 1e-6);
  }
});
