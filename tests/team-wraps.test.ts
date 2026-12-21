import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES, getVehicle, roadSpec } from '../src/content/vehicles.ts';
import { teamWraps } from '../src/content/team-wraps.ts';
import { LIVERIES } from '../src/settings.ts';
import { applyTeamWrap } from '../src/render/team-wrap.ts';
import { applyVehiclePaint } from '../src/render/vehicle-paint.ts';
import { BodyMud } from '../src/render/body-mud.ts';
import { liveryPicker } from '../src/ui/ui.ts';
import type { Race } from '../src/simulation/race.ts';

test('every garage vehicle has the full palette, with team swatches only for supported models', () => {
  const all = [...VEHICLES, ...OFFROAD_VEHICLES, ...MOUNTAIN_BIKES];
  const stock = all.filter(v => !v.edition && !v.audi);
  assert.deepEqual(Object.keys(teamWraps).sort(), stock.map(v => v.id).sort());
  for (const vehicle of all) {
    const picker = liveryPicker({ vehicle } as Race);
    assert.equal(picker.includes('data-livery="team"'), !!teamWraps[vehicle.id], vehicle.id);
    assert.equal(picker.match(/aria-pressed="true"/g)?.length, 1);
    for (const id of LIVERIES.keys()) assert.ok(picker.includes('data-livery="' + id + '"'), vehicle.id);
  }
  const flight = liveryPicker({ vehicle: getVehicle('falcon'), vehicleId: 'falcon', isAircraft: true } as Race);
  assert.doesNotMatch(flight, /data-livery="team"/);
});

test('muted sage and metallic burgundy keep distinct bases under gloss and restore other finishes', () => {
  const paint = new THREE.MeshPhysicalMaterial({ roughness: .34, metalness: .18, clearcoat: .82,
    clearcoatRoughness: .21, specularColor: '#fefdeb' });
  const standard = new THREE.MeshStandardMaterial({ roughness: .32, metalness: .12 });
  const choose = (name: string) => {
    const index = LIVERIES.findIndex(p => p.name === name);
    applyVehiclePaint(paint, index);
    applyVehiclePaint(standard, index);
  };
  for (const [name, restore] of [['深绿', '白色'], ['深红色', '砂岩白']]) {
    choose(name);
    assert.equal(paint.clearcoat, 1);
    assert.ok(paint.clearcoatRoughness > 0 && paint.clearcoatRoughness < .11);
    assert.ok(paint.roughness > 2 * paint.clearcoatRoughness);
    assert.equal(standard.roughness, paint.roughness);
    assert.equal(standard.metalness, paint.metalness);
    const { r, g, b } = paint.color.clone().convertLinearToSRGB();
    if (name === '深绿') {
      assert.equal(paint.color.getHexString(), '516054');
      assert.equal(standard.color.getHexString(), '516054');
      assert.ok(g > b && b > r && (g - r) / g < .2);
      assert.ok(paint.metalness < .2);
      assert.ok(paint.specularColor.r > .8 && paint.specularColor.b > .8);
    } else {
      assert.ok(r > .4 && r < .56 && b > 2 * g && r > 2 * b);
      assert.ok(paint.metalness > .5);
      assert.ok(paint.specularColor.r > paint.specularColor.b && paint.specularColor.b > paint.specularColor.g);
    }
    choose(restore);
    assert.equal(paint.clearcoat, .82);
    assert.equal(paint.clearcoatRoughness, .21);
    assert.equal(paint.specularColor.getHexString(), 'fefdeb');
    assert.equal(standard.roughness, .32);
    assert.equal(standard.metalness, .12);
  }
  paint.dispose(); standard.dispose();
});

test('basic paints hide the edition wrap, change reflectivity and restore the original finish after mud binding', () => {
  const wrap = new THREE.Texture();
  const paint = new THREE.MeshPhysicalMaterial({ map: wrap, roughness: .24, metalness: .32, clearcoat: 1 });
  paint.name = 'Paint_gt3r';
  const body = new THREE.Group();
  body.name = 'gt3r_body';
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint);
  body.add(mesh);
  const choose = (name: string) => applyVehiclePaint(paint, LIVERIES.findIndex(p => p.name === name), 'ffffff', wrap);
  choose('哑光黑');
  const mud = new BodyMud();
  mud.bind(body, getVehicle('gt3rpinky'));
  assert.notEqual(mesh.material, paint);
  for (const name of ['哑光黑', '哑光灰', '白色', '银色', '深绿', '深红色']) {
    choose(name);
    const material = mesh.material;
    assert.equal(material.map, null);
    assert.equal(material.color.getHexString(), LIVERIES.find(p => p.name === name)!.color.slice(1));
    if (name.startsWith('哑光')) {
      assert.ok(material.roughness > .75 && material.metalness < .1);
      assert.equal(material.clearcoat, 0);
    } else {
      assert.ok(material.roughness < .4);
      assert.equal(material.clearcoat, 1);
      assert.equal(material.metalness > .6, name === '银色');
    }
  }
  applyVehiclePaint(paint, 0, 'ffffff', wrap);
  assert.equal(mesh.material.map, wrap);
  assert.equal(mesh.material.color.getHexString(), 'ffffff');
  assert.equal(mesh.material.roughness, .24);
  assert.equal(mesh.material.metalness, .32);
  mesh.geometry.dispose(); mesh.material.dispose(); paint.dispose(); wrap.dispose(); mud.map.dispose();
});

// Test only the material and texture data. No game, browser or WebGL renderer.
test('team decals use the existing paint batch, preserve the edition atlas and release switched wraps', () => {
  const original = globalThis.document;
  const context = new Proxy({ createLinearGradient: () => ({ addColorStop() {} }) }, {
    get: (target,key) => Reflect.get(target,key) ?? (() => {}),
  });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  try {
    for (const vehicle of [...VEHICLES, ...OFFROAD_VEHICLES, ...MOUNTAIN_BIKES]) {
      const root = new THREE.Group(), body = new THREE.Group();
      const geometry = new THREE.BoxGeometry(1.9, .9, 4);
      geometry.deleteAttribute('uv');
      const mat = new THREE.MeshStandardMaterial();
      const paint = new THREE.Mesh(geometry,mat);
      if (roadSpec(vehicle) || vehicle.suspension) {
        body.name = vehicle.id + '_body';
        mat.name = 'Paint_' + vehicle.id;
      } else paint.name = vehicle.bike ? 'Paint' : vehicle.mode === 'motorcycle' ? 'motorcycle-paint' : 'vehicle-paint';
      const plate = new THREE.Group();
      plate.name = 'vehicle-number';
      body.add(paint); root.add(body,plate);
      const originalMap = vehicle.edition ? new THREE.Texture() : null;
      mat.map = originalMap;
      const index = geometry.index;
      applyTeamWrap(root,vehicle,'team');
      assert.equal(paint.geometry.index,index);
      if (vehicle.audi) {
        applyTeamWrap(root, vehicle, 'rival');
        assert.equal(mat.map, null);
        assert.equal(geometry.hasAttribute('uv'), false);
      } else if (vehicle.edition) {
        assert.equal(mat.map,originalMap);
        originalMap!.dispose();
      } else {
        const uv = geometry.getAttribute('uv');
        assert.equal(uv.count, geometry.getAttribute('position').count);
        assert.equal(plate.visible, paint.name !== 'vehicle-paint');
        const texture = mat.map!;
        assert.equal(texture.name,'team-wrap');
        assert.equal(texture.colorSpace,THREE.SRGBColorSpace);
        assert.equal(texture.flipY,false);
        let disposed = 0;
        texture.addEventListener('dispose', () => disposed++);
        applyTeamWrap(root,vehicle,'team');
        assert.equal(mat.map,texture);
        applyTeamWrap(root,vehicle,'stock');
        assert.equal(plate.visible,true);
        assert.equal(disposed,1);
        assert.equal(mat.map,null);
        applyTeamWrap(root,vehicle,'rival');
        assert.equal(mat.map!.image.width,250);
        mat.map!.dispose();
      }
      geometry.dispose(); mat.dispose();
    }
  } finally {
    if (original) globalThis.document = original;
    else Reflect.deleteProperty(globalThis,'document');
  }
});
