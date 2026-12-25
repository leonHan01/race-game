import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import sources from '../scripts/longhood-sources.json';
import { getVehicle, roadAssetPath, VEHICLES } from '../src/content/vehicles.ts';
import { showroomModels } from '../src/ui/showroom-catalog.ts';
import { showroomPhotos } from '../src/ui/showroom-photos.ts';
import { showroomSource } from '../src/ui/showroom-source.ts';
import { disposeObject } from '../src/render/dispose.ts';

const models = [
  'rxvision', 'tz3', 'z8coupe', 'f12cilindri', 'bristolfighter', 'supraa90',
  'f12berlinetta', 'vipergts', 'peugeot907', 'sagaris', 'ferrariroma', 'db7zagato',
  'devongtx', 'one77', 'z4e86', 'alfa8c', 'slrmclaren', 'corvettec7',
];
const credits = readFileSync(new URL('../public/longhood-credits.txt', import.meta.url), 'utf8');
// A material can exist in an export and still be buried under the bumper.
// Probe an exposed spot on each rear lens, in metres from centre and ground.
const rearLenses: Record<string, [number, number, string]> = {
  tz3: [.686, .705, 'Brake'],
  z8coupe: [.569, .645, 'Garnet lens'],
  f12cilindri: [.619, .746, 'Garnet lens'],
  bristolfighter: [.661, .627, 'Brake'],
  vipergts: [.622, .632, 'Brake'],
  peugeot907: [.495, .693, 'Brake'],
  devongtx: [.656, .675, 'Brake'],
  sagaris: [.606, .581, 'Brake'],
  f12berlinetta: [.63, .83, 'Brake'],
};

test('long-hood road cars keep separate identities from racers and off-road namesakes', () => {
  assert.equal(getVehicle('viper').name, 'VIPER SX');
  assert.match(getVehicle('vipergts').name, /道奇 Viper/);
  assert.notEqual(roadAssetPath(getVehicle('z4e86')), roadAssetPath(getVehicle('z4gt3')));
  for (const id of models) {
    const car = getVehicle(id);
    assert.equal(car.id, id);
    assert.equal(VEHICLES.filter(v => v.name === car.name).length, 1, id);
    assert.equal(showroomModels.filter(v => v.id === id).length, 1, id);
    assert.equal(Object.keys(showroomPhotos(car)!.views).length, 4, id);
  }
});

test('new reference rows link the local model views at their actual dimensions', () => {
  for (const guide of ['vehicle-references', 'vehicle-hd-review']) {
    const rows = readFileSync(new URL('../docs/' + guide + '.md', import.meta.url), 'utf8').split('\n');
    for (const id of models) {
      const matches = rows.filter(line => line.startsWith('| **' + id + '** |'));
      assert.equal(matches.length, 1, id);
      const car = getVehicle(id);
      if (guide === 'vehicle-references') {
        assert.ok(matches[0].includes('[' + Math.round(car.sports!.halfBase * 2000) + '](../src/content/exotics.json)'), id);
      }
      const { views } = showroomPhotos(car)!;
      for (const angle of ['front', 'side', 'rear'] as const) {
        const file = '../public/showroom/' + views[angle]!.file + '.webp';
        const data = readFileSync(new URL(file, import.meta.url));
        assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8 ', file);
        const size = data.readUInt16LE(26) + '×' + data.readUInt16LE(28);
        assert.ok(matches[0].includes(size + '](' + file + ')'), file);
      }
    }
  }
});

for (const id of models) test(id + ' has matching body dimensions, glass, lights and four free hubs', async () => {
  const car = getVehicle(id), spec = car.sports!;
  const file = new URL('../public' + roadAssetPath(car) + '.glb', import.meta.url);
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
  const { scene } = asset;
  try {
    const body = scene.getObjectByName(id + '_body')!;
    assert.equal(body.userData.blenderSource, 'art/longhood/' + id + '.blend');
    assert.ok(statSync(new URL('../' + body.userData.blenderSource, import.meta.url)).size > 100_000);
    assert.match(asset.asset.generator ?? '', /Blender/);
    const box = new T.Box3().setFromObject(scene, true);
    assert.ok(Math.abs(box.min.y) < .001 && Math.abs(box.max.y - spec.height) < .002, id);
    assert.ok(Math.abs(box.min.z + spec.nose) < .002 && Math.abs(box.max.z - spec.tail) < .002, id);
    const materials = new Set(body.children.map(m => (m as T.Mesh<T.BufferGeometry,T.Material>).material.name));
    for (const name of ['Paint_' + id, 'Tinted glass', 'Brake', 'Daylight']) assert.ok(materials.has(name), name);
    const surface = (origin: T.Vector3, direction: T.Vector3, expected: string) => {
      const hit = new T.Raycaster(origin, direction).intersectObject(body)[0];
      assert.ok(hit, 'open panel at ' + origin.toArray());
      assert.equal((hit.object as T.Mesh<T.BufferGeometry,T.Material>).material.name, expected);
      return hit.point;
    };
    if (rearLenses[id]) {
      const [x,h,material] = rearLenses[id];
      for (const sign of [-1,1]) {
        const p = surface(new T.Vector3(sign*x,h,3), new T.Vector3(0,0,-1), material);
        assert.ok(p.z > spec.halfBase);
      }
    }
    if (id === 'f12berlinetta') {
      // Probe all six former tdf vents. A hit on the opposite panel would hide a hole.
      for (const sign of [-1, 1]) for (const z of [1.32, 1.47, 1.60]) {
        const p = surface(new T.Vector3(sign*1.5,.875,z), new T.Vector3(-sign,0,0), 'Paint_' + id);
        assert.ok(sign*p.x > .82);
      }
    }
    if (id === 'sagaris') {
      for (const z of [1.15, 1.37, 1.53]) {
        surface(new T.Vector3(0,2,z), new T.Vector3(0,-1,0), 'Tinted glass');
      }
    }
    const source = sources[id as keyof typeof sources];
    assert.equal(showroomSource(car) === '开源改造', !!source);
    if (source) {
      for (const line of [source.author, source.source, 'creativecommons.org/licenses/by/4.0/']) {
        assert.ok(asset.asset.copyright?.includes(line) && credits.includes(line), line);
      }
    }
    for (let i=0; i<4; i++) {
      const hub = scene.getObjectByName(id + '_hub' + i)!;
      const sign = i%2 ? 1 : -1;
      assert.ok(Math.abs(hub.position.x - sign*spec.halfTrack) < .001);
      assert.ok(Math.abs(hub.position.z - (i<2 ? -1 : 1)*spec.halfBase) < .001);
      const ray = new T.Raycaster(new T.Vector3(sign*2, spec.radius, hub.position.z),
        new T.Vector3(-sign,0,0), 0, 2-spec.halfTrack);
      assert.equal(ray.intersectObject(body).length, 0, 'fixed panel over hub ' + i);
      if (body.userData.profileCoupe) {
        // The small gap above the tyre should reveal the inner wheel tub,
        // inside the tyre's inner face, without a view through the body.
        const crown = surface(new T.Vector3(sign*1.5, spec.radius*2+.009, hub.position.z),
          new T.Vector3(-sign,0,0), 'Recess');
        assert.ok(sign*crown.x > 0 && sign*crown.x < spec.halfTrack-spec.width/2,
          'wheel tub clearance ' + i);
      }
    }
  } finally {
    disposeObject(scene);
  }
});
