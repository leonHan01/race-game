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

test('458 fitted windscreen, roof and quarter glass follow the Italia side view', async () => {
  const vehicle = cars.find(v => v.id === 'f458')!;
  const file = new URL('../public/sports/f458.glb', import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
  try {
    const body = scene.getObjectByName('f458_body')!;
    shapeSideProfile(body, vehicle);
    scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    for (const side of [-1, 1]) {
      for (const [z, y] of [[-1.15,.829],[-.65,1.076],[0,1.211],[.77,1.112]]) {
        ray.set(new THREE.Vector3(side*.15, 2, z), new THREE.Vector3(0, -1, 0));
        assert.ok(Math.abs(ray.intersectObject(body)[0].point.y-y) < .009, 'roof section at ' + z);
      }
      for (const [y,z,glass] of [[.9,.48,false],[.99,.48,true],[.99,.77,false]] as const) {
        ray.set(new THREE.Vector3(side*2, y, z), new THREE.Vector3(-side, 0, 0));
        const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
        assert.equal(hit.object.material.name, glass ? 'Tinted glass' : 'Paint_f458');
      }
    }
  } finally {
    disposeObject(scene);
  }
});

test('458 lamp corners run smoothly into both wings after fitting', async () => {
  const vehicle = cars.find(v => v.id === 'f458')!;
  const file = new URL('../public/sports/f458.glb', import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
  try {
    const body = scene.getObjectByName('f458_body')!;
    shapeSideProfile(body, vehicle);
    scene.updateMatrixWorld(true);
    const paint = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Paint_f458')!;
    const ray = new THREE.Raycaster();
    for (const sign of [-1, 1]) {
      // Sample the paint alone, so a lens or grille cannot hide a crease.
      for (const y of [.43, .48, .52]) {
        const widths = Array.from({ length: 13 }, (_, i) => {
          ray.set(new THREE.Vector3(sign*2, y, -2.075+i*.025), new THREE.Vector3(-sign, 0, 0));
          return sign*ray.intersectObject(paint)[0].point.x;
        });
        for (let i=2; i<widths.length; i++) {
          const step = widths[i]-widths[i-1];
          assert.ok(step >= -.001, 'front wing pinches behind the headlamp');
          assert.ok(Math.abs(step-(widths[i-1]-widths[i-2])) < .012, 'abrupt change in front wing slope');
        }
      }
      // Outside the circular carrier, the bumper should not jut out below the grille.
      for (const x of [.86, .88]) {
        const tail = Array.from({ length: 13 }, (_, i) => {
          ray.set(new THREE.Vector3(sign*x, .45+i*.025, 3), new THREE.Vector3(0, 0, -1));
          return ray.intersectObject(paint)[0].point.z;
        });
        assert.ok(Math.max(...tail)-Math.min(...tail) < .018, 'step beneath the tail lamp');
        assert.ok(Math.max(...tail) < 1.91, 'tail corner extends too far behind the rear axle');
      }
    }
  } finally {
    disposeObject(scene);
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

test('silhouette-only fits leave the entire shell untouched, including shared liveries and stand-ins', () => {
  for (const v of cars) {
    const id = v.velocity ? v.id : v.edition ?? v.id;
    const fit = profiles[id as keyof typeof profiles];
    for (const procedural of [true, false]) {
      if (!procedural && fit && 'canopy' in fit) continue;
      const body = new THREE.Group();
      const g = new THREE.PlaneGeometry(5, 2, 36, 12).rotateY(Math.PI/2).translate(0, 1, 0);
      body.add(new THREE.Mesh(g));
      const { position, normal } = g.attributes;
      const xyz = position.array.slice(), normals = normal.array.slice();
      shapeSideProfile(body, v, procedural);
      assert.deepEqual(position.array, xyz, v.id);
      assert.deepEqual(normal.array, normals, v.id);
      assert.equal(deckPositions(g), position, v.id);
      disposeObject(body);
    }
  }
});

test('straight rocker panels between the arches do not follow roof or lamp adjustments', () => {
  for (const id of ['gtr', 'r35zero', 'veyron', 'p1']) {
    const v = cars.find(v => v.id === id)!;
    const body = new THREE.Group();
    body.position.y = roadSpec(v)!.radius;
    // Sample the full length of the straight section, including both ends.
    const g = new THREE.PlaneGeometry(1.8, .15, 90, 3).rotateY(Math.PI/2).translate(.85, .19-body.position.y, 0);
    const original = g.attributes.position.array.slice();
    body.add(new THREE.Mesh(g));
    shapeSideProfile(body, v);
    assert.deepEqual(g.attributes.position.array, original, id);
    disposeObject(body);
  }
});

test('Hoonitruck window rails stay level and the Veyron keeps its gentle window rake', async () => {
  for (const id of ['anvil', 'veyron']) {
    const v = cars.find(v => v.id === id)!;
    const file = new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url);
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
    try {
      const body = scene.getObjectByName(id + '_body')!;
      const glass = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Tinted glass') as THREE.Mesh;
      const p = glass.geometry.attributes.position;
      const original = p.clone();
      shapeSideProfile(body, v);
      for (const sign of [-1, 1]) {
        if (id==='veyron') {
          // The CC body has a shallow descending curve. Measure the lower
          // edge of the side glass in strips instead of expecting a line.
          for (const [z,y] of [[-.58,.849],[-.4,.848],[-.27,.839],[-.2,.836],[.2,.809],[.26,.805]]) {
            let low=Infinity;
            for (let i=0;i<p.count;i++) {
              if (sign*p.getX(i)>.62 && Math.abs(p.getZ(i)-z)<.051) low=Math.min(low,p.getY(i)+body.position.y);
            }
            assert.ok(Math.abs(low-y)<.008,id+' window rail at '+z);
          }
          continue;
        }
        const rail: number[] = [];
        for (let i=0; i<p.count; i++) {
          const z = original.getZ(i);
          if (sign*original.getX(i) < .7 || z < -.515 || z > (id === 'anvil' ? .42 : .34)) continue;
          const target = 1.016;
          if (Math.abs(original.getY(i) + body.position.y - target) > .001) continue;
          rail.push(z);
          assert.ok(Math.abs(p.getY(i) + body.position.y - target) < .001, id + ' lower window at ' + z);
        }
        assert.ok(rail.length >= 8 && Math.max(...rail)-Math.min(...rail) > .65, id + ' window span');
      }
      assert.deepEqual(p.array, original.array, id + ' window corners');
    } finally {
      disposeObject(scene);
    }
  }
});

test('the same shell is shaped once per geometry and deck recognition sees its original coordinates', () => {
  const v = cars.find(v => v.id === 'gtr')!;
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
