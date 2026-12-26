import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { satisfactionMiddleware } from '../scripts/showroom-satisfaction.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES, getVehicle, roadAssetPath, roadSpec, type VehicleDefinition } from '../src/content/vehicles.ts';
import { LIVERIES, settings } from '../src/settings.ts';
import { showroomModels, showroomPage } from '../src/ui/showroom-ui.ts';
import { photoPanel, showroomPhotos } from '../src/ui/showroom-photos.ts';
import { adjacentShowroomFinish, showroomBrands, showroomFinish, showroomModelCount, showroomOptions, showroomPaths, showroomSpray } from '../src/ui/showroom-catalog.ts';
import { bindShowroomPicker } from '../src/ui/showroom-picker.ts';
import { showroomFlags, saveShowroomFlags } from '../src/ui/showroom-flags.ts';
import { showroomSource, showroomSourceLight } from '../src/ui/showroom-source.ts';
import sources from '../scripts/exotic_sources.json';
import rcSources from '../scripts/rc-sources.json';
import mjxSources from '../scripts/mjx-sources.json';
import longhoodSources from '../scripts/longhood-sources.json';
import ccShowroom from '../scripts/cc-showroom-sources.json';
import ccConcept from '../scripts/cc-concept-sources.json';
import ccTouring from '../scripts/cc-touring-sources.json';
import ccSports from '../scripts/cc-sports-sources.json';
import components from '../scripts/touring_sources.json';
import { showroomFilter, showroomSearchKeys } from '../src/ui/showroom-search.ts';
import { VehicleShowroom, frameShowroom } from '../src/render/showroom.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';
import { Driver } from '../src/render/driver.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

test('the showroom lists each vehicle once and offers one explicit return action without starting a race', () => {
  const html = showroomPage();
  const ids = [...html.matchAll(/<button data-model="([^"]+)"[^>]*><img /g)].map(match => match[1]);
  assert.deepEqual(ids, showroomModels.map(model => model.id));
  assert.deepEqual(ids.slice().sort(), [...VEHICLES, ...OFFROAD_VEHICLES, ...MOUNTAIN_BIKES].map(v => v.id).sort());
  assert.doesNotMatch(html, /data-vehicle=|data-action="start"/);
  assert.equal(html.match(/data-action="showroom-use"/g)?.length, 1);
});

test('showroom ranks brands by model count and folds brands with at most one model', () => {
  const html = showroomPage();
  assert.match(html, /aria-controls="showroom-list" aria-expanded="true"/);
  assert.deepEqual([...html.matchAll(/role="tab"[^>]*>([^<]+)/g)].map(match => match[1]), ['品牌', '车型', '涂装']);
  const brands = html.match(/id="showroom-panel-0" aria-labelledby="showroom-tab-0">([\s\S]*?)<\/div>/)![1];
  assert.deepEqual([...brands.matchAll(/<span>([^<]+)<\/span>/g)].map(match => match[1]), showroomBrands.map(b => b.name));
  const counts = showroomBrands.map(brand => brand.models.length);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
  const [featured, extra] = brands.split('<div id="showroom-more-brands" hidden>');
  const names = (markup: string) => [...markup.matchAll(/<span>([^<]+)<\/span>/g)].map(match => match[1]);
  assert.deepEqual(names(featured), showroomBrands.filter(b => b.models.length > 1).map(b => b.name));
  assert.deepEqual(names(extra), showroomBrands.filter(b => b.models.length <= 1).map(b => b.name));
  assert.match(featured, /aria-expanded="false" aria-controls="showroom-more-brands"/);
  assert.ok(names(extra).includes('KITE')); // Several liveries, only one model.
});

test('MJX groups the four electric RC cars and keeps the crawler on its suspension rig', () => {
  const ids = ['mjx14303', 'mjx14304', 'mjx10306', 'mjxh12y'];
  const brand = showroomBrands.find(b => b.name === '美嘉欣 MJX');
  assert.deepEqual(brand?.models.map(model => model.id).sort(), ids.slice().sort());
  for (const id of ids) {
    const v = getVehicle(id);
    assert.equal(v.engineSound?.name, '电机');
    assert.equal(v.drive, 'AWD');
    assert.equal(!!v.suspension, id === 'mjxh12y');
    assert.equal(!!roadSpec(v), id !== 'mjxh12y');
    assert.equal(Object.keys(showroomPhotos(v)!.views).length, 4);
    assert.ok(showroomFilter('meijiaxin')(showroomSearchKeys(v.name)));
  }
});

test('RC cars have independent brand entries and four model views', () => {
  for (const [id,brand] of Object.entries({
    miniz787: '京商 Kyosho', tt02delta: '田宫 Tamiya', mf01bug: '田宫 Tamiya', wpld14: 'WPL',
    kyoshowrc: '京商 Kyosho', infraction: 'ARRMA', traxxasudr: 'Traxxas', fmsfj45: 'FMS' })) {
    const v = getVehicle(id);
    const trail = id === 'wpld14' || id === 'traxxasudr' || id === 'fmsfj45';
    assert.ok(showroomBrands.find(b => b.name === brand)?.models.some(model => model.id === id));
    assert.equal(v.engineSound?.name, '电机');
    assert.equal(v.drive, id === 'miniz787' ? 'RWD' : 'AWD');
    assert.equal(!!v.suspension, trail);
    assert.equal(!!roadSpec(v), !trail);
    assert.equal(Object.keys(showroomPhotos(v)!.views).length, 4);
  }
});

test('RC and MJX exports carry the corresponding mesh attribution and keep their original wheels linked', async () => {
  for (const [id, source] of Object.entries({...mjxSources, ...rcSources})) {
    const category = getVehicle(id).suspension ? 'offroad' : 'electric';
    const bytes = readFileSync(new URL(`../public/${category}/${id}.glb`, import.meta.url));
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    try {
      const credits = scene.getObjectByName(id + '_body')!.userData.credits;
      assert.ok(credits.includes(source.source), id);
      assert.ok(credits.includes(source.author.split(' (')[0]), id);
      assert.ok(credits.includes('https://creativecommons.org/licenses/by/4.0/'), id);
      assert.equal(showroomSource(getVehicle(id)), '开源改造');
      const hub = (n: number) => scene.getObjectByName(id + '_hub' + n)!;
      // The 787B's detachable aero discs rotate with the front wheels.
      const covers = id === 'miniz787' ? [0, 1].map(i => {
        const cover = scene.getObjectByName(id + '_cover' + i);
        assert.ok(cover instanceof THREE.Mesh && cover.parent === hub(i));
        assert.equal(cover.material.name, '787B aero white');
        assert.ok(cover.geometry.hasAttribute('color'));
        return cover;
      }) : [];
      if (covers.length) assert.equal(covers[0].geometry, covers[1].geometry);
      const wheel = (n: number) => (hub(n).children as THREE.Mesh[]).filter(mesh => !covers.includes(mesh));
      assert.ok(wheel(0).length > 0);
      for (let i = 1; i < 4; i++) {
        assert.equal(wheel(i).length, wheel(0).length);
        wheel(i).forEach((mesh,j) => assert.equal(mesh.geometry, wheel(0)[j].geometry, id));
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('showroom groups all paint choices by displayed model', () => {
  const seen = new Set<number>();
  for (const brand of showroomBrands) {
    assert.equal(new Set(brand.models.map(m => m.name)).size, brand.models.length);
    for (const model of brand.models) {
      assert.ok(model.name && model.finishes.length);
      for (const finish of model.finishes) {
        assert.ok(finish.name);
        assert.equal(showroomPaths[finish.index].brand, brand);
        assert.equal(showroomPaths[finish.index].model, model);
        assert.equal(showroomFinish(finish.index, finish.paint), finish);
        seen.add(finish.index);
      }
    }
  }
  // Walking the displayed brands, models and unique editions must visit every index in order.
  assert.deepEqual([...seen], [...showroomModels.keys()]);
  const path = (id: string) => showroomPaths[showroomModels.findIndex(v => v.id === id)];
  assert.equal(path('gt3rpinky').model.name, '911 GT3 R');
  assert.equal(path('m4gaha').model.name, 'M4 GT3 GAHA RACING');
  assert.notEqual(path('m4gaha').model, path('m4gt3').model);
  assert.ok(path('gt3rpinky').model.finishes.some(f => f.name === '22 樱花'));
  assert.equal(path('gt3rsmist').finishes[0].name, '雾蓝灰 · 香槟金轮毂');
  assert.equal(path('g63').brand, path('amgbull3').brand);
  assert.equal(path('defender').brand.name, '路虎');
  assert.equal(path('mtb-san-andreas').brand.name, 'MOUNTAIN CYCLE');
  assert.equal(path('kite').model, path('kitepeach').model);
  assert.ok(path('gtr').model.finishes.some(f => f.name === 'Racing Zero'));
  assert.deepEqual(path('relay').finishes.map(f => f.paint), ['team', ...LIVERIES.keys()]);
  assert.deepEqual(path('a7').finishes.map(f => f.paint), [...LIVERIES.keys()]);
  for (const [index, vehicle] of showroomModels.entries()) {
    const options = showroomOptions(index);
    for (const name of ['哑光黑', '哑光灰', '白色', '银色', '深绿', '深红色']) {
      const matches = options.filter(f => f.name === name);
      assert.equal(matches.length, 1, vehicle.id + ' ' + name);
      assert.equal(matches[0].index, index);
      assert.equal(showroomFinish(index, matches[0].paint), matches[0]);
    }
  }
});

test('showroom navigation skips sibling liveries in both directions and wraps in brand order', () => {
  const models = showroomBrands.flatMap(brand => brand.models);
  assert.equal(showroomModelCount, models.length);
  assert.ok(showroomModelCount < showroomModels.length);
  for (const [position, model] of models.entries()) {
    for (const index of new Set(model.finishes.map(finish => finish.index))) {
      assert.equal(showroomPaths[index].modelIndex, position);
      for (const step of [-1, 1] as const) {
        const expected = models[(position + step + models.length) % models.length];
        const next = adjacentShowroomFinish(index, step, 'team');
        assert.equal(showroomModels[next.index].id, expected.id);
        assert.equal(next, showroomFinish(expected.finishes[0].index, 'team'));
      }
    }
  }
});

test('showroom search covers the catalogue with full pinyin, initials and mixed model names', () => {
  const keys = showroomModels.map(v => showroomSearchKeys(v.name));
  for (const { compact: [name, pinyin] } of keys) assert.doesNotMatch(pinyin, /\p{Script=Han}/u, name);
  const results = (query: string) => {
    const matches = showroomFilter(query);
    return showroomModels.filter((_, index) => matches(keys[index])).map(v => v.name);
  };
  assert.equal(results('  ').length, showroomModels.length);
  assert.equal(results('AD')[0], '奥迪 A7 Sportback');
  assert.deepEqual(results('anquanche'),[getVehicle('amggt').name,getVehicle('amggtcc').name]);
  assert.ok(!results('AD').includes('NOMAD T4'));
  assert.deepEqual(results('bǎo shí jié 911'), results('保时捷911'));
  assert.deepEqual(results('bsj911'), results('保时捷911'));
  assert.equal(results('xiao mi SU7')[0], '小米 SU7');
  assert.equal(results('LBJN huracan')[0], '兰博基尼 Huracán · 30 JUMBO');
  assert.equal(results('richan GTR')[0], '日产 GT-R R35');
  assert.equal(results('yīnghuā')[0], '保时捷 911 GT3 R · 22 樱花');
  assert.deepEqual(results('Vantage AMR GT3 EVO'), [getVehicle('vantageamr').name]);
  assert.deepEqual(results('梅赛德斯 AMG GT3 EVO'), [getVehicle('amgbull3').name]);
  assert.equal(results('fenhong shachi')[0], getVehicle('gt3rpinky').name);
  assert.equal(results('leinuo rs01')[0], getVehicle('rs01').name);
  assert.deepEqual(results('kenisaige'), ['柯尼塞格 Jesko Absolut', '柯尼塞格 Jesko', '柯尼塞格 Agera RS', '柯尼塞格 One:1']);
  assert.deepEqual(results('mazida rx7'), ['马自达 RX-7 FD', '马自达 RX-7 FC']);
  assert.deepEqual(results('ouyimen'), ['奔驰 300 SL 鸥翼门']);
  assert.deepEqual(results('nsx1990'), ['本田 NSX 1990']);
  assert.deepEqual(results('帕加尼'), ['帕加尼 Huayra']);
  assert.deepEqual(results('无此车型'), []);
});

test('showroom photo sets use distinct local images and keep the correct body across liveries', () => {
  assert.match(showroomPage(), /<aside class="showroom-photos"/);
  const files = new Set<string>();
  for (const vehicle of showroomModels) {
    const set = showroomPhotos(vehicle);
    assert.ok(set, vehicle.id);
    const views = Object.values(set.views);
    if (set.supplement) {
      assert.equal(vehicle.mode, 'car', vehicle.id);
      assert.equal(set.views.top, undefined, vehicle.id);
      const panel = photoPanel(set);
      assert.match(panel, /正俯视 · 暂缺/);
      assert.doesNotMatch(panel, /popovertarget="photo-top"/);
      assert.ok(panel.includes('查看' + set.supplement.label), vehicle.id);
      views.push(set.supplement);
    }
    if (vehicle.mode === 'car' && set.views.top) {
      assert.match(set.views.top.label ?? '', /正俯视/, vehicle.id);
    }
    assert.equal(new Set(views.map(v => v.file)).size, views.length, vehicle.id);
    for (const view of views) {
      if (files.has(view.file)) continue;
      files.add(view.file);
      const bytes = readFileSync(new URL('../public/showroom/' + view.file + '.webp', import.meta.url));
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', view.file);
    }
  }
  const photos = (id: string) => showroomPhotos(showroomModels.find(v => v.id === id)!)!;
  assert.equal(photos('gt3rpinky'), photos('gt3rsakura'));
  assert.notEqual(photos('laferrari').subject, photos('f458').subject);
  assert.match(photoPanel(undefined), /暂无实拍/);
  assert.match(photoPanel(photos('chiron')), /Bugatti Chiron · 正俯视/);
  const panel = photoPanel(photos('clipper'));
  assert.deepEqual([...panel.matchAll(/class="photo-preview" popovertarget="photo-(\w+)"/g)].map(m => m[1]),
    ['front', 'side', 'rear', 'top']);
});

test('296 GT3 stock liveries clear the previous AMG preview while custom paint keeps it', () => {
  const index = showroomModels.findIndex(v => v.id === 'f296oro');
  const stock = showroomFinish(index,0);
  assert.equal(stock.name,'72 黑金龙纹');
  assert.equal(showroomSpray(stock,'edition:amgbull'),'none');
  for (const finish of showroomOptions(index)) {
    assert.equal(showroomSpray(finish,'edition:amgbull'),finish.paint === 0 ? 'none' : 'edition:amgbull');
  }
});

test('Mustang GT3 side view keeps the projected axle spacing close to the reference', () => {
  const camera = new THREE.PerspectiveCamera(32,1,.05,100);
  const bounds = new THREE.Box3(new THREE.Vector3(-1.164,0,-2.4),new THREE.Vector3(1.164,1.31,2.55));
  const stage = { top: 0, width: 1376, height: 470 };
  frameShowroom(camera,bounds,-Math.PI/2,0,1,1376,470,stage,true);
  camera.updateMatrixWorld(true);
  const project = (x: number,z: number) => new THREE.Vector3(x,.348,z).project(camera).x;
  const wheelbase = project(-1,1.36)-project(-1,-1.36);
  const length = project(-1,2.55)-project(0,-2.4);
  assert.ok(Math.abs(533*wheelbase/length-293)<3);
  frameShowroom(camera,bounds,0,.24,1,1376,470,stage);
  assert.equal(camera.near,.05);
});

test('all corners fit the usable viewport throughout a full orbit on phone and desktop', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const [width, height, top, bottom] of [[390,844,191,94], [812,375,52,54], [1680,945,150,110]]) {
    const stage = { top, height: height - top - bottom, width: width - Math.min(284, Math.max(110, .21 * width)) };
    for (const [x,y,z] of [[1.1, 1.5, 5.23], [4.08, 3.21, 5.6], [1.16, 1.98, 2.93]]) {
      const bounds = new THREE.Box3(new THREE.Vector3(-x/2, 0, -z/2), new THREE.Vector3(x/2, y, z/2));
      for (const pitch of [0, .07, .24, .51, 1.12, 1.52]) for (let step = 0; step <= 36; step++) {
        frameShowroom(camera, bounds, step * Math.PI / 18, pitch, 1, width, height, stage);
        camera.updateMatrixWorld(true);
        for (const side of [-1,1]) for (const end of [-1,1]) for (const h of [0, y]) {
          const ndc = new THREE.Vector3(side*x/2, h, end*z/2).project(camera);
          const sx = (1 + ndc.x) * width / 2, sy = (1 - ndc.y) * height / 2;
          assert.ok(sx > 0 && sx < stage.width && Math.abs(ndc.z) < 1);
          assert.ok(sy > top && sy < height-bottom);
        }
      }
    }
  }
});

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, a + ' != ' + b);

test('the two hands follow opposite grips at both locks without stretching elbows or knees', () => {
  const d = new Driver(getVehicle('relay'));
  for (const turn of [-.55, -.3, 0, .3, .55]) for (const brake of [true, false]) {
    d.update(turn, -.22, 25, brake, !brake, 0);
    for (const { arm, leg, shoulder, grip, foot, hip, side } of d.limbs) {
      near(shoulder.distanceTo(arm.joint), .296);
      near(arm.joint.distanceTo(grip), .296);
      near(hip.distanceTo(leg.joint), .404);
      near(leg.joint.distanceTo(foot.position), .404);
      const localGrip = grip.clone().sub(d.wheel.position).applyQuaternion(d.wheel.quaternion.clone().invert());
      near(localGrip.x, .158 * side); near(localGrip.y, 0); near(localGrip.z, 0);
      assert.equal(Math.sign(grip.y - d.wheel.position.y), Math.sign(turn) * side || 0);
    }
  }
  d.update(0, 0, 20, false, true, 0);
  const accel = d.limbs[1].foot.position.clone(), head = d.head.position.clone();
  d.update(0, 0, 20, true, false, .1);
  assert.ok(d.limbs[1].foot.position.x < accel.x);
  assert.ok(d.head.position.z < head.z);
  d.update(0, 0, -4, true, false, 0);
  near(d.limbs[1].foot.position.x, accel.x);
  d.mesh.skeleton.computeBoneTexture();
  disposeObject(d.mesh);
  assert.equal(d.mesh.skeleton.boneTexture, null);
});

async function driverShell(vehicle: VehicleDefinition) {
  const { id, suspension } = vehicle;
  if (!roadSpec(vehicle) && !suspension) {
    return buildVehicleBody(vehicle, createVehicleMaterials('#fff', '#ccc'), 'player', undefined, true);
  }
  const path = suspension ? '/offroad/' + id : roadAssetPath(vehicle);
  const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  if (vehicle.velocity) fitVelocityBody(scene, vehicle);
  shapeSideProfile(scene.getObjectByName((vehicle.edition ?? id) + '_body')!, vehicle);
  if (suspension) scene.position.y = -suspension.radius;
  return scene;
}

test('boot soles and toes stay inside the floor and front wheel arches throughout pedal travel', async () => {
  for (const id of ['rx7fc', 'f40', 'clipper', 'p911',
    'relay', 'wrangler', 'broncor', 'lynx', 'jimny', 'ibex']) {
    const vehicle = getVehicle(id);
    const scene = await driverShell(vehicle);
    const body = scene.getObjectByName((vehicle.edition ?? id) + '_body') ?? scene;
    scene.updateMatrixWorld(true);
    const d = new Driver(vehicle);
    const { geometry, skeleton } = d.mesh;
    const point = new THREE.Vector3();
    for (const input of ['idle', 'brake', 'throttle']) {
      d.update(0, 0, 15, input === 'brake', input === 'throttle', 0);
      d.mesh.updateMatrixWorld(true);
      for (const { foot, leg, hip } of d.limbs) {
        near(hip.distanceTo(leg.joint), leg.length);
        near(leg.joint.distanceTo(foot.position), leg.length);
        // The heel rotates below the ankle when pressing a pedal.
        const sole = new THREE.Vector3(0, Infinity, 0);
        const toe = new THREE.Vector3(0, 0, Infinity);
        const bone = skeleton.bones.indexOf(foot);
        for (let i = 0; i < geometry.attributes.position.count; i++) {
          if (geometry.attributes.skinIndex.getX(i) !== bone) continue;
          d.mesh.getVertexPosition(i, point).applyMatrix4(d.mesh.matrixWorld);
          if (point.y < sole.y) sole.copy(point);
          if (point.z < toe.z) toe.copy(point);
        }
        for (const sample of [sole, toe]) {
          const ray = new THREE.Raycaster(sample.clone().setX(-2), new THREE.Vector3(1, 0, 0));
          const panel = ray.intersectObject(body)[0];
          assert.ok(panel && panel.point.x < sample.x, `${id} exposed boot at ${input}, y=${sample.y}`);
        }
      }
    }
    disposeObject(d.mesh);
    disposeObject(scene);
  }
});

test('the three sports UTVs enclose both boots at rest and under pedal travel', async () => {
  const loader = new GLTFLoader();
  for (const id of ['fennec', 'mantis', 'viper']) {
    const vehicle = getVehicle(id);
    assert.equal(vehicle.id, id);
    assert.ok(OFFROAD_VEHICLES.includes(vehicle));
    const d = new Driver(vehicle);
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.position.y = -vehicle.suspension!.radius;
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    // Probe the coachwork alone. An opaque tyre could hide a missing panel.
    for (const input of ['idle', 'brake', 'throttle']) {
      d.update(0, 0, 15, input === 'brake', input === 'throttle', 0);
      d.mesh.updateMatrixWorld(true);
      for (const { foot } of d.limbs) for (const z of [0, -.08, -.15]) {
        const toe = foot.localToWorld(new THREE.Vector3(0, 0, z));
        const ray = new THREE.Raycaster(toe.clone().setX(-2), new THREE.Vector3(1,0,0));
        const panel = ray.intersectObject(body)[0];
        assert.ok(panel && panel.point.x < toe.x - .055, id + ' exposed boot at ' + input);
      }
    }
    disposeObject(d.mesh);
    disposeObject(scene);
  }
});

// Trace from inside the cockpit to the actual helmet, gloves and sleeves.
// A centreline ray misses the edge of a curved screen under steering lock.
function checkCabinClearance(body: THREE.Object3D, d: Driver, id: string) {
  const origin = d.mesh.position;
  const headBox = new THREE.Box3().setFromCenterAndSize(origin, new THREE.Vector3(.42, .4, .52));
  const reach = new THREE.Box3(new THREE.Vector3(-.42, -.62, -.58), new THREE.Vector3(.42, .2, .26)).translate(origin);
  const glass: THREE.Triangle[] = [], paint: THREE.Triangle[] = [];
  body.traverseVisible(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const name = mesh.material.name || mesh.name;
    const window = name === 'Tinted glass' || name === 'vehicle-glass';
    if (!window && name !== 'vehicle-paint' && !name.startsWith('Paint_')) return;
    const { index, attributes: { position } } = mesh.geometry;
    const vertex = (v: THREE.Vector3, i: number) =>
      v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    const tri = new THREE.Triangle();
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      vertex(tri.a, i);
      vertex(tri.b, i + 1);
      vertex(tri.c, i + 2);
      if ((window ? reach : headBox).intersectsTriangle(tri)) (window ? glass : paint).push(tri.clone());
    }
  });
  const { geometry, skeleton } = d.mesh;
  const bones = [d.head, d.wheel, ...d.limbs.flatMap(({ arm }) => [arm.upper, arm.lower])];
  const parts = bones.map(bone => {
    const points: THREE.Vector3[] = [];
    const index = skeleton.bones.indexOf(bone);
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      if (geometry.attributes.skinIndex.getX(i) === index) {
        points.push(new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i));
      }
    }
    return { bone, points, bounds: new THREE.Box3().setFromPoints(points) };
  });
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  const inverse = new THREE.Matrix4(), local = new THREE.Triangle();
  const box = new THREE.Box3();
  const helmet = [...glass, ...paint];
  for (const yaw of [-.52, -.27, 0, .27, .52]) for (const drift of [-.8, .8]) for (const speed of [-10, 20]) {
    d.update(yaw, drift, speed, speed > 0, speed < 0, 0);
    d.mesh.updateMatrixWorld(true);
    for (const { bone, points, bounds } of parts) {
      // Test in bone space so each nearby triangle is transformed once.
      inverse.copy(bone.matrixWorld).invert();
      ray.origin.copy(origin).applyMatrix4(inverse);
      box.copy(bounds).expandByPoint(ray.origin);
      for (const triangle of bone === d.head ? helmet : glass) {
        const { a, b, c } = local.copy(triangle);
        a.applyMatrix4(inverse);
        b.applyMatrix4(inverse);
        c.applyMatrix4(inverse);
        if (!box.intersectsTriangle(local)) continue;
        for (const point of points) {
          ray.direction.subVectors(point, ray.origin);
          if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceToSquared(ray.origin) <= ray.direction.lengthSq()) {
            assert.fail(`${id} ${bone.name || 'arm'} intersects cabin at yaw ${yaw}, drift ${drift}, speed ${speed}`);
          }
        }
      }
    }
  }
}

test('the helmet stays under the roof and hands clear the windows across the fleet', async () => {
  for (const vehicle of showroomModels.filter(v => v.mode === 'car')) {
    const d = new Driver(vehicle);
    const id = vehicle.id;
    const shell = await driverShell(vehicle);
    shell.updateMatrixWorld(true);
    checkCabinClearance(shell.getObjectByName((vehicle.edition ?? id) + '_body') ?? shell, d, id);
    for (const lock of [-.52, 0, .52]) {
      d.update(lock, .16, 18, true, false, 0);
      d.mesh.updateMatrixWorld(true);
      const head = d.head.getWorldPosition(new THREE.Vector3());
      if (id === 'laurel') {
        const hoop = new THREE.Raycaster(new THREE.Vector3(head.x,4,.514), new THREE.Vector3(0,-1,0)).intersectObject(shell)[0];
        assert.ok(hoop && hoop.point.y > head.y + .16, 'open roadster roll hoop');
        assert.ok(Math.abs(head.x + .34) < .04);
      } else if ((vehicle.edition ?? id) === 'kite') {
        // Open cockpit. The hoop behind the helmet sets the rollover clearance.
        const hoop = new THREE.Raycaster(new THREE.Vector3(0,4,.41), new THREE.Vector3(0,-1,0)).intersectObject(shell)[0];
        assert.ok(hoop && hoop.point.y > head.y + .16);
        assert.ok(Math.abs(head.x) < .04);
      } else {
        const roof = new THREE.Raycaster(head.clone().setY(4), new THREE.Vector3(0,-1,0)).intersectObject(shell)[0];
        assert.ok(roof && roof.point.y > head.y + .16, id + ' roof');
      }
      if (vehicle.suspension && vehicle.body === 'raid') {
        // Open UTVs have roof protection but no windscreen. Check the
        // sight line through the cage and the headrest behind the driver.
        const forward = new THREE.Raycaster(head, new THREE.Vector3(0,0,-1));
        assert.equal(forward.intersectObject(shell).length, 0, id + ' open sight line');
        const seat = new THREE.Raycaster(head, new THREE.Vector3(0,0,1)).intersectObject(shell)[0];
        assert.ok(seat && seat.distance > .12 && seat.distance < .32, id + ' headrest');
      } else {
        const front = new THREE.Raycaster(head.clone().setZ(-5), new THREE.Vector3(0,0,1)).intersectObject(shell)[0];
        assert.ok(front && front.point.z < head.z - .18, id + ' front');
      }
    }
    disposeObject(d.mesh); disposeObject(shell);
  }
});

function showroomDOM() {
  class Element extends EventTarget {
    pressed = false;
    flagged = false;
    satisfied = false;
    disabled = false;
    textContent = '';
    hidden = false;
    value = '';
    innerHTML = '';
    options: Element[] = [];
    popoverOpen = false;
    showPopover() { this.popoverOpen = true; }
    closest() { return this; }
    contains(target: Element) { return target === search || tabs.includes(target) || choices.includes(target); }
    pick(index: number | Element) {
      const event = new Event('click');
      Object.defineProperty(event, 'target', { value: typeof index === 'number' ? this.options[index] : index });
      this.dispatchEvent(event);
    }
    focus() { focused = this; }
    click() { this.fire('click'); }
    dataset: {view?: string} = {};
    style = { setProperty() {} };
    setPointerCapture() {}
    setAttribute(key: string, value: string) {
      if (key === 'aria-pressed') this.pressed = value === 'true';
      if (key === 'data-flagged') this.flagged = value === 'true';
      if (key === 'data-satisfied') this.satisfied = value === 'true';
    }
    getBoundingClientRect() { return { top: 130, width: 1027, height: 550 }; }
    querySelector(selector: string) {
      if (selector === '.photo-zoom:popover-open') return this.popoverOpen ? this : null;
      return elements.get(selector) ?? new Element();
    }
    querySelectorAll(selector: string) {
      if (selector === '[data-rim]') return rimButtons;
      if (selector === '[data-caliper-color]') return caliperSwatches;
      if (selector === '[data-rim-color]') return rimSwatches;
      if (selector === '[role=tab]') return tabs;
      if (selector === '[role=tabpanel]') return panels;
      if (selector === 'button[aria-pressed]') return this.options;
      if (selector === 'button') {
        if (this !== panels[0]) this.options = Array.from(this.innerHTML.matchAll(/<button /g), () => new Element());
        return this.options;
      }
      if (selector === '[data-model]') return choices;
      return selector === '[data-view]' ? buttons : [];
    }
    fire(type: string, data = {}) { this.dispatchEvent(Object.assign(new Event(type), data)); }
  }
  let focused: Element;
  const root = new Element(), stage = new Element(), current = new Element();
  const picker = new Element(), search = new Element(), photos = new Element();
  const more = new Element(), extraBrands = new Element();
  extraBrands.hidden = true;
  const tabs = Array.from({ length: 3 }, () => new Element());
  const panels = tabs.map(() => new Element());
  panels[0].options = showroomBrands.map(() => new Element());
  const keydown = (key: string, data = {}) => {
    const event = Object.assign(new Event('keydown'), { key }, data);
    Object.defineProperty(event, 'target', { value: focused });
    root.dispatchEvent(event);
  };
  const choices = showroomModels.map(model => Object.assign(new Element(), { innerHTML: showroomSourceLight(model) + model.name }));
  const flag = new Element(), filter = new Element();
  const satisfied = new Element(), satisfiedFilter = new Element(), saveStatus = new Element();
  const elements = new Map([['.showroom-flag', flag], ['.showroom-flag-filter', filter],
    ['.showroom-satisfied', satisfied], ['.showroom-satisfied-filter', satisfiedFilter], ['.showroom-save-status', saveStatus],
    ['.showroom-stage', stage], ['.showroom-current', current], ['#showroom-list', picker], ['input', search],
    ['.showroom-more', more], ['#showroom-more-brands', extraBrands], ['.showroom-photos', photos]]);
  const rimButtons = [...showroomPage().matchAll(/data-rim="([^"]+)"/g)].map(([, rim]) =>
    Object.assign(new Element(), { dataset: { rim } }));
  const caliperSwatches = [...showroomPage().matchAll(/data-caliper-color="([^"]+)"/g)].map(([, caliperColor]) =>
    Object.assign(new Element(), { dataset: { caliperColor } }));
  const rimSwatches = [...showroomPage().matchAll(/data-rim-color="([^"]+)"/g)].map(([, rimColor]) =>
    Object.assign(new Element(), { dataset: { rimColor } }));
  const buttons = ['next','demo','driver','reset','auto','lights','hazards','doors','hood','trunk'].map(view => {
    const button = new Element(); button.dataset.view = view;
    elements.set('[data-view=' + view + ']', button);
    return button;
  });
  return { root, stage, current, picker, search, photos, tabs, panels, choices, more, extraBrands,
    buttons, rimButtons, rimSwatches, caliperSwatches, flag, filter, satisfied, satisfiedFilter, saveStatus, keydown, focused: () => focused };
}

test('green lights distinguish adapted models from measurement references and unused candidates', () => {
  const html = showroomPage();
  const adapted = new Set([...Object.keys(sources), ...Object.keys(components), ...Object.keys(longhoodSources), ...Object.keys(ccSports), ...Object.keys(ccTouring), ...Object.keys(ccConcept), ...Object.keys(ccShowroom), ...Object.keys(mjxSources), ...Object.keys(rcSources), 'fvision75', 'rx7fd']);
  const rows = new Map([...html.matchAll(/<button data-model="([^"]+)"[^>]*>(.*?)<\/button>/g)]
    .map(match => [match[1],match[2]]));
  for (const car of showroomModels) {
    assert.equal(showroomSource(car) === '开源改造', adapted.has(car.velocity ? car.id : car.edition ?? car.id), car.id);
    assert.equal(rows.get(car.id)?.includes('class="showroom-source"'), !!showroomSource(car), car.id);
  }
  for (const id of ['senna','gtr','gt3rpinky']) assert.match(rows.get(id)!, /开源参考/);
  assert.match(rows.get('f458')!, /开源改造/);
  for (const id of ['laferrari','rs992','jetv8']) assert.doesNotMatch(rows.get(id)!, /开源/);
});

test('original racer badges follow the displayed model and paint, excluding Velocity conversions', () => {
  const originals = new Set(['kite', 'anvil', 'clipper', 'mammoth']);
  const { root, current, choices, tabs, panels } = showroomDOM();
  const ac = new AbortController();
  const picker = bindShowroomPicker(root as unknown as HTMLDialogElement, ac.signal, () => {}, () => {});
  try {
    for (const [index, vehicle] of showroomModels.entries()) {
      const original = originals.has(showroomPaths[index].model.id);
      assert.equal(choices[index].innerHTML.includes('原创赛车'), original, vehicle.id);
      if (!original) continue;
      for (const finish of showroomOptions(index)) {
        picker.update(finish);
        assert.match(current.innerHTML, /原创赛车/, vehicle.id);
      }
    }
    const index = (id: string) => showroomModels.findIndex(v => v.id === id);
    picker.update(showroomFinish(index('anvil'), 0));
    tabs[1].click();
    assert.match(panels[1].innerHTML, /原创赛车/);
    picker.update(showroomFinish(index('f12022'), 0));
    assert.doesNotMatch(current.innerHTML, /原创赛车/);
  } finally {
    ac.abort();
  }
});

test('red flags persist per displayed model, coexist with green and can be reviewed and cleared', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let record = JSON.stringify([
    'stale-id','brzstars','fordgt','mx5','wrxsti','dune','solar',42,
    'f12cilindri','f12berlinetta','ferrariroma','slrmclaren','z4e86','g6','p7',
    'peugeot907','vipergts','bristolfighter','devongtx',
  ]);
  let blocked = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => record,
    setItem: (key: string, value: string) => {
      assert.equal(key,'dustline-showroom-flags');
      if (blocked) throw Error('storage disabled');
      record = value;
    },
  } });
  const ac = new AbortController();
  const index = (id: string) => showroomModels.findIndex(v => v.id === id);
  function open(id: string) {
    const dom = showroomDOM();
    const picker = bindShowroomPicker(dom.root as unknown as HTMLDialogElement, ac.signal,
      finish => picker.update(finish), () => {});
    picker.update(showroomFinish(index(id), 0));
    return dom;
  }
  try {
    const first = open('gt3rpinky');
    assert.equal(first.filter.textContent, '红灯 0');
    first.tabs[1].click();
    assert.match(first.panels[1].innerHTML, /开源参考/);
    first.flag.click();
    assert.ok(first.flag.pressed && first.current.flagged);
    assert.match(first.current.innerHTML, /开源参考/);
    assert.equal(first.panels[1].options.filter(b => b.flagged).length, 1);
    assert.ok(first.choices[index('gt3rsakura')].flagged);
    first.choices[index('svj')].click();
    assert.ok(!first.flag.pressed && !first.current.flagged);
    first.flag.click();
    const second = open('svj');
    assert.ok(second.flag.pressed && second.current.flagged);
    assert.match(second.current.innerHTML, /开源改造/);
    second.filter.click();
    assert.equal(second.filter.textContent, '红灯 2');
    assert.equal(second.choices.filter(b => !b.hidden).length, 2);
    second.search.value = '911';
    second.search.fire('input');
    const matches = second.choices.filter(b => !b.hidden);
    assert.equal(matches.length, 1);
    matches[0].click();
    assert.ok(second.flag.pressed && second.filter.pressed);
    second.flag.click();
    assert.ok(second.choices.every(b => b.hidden));
    assert.deepEqual([...showroomFlags()], ['svj']);
    second.search.value = '';
    second.search.fire('input');
    second.choices[index('svj')].click();
    second.flag.click();
    assert.equal(second.filter.textContent, '红灯 0');
    assert.ok(!second.current.flagged);
    assert.match(second.current.innerHTML, /开源改造/);
    assert.equal(record, '[]');
    blocked = true;
    second.flag.click();
    assert.ok(open('svj').flag.pressed);
    assert.match(second.flag.textContent, /仅本次/);
    blocked = false;
    saveShowroomFlags(new Set());
    record = 'invalid';
    assert.equal(showroomFlags().size, 0);
  } finally {
    ac.abort();
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});

test('satisfied models persist in the project across finishes and can be filtered and unmarked', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'showroom-'));
  const file = join(dir, 'showroom-satisfied.json');
  writeFileSync(file, '{}');
  const middleware = satisfactionMiddleware(file);
  const host = 'localhost:5175';
  function request(url: string, method = 'GET', origin = 'http://' + host, remoteAddress = '127.0.0.1') {
    const req = { method, url, headers: { host, origin }, socket: { remoteAddress } };
    let response: Response;
    let init: ResponseInit;
    const res = {
      writeHead(status: number, headers?: HeadersInit) {
        init = { status, headers };
        return this;
      },
      end(body?: string) { response = new Response(body, init); },
    };
    middleware(req as Parameters<typeof middleware>[0], res as Parameters<typeof middleware>[1], () => assert.fail(url));
    return response!;
  }
  const ac = new AbortController();
  const records = new Map<string, string>();
  const globals = ['location', 'localStorage', 'fetch'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  t.after(() => {
    ac.abort();
    for (const [key, descriptor] of globals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
    unlinkSync(file);
    rmdirSync(dir);
  });
  Object.defineProperties(globalThis, {
    location: { configurable: true, value: { hostname: 'localhost' } },
    localStorage: { configurable: true, value: {
      getItem: (key: string) => records.get(key), setItem: (key: string, value: string) => records.set(key, value),
    } },
    fetch: { configurable: true, value: async (url: string, init: RequestInit) => request(url, init.method) },
  });
  const url = '/__showroom/satisfied?id=svj';
  assert.equal(request(url, 'PUT', 'http://other.example').status, 403);
  assert.equal(request(url, 'PUT', 'http://' + host, '192.168.1.2').status, 403);
  assert.equal(request(url + '-unknown', 'PUT').status, 400);
  const index = (id: string) => showroomModels.findIndex(v => v.id === id);
  const settle = () => new Promise<void>(resolve => setImmediate(resolve));
  async function open(id: string) {
    const dom = showroomDOM();
    const picker = bindShowroomPicker(dom.root as unknown as HTMLDialogElement, ac.signal,
      finish => picker.update(finish), () => {});
    picker.update(showroomFinish(index(id), 0));
    await settle();
    return dom;
  }
  const first = await open('gt3rpinky');
  assert.ok(first.saveStatus.hidden, first.saveStatus.textContent);
  first.flag.click();
  first.satisfied.click();
  first.choices[index('svj')].click();
  await settle();
  assert.ok(!first.current.satisfied && !first.satisfied.pressed);
  assert.equal(first.filter.textContent, '红灯 0');
  assert.ok(first.choices[index('gt3rsakura')].satisfied);
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  assert.match(saved.gt3rsakura.name, /911 GT3 R/);
  assert.ok(saved.gt3rsakura.vehicleIds.includes('gt3rpinky'));
  const second = await open('gt3rsakura');
  assert.ok(second.satisfied.pressed && second.current.satisfied && second.flag.disabled);
  second.satisfiedFilter.click();
  assert.equal(second.satisfiedFilter.textContent, '满意 1');
  assert.equal(second.choices.filter(b => !b.hidden).length, 1);
  second.satisfied.click();
  await settle();
  assert.ok(!second.satisfied.pressed && !second.flag.disabled);
  assert.ok(second.choices.every(b => b.hidden));
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {});
  writeFileSync(file, 'broken');
  second.satisfied.click();
  await settle();
  assert.match(second.saveStatus.textContent, /保存失败/);
  assert.ok(!second.current.satisfied);
  assert.equal(readFileSync(file, 'utf8'), 'broken');

  Object.defineProperty(globalThis, 'location', { configurable: true, value: { hostname: 'example.org' } });
  const browser = await open('svj');
  browser.satisfied.click();
  await settle();
  assert.ok(browser.satisfied.pressed && !browser.saveStatus.hidden);
  assert.match(browser.saveStatus.textContent, /仅保存在此浏览器/);
  assert.ok((await open('svj')).current.satisfied);
  assert.equal(readFileSync(file, 'utf8'), 'broken');
});

test('the studio sleeps when idle, supports touch zoom and releases each preview on exit', t => {
  // Navigation can pass through GLB models. Leave their loads pending until the next selection.
  t.mock.method(GLTFLoader.prototype, 'loadAsync', () => new Promise(() => {}));
  const gradient = { addColorStop() {} };
  const ctx = { createRadialGradient: () => gradient, createLinearGradient: () => gradient,
    save() {}, restore() {}, scale() {}, transform() {}, moveTo() {}, lineTo() {}, fill() {}, strokeText() {},
    fillRect() {}, fillText() {}, beginPath() {},
    arc() {}, stroke() {}, translate() {}, rotate() {} };
  const { root, stage, current, picker, search, photos, tabs, panels, choices, more, extraBrands,
    buttons, rimButtons, rimSwatches, caliperSwatches, keydown, focused } = showroomDOM();
  const [next, demo, closeUp, reset, auto, lights, hazards, doors, hood, trunk] = buttons;
  let studio: THREE.Scene;
  let backdrop: THREE.Texture | undefined;
  let backdropReleases = 0;
  let paint: THREE.MeshStandardMaterial;
  const garagePaint = [settings.livery, settings.teamWrap];
  const garageRims = settings.rims, garageColors = settings.rimColors;
  const garageBrakes = settings.caliperColors;
  settings.caliperColors = {};
  settings.rimColors = {};
  settings.rims = {};
  const frames: { fov: number; driver: THREE.SkinnedMesh; wheel: number; eye: THREE.Vector3 }[] = [];
  const renderer = { render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    studio = scene;
    assert.ok(scene.background instanceof THREE.CanvasTexture);
    if (!backdrop) {
      backdrop = scene.background;
      backdrop.addEventListener('dispose', () => backdropReleases++);
    }
    assert.equal(scene.background, backdrop);
    paint = (scene.getObjectByName('vehicle-paint') as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const driver = scene.getObjectByName('driver') as THREE.SkinnedMesh;
    frames.push({ fov: camera.fov, driver, wheel: driver.getObjectByName('steering-wheel')!.quaternion.z, eye: camera.position.clone() });
  } };
  Object.assign(globalThis, { window: { innerWidth: 1300, innerHeight: 800 },
    document: { createElement: () => ({ getContext: () => ctx }) } });
  try {
    const room = new VehicleShowroom(root as unknown as HTMLDialogElement, 'relay', 0);
    root.showPopover();
    keydown(']');
    assert.match(photos.innerHTML, /Ford Transit Custom/);
    root.popoverOpen = false;
    const draw = (now: number) => room.paint(renderer as unknown as THREE.WebGLRenderer, now, false);
    draw(100); draw(200);
    assert.equal(frames.length, 1);
    const first = frames[0];
    stage.fire('pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    stage.fire('pointerdown', { button: 0, pointerId: 2, clientX: 200, clientY: 100 });
    stage.fire('pointermove', { pointerId: 2, clientX: 300, clientY: 100 });
    draw(300);
    assert.ok(frames[1].fov < first.fov);
    for (const pointerId of [1, 2]) stage.fire('pointerup', { pointerId });
    closeUp.fire('click'); demo.fire('click'); draw(400); draw(450);
    assert.notEqual(frames[2].wheel, frames[3].wheel);
    demo.fire('click'); reset.fire('click'); draw(500); draw(600);
    near(frames[4].fov, first.fov);
    near(frames[4].wheel, 0);
    assert.equal(frames.length, 5);
    auto.fire('click'); draw(700); draw(705); draw(750);
    assert.equal(frames.length, 7);
    let disposed = 0;
    first.driver.geometry.addEventListener('dispose', () => disposed++);
    const apex = showroomModels.findIndex(v => v.id === 'apex');
    const index = showroomModels.findIndex(v => v.id === 'relay');
    choices[apex].click();
    choices[index].click();
    draw(800);
    assert.equal(disposed, 1);
    assert.match(photos.innerHTML, /Ford Transit Custom/);
    assert.equal(current.innerHTML, showroomModels[index].name);
    stage.fire('pointerdown', { button: 1, pointerId: 3, clientX: 100, clientY: 100 });
    stage.fire('pointermove', { pointerId: 3, clientX: 230, clientY: 100 });
    draw(900);
    assert.ok(frames.at(-1)!.eye.distanceTo(frames.at(-2)!.eye) > 1);
    near(frames.at(-1)!.fov, frames.at(-2)!.fov);
    stage.fire('pointermove', { pointerId: 3, clientX: 230, clientY: 170 });
    stage.fire('pointerup', { pointerId: 3 });
    draw(1000);
    assert.ok(frames.at(-1)!.eye.y > frames.at(-2)!.eye.y);
    const rotated = frames.at(-1)!;
    stage.fire('wheel', { deltaY: -100, deltaMode: 0 }); draw(1100);
    const zoomed = frames.at(-1)!.fov;
    assert.ok(zoomed < rotated.fov);
    stage.fire('keydown', { key: 'Enter' }); draw(1200);
    near(frames.at(-1)!.fov, zoomed);
    draw(1425);
    assert.ok(frames.at(-1)!.fov > zoomed && frames.at(-1)!.fov < rotated.fov);
    draw(1650);
    near(frames.at(-1)!.fov, rotated.fov);
    assert.deepEqual(frames.at(-1)!.eye, rotated.eye);
    const count = frames.length;
    draw(1800); assert.equal(frames.length, count);
    frames.at(-1)!.driver.geometry.addEventListener('dispose', () => disposed++);
    next.fire('click');
    assert.notEqual(showroomPaths[index + 1].model, showroomPaths[index].model);
    assert.ok(choices[index + 1].pressed);
    assert.equal(choices[index].pressed, false);
    assert.equal(disposed, 2);
    keydown('【', { code: 'BracketLeft' });
    assert.ok(choices[index].pressed);
    keydown(']', { ctrlKey: true });
    keydown(']', { repeat: true });
    assert.ok(choices[index].pressed);
    keydown(']');
    assert.ok(choices[index + 1].pressed);
    choices[apex].click();
    assert.equal(current.innerHTML, showroomModels[apex].name);
    assert.equal(picker.hidden, false);
    current.click();
    assert.equal(picker.hidden, true);
    current.click();
    assert.equal(focused(), tabs[0]);
    assert.equal(picker.hidden, false);
    keydown('ArrowUp');
    assert.equal(focused(), more);
    panels[0].pick(more);
    assert.equal(extraBrands.hidden, false);
    tabs[0].focus();
    keydown('ArrowUp');
    assert.equal(focused(), panels[0].options.at(-1));
    panels[0].pick(showroomBrands.findIndex(brand => brand.name === 'KITE'));
    assert.match(panels[1].innerHTML, /F9/);
    tabs[0].click();
    panels[0].pick(more);
    assert.equal(extraBrands.hidden, true);
    panels[0].pick(showroomBrands.findIndex(brand => brand.name === '保时捷'));
    assert.equal(focused(), tabs[1]);
    assert.match(panels[1].innerHTML, /911 GT3 R/);
    assert.doesNotMatch(panels[1].innerHTML, /GT-R R35/);
    assert.ok(choices[apex].pressed);
    tabs[0].click();
    panels[0].pick(more);
    panels[0].pick(showroomBrands.findIndex(brand => brand.name === 'RELAY'));
    assert.ok(choices[apex].pressed);
    const models = panels[1].options;
    panels[1].scrollTop = 24;
    models[0].focus();
    panels[1].pick(0);
    assert.equal(focused(), models[0]);
    assert.equal(panels[1].options, models);
    assert.equal(panels[1].scrollTop, 24);
    assert.ok(models[0].pressed && !panels[1].hidden && panels[2].hidden);
    assert.ok(choices[index].pressed);
    assert.equal(current.innerHTML, 'RELAY V5');
    assert.match(photos.innerHTML, /Ford Transit Custom/);
    assert.equal(tabs[1].title, 'V5');
    assert.equal(tabs[2].title, '蓝白服务车');
    tabs[2].click();
    assert.ok(panels[1].hidden && !panels[2].hidden);
    assert.match(panels[2].innerHTML, /蓝白服务车/);
    keydown('Home');
    assert.equal(focused(), tabs[0]);
    panels[0].pick(showroomBrands.findIndex(brand => brand.name === 'RELAY'));
    panels[1].pick(0);
    draw(1950);
    const originalDriver = frames.at(-1)!.driver;
    assert.ok(choices[index].pressed);
    assert.equal(paint!.map?.name, 'team-wrap');
    assert.equal(tabs[2].title, showroomPaths[index].model.finishes[0].name);
    tabs[2].click();
    const swatches = panels[2].options;
    const relayPhotos = photos.innerHTML;
    assert.match(relayPhotos, /Ford Transit Custom/);
    panels[2].scrollTop = 20;
    panels[2].pick(2);
    assert.equal(photos.innerHTML, relayPhotos);
    draw(2000);
    assert.equal(frames.at(-1)!.driver, originalDriver);
    assert.equal(paint!.map, null);
    assert.equal(paint!.color.getHexString(), LIVERIES[1].color.slice(1));
    assert.deepEqual([settings.livery, settings.teamWrap], garagePaint);
    assert.ok(choices[index].pressed);
    assert.equal(picker.hidden, false);
    assert.equal(panels[2].hidden, false);
    assert.equal(panels[2].options, swatches);
    assert.equal(panels[2].scrollTop, 20);
    assert.ok(swatches[2].pressed);
    panels[2].pick(3);
    assert.ok(swatches[3].pressed && !swatches[2].pressed);
    assert.equal(tabs[2].title, LIVERIES[2].name);
    assert.equal(room.selection.finish, showroomFinish(index, 2));
    assert.equal(picker.hidden, false);
    tabs[1].click();
    panels[1].pick(0);
    assert.equal(tabs[2].title, showroomPaths[index].model.finishes[0].name);
    assert.ok(!panels[1].hidden && panels[2].hidden);
    tabs[2].click();
    choices[apex].click();
    search.focus();
    search.value = 'relay';
    search.fire('input');
    assert.deepEqual(choices.filter(choice => !choice.hidden), [choices[index]]);
    keydown(']', { code: 'BracketRight' });
    keydown('Enter', { isComposing: true });
    assert.ok(choices[apex].pressed);
    keydown('ArrowDown');
    assert.equal(focused(), choices[index]);
    keydown('ArrowUp');
    assert.equal(focused(), search);
    keydown('Enter');
    assert.ok(choices[index].pressed);
    assert.equal(picker.hidden, false);
    assert.equal(panels[2].hidden, false);
    assert.equal(focused(), tabs[2]);
    assert.match(panels[2].innerHTML, /蓝白服务车/);
    keydown('Escape');
    assert.equal(picker.hidden, true);
    assert.ok(lights.pressed && !hazards.pressed && !doors.pressed);
    lights.click(); hazards.click(); draw(2100);
    const headlamp = studio!.getObjectByName('vehicle-light') as THREE.Mesh;
    const signals = studio!.getObjectByName('showroom-indicators')!;
    assert.equal(headlamp.material.emissiveIntensity,0);
    assert.ok(signals.visible && hazards.pressed);
    const beforeBlink = frames.length;
    draw(2450);
    assert.equal(frames.length,beforeBlink);
    draw(2500);
    assert.ok(!signals.visible);
    draw(2900);
    assert.ok(signals.visible);
    hazards.click(); doors.click(); draw(3000); draw(3290);
    const leftDoor = studio!.getObjectByName('showroom-door-front-left')!;
    assert.ok(!signals.visible && doors.pressed && leftDoor.visible);
    const halfTurn = leftDoor.rotation.y;
    assert.ok(halfTurn < 0);
    doors.click(); draw(3300);
    near(leftDoor.rotation.y,halfTurn);
    draw(3700);
    assert.ok(!leftDoor.visible);
    const atRest = frames.length;
    draw(4100);
    assert.equal(frames.length,atRest);
    hood.click(); draw(4200); draw(4490);
    const bonnet = studio!.getObjectByName('showroom-hood')!;
    const halfway = bonnet.rotation.x;
    assert.ok(halfway > 0 && hood.pressed && !trunk.pressed);
    hood.click(); draw(4500);
    near(bonnet.rotation.x,halfway);
    draw(4800);
    assert.ok(!bonnet.visible);
    hood.click(); trunk.click(); draw(4900); draw(5500);
    assert.ok(bonnet.visible && studio!.getObjectByName('showroom-trunk')!.visible);
    assert.ok(frames.at(-1)!.eye.z > 0);
    const original = paint!;
    rimButtons.find(button => button.dataset.rim === 'fork')!.click();
    const casting = studio!.getObjectByName('Custom rim') as THREE.Mesh;
    assert.ok(casting);
    assert.equal(settings.rims.relay, 'fork');
    const originalTint = casting.geometry.attributes.color.array.slice();
    rimSwatches.find(button => button.dataset.rimColor === 'blue')!.click();
    assert.equal(settings.rimColors.relay, 'blue');
    assert.notDeepEqual(casting.geometry.attributes.color.array, originalTint);
    const orange = caliperSwatches.find(button => button.dataset.caliperColor === 'orange')!;
    orange.click();
    assert.equal(settings.caliperColors.relay, 'orange');
    assert.ok(orange.pressed && settings.rimColors.relay === 'blue');
    let released = 0;
    casting.geometry.addEventListener('dispose', () => released++);
    panels[2].pick(2);
    draw(5600);
    assert.equal(studio!.getObjectByName('Custom rim'), casting);
    assert.ok(orange.pressed);
    assert.ok(bonnet.visible && hood.pressed && trunk.pressed);
    assert.equal(paint!,original);
    assert.equal(paint!.color.getHexString(),LIVERIES[1].color.slice(1));
    assert.ok(bonnet.children[0].children.some(m => m instanceof THREE.Mesh && m.material === paint!));
    const idle = frames.length;
    draw(5700);
    assert.equal(frames.length,idle);
    choices[apex].click();
    assert.equal(released, 1);
    assert.ok(rimButtons[0].pressed && rimSwatches[0].pressed && caliperSwatches[0].pressed);
    assert.ok(lights.pressed && !hazards.pressed && !doors.pressed && !hood.pressed && !trunk.pressed);
    room.dispose(); next.fire('click'); choices[index].fire('click');
    assert.equal(backdropReleases, 1);
    assert.equal(disposed, 2);
    assert.equal(choices.findIndex(choice => choice.pressed), apex);
  } finally {
    settings.rims = garageRims;
    settings.rimColors = garageColors;
    settings.caliperColors = garageBrakes;
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'window');
  }
});
