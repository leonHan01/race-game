import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXOTIC_VEHICLES, VEHICLES, OFFROAD_VEHICLES, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { showroomPhotos } from '../src/ui/showroom-photos.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Overall width with mirrors deployed. Sources in docs/vehicle-references.md.
const spans: Record<string, number> = {
  model3: 2089, a6l: 2110, a7: 2118, g6: 2175, su7: 2110, g63: 2187,
  a3sport: 1984, p911: 2024, aventador: 2265,
  p1: 2144, senna: 2153,
};

// The supplied GT images show one angle per car. Check the three orthographic
// exports against the shipped chassis, separately from the external photos.
const gridBodies = new Set([
  'm4gaha',
  'grgt3','kz1r','exigegt3','xkrgt3','c7gt3r','scg003c',
  'venturigt3','tlxgt','b6gt3','mcgt3','slsgt3','vipergt3r','rs01','f488gt3','morgangt3',
]);

const exotics = new Set<string>([...EXOTIC_VEHICLES.map(car => car.id), 'svj', 'countach', 'r35nismo']);
const localModels = new Map([...OFFROAD_VEHICLES, ...VEHICLES].filter(car =>
  ['改装模型参考', '游戏模型渲染'].includes(showroomPhotos(car)?.kind ?? ''))
  .map(car => [String(car.id), car]));

function checkModelView(id: string, index: number, cell: string) {
  const local = localModels.get(id);
  const angle = (['front','side','rear'] as const)[index];
  const reference = local && showroomPhotos(local)!.views[angle];
  if (local) assert.ok(reference, id + ' ' + angle);
  const folder = exotics.has(id) ? '../public/showroom/exotics/' : 'previews/gt-grid/';
  const path = reference ? '../public/showroom/' + reference.file + '.webp' : folder + id + '-' + angle + '.webp';
  const data = readFileSync(new URL('../docs/' + path, import.meta.url));
  assert.equal(data.toString('ascii',8,16),'WEBPVP8 ',id);
  const width = data.readUInt16LE(26), height = data.readUInt16LE(28);
  if (reference) assert.ok(width > 320 && height > 180, id);
  else assert.deepEqual([width,height], [index === 1 ? 980 : 510,440], id);
  assert.equal(cell.trim(), '[模型' + '前侧后'[index] + ' ' + width + '×' + height + '](' + path + ')');
  return path;
}

test('every selectable car is indexed once with its shared body and three reference views', () => {
  const guide = readFileSync(new URL('../docs/vehicle-references.md', import.meta.url), 'utf8');
  const entries = new Map<string, string[]>();
  for (const line of guide.split('\n')) {
    const match = line.match(/^\| \*\*(\w+)\*\*(?: <br>([^|]+))? \|/);
    if (!match) continue;
    const [, id, variants] = match;
    assert.ok(!entries.has(id), id);
    const cells = line.split('|');
    if (gridBodies.has(id) || exotics.has(id) || localModels.has(id)) {
      const car = localModels.get(id) ?? VEHICLES.find(v => (v.edition ?? v.id) === id)!;
      const file = car.suspension ? 'offroad' : car.electric && localModels.has(id) ? 'electric' : exotics.has(id) ? 'exotics' : 'editions';
      assert.equal(cells[3].trim(), '[' + Math.round((car.suspension ?? roadSpec(car)!).halfBase * 2000) + '](../src/content/' + file + '.json)');
      for (let i = 0; i < 3; i++) checkModelView(id,i,cells[4+i]);
    } else {
      for (const cell of cells.slice(3, 7)) assert.match(cell, /\]\(https?:\/\//, id);
    }
    entries.set(id, variants?.trim().split(' · ') ?? []);
  }
  const bodies = new Set<string>();
  for (const v of [...VEHICLES, ...OFFROAD_VEHICLES]) {
    if (v.mode !== 'car') continue;
    const id = v.edition ?? v.id;
    bodies.add(id);
    assert.ok(entries.has(id), id);
    if (id !== v.id) assert.ok(entries.get(id)!.includes(v.id), v.id);
  }
  assert.equal(entries.size, bodies.size);
});

test('photo review covers all bodies and distinguishes source types per angle', () => {
  const review = readFileSync(new URL('../docs/vehicle-hd-review.md', import.meta.url), 'utf8');
  const pending = new Set([...VEHICLES,...OFFROAD_VEHICLES]
    .filter(v => v.mode === 'car').map(v => String(v.edition ?? v.id)));
  for (const row of review.split('\n')) {
    if (!row.startsWith('| **')) continue;
    const [,id,front,side,rear,notes] = row.split('|').map(s => s.trim());
    assert.ok(pending.delete(id.replaceAll('*','')), id);
    const links = new Set<string>();
    for (const [i,cell] of [front,side,rear].entries()) {
      const body = id.replaceAll('*','');
      if (gridBodies.has(body) || exotics.has(body) || localModels.has(body)) {
        links.add(checkModelView(body,i,cell));
        continue;
      }
      const photo = cell.match(/^\[(斜|局部|设计|同类|展车|待核)?([前侧后]) (\d+)×(\d+)\]\(<(https:\/\/[^>]+)>\)$/);
      assert.ok(photo, id + ' ' + cell);
      assert.equal(photo[2], '前侧后'[i], id);
      assert.ok(Number(photo[3]) > 320 && Number(photo[4]) > 180, id);
      links.add(new URL(photo[5]).href);
    }
    assert.equal(links.size, 3, id);
    assert.ok(notes.length > 10, id);
  }
  assert.deepEqual([...pending], []);
});

test('UTV rear flares, spare wheels and cages leave both brake lights exposed', async () => {
  // Endpoints of straight portions in the axle frame. Probe in between them
  // too. A protruding corner of the Lynx flare used to hide only 3 cm.
  const segments: Record<string, [number,number,number,number][]> = {
    lynx: [[.38,.663,.579,.701], [.433,.798,.578,.765]],
    mantis: [[.332,.666,.562,.765], [.366,.605,.572,.699]],
    fennec: [[.428,.732,.579,.738], [.444,.617,.579,.671]],
    wildcat: [[.394,.67,.566,.704]],
    viper: [.378,.445,.512].map(x => [x-.018,.481,x+.018,.567]),
  };
  for (const [id, spans] of Object.entries(segments)) {
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1));
    try {
      for (const [x0,y0,x1,y1] of spans) {
        const steps = Math.ceil(Math.hypot(x1-x0,y1-y0) / .01);
        for (let i = 0; i <= steps; i++) {
          const x = x0 + (x1-x0)*i/steps, y = y0 + (y1-y0)*i/steps;
          for (const side of [-1,1]) {
            ray.ray.origin.set(side*x,body.position.y+y,3);
            const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry,THREE.Material>>(body)[0];
            assert.equal(hit?.object.material.name, 'Brake', id + ' at ' + side*x + ', ' + y);
          }
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('low coupes expose the driver window between the painted shoulder and roof rail', async () => {
  // Probe the first visible surface on both sides. Glass bounds alone
  // include the windscreens and miss any overlap with the door skin.
  const openings = [
    // body, lowest and highest clear points at the axle midpoint (metres)
    ['hevo2', .855, 1.085], ['huracan', .865, 1.095], ['aventador', .845, 1.069],
    ['veyron', .87, 1.13], ['f296', .84, 1.1], ['m720gt3', .84, 1.1],
    ['rcfgt3', .955, 1.185], ['mustanggt3', .945, 1.14],
    ['grgt3', .885, 1.11], ['jaguarsv', .81, .986],
  ] as const;
  for (const [id, low, high] of openings) {
    const v = VEHICLES.find(v => (v.edition ?? v.id) === id)!;
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    try {
      scene.updateMatrixWorld(true);
      const body = scene.getObjectByName(id + '_body')!;
      const ray = new THREE.Raycaster();
      for (const side of [-1,1]) {
        const check = (z: number, y: number, material = 'Tinted glass') => {
          ray.ray.origin.set(side*2,y,z);
          ray.ray.direction.set(-side,0,0);
          const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry,THREE.Material>>(body)[0];
          assert.equal(hit?.object.material.name, material, id + ' at ' + [side,y,z]);
        };
        for (let i = 0; i <= 6; i++) check(0,low+(high-low)*i/6);
        if (id === 'hevo2' || id === 'huracan') {
          check(-.43,.84);
          check(.19,.975,'Graphite');
          check(.53,.986);
          check(.82,.97,'Paint_' + id);
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('delivered coachwork has finite sections, unit normals and correct mirror span', async () => {
  const checked = new Set<string>();
  const loader = new GLTFLoader();
  for (const v of [...VEHICLES, ...OFFROAD_VEHICLES]) {
    const id = v.edition ?? v.id;
    if (v.mode !== 'car' || checked.has(id) || !(v.suspension || roadSpec(v))) continue;
    const path = v.suspension ? '/offroad/' + id : roadAssetPath(v);
    const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    const body = scene.getObjectByName(id + '_body')!;
    if (['m4','m4clubsport','m4gt3','m4gaha'].includes(id)) {
      assert.equal(body.userData.source,'SartheAtlas M4 LMGT3 Evo',id);
    } else assert.equal(body.userData.bodySections, 1, id);
    const bounds = new THREE.Box3().setFromObject(body, true);
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(size.toArray().every(n => Number.isFinite(n) && n > 0), id);
    if (id in spans) assert.ok(Math.abs(size.x * 1000 - spans[id]) < 1, id + ' width ' + size.x);
    const n = new THREE.Vector3();
    body.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const normals = node.geometry.getAttribute('normal');
      for (let i = 0; i < normals.count; i++) {
        const length = n.fromBufferAttribute(normals, i).lengthSq();
        if (!(Math.abs(length - 1) < .0002)) assert.fail(id + ' normal ' + i);
      }
    });
    checked.add(id);
    disposeObject(scene);
  }
  for (const id of Object.keys(spans)) assert.ok(checked.has(id), id);
});
