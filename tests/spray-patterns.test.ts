import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { isSprayPattern, sprayPatterns } from '../src/content/spray-patterns.ts';
import { getVehicle, roadSpec } from '../src/content/vehicles.ts';
import { applyTeamWrap } from '../src/render/team-wrap.ts';
import { BodyMud } from '../src/render/body-mud.ts';
import { showroomModels, showroomPage } from '../src/ui/showroom-ui.ts';
import { sprayPicker } from '../src/ui/spray-picker.ts';

test('garage and showroom expose the same six patterns and one independent off switch', () => {
  const ids = Object.keys(sprayPatterns);
  assert.equal(ids.length, 7);
  for (const id of [undefined, null, 0, 'constructor', 'unknown']) assert.equal(isSprayPattern(id), false);
  for (const id of ids) {
    assert.ok(isSprayPattern(id));
    const picker = sprayPicker(id);
    assert.ok(showroomPage(id).includes(picker));
    assert.deepEqual([...picker.matchAll(/data-spray="([^"]+)"/g)].map(m => m[1]), ids);
    assert.equal(picker.match(/aria-pressed="true"/g)?.length, 1);
    assert.match(picker, new RegExp(`data-spray="${id}"[^>]*aria-pressed="true"`));
    if (id === 'none') assert.match(picker, /data-spray-base hidden/);
    else {
      const { reference, number } = sprayPatterns[id];
      assert.ok(existsSync(new URL('../public/showroom/' + reference + '-s.webp', import.meta.url)));
      assert.match(number, /^\d{2}$/);
      assert.match(picker, /type="checkbox" checked>实拍配色/);
      assert.doesNotMatch(sprayPicker(id, false), /type="checkbox" checked/);
    }
    assert.doesNotMatch(picker, /data-livery/);
  }
});

// Inspect only geometry, shader source and texture ownership. No game or GL context.
function withCanvas(check: (labels: string[]) => void) {
  const old = { document: globalThis.document, Path2D: globalThis.Path2D };
  const labels: string[] = [];
  const ctx = new Proxy({
    fillText: (text: string) => labels.push(text),
    createLinearGradient: () => ({ addColorStop() {} }),
  }, {
    get: (target,key) => Reflect.get(target,key) ?? (() => {}),
  });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ctx }) }, Path2D: class {} });
  try { check(labels); } finally {
    for (const [key,value] of Object.entries(old)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key);
      else Reflect.set(globalThis, key, value);
    }
  }
}

function compile(material: THREE.MeshStandardMaterial) {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.match(shader.vertexShader, /vSprayUv = sprayUv/);
  assert.match(shader.fragmentShader, /mix\(diffuseColor.rgb, sprayInk.rgb, sprayInk.a\)/);
  return shader;
}

test('Mustang 65 prints both doors, hood and endplates and keeps the same UVs for custom paint', () => withCanvas(labels => {
  const car = getVehicle('mustanggt3');
  const body = new THREE.Group();
  body.name = 'mustanggt3_body';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1.022, .902, 2.157, 1.022, 1.013, 2.428, -1, .3, 0, -.696, .79, .415,
  ], 3));
  const paint = new THREE.MeshStandardMaterial();
  paint.name = 'Paint_mustanggt3';
  body.add(new THREE.Mesh(geometry, paint));
  applyTeamWrap(body, car, 'stock', 'endurance');
  assert.equal(labels.filter(s => s === '65').length, 5);
  assert.equal(labels.filter(s => s === 'FORD').length, 5);
  const uv = geometry.attributes.sprayUv;
  assert.ok(uv.getY(0) < .05 && uv.getY(1) > .95);
  assert.ok(uv.getY(2) > .05 && uv.getY(2) < .5);
  assert.ok(uv.getY(3) < .05 && Math.abs(uv.getX(3) - .25) < .001);
  const uniform = compile(paint).uniforms.sprayMap;
  assert.equal(uniform.value.userData.photo, true);
  let released = 0;
  uniform.value.addEventListener('dispose', () => released++);
  applyTeamWrap(body, car, 'stock', 'endurance', false);
  assert.equal(released, 1);
  assert.equal(uniform.value.userData.photo, false);
  assert.equal(geometry.attributes.sprayUv, uv);
  paint.dispose();
  geometry.dispose();
}));

test('every shell can use the graphics without changing existing maps, UVs or draw counts', () => withCanvas(() => {
  for (const vehicle of showroomModels) {
    const id = vehicle.edition ?? vehicle.id;
    const root = new THREE.Group(), body = new THREE.Group();
    const geometry = new THREE.BoxGeometry(1.8, .9, 4);
    const paint = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
    if (roadSpec(vehicle) || vehicle.suspension) {
      body.name = id + '_body';
      paint.material.name = 'Paint_' + id;
    } else paint.name = vehicle.bike ? 'Paint' : vehicle.mode === 'motorcycle' ? 'motorcycle-paint' : 'vehicle-paint';
    const number = new THREE.Group();
    number.name = 'vehicle-number';
    root.add(body, number);
    body.add(paint);
    if (vehicle.edition) paint.material.map = new THREE.Texture();
    applyTeamWrap(root, vehicle, 'team');
    const map = paint.material.map, uv = geometry.attributes.uv, index = geometry.index;
    applyTeamWrap(root, vehicle, 'team', 'glacier');
    assert.equal(compile(paint.material).uniforms.sprayMap.value.name, 'glacier', vehicle.id);
    assert.equal(geometry.attributes.sprayUv.count, geometry.attributes.position.count);
    assert.equal(geometry.attributes.uv, uv);
    assert.equal(geometry.index, index);
    assert.equal(body.children.length, 1);
    applyTeamWrap(root, vehicle, 'team', 'none');
    assert.equal(paint.material.map, map);
    assert.equal(compile(paint.material).uniforms.sprayMap.value, null);
    applyTeamWrap(root, vehicle, 'stock', 'acid');
    if (paint.name === 'vehicle-paint') assert.equal(number.visible, false);
    applyTeamWrap(root, vehicle, 'stock');
    assert.equal(number.visible, true);
    paint.material.map?.dispose();
    paint.material.dispose();
    geometry.dispose();
  }
}));

test('doors already separated in the showroom take the same projection as the fixed body', () => withCanvas(() => {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  body.name = 'vehicle-paint';
  const door = new THREE.Mesh(new THREE.BufferGeometry(), body.material);
  door.geometry.setAttribute('position', body.geometry.attributes.position);
  root.add(body, door);
  applyTeamWrap(root, getVehicle('falcon'), 'stock', 'endurance');
  const uv = body.geometry.attributes.sprayUv;
  assert.ok(uv);
  assert.equal(door.geometry.attributes.sprayUv, uv);
  applyTeamWrap(root, getVehicle('falcon'), 'stock', 'prism');
  assert.equal(body.geometry.attributes.sprayUv, uv);
  body.material.dispose(); door.geometry.dispose(); body.geometry.dispose();
}));

test('switching prints preserves mud shading and releases only the old spray', () => withCanvas(() => {
  const vehicle = getVehicle('gt3rpinky');
  const body = new THREE.Group();
  body.name = 'gt3r_body';
  const source = new THREE.MeshPhysicalMaterial({ map: new THREE.Texture() });
  source.name = 'Paint_gt3r';
  const paint = new THREE.Mesh(new THREE.BoxGeometry(), source);
  body.add(paint);
  const mud = new BodyMud();
  mud.bind(body, vehicle);
  const atlas = paint.material.map;
  applyTeamWrap(body, vehicle, 'stock', 'heritage');
  const shader = compile(paint.material);
  assert.ok(shader.fragmentShader.indexOf('sprayInk') < shader.fragmentShader.indexOf('float mudCover'));
  assert.equal(shader.uniforms.bodyMudMap.value, mud.map);
  const uniform = shader.uniforms.sprayMap;
  const first = uniform.value;
  let released = 0;
  first.addEventListener('dispose', () => released++);
  applyTeamWrap(body, vehicle, 'stock', 'heritage');
  assert.equal(uniform.value, first);
  applyTeamWrap(body, vehicle, 'stock', 'sunset');
  assert.equal(released, 1);
  assert.equal(uniform.value.name, 'sunset');
  assert.equal(paint.material.map, atlas);
  uniform.value.addEventListener('dispose', () => released++);
  paint.material.dispose();
  assert.equal(released, 2);
  paint.geometry.dispose(); source.dispose(); atlas?.dispose(); mud.map.dispose();
}));
