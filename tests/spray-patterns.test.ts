import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { separateCoachNumbers } from '../src/render/coach-numbers.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { isPaintChoice, sharedById, sharedWraps } from '../src/content/shared-wraps.ts';
import { teamWraps } from '../src/content/team-wraps.ts';
import { isSprayPattern, sprayPatterns } from '../src/content/spray-patterns.ts';
import { collectionSprays, isCollectionSpray } from '../src/content/collection-sprays.ts';
import { getVehicle, roadSpec } from '../src/content/vehicles.ts';
import { applyTeamWrap, projectWrap } from '../src/render/team-wrap.ts';
import { BodyMud } from '../src/render/body-mud.ts';
import { showroomModels, showroomPage } from '../src/ui/showroom-ui.ts';
import { bindSprayPicker, sprayPicker } from '../src/ui/spray-picker.ts';

test('garage and showroom expose the same spray patterns and one independent off switch', () => {
  const ids = Object.keys(sprayPatterns);
  assert.equal(ids.length, 50);
  assert.equal(new Set(Object.values(sprayPatterns).map(p => p.reference)).size, ids.length);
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
      if (!isCollectionSpray(id)) {
        assert.ok(existsSync(new URL('../public/showroom/' + reference + '-s.webp', import.meta.url)));
      }
      const swatch = picker.split(`data-spray="${id}"`)[1].split('</button>')[0];
      assert.match(swatch, /<svg/);
      if (number) assert.match(number, /^\d{1,3}$/);
      else assert.doesNotMatch(swatch, /<text/);
      assert.match(picker, /type="checkbox" checked>实拍配色/);
      assert.doesNotMatch(sprayPicker(id, false), /type="checkbox" checked/);
    }
    assert.doesNotMatch(picker, /data-livery/);
  }
});

test('all seven sheets keep their original row order and the picker opens on the saved group', () => {
  const designs = Object.values(collectionSprays);
  assert.deepEqual(designs.map(item => item.reference),
    Array.from({ length: 21 }, (_, i) => `${1 + Math.floor(i/3)}-${1 + i%3}`));
  assert.deepEqual(designs.map(item => item.number), [
    '03','45','', '', '007','4', '64','','16', '23','','', '1','01','', '','','', '','','',
  ]);
  for (const id of ['none','daytona','obsidian','endurance'] as const) {
    const picker = sprayPicker(id);
    const classic = id === 'endurance';
    assert.ok(picker.includes(`data-spray-set="new" aria-expanded="${!classic}"`));
    assert.ok(picker.includes(`data-set="classic"${classic ? '' : ' hidden'}>`));
    assert.ok(picker.includes(`data-set="new"${classic ? ' hidden' : ''}>`));
  }
});

test('switching collections only changes the visible swatches', () => {
  const panels = ['classic','new'].map(set => ({ dataset: { set }, hidden: set === 'classic' }));
  const buttons = panels.map(panel => ({
    dataset: { spraySet: panel.dataset.set },
    expanded: !panel.hidden,
    setAttribute(key: string, value: string) {
      assert.equal(key, 'aria-expanded');
      this.expanded = value === 'true';
    },
  }));
  class Group extends EventTarget {
    dataset = { activeSpray: 'none' };
    querySelector() { return this; }
    querySelectorAll(selector: string) { return selector === '[data-spray-set]' ? buttons : panels; }
  }
  const group = new Group();
  bindSprayPicker(group as unknown as HTMLElement, () => assert.fail('browsing must not repaint'));
  for (const button of buttons) {
    const event = new Event('click');
    Object.defineProperty(event,'target',{ value: { closest: () => button } });
    group.dispatchEvent(event);
    assert.deepEqual(panels.map(p => p.hidden), panels.map(p => p.dataset.set !== button.dataset.spraySet));
    assert.deepEqual(buttons.map(b => b.expanded), buttons.map(b => b === button));
  }
});

test('classic picker distinguishes the two 8 plates and keeps the unnumbered designs', () => {
  const picker = sprayPicker('bubble');
  const icon = (id: string) => picker.split(`data-spray="${id}"`)[1].split('</button>')[0];
  assert.match(icon('bubble'), /BWT<\/text>.*#00815a.*#ffca18.*>8<\/text>/s);
  assert.match(icon('tricolore'), /fill="white" stroke="#101423".*>8<\/text>/s);
  assert.match(icon('heritage'), /<ellipse/);
  assert.equal(icon('dakar').match(/<circle/g)?.length,4);
  for (const id of ['dakar','spectrum','lagoon']) assert.doesNotMatch(icon(id),/<text/);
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
  Object.assign(globalThis, {
    document: { createElement: () => ({ getContext: () => ctx }) },
    Path2D: class { moveTo() {} lineTo() {} },
  });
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
  assert.match(shader.vertexShader, /vSprayUv = sprayNative \? uv : sprayUv/);
  assert.match(shader.fragmentShader, /mix\(diffuseColor.rgb, sprayInk.rgb, sprayInk.a\)/);
  return shader;
}

test('numbered patterns print both sides, leaving unnumbered and modelled race numbers alone', () => withCanvas(labels => {
  for (const id of Object.keys(sprayPatterns)) {
    if (!isSprayPattern(id) || id === 'none') continue;
    for (const shell of ['falcon', 'clipper', 'cobra'] as const) {
      const root = new THREE.Group();
      const paint = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
      if (shell !== 'falcon') {
        root.name = shell + '_body';
        paint.material.name = 'Paint_' + shell;
      } else paint.name = 'vehicle-paint';
      root.add(paint);
      labels.length = 0;
      applyTeamWrap(root, getVehicle(shell), 'stock', id);
      assert.equal(compile(paint.material).uniforms.sprayMap.value.name, id);
      const count = labels.filter(text => text === sprayPatterns[id].number).length;
      if (shell !== 'falcon' || !sprayPatterns[id].number) assert.equal(count, 0, id);
      else assert.ok(count >= 2, id);
      paint.material.dispose();
      paint.geometry.dispose();
    }
  }
}));

test('race numbers keep their leading zero in the picker and on both doors', () => withCanvas(labels => {
  const root = new THREE.Group();
  const paint = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  paint.name = 'vehicle-paint';
  root.add(paint);
  for (const [id, number] of [['papaya','03'], ['aureate','01'], ['daytona','03'], ['heart','007'], ['xtreme','01']] as const) {
    assert.ok(sprayPicker(id).includes('>' + number + '</text>'));
    labels.length = 0;
    applyTeamWrap(root, getVehicle('falcon'), 'stock', id);
    assert.ok(labels.filter(text => text === number).length >= 2);
  }
  paint.material.dispose();
  paint.geometry.dispose();
}));

test('a single-seater projects both sidepods onto the door stripe and keeps a centred nose number', () => withCanvas(labels => {
  const body = new THREE.Group();
  body.name = 'kite_body';
  const paint = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
  paint.material.name = 'Paint_kite';
  paint.geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -.75, .04, 0, .75, .04, 0, 0, .20, -1.31,
  ], 3));
  body.add(paint);
  applyTeamWrap(body, getVehicle('kite'), 'stock', 'slipstream');
  const uv = paint.geometry.attributes.sprayUv;
  assert.ok(Math.abs(uv.getY(0) + uv.getY(1) - 1) < .001);
  assert.ok(Math.abs((uv.getY(1) - .5)*832 - 298) < 2);
  assert.ok(Math.abs(uv.getX(2) - .263) < .001 && Math.abs(uv.getY(2) - .5) < .001);
  assert.equal(labels.filter(text => text === '3').length, 3);
  paint.material.dispose();
  paint.geometry.dispose();
}));

test('Mustang 65 uses the factory atlas alone for the matching photo spray', () => withCanvas(() => {
  const car = getVehicle('mustanggt3');
  assert.match(car.name, /65 蓝白红奔马/);
  const root = new THREE.Group();
  root.name = 'mustanggt3_body';
  const atlas = new THREE.Texture();
  const paint = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: atlas }));
  paint.material.name = 'Paint_mustanggt3';
  root.add(paint);
  applyTeamWrap(root,car,'stock','endurance');
  assert.equal(paint.geometry.hasAttribute('sprayUv'),false);
  applyTeamWrap(root,car,'stock','endurance',false);
  const ink = compile(paint.material).uniforms.sprayMap;
  assert.ok(ink.value);
  applyTeamWrap(root,car,'stock','endurance',true);
  assert.equal(ink.value,null);
  assert.equal(paint.material.map,atlas);
  paint.material.dispose();
  paint.geometry.dispose();
  atlas.dispose();
}));

test('GT3s share timing and endplate artwork without disturbing their edition atlas', () => withCanvas(labels => {
  const car = getVehicle('mustanggt3');
  const body = new THREE.Group();
  body.name = 'mustanggt3_body';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1.022, .902, 2.157, 1.022, 1.013, 2.428, -1, .3, 0, -.696, .79, .415, 0, .8, 1.6,
  ], 3));
  const atlas = new THREE.Float32BufferAttribute([
    1244/1536, 1607/1664, 1490/1536, 1542/1664, .25, .25,
    128/1536, 1575.5/1664, 128/1536, 1575.5/1664,
  ], 2);
  geometry.setAttribute('uv', atlas);
  const paint = new THREE.MeshStandardMaterial();
  paint.name = 'Paint_mustanggt3';
  body.add(new THREE.Mesh(geometry, paint));
  applyTeamWrap(body, car, 'stock', 'endurance');
  assert.equal(labels.filter(s => s === '65').length, 4);
  assert.equal(labels.filter(s => s === 'FORD').length, 4);
  const uv = geometry.attributes.sprayUv;
  assert.ok(uv.getY(0) < .05 && uv.getY(1) < uv.getY(0));
  assert.ok(uv.getX(0) < .5 && uv.getX(1) > .5);
  assert.ok(uv.getY(2) > .05 && uv.getY(2) < .5);
  assert.ok(uv.getY(3) < .05 && Math.abs(uv.getX(3) - .25) < .001);
  assert.equal(uv.getX(3), uv.getX(4));
  assert.equal(uv.getY(3), uv.getY(4));
  assert.equal(geometry.attributes.uv, atlas);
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

test('GT3 banners, wings, bumper tabs and plates use separate strips with upright text', () => {
  const car = getVehicle('m4gt3');
  const boxes = [[266,1542,945,1658],[6,1622,250,1659],[1242,1619,1491,1659],[963,1542,1226,1658]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(boxes.length*6),3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(boxes.flatMap(([l,t,r,b]) =>
    [l/1536,t/1664,r/1536,b/1664]),2));
  projectWrap(geometry,car,'sprayUv');
  const uv = geometry.attributes.sprayUv;
  for (let i=0;i<boxes.length*2;i+=2) {
    assert.ok(uv.getX(i)<uv.getX(i+1) && uv.getY(i)<uv.getY(i+1));
    assert.ok(uv.getY(i)>.95 || uv.getY(i+1)<.05);
    for (let j=0;j<i;j+=2) {
      assert.ok(uv.getY(i)>uv.getY(j+1) || uv.getY(i+1)<uv.getY(j) ||
        uv.getX(i)>uv.getX(j+1) || uv.getX(i+1)<uv.getX(j));
    }
  }
  geometry.dispose();
});

test('the GT500 wing samples the DENSO lettering separately from its body', () => withCanvas(labels => {
  const car = getVehicle('supradenso');
  const body = new THREE.Group();
  body.name = 'supragt500_body';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0,.8,2, 0,.8,2],3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute([128/1536,1640/1664,.5,.5],2));
  const material = new THREE.MeshStandardMaterial();
  material.name = 'Paint_supragt500';
  body.add(new THREE.Mesh(geometry,material));
  applyTeamWrap(body,car,'stock','glacier');
  const uv = geometry.attributes.sprayUv;
  assert.ok(uv.getY(0)>.95 && Math.abs(uv.getX(0)-.75)<.001);
  assert.ok(Math.abs(uv.getY(1)-.5)<.001);
  assert.ok(labels.includes('KOBELCO') && labels.includes('DENSO'));
  geometry.dispose();
  material.dispose();
}));

test('recessed doors keep numbers at one height across the intake', () => {
  for (const id of ['valkyrie','scg003c','missionx','fvision75','morgangt3'] as const) {
    const car = getVehicle(id);
    const width = roadSpec(car)!.bodyWidth/2;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      width,.14,0, .8*width,.14,0, -.8*width,.14,0, .8*width,.26,0,
    ],3));
    projectWrap(geometry,car,'sprayUv');
    const uv = geometry.attributes.sprayUv;
    assert.equal(uv.getY(0), uv.getY(1));
    assert.ok(Math.abs(uv.getY(1)+uv.getY(2)-1)<.001);
    assert.ok(uv.getY(3)<uv.getY(1));
    geometry.dispose();
  }
});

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

test('shared paints keep stable IDs, local art, and their own picker group', () => {
  assert.equal(sharedById.size, sharedWraps.length);
  assert.equal(sharedWraps.filter(w => w.team).length, Object.keys(teamWraps).length);
  for (const wrap of sharedWraps) {
    assert.ok(isPaintChoice(wrap.id));
    assert.ok(!isSprayPattern(wrap.id));
    assert.ok(wrap.label);
    assert.equal(wrap.id, (wrap.team ? 'team:' : 'edition:') + wrap.source.id);
    if (wrap.team) assert.equal(teamWraps[wrap.source.id],wrap.team);
    else for (const ext of ['png','webp']) {
      assert.ok(existsSync(new URL('../public/editions/' + wrap.source.id + '.' + ext, import.meta.url)), wrap.id);
    }
  }
  for (const id of ['edition:falcon','team:unknown','team:constructor','../','amg711',null]) {
    assert.equal(isPaintChoice(id),false);
  }
  assert.ok(isPaintChoice('ember'));
  const picker = sprayPicker('edition:gt3rsakura');
  assert.ok(showroomPage('edition:gt3rsakura').includes(picker));
  assert.match(picker,/data-spray-set="shared" aria-expanded="true"/);
  assert.match(picker,/data-spray-base hidden/);
  assert.match(picker,/22 樱花/);
  assert.doesNotMatch(picker,/\.webp/);
});

test('every team can print on a different shell with GT3 panels and no changes to the original paint', () => withCanvas(() => {
  const target = getVehicle('m4gt3');
  const root = new THREE.Group();
  root.name = 'm4gt3_body';
  const original = new THREE.Texture();
  const paint = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map: original}));
  paint.material.name = 'Paint_m4gt3';
  root.add(paint);
  const uv = paint.geometry.attributes.uv;
  for (const { id, team } of sharedWraps) {
    if (!team) continue;
    applyTeamWrap(root,target,'stock',id);
    const {sprayMap,sprayNative} = compile(paint.material).uniforms;
    assert.equal(sprayMap.value.name,id);
    assert.equal(sprayMap.value.image.height,1392);
    assert.equal(sprayNative.value,false);
    assert.equal(paint.geometry.attributes.uv,uv);
    assert.equal(paint.material.map,original);
  }
  paint.material.dispose();
  paint.geometry.dispose();
  original.dispose();
}));

test('late edition requests cannot overwrite another wrap, removal or disposal', async t => {
  const old = globalThis.document;
  Object.assign(globalThis,{document:{}});
  t.after(() => old ? Reflect.set(globalThis,'document',old) : Reflect.deleteProperty(globalThis,'document'));
  const pending: ((image: object) => void)[] = [], urls: string[] = [];
  t.mock.method(THREE.ImageLoader.prototype,'loadAsync',(url: string) => {
    urls.push(url);
    return new Promise(resolve => pending.push(resolve));
  });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const target = getVehicle('m4gt3');
  const root = new THREE.Group();
  root.name = 'm4gt3_body';
  const original = new THREE.Texture();
  const paint = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map: original}));
  paint.material.name = 'Paint_m4gt3';
  root.add(paint);
  const uv = paint.geometry.attributes.uv;
  const ready: boolean[] = [];
  const choose = (id: 'edition:amg711'|'edition:gt3rsakura'|'none') =>
    applyTeamWrap(root,target,'stock',id,true,failed => ready.push(failed));
  choose('edition:amg711');
  const {sprayMap,sprayNative} = compile(paint.material).uniforms;
  choose('edition:gt3rsakura');
  choose('edition:gt3rsakura');
  assert.deepEqual(urls,['/editions/amg711.webp','/editions/gt3rsakura.webp']);
  const image = {};
  pending[1](image);
  await tick();
  assert.equal(sprayMap.value.image,image);
  assert.equal(sprayMap.value.colorSpace,THREE.SRGBColorSpace);
  assert.equal(sprayMap.value.flipY,false);
  assert.equal(sprayNative.value,true);
  pending[0]({});
  await tick();
  assert.equal(sprayMap.value.image,image);
  let disposed = 0;
  sprayMap.value.addEventListener('dispose', () => disposed++);
  choose('edition:amg711');
  choose('none');
  pending[2]({});
  await tick();
  assert.equal(disposed,1);
  assert.equal(sprayMap.value,null);
  assert.equal(sprayNative.value,false);
  assert.equal(paint.geometry.attributes.uv,uv);
  assert.equal(paint.material.map,original);
  choose('edition:amg711');
  paint.material.dispose();
  pending[3]({});
  await tick();
  assert.equal(sprayMap.value,null);
  assert.deepEqual(ready,[false]);
  paint.geometry.dispose();
  original.dispose();
});

test('shared wraps hide only the modelled numbers and restore them with the stock finish', async () => {
  for (const id of ['clipper','chisel','quartz','anvil','spire','f150raptor']) {
    const vehicle = getVehicle(id);
    const shell = vehicle.edition ?? id;
    const bytes = readFileSync(new URL('../public/racers/' + shell + '.glb', import.meta.url));
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    fitVelocityBody(scene,vehicle);
    const body = scene.getObjectByName(shell+'_body')!;
    const faces = () => {
      let count = 0;
      body.traverseVisible(node => { if (node instanceof THREE.Mesh) count += node.geometry.index?.count ?? 0; });
      return count;
    };
    const original = faces();
    separateCoachNumbers(body,vehicle);
    const numbers = body.getObjectsByProperty('name','vehicle-number');
    assert.equal(numbers.length,2,id);
    assert.equal(faces(),original);
    withCanvas(() => {
      applyTeamWrap(scene,vehicle,'stock','team:falcon');
      assert.ok(numbers.every(n => !n.visible));
      assert.ok(faces() < original);
      applyTeamWrap(scene,vehicle,'stock','none');
      assert.ok(numbers.every(n => n.visible));
      assert.equal(faces(),original);
    });
    scene.traverse(node => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        node.material.dispose();
      }
    });
  }
});

test('exclusive picker searches and pages locally, keeping the car painted until an explicit choice', () => {
  class Control extends EventTarget {
    dataset: Record<string,string> = {};
    value = '';
    hidden = false;
    disabled = false;
    checked = false;
    innerHTML = '';
    textContent = '';
    elements = new Map<string,Control>();
    querySelector(selector: string) { return this.elements.get(selector); }
    querySelectorAll(selector: string) { return selector === '[data-wrap-page]' ? [prev,next] : []; }
    clickTarget(selector: string, target: Control) {
      const event = new Event('click');
      Object.defineProperty(event,'target',{ value: { closest: (key: string) => key === selector ? target : null } });
      this.dispatchEvent(event);
    }
    add(selector: string) {
      const child = new Control();
      this.elements.set(selector,child);
      return child;
    }
  }
  const root = new Control();
  const group = root.add('.spray-picker');
  const base = group.add('[data-spray-base]');
  base.add('input');
  group.add('span');
  const panel = group.add('.shared-wraps');
  const input = panel.add('[data-wrap-search]');
  const kind = panel.add('[data-wrap-kind]');
  const cards = panel.add('.wrap-cards');
  const output = panel.add('output');
  const prev = new Control(), next = new Control();
  prev.dataset.wrapPage = '-1';
  next.dataset.wrapPage = '1';
  const choices: string[] = [];
  group.dataset.activeSpray = 'team:falcon';
  bindSprayPicker(root as unknown as HTMLElement,id => choices.push(id));
  assert.match(cards.innerHTML,/data-spray="team:falcon" aria-pressed="true"/);
  assert.equal(cards.innerHTML.match(/data-spray=/g)?.length,6);
  const before = output.textContent;
  next.dispatchEvent(new Event('click'));
  assert.notEqual(output.textContent,before);
  prev.dispatchEvent(new Event('click'));
  assert.equal(output.textContent,before);
  input.value = 'AMG 711';
  input.dispatchEvent(new Event('input'));
  assert.match(cards.innerHTML,/amg711\.png/);
  assert.ok(prev.disabled && next.disabled);
  kind.value = 'team';
  kind.dispatchEvent(new Event('change'));
  assert.doesNotMatch(cards.innerHTML,/amg711/);
  assert.equal(output.textContent,'0/0');
  kind.value = 'edition';
  kind.dispatchEvent(new Event('change'));
  assert.deepEqual(choices,[]);
  const card = new Control();
  card.dataset.spray = 'edition:amg711';
  group.clickTarget('[data-spray]',card);
  assert.ok(base.hidden);
  assert.equal(group.dataset.activeSpray,'edition:amg711');
  card.dataset.spray = 'none';
  group.clickTarget('[data-spray]',card);
  assert.deepEqual(choices,['edition:amg711','none']);
});
