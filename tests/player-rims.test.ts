import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { headlightColors, readHeadlightColors } from '../src/content/headlight-colors.ts';
import { caliperColors, readCaliperColors, readRims, readRimColors, rims, rimColors, type RimStyle } from '../src/content/rims.ts';
import { bikeGeometry, MOUNTAIN_BIKES, OFFROAD_VEHICLES, PROCEDURAL_VEHICLES, roadAssetPath, roadSpec, VEHICLES } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { applyCaliperColor } from '../src/render/caliper-color.ts';
import { bikePart, blenderPart } from '../src/render/blender-parts.ts';
import { Motorcycle, motorcycleRim } from '../src/render/motorcycle.ts';
import { applyPlayerRims } from '../src/render/player-rims.ts';
import { rimSpokes } from '../src/render/rim-spokes.ts';
import { buildVehicleBody, createVehicleMaterials, buildWheelGeometry, customCarRim } from '../src/render/vehicle-model.ts';
import { finishBicycleWheel, prepareCarWheels, tyreBead } from '../src/render/wheel-finish.ts';
import { settings } from '../src/settings.ts';
import { bindRimPicker, rimPicker } from '../src/ui/rim-picker.ts';
import { showroomModels } from '../src/ui/showroom-catalog.ts';

const styles = Object.keys(rims) as RimStyle[];
async function asset(path: string) {
  const data = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
  return (await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '')).scene;
}

test('the picker stores a separate choice for every showroom ID and can restore stock', () => {
  const saved = Object.fromEntries(showroomModels.map((v, i) => [v.id, styles[i % styles.length]]));
  assert.deepEqual(readRims(saved), saved);
  assert.deepEqual(readRims({ falcon: 'unknown', swift: 'constructor', missing: 'star' }), {});
  assert.deepEqual(readRims(null), {});
  const colors = Object.keys(rimColors);
  const savedColors = Object.fromEntries(showroomModels.map((v, i) => [v.id, colors[i % colors.length]]));
  assert.deepEqual(readRimColors(savedColors), savedColors);
  assert.deepEqual(readRimColors({ falcon: 'star', swift: 'constructor', missing: 'red' }), {});
  assert.deepEqual(readRimColors(undefined), {});
  const paints = Object.keys(caliperColors);
  const brakes = Object.fromEntries(showroomModels.map((v, i) => [v.id, paints[i % paints.length]]));
  assert.deepEqual(readCaliperColors(brakes), brakes);
  assert.deepEqual(readCaliperColors({ falcon: 'star', swift: 'constructor', missing: 'blue' }), {});
  assert.deepEqual(readCaliperColors(undefined), {});
  assert.deepEqual(readHeadlightColors({ m4: 'mint', apex: 'blue', mtb: 'gold', missing: 'blue', p911: 'constructor' }),
    { m4: 'mint', apex: 'blue' });
  assert.deepEqual(readHeadlightColors(undefined), {});
  const controls = [...rimPicker().matchAll(/data-(rim|rim-color|caliper-color|headlight-color)="([^"]+)"/g)].map(([, field, id]) =>
    Object.assign(new EventTarget(), { dataset: { [field.replace('-c', 'C')]: id }, pressed: false,
      setAttribute(name: string, value: string) { if (name === 'aria-pressed') this.pressed = value === 'true'; } }));
  const buttons = controls.filter(b => b.dataset.rim);
  const swatches = controls.filter(b => b.dataset.rimColor);
  const calipers = controls.filter(b => b.dataset.caliperColor);
  const lights = controls.filter(b => b.dataset.headlightColor);
  const lightLabel = { textContent: '' }, lightRow = { hidden: false };
  const label = { textContent: '' }, output = { textContent: '' }, brakeLabel = { textContent: '' };
  const picker = { querySelectorAll: (selector: string) => selector === '[data-rim]' ? buttons :
    selector === '[data-headlight-color]' ? lights :
    selector === '[data-caliper-color]' ? calipers : swatches,
    querySelector: (selector: string) => selector === 'span' ? label :
      selector === '[data-headlight-name]' ? lightLabel : selector === '[data-palette="headlight"]' ? lightRow :
      selector === '[data-caliper-name]' ? brakeLabel : output, style: { setProperty() {} } };
  const update = bindRimPicker({ querySelector: () => picker } as unknown as HTMLElement, () => {});
  const old = settings.rims, oldColors = settings.rimColors, oldBrakes = settings.caliperColors;
  const oldLights = settings.headlightColors;
  try {
    settings.rims = {};
    settings.rimColors = {};
    settings.caliperColors = {};
    settings.headlightColors = {};
    update('m4');
    for (const [color, { name }] of Object.entries(headlightColors)) {
      lights.find(b => b.dataset.headlightColor === color)!.dispatchEvent(new Event('click'));
      assert.equal(settings.headlightColors.m4, color);
      assert.equal(lightLabel.textContent, name);
      assert.equal(lights.filter(b => b.pressed).length, 1);
    }
    update('mtb');
    assert.ok(lightRow.hidden);
    update('apex');
    assert.ok(!lightRow.hidden && lights[0].pressed);
    update('m4');
    assert.ok(lights.at(-1)!.pressed);
    lights[0].dispatchEvent(new Event('click'));
    assert.deepEqual(settings.headlightColors, {});
    update('falcon');
    for (const [color, { name }] of Object.entries(caliperColors)) {
      calipers.find(b => b.dataset.caliperColor === color)!.dispatchEvent(new Event('click'));
      assert.equal(settings.caliperColors.falcon, color);
      assert.equal(brakeLabel.textContent, name);
      assert.ok(buttons[0].pressed && swatches[0].pressed);
      assert.equal(calipers.filter(b => b.pressed).length, 1);
    }
    for (const [color, { name }] of Object.entries(rimColors)) {
      swatches.find(b => b.dataset.rimColor === color)!.dispatchEvent(new Event('click'));
      assert.equal(settings.rimColors.falcon, color);
      assert.equal(output.textContent, name);
      assert.ok(buttons[0].pressed);
      assert.equal(swatches.filter(b => b.pressed).length, 1);
    }
    for (const style of styles) {
      buttons.find(b => b.dataset.rim === style)!.dispatchEvent(new Event('click'));
      assert.equal(settings.rims.falcon, style);
      assert.equal(label.textContent, rims[style].name);
      assert.equal(buttons.filter(b => b.pressed).length, 1);
    }
    update('swift');
    assert.ok(buttons[0].pressed && swatches[0].pressed && calipers[0].pressed);
    update('falcon');
    assert.ok(buttons.at(-1)!.pressed && calipers.at(-1)!.pressed);
    calipers[0].dispatchEvent(new Event('click'));
    assert.deepEqual(settings.caliperColors, {});
    assert.ok(buttons.at(-1)!.pressed && swatches.at(-1)!.pressed);
    buttons[0].dispatchEvent(new Event('click'));
    assert.deepEqual(settings.rims, {});
    assert.ok(swatches.at(-1)!.pressed);
    swatches[0].dispatchEvent(new Event('click'));
    assert.deepEqual(settings.rimColors, {});
  } finally {
    settings.rims = old; settings.rimColors = oldColors; settings.caliperColors = oldBrakes;
    settings.headlightColors = oldLights;
  }
});

test('all castings have distinct silhouettes outside the brake disc, including the continuous lock ring', () => {
  const expected = { star: 5, fork: 10, turbine: 7, radial: 12, vortex: 3, bolt: 4,
    honeycomb: 6, scythe: 8, trident: 15, lace: 18, aero: 18,
    dial: 5, petal: 5, mesh: 24, forged: 6, spider: 10, beadlock: 0,
    speciale: 5, stradale: 10, revuelto: 10, countach: 5, veyron: 16, purSport: 5 };
  const silhouettes = new Set<string>();
  for (const style of styles) {
    const mesh = new THREE.Mesh(customCarRim('coupe', style), new THREE.MeshBasicMaterial());
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-1,0,0));
    const hits = Array.from({ length: 180 }, (_, i) => {
      ray.ray.origin.set(1, .28 * Math.cos(i*Math.PI/90), .28 * Math.sin(i*Math.PI/90));
      return ray.intersectObject(mesh).length > 0;
    });
    assert.equal(hits.filter((hit, i) => hit && !hits.at(i-1)).length, expected[style], style);
    if (style === 'beadlock') assert.ok(hits.every(Boolean));
    silhouettes.add(hits.map(Number).join(''));
    disposeObject(mesh);
  }
  assert.equal(silhouettes.size, styles.length);
});

test('the preview windows pass through both faces of the cast spokes', () => {
  const picker = rimPicker();
  for (const style of styles) {
    const design = rims[style];
    if (!('windows' in design)) continue;
    const icon = picker.split(`data-rim="${style}"`)[1].split('</svg>')[0];
    assert.equal(icon.match(/ZM/g)?.length, design.count * design.windows.length);
    const wheel = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const part of rimSpokes(style, 1, .05)) {
      const { position } = part.attributes;
      for (let i = 0; i < position.count; i++) {
        assert.ok(Math.hypot(position.getY(i), position.getZ(i)) < 1, style);
      }
      wheel.add(new THREE.Mesh(part, material));
    }
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-1, 0, 0));
    for (const hole of design.windows) {
      const y = hole.reduce((sum, p) => sum + p[1], 0) / (100 * hole.length);
      const z = -hole.reduce((sum, p) => sum + p[0], 0) / (100 * hole.length);
      ray.ray.origin.set(1, y, z);
      assert.equal(ray.intersectObject(wheel).length, 0, style);
    }
    ray.ray.origin.set(1, .24, 0);
    assert.ok(ray.intersectObject(wheel).length >= 2, style);
    disposeObject(wheel);
  }
});

test('real-world designs identify their inspiration and fit the available wheel depth', () => {
  const picker = rimPicker();
  const references = new Set<string>();
  for (const style of styles) {
    const design = rims[style];
    if (!('inspiration' in design)) continue;
    references.add(design.inspiration);
    assert.ok(picker.split(`data-rim="${style}"`)[1].split('</button>')[0].includes(design.inspiration));
    const parts = rimSpokes(style, .325, .016, .154);
    if (style === 'mesh') assert.equal(parts.length, design.count * 2);
    if (style === 'beadlock') assert.equal(parts.filter(p => p instanceof THREE.CylinderGeometry).length, 16);
    for (const part of parts) {
      const { position, normal } = part.attributes;
      for (let i = 0; i < position.count; i++) {
        assert.ok(position.getX(i) > .077 && position.getX(i) < .18, style);
        assert.ok(Math.hypot(position.getY(i), position.getZ(i)) < .325, style);
        assert.ok(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > .99, style);
      }
      part.dispose();
    }
  }
  assert.ok(references.size >= 12);
  for (const brand of ['Ferrari', 'Lamborghini', 'Bugatti']) {
    assert.ok([...references].filter(name => name.startsWith(brand + ' ')).length >= 2, brand);
  }
});

test('supercar aero inserts sit between the spoke faces and reach the barrel', () => {
  for (const style of ['stradale', 'purSport'] as const) {
    const { count, vane } = rims[style];
    const icon = rimPicker().split(`data-rim="${style}"`)[1].split('</svg>')[0];
    assert.equal(icon.split(vane.color).length - 1, count);
    for (const [radius, depth, center] of [[.325, .016, .154], [.265, .033, 0], [.135, .009, 0]]) {
      const parts = rimSpokes(style, radius, depth, center);
      assert.equal(parts.length, 2 * count);
      for (const blade of parts.slice(count)) {
        const p = blade.attributes.position;
        let outer = 0;
        for (let i = 0; i < p.count; i++) {
          const r = Math.hypot(p.getY(i), p.getZ(i)) / radius;
          const dish = center ? .032 * (1 - r) : 0;
          assert.ok(Math.abs(p.getX(i) - center + dish) < depth, style);
          outer = Math.max(outer, r);
        }
        assert.ok(outer > .95 && outer < 1, style);
      }
      parts.forEach(p => p.dispose());
    }
  }
});

test('procedural cars and motorcycles share one replacement and release it on swap', () => {
  for (const vehicle of PROCEDURAL_VEHICLES) {
    const moto = vehicle.mode === 'motorcycle';
    const group = new THREE.Group();
    const original = moto ? motorcycleRim(vehicle.id, true) : buildWheelGeometry('player', vehicle.body).rim;
    const wheels = Array.from({ length: moto ? 2 : 4 }, () => {
      const rim = new THREE.Mesh(original);
      rim.name = 'Rim';
      return new THREE.Group().add(rim);
    });
    group.add(...wheels);
    const player = { vehicle, group, wheels };
    const stock = original.attributes.color.array.slice();
    applyPlayerRims(player, undefined, 'red');
    assert.notDeepEqual(original.attributes.color.array, stock);
    let disposed = 0;
    for (const style of styles) {
      applyPlayerRims(player, style);
      const mesh = group.getObjectByName('Custom rim') as THREE.Mesh;
      mesh.geometry.addEventListener('dispose', () => disposed++);
      const { color, position, uv, wheelSurface } = mesh.geometry.attributes;
      const before = color.array.slice();
      applyPlayerRims(player, style, 'blue');
      assert.equal(group.getObjectByName('Custom rim'), mesh);
      assert.notDeepEqual(color.array, before);
      for (let i = 0; i < color.count; i++) {
        const disc = moto ? Math.abs(Math.abs(position.getX(i)) - .065) < .0001
          : uv.getX(i) || uv.getY(i) || wheelSurface.getY(i) === 0;
        if (disc) assert.equal(color.getX(i), before[i*3], vehicle.id);
      }
      applyPlayerRims(player, style);
      assert.deepEqual(color.array, before);
      for (const wheel of wheels) {
        assert.equal(wheel.children.length, 2);
        assert.equal((wheel.children[1] as THREE.Mesh).geometry, mesh.geometry);
        assert.equal(wheel.children[0].visible, false);
      }
    }
    applyPlayerRims(player);
    assert.deepEqual(original.attributes.color.array, stock);
    assert.equal(disposed, styles.length);
    assert.ok(wheels.every(w => w.children.length === 1 && w.children[0].visible));
    disposeObject(group);
  }
});

test('only the castings change in batched alloy parts, with lossless reset', () => {
  const carPart = blenderPart('caliper'), bike = bikePart('bike-caliper');
  for (const vehicle of PROCEDURAL_VEHICLES) {
    const moto = vehicle.mode === 'motorcycle' ? new Motorcycle(vehicle) : undefined;
    const hubs = Array.from({ length: 4 }, () => new THREE.Group());
    const group = moto?.group ?? buildVehicleBody(vehicle, createVehicleMaterials('#aaa', '#ccc'), 'player', hubs);
    if (!moto) group.add(...hubs);
    const saved = new Map<THREE.Mesh, THREE.TypedArray>();
    group.traverse(mesh => {
      if (mesh instanceof THREE.Mesh && /alloy|front-caliper/.test(mesh.name) && mesh.geometry.attributes.color) {
        saved.set(mesh, mesh.geometry.attributes.color.array.slice());
      }
    });
    const player = { group, vehicle };
    for (const paint of ['yellow', 'purple'] as const) {
      applyCaliperColor(player, paint);
      const expected = new THREE.Color(caliperColors[paint].hex).toArray().map(Math.fround);
      let painted = 0;
      for (const [mesh, stock] of saved) {
        const { color } = mesh.geometry.attributes;
        for (let i = 0; i < color.count; i++) {
          if (color.getX(i) === stock[i*3] && color.getY(i) === stock[i*3+1] && color.getZ(i) === stock[i*3+2]) continue;
          assert.ok(color.getX(i) === expected[0] && color.getY(i) === expected[1] && color.getZ(i) === expected[2], vehicle.id);
          painted++;
        }
      }
      assert.equal(painted, moto ? 2 * bike.attributes.position.count : 4 * carPart.attributes.position.count, vehicle.id);
      if (moto) {
        moto.setTravel([0, .05]);
        const rear = group.getObjectByName('Brake caliper') as THREE.Mesh;
        assert.equal(rear.material.color.getStyle(), new THREE.Color(caliperColors[paint].hex).getStyle());
        assert.ok(rear.parent!.position.equals(moto.wheels[1].position));
      }
    }
    applyCaliperColor(player);
    assert.ok(!group.getObjectByName('Brake caliper'));
    for (const [mesh, stock] of saved) assert.deepEqual(mesh.geometry.attributes.color.array, stock, vehicle.id);
    disposeObject(group);
  }
  carPart.dispose();
  bike.dispose();
});

test('imported wheels fit each tyre bead, including staggered and six-wheel vehicles', async () => {
  const cars = [...VEHICLES.filter(v => roadSpec(v)), ...OFFROAD_VEHICLES];
  const paths = new Map(cars.map(v => [v.suspension ? '/offroad/' + v.id : roadAssetPath(v), v]));
  let index = 0;
  for (const [path, vehicle] of paths) {
    const style = styles[index++ % styles.length];
    const group = await asset(path);
    const hubs = Array.from({ length: (vehicle.suspension?.axles ?? 2) * 2 }, (_, i) =>
      group.getObjectByName((vehicle.edition ?? vehicle.id) + '_hub' + i)!);
    prepareCarWheels(hubs, vehicle);
    const original = hubs.flatMap(h => h.children as THREE.Mesh[]).map(m => [m, m.geometry.index] as const);
    const wheels = hubs.map(() => new THREE.Group());
    const player = { group, vehicle, wheels };
    const finishes = new Map<THREE.Mesh, { material: THREE.MeshStandardMaterial; stock: number }>();
    group.traverse(part => {
      if (part instanceof THREE.Mesh && part.material instanceof THREE.MeshStandardMaterial) {
        finishes.set(part, { material: part.material, stock: part.material.color.getHex() });
      }
    });
    for (const paint of ['blue', 'lime'] as const) {
      applyCaliperColor(player, paint);
      const painted = new Set<string>();
      for (const [part, { stock }] of finishes) {
        const parent = part.parent!.name;
        if (part.material.color.getHex() === stock) continue;
        assert.match(parent, /_caliper\d+$/, path);
        assert.match(part.material.name, /^(Ceramic caliper|Caliper )/, path);
        assert.equal(part.material.color.getHexString(), caliperColors[paint].hex.slice(1), path);
        painted.add(parent);
      }
      assert.equal(painted.size, hubs.length, path);
    }
    applyCaliperColor(player);
    for (const [part, { material, stock }] of finishes) {
      assert.equal(part.material, material);
      assert.equal(material.color.getHex(), stock, path);
    }
    applyPlayerRims(player, style); // Choice made while loading.
    wheels.forEach((wheel, i) => wheel.add(hubs[i]));
    group.add(...wheels);
    const saved = original.map(([mesh]) => ({ mesh, material: mesh.material, color: mesh.geometry.attributes.color.array.slice() }));
    applyPlayerRims(player, undefined, 'red');
    for (const hub of hubs) {
      assert.ok(saved.some(({ mesh, material, color }) => mesh.parent === hub &&
        (mesh.material !== material || mesh.geometry.attributes.color.array.some((v, i) => v !== color[i]))), path);
    }
    for (const { mesh, material, color } of saved) {
      if (['Sidewall', 'Mud', 'Moulded type', 'Race tyre print'].includes(material.name)) {
        assert.deepEqual(mesh.geometry.attributes.color.array, color, path);
      }
    }
    applyPlayerRims(player, style, 'red');
    for (const { mesh, material, color } of saved) {
      assert.equal(mesh.material, material);
      assert.deepEqual(mesh.geometry.attributes.color.array, color, path);
    }
    for (const hub of hubs) {
      const tyre = hub.children.find(m => (m as THREE.Mesh).material.name === 'Sidewall') as THREE.Mesh;
      const rim = hub.getObjectByName('Custom rim') as THREE.Mesh;
      assert.ok(tyre.visible && rim?.visible, path);
      const bead = tyreBead(tyre.geometry);
      rim.geometry.computeBoundingBox();
      const { x, y } = rim.geometry.boundingBox!.max;
      assert.ok(y > bead && y < bead + .025, path);
      assert.ok(Math.abs(x / tyre.geometry.boundingBox!.max.x - 1) < .03, path);
    }
    applyPlayerRims(player);
    assert.ok(!group.getObjectByName('Custom rim'));
    for (const [part, index] of original) assert.ok(part.visible && part.geometry.index === index, path);
    disposeObject(group);
  }
});

test('bicycle spokes swap without losing the original one-piece wheel or its axle', async () => {
  for (const [index, vehicle] of MOUNTAIN_BIKES.entries()) {
    const group = await asset('/vehicles/' + vehicle.id);
    const wheels = ['FrontWheel', 'RearWheel'].map(name => group.getObjectByName(name) as THREE.Mesh);
    const indices = wheels.map(w => w.geometry.index);
    for (const w of wheels) finishBicycleWheel(w, bikeGeometry(vehicle).wheelRadius);
    const stock = wheels.map(w => w.geometry.attributes.color.array.slice());
    const player = { vehicle, group };
    applyCaliperColor(player, 'orange');
    const brakes = ['Sliders', 'Swingarm'].map(name => group.getObjectByName(name)!.getObjectByName('Brake caliper') as THREE.Mesh);
    applyCaliperColor(player, 'red');
    for (const brake of brakes) {
      assert.equal(brake.material.color.getHexString(), caliperColors.red.hex.slice(1), vehicle.id);
      brake.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(brake.geometry.boundingSphere!.radius));
    }
    applyPlayerRims({ vehicle, group }, undefined, 'gold');
    for (const [i, w] of wheels.entries()) {
      const { color, wheelSurface } = w.geometry.attributes;
      assert.notDeepEqual(color.array, stock[i], vehicle.id);
      for (let k = 0; k < color.count; k++) {
        if (wheelSurface.getY(k) === 0) assert.equal(color.array[k*4], stock[i][k*4], vehicle.id);
      }
    }
    applyPlayerRims({ vehicle, group }, styles[index % styles.length], 'gold');
    for (const [i, w] of wheels.entries()) {
      assert.ok(w.visible && w.geometry.index!.count < indices[i]!.count, vehicle.id);
      const rim = w.getObjectByName('Custom rim') as THREE.Mesh;
      rim.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(rim.geometry.boundingSphere!.radius));
    }
    assert.ok(brakes.every(brake => brake.parent));
    applyCaliperColor(player);
    assert.ok(brakes.every(brake => !brake.parent));
    applyPlayerRims({ vehicle, group });
    wheels.forEach((w, i) => {
      assert.equal(w.geometry.index, indices[i]);
      assert.deepEqual(w.geometry.attributes.color.array, stock[i]);
    });
    disposeObject(group);
  }
});
