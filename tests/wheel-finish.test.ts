import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES, LONGBOARDS, OFFROAD_VEHICLES, MOUNTAIN_BIKES, PROCEDURAL_VEHICLES,
  roadSpec, roadAssetPath, bikeGeometry } from '../src/content/vehicles.ts';
import { finishCarWheels, finishBicycleWheel, prepareCarWheels } from '../src/render/wheel-finish.ts';
import { buildWheelGeometry } from '../src/render/vehicle-model.ts';
import { Motorcycle } from '../src/render/motorcycle.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { wheelMaterial, trafficRim } from '../src/render/wheel-material.ts';
import { treadNormalMap, shadeTread } from '../src/render/tyre-surface.ts';
import { TyreMud } from '../src/render/tyre-mud.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Only parse the local buffers. No browser, canvas, game loop or GPU.
async function model(path: string) {
  const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

function checkCrown(tyre: THREE.BufferGeometry, id: string) {
  // At the tread centreline, both neighbouring strips should meet at
  // rolling radius. Closing the profile at the bead folds one half inward.
  const pos = tyre.getAttribute('position');
  const index = tyre.getIndex()!;
  const radius = (i: number) => Math.hypot(pos.getY(i), pos.getZ(i));
  let crown = 0;
  for (let i = 0; i < pos.count; i++) crown = Math.max(crown, radius(i));
  let left = 0, right = 0;
  for (let i = 0; i < index.count; i += 3) {
    const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!face.some(j => Math.abs(pos.getX(j)) < 1e-6)) continue;
    for (const j of face) {
      assert.ok(crown - radius(j) < .001, id + ' casing dips at the tread centreline');
      if (pos.getX(j) < -1e-6) left++;
      if (pos.getX(j) > 1e-6) right++;
    }
  }
  assert.ok(left > 0 && left === right, id + ' missing half of the tread crown');
}

test('all imported cars retain shared wheels, tyre clearances and separate body finishes', async () => {
  const cars = [...VEHICLES.filter(v => roadSpec(v)), ...OFFROAD_VEHICLES];
  for (const [id, car] of new Map(cars.map(v => [v.edition ?? v.id, v]))) {
    const scene = await model(car.suspension ? '/offroad/' + id : roadAssetPath(car));
    const hubs = Array.from({ length: 2 * (car.suspension?.axles ?? 2) }, (_, i) =>
      scene.getObjectByName(id + '_hub' + i)!);
    const parts = hubs.flatMap(h => h.children as Part[]);
    assert.ok(!parts.some(m => m.material.name === 'Brake'), id + ' wheel uses the brake light material');
    const tyres = parts.filter(m => m.material.name === 'Sidewall');
    for (const geometry of new Set(tyres.map(m => m.geometry))) checkCrown(geometry, id);
    const originals = parts.map(m => m.geometry);
    const casting = parts.find(m => m.material.name === 'Forged')!;
    const tint = casting.geometry.attributes.color.array.slice();
    const rubber = tyres[0].geometry.attributes.color.array.slice();
    const body = scene.getObjectByName(id + '_body')!.children as Part[];
    const materials = body.map(m => m.material);
    const size = parts.length;
    finishCarWheels(hubs, car);
    assert.equal(hubs.flatMap(h => h.children).length, size, id);
    assert.equal(tyres.length, hubs.length, id);
    assert.deepEqual(tyres[0].geometry.attributes.color.array, rubber, id);
    for (const [i, m] of parts.entries()) assert.equal(m.geometry, originals[i], id);
    for (const [i, m] of body.entries()) assert.equal(m.material, materials[i], id);

    const drilled = roadAssetPath(car).startsWith('/editions/') && id !== 'gt3rs';
    if (drilled) {
      assert.equal(casting.material.map?.name, 'Drilled rotor', id);
      assert.ok(!materials.includes(casting.material), id);
      for (const hub of hubs) {
        const disc = (hub.children as Part[]).find(m => m.material === casting.material)!;
        const { position, uv } = disc.geometry.attributes;
        const width = (hub.children as Part[]).find(m => m.material.name === 'Sidewall')!.geometry.boundingBox!.max.x;
        let mapped = 0;
        for (let i = 0; i < position.count; i++) {
          if (uv.getX(i) || uv.getY(i)) {
            assert.ok(position.getX(i) < .36 * width, id + ' mapped a spoke');
            mapped++;
          }
        }
        assert.ok(mapped >= 160, id + ' missing disc');
      }
    } else assert.notDeepEqual(casting.geometry.attributes.color.array, tint, id);
    disposeObject(scene);
  }
});

test('dish the wheel face once, keeping the backs and bolt circle fixed', async () => {
  const car = VEHICLES.find(v => v.id === 'm4panther')!;
  const scene = await model(roadAssetPath(car));
  const hubs = [0,1,2,3].map(i => scene.getObjectByName('m4gt3_hub' + i)!);
  const wheel = (hubs[0].children as Part[]).find(m => m.material.name === 'Carbon rim')!;
  const { position, normal } = wheel.geometry.attributes;
  const before = position.clone();
  // Compare the four instances with one independent pass over the same casting.
  const single = new THREE.Group();
  const reference = wheel.clone();
  reference.geometry = wheel.geometry.clone();
  single.add(reference, (hubs[0].children as Part[]).find(m => m.material.name === 'Sidewall')!.clone());
  finishCarWheels([single], car);
  finishCarWheels(hubs, car);
  for (const channel of ['position', 'color', 'normal']) {
    assert.deepEqual(wheel.geometry.attributes[channel].array, reference.geometry.attributes[channel].array);
  }
  reference.geometry.dispose();
  let raised = 0, recessed = 0;
  for (let i = 0; i < position.count; i++) {
    const dx = position.getX(i) - before.getX(i);
    if (!dx) continue;
    assert.ok(Math.abs(before.getX(i) / (roadSpec(car)!.width / 2) - .929) < .001);
    assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(normal,i).length() - 1) < .00004);
    if (dx > 0) raised++;
    else recessed++;
  }
  assert.ok(raised && recessed);
  disposeObject(scene);
});

test('both bicycle rims keep the original tyre pigment and contact radius', async () => {
  for (const bike of MOUNTAIN_BIKES) {
    const scene = await model('/vehicles/' + bike.id);
    const { wheelRadius } = bikeGeometry(bike);
    for (const name of ['FrontWheel', 'RearWheel']) {
      const wheel = scene.getObjectByName(name) as Part;
      const { color, position } = wheel.geometry.attributes;
      const before = color.clone(), rubber = new THREE.Color();
      const frame = (scene.getObjectByName('Frame') as Part).material;
      finishBicycleWheel(wheel, wheelRadius);
      assert.notEqual(wheel.material, frame);
      checkSurface(wheel.geometry, bike.id);
      let changed = 0, gloss = 1, matte = 0;
      for (let i = 0; i < color.count; i++) {
        const hex = rubber.fromBufferAttribute(before, i).getHex();
        if (hex === 0x171923 || hex === 0x111218) {
          assert.equal(wheel.geometry.attributes.wheelSurface.getY(i), 0);
          const roughness = wheel.geometry.attributes.wheelSurface.getX(i);
          gloss = Math.min(gloss, roughness);
          matte = Math.max(matte, roughness);
          assert.equal(color.getX(i), before.getX(i));
        }
        if (color.getX(i) === before.getX(i)) continue;
        assert.ok(Math.hypot(position.getY(i),position.getZ(i)) < wheelRadius, bike.id);
        changed++;
      }
      assert.ok(changed > 100, bike.id);
      assert.ok(matte - gloss > .1, bike.id + ' tyre finish');
    }
    disposeObject(scene);
  }
});

test('classic centre caps and raised wheel nuts face out and stay inside the rolled lip', () => {
  for (const car of PROCEDURAL_VEHICLES.filter(v => v.mode === 'car')) {
    const { rim, tyre } = buildWheelGeometry('player', car.body);
    checkSurface(rim, car.id);
    const mesh = new THREE.Mesh(rim, new THREE.MeshBasicMaterial());
    const ray = new THREE.Raycaster(new THREE.Vector3(1,0,0), new THREE.Vector3(-1,0,0));
    const cap = ray.intersectObject(mesh)[0].point.x;
    const count = ['suv','raid','truck','van'].includes(car.body) ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i + .5) * Math.PI * 2 / count;
      ray.ray.origin.set(1, .052 * Math.cos(a), .052 * Math.sin(a));
      const face = ray.intersectObject(mesh)[0].point.x;
      assert.ok(face > cap && face < .17, car.id);
    }
    disposeObject(mesh);
    tyre.dispose();
  }
});

function checkSurface(geometry: THREE.BufferGeometry, id: string) {
  const attr = geometry.attributes.wheelSurface;
  assert.ok(attr?.normalized && attr.array instanceof Uint8Array, id);
  assert.equal(attr.count, geometry.attributes.position.count, id);
  assert.equal(attr.itemSize, 2);
  let min = 1, max = 0;
  for (let i = 0; i < attr.count; i++) {
    min = Math.min(min, attr.getX(i));
    max = Math.max(max, attr.getX(i));
  }
  assert.ok(min >= .14 && max - min > .1, id + ' lacks distinct finishes');
}

test('wheel shader passes both finish channels to the standard lighting model', () => {
  const material = wheelMaterial();
  const shader = { ...THREE.ShaderLib.standard } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.match(shader.vertexShader, /vWheelSurface = wheelSurface;/);
  assert.match(shader.fragmentShader, /float roughnessFactor = vWheelSurface.x;/);
  assert.match(shader.fragmentShader, /float metalnessFactor = vWheelSurface.y;/);
  assert.ok(shader.fragmentShader.includes('#include <lights_physical_fragment>'));
  material.dispose();
});

test('tyre grooves keep their dry shadow under mud and cache only the CPU pixels', () => {
  const map = treadNormalMap('coupe'), second = treadNormalMap('coupe');
  assert.notEqual(map, second);
  assert.equal(map.image.data, second.image.data);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({normalMap: map}));
  mesh.name = 'Tyre';
  const wheel = new THREE.Group().add(mesh);
  mesh.material.onBeforeCompile = shadeTread;
  for (const mud of [false, true]) {
    if (mud) new TyreMud().bind(wheel, .46);
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    mesh.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.equal(mesh.material.normalMap, map);
    assert.equal(shader.fragmentShader.match(/float treadDepth/g)?.length, 1);
    assert.match(shader.fragmentShader, /diffuseColor.rgb \*= .*treadDepth/);
    if (mud) assert.match(shader.fragmentShader, /max\(recess, treadDepth\)/);
  }
  disposeObject(wheel);
  second.dispose();
});

function checkCasing(g: THREE.BufferGeometry, original: THREE.BufferAttribute, id: string) {
  const { position, normal, color, uv } = g.attributes;
  assert.ok(uv.normalized && uv.array instanceof Uint16Array, id);
  assert.ok(position.count > original.count && position.count < original.count * 1.05, id);
  for (const a of [color, normal, uv]) assert.equal(a.count, position.count, id);
  assert.deepEqual(position.array.subarray(0, original.array.length), original.array, id);
  for (let i = 0; i < g.index!.count; i+=3) {
    const a = uv.getX(g.index!.getX(i)), b = uv.getX(g.index!.getX(i+1)), c = uv.getX(g.index!.getX(i+2));
    assert.ok(Math.max(a,b,c) - Math.min(a,b,c) < .04, id + ' stretched across the seam');
  }
  for (let i = original.count; i < position.count; i++) {
    assert.equal(uv.getX(i), 1, id);
    assert.ok(Math.abs(position.getZ(i)) < 1e-5 && position.getY(i) > 0, id);
    assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))-1) < .001, id);
  }
}

test('every imported wheel batches fixed hardware once and preserves triangles, accents and independent mud', async () => {
  const cars = [...VEHICLES.filter(v => roadSpec(v)), ...OFFROAD_VEHICLES];
  let before = 0, after = 0;
  for (const [id, car] of new Map(cars.map(v => [v.edition ?? v.id, v]))) {
    const scene = await model(car.suspension ? '/offroad/' + id : roadAssetPath(car));
    const hubs = scene.children.filter(n => n.name.startsWith(id + '_hub'));
    const parts = () => hubs.flatMap(h => h.children as Part[]);
    const indices = () => parts().reduce((n,m) => n + m.geometry.index!.count, 0);
    const count = indices();
    const independent = parts().filter(m => /^(Sidewall|Mud|Recess|Paint_|Brake)/.test(m.material.name));
    const rubber = independent.filter(m => m.material.name === 'Sidewall');
    const originalTyres = new Map(rubber.map(m => [m.geometry, m.geometry.attributes.position as THREE.BufferAttribute]));
    const blocks = car.suspension && independent.find(m => m.material.name === 'Mud');
    const blockTint = blocks && blocks.geometry.attributes.color.clone();
    const carbon = parts().find(m => m.material.name === 'Carbon rim');
    if (carbon) carbon.material.color.set('#e956a3');
    const original = parts().length;
    prepareCarWheels(hubs, car);
    const merged = parts().filter(m => m.material.name === 'Wheel hardware');
    assert.equal(merged.length, hubs.length, id);
    assert.equal(indices(), count, id);
    assert.ok(parts().length < original, id);
    assert.ok(independent.every(m => m.parent && hubs.includes(m.parent)), id);
    const sets = new Set(merged.map(m => m.geometry));
    assert.equal(sets.size, originalTyres.size, id + ' incorrectly grouped axles');
    for (const [g, p] of originalTyres) checkCasing(g, p, id);
    const tread = rubber[0].material.normalMap;
    assert.ok(tread instanceof THREE.DataTexture && tread.repeat.x === 4, id);
    assert.ok(rubber.every(m => m.material.normalMap === tread && !m.material.metalness), id);
    const depth = (tread.image.data as Uint8Array).some((d,i) => i%4 === 3 && d > 0);
    assert.equal(depth, !car.suspension && id !== 'kite', id + ' cut a slick or doubled the lugs');
    if (car.suspension) {
      assert.ok(blocks && blockTint, id);
      const { color, position } = blocks.geometry.attributes;
      let roots = 0, tops = 0;
      for (let i = 0; i < color.count; i++) {
        const r = Math.hypot(position.getY(i), position.getZ(i));
        if (color.getX(i) < .6 * blockTint.getX(i)) roots++;
        if (Math.abs(r-car.suspension.radius) < 1e-5 && color.getX(i) === blockTint.getX(i)) tops++;
      }
      assert.ok(roots && tops, id + ' missing lug relief');
    }
    for (const geometry of sets) {
      checkSurface(geometry, id);
      const { normal, color } = geometry.attributes;
      let accent = false;
      for (let i = 0; i < normal.count; i++) {
        assert.ok(Math.abs(1 - Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))) < .001, id);
        if (color.getX(i) > .4 && color.getY(i) < .12 && color.getZ(i) > .16) accent = true;
      }
      if (carbon) assert.ok(accent, id + ' lost the wheel colour');
    }
    before += original;
    after += parts().length;
    disposeObject(scene);
  }
  assert.ok(after < .6 * before, after + ' of ' + before);
});

test('motorcycles, boards and traffic keep several finishes on one shared rim', () => {
  for (const v of [...PROCEDURAL_VEHICLES, ...LONGBOARDS]) {
    if (v.mode === 'car') {
      const { rim, tyre } = buildWheelGeometry('rival', v.body);
      const alloy = new THREE.MeshStandardMaterial();
      const finish = trafficRim(rim, alloy);
      checkSurface(rim, v.id);
      finish.dispose(); alloy.dispose(); rim.dispose(); tyre.dispose();
      continue;
    }
    const model = v.board ? new LongboardRider(undefined,v) : new Motorcycle(v);
    const rims = model.wheels.map(w => (v.board ? w : w.getObjectByName('Rim')) as Part);
    checkSurface(rims[0].geometry, v.id);
    if (v.board) {
      const { position, wheelSurface } = rims[0].geometry.attributes;
      let band = 0, shoulder = 0;
      for (let i = 0; i < position.count; i++) {
        const r = Math.hypot(position.getY(i), position.getZ(i));
        assert.ok(r <= v.board.wheelRadius + 1e-6, v.id);
        if (r > v.board.wheelRadius - .001 && wheelSurface.getX(i) > .7) band++;
        if (Math.abs(position.getX(i)) > .032 && wheelSurface.getX(i) < .5) shoulder++;
      }
      assert.ok(band && shoulder, v.id);
    }
    assert.ok(rims.every(m => m.geometry === rims[0].geometry && m.material === rims[0].material));
    disposeObject(model.group);
  }
});
