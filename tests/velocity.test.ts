import test from 'node:test';
import sources from '../scripts/exotic_sources.json';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VELOCITY_VEHICLES } from '../src/content/velocity.ts';
import { getVehicle, roadAssetPath, roadSpec, roadRearAxle, VEHICLES } from '../src/content/vehicles.ts';
import { eventSelection } from '../src/content/modes.ts';
import { recordKey } from '../src/settings.ts';
import { showroomModels } from '../src/ui/showroom-catalog.ts';
import { showroomFilter, showroomSearchKeys } from '../src/ui/showroom-search.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Reference order, HP, kg, N·m, km/h and forward gear count.
const specifications = [
  ['f12022',975,798,659,342,8], ['jetv8',900,2100,1250,266,4],
  ['r35nismo',600,1754,652,315,6], ['laferrari',950,1585,900,352,7],
  ['countach',803,1810,720,355,7], ['svj',759,1770,720,352,7],
  ['rs992',518,1450,465,296,7], ['s13drift',400,1220,470,255,5],
  ['wrxsti',300,1520,407,250,6], ['f150raptor',450,2584,691,172,10],
];

test('Velocity tunes are searchable and selectable with distinct record keys', () => {
  const search = showroomFilter('Velocity');
  assert.deepEqual(showroomModels.filter(v => search(showroomSearchKeys(v.name))), VELOCITY_VEHICLES);
  assert.deepEqual(VELOCITY_VEHICLES.map(v => [v.id,v.power,v.weight,v.torque,v.topSpeed,v.velocity?.gears]), specifications);
  const records = VEHICLES.map(v => recordKey({vehicleId:v.id, stageId:'pine', difficulty:'medium', autoThrottle:false}));
  assert.equal(new Set(records).size, VEHICLES.length);
  for (const v of VELOCITY_VEHICLES) {
    assert.equal(getVehicle(v.id), v);
    for (const event of ['race','free','mixed'] as const)
      assert.equal(eventSelection(event, 'classic', 'pine', v.id).vehicle.id, v.id);
  }
});

test('Velocity trim, paint, lights and wheel mounts fit the local chassis', async () => {
  for (const v of VELOCITY_VEHICLES) {
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    try {
      fitVelocityBody(scene, v);
      const spec = roadSpec(v)!;
      const body = scene.getObjectByName(v.edition + '_body')!;
      const trim = body.getObjectByName('velocity-trim') as THREE.Mesh;
      const bounds = new THREE.Box3().setFromObject(body,true);
      if (v.id === 'svj' || v.id === 'countach' || v.id === 's13drift' || v.id === 'wrxsti' || v.id === 'r35nismo') {
        assert.equal(roadAssetPath(v), '/sports/' + v.id);
        const donor = { svj: 'aventador', countach: 'huracan', s13drift: 'brz', r35nismo: 'gtr', wrxsti: 'tlxgt' }[v.id];
        assert.notEqual(roadAssetPath(v), roadAssetPath(getVehicle(donor)));
        assert.ok(body.userData.credits.includes(sources[v.id].source));
        if (v.id === 'countach') assert.ok(body.userData.credits.includes(sources.countach.secondary.source));
        assert.equal(trim, undefined, v.id + ' has dedicated geometry');
        if (v.id === 'svj') assert.match(body.userData.credits, /SDC PERFORMANCE/);
        assert.ok(bounds.min.y > 0, v.id + ' ground clearance');
        assert.ok(Math.abs(bounds.min.z + spec.nose) < .006, v.id + ' front overhang');
        assert.ok(Math.abs(bounds.max.z - spec.tail) < .006, v.id + ' rear overhang');
        assert.ok(Math.abs(bounds.max.y - spec.height) < .006, v.id + ' roof and wing');
        assert.match(body.userData.credits, /creativecommons.org\/licenses\/by\/4.0/);
      } else assert.ok(trim.geometry.index!.count > 0, v.id);
      assert.ok(bounds.getSize(new THREE.Vector3()).toArray().every(Number.isFinite));
      const materials = body.children.map(part => (part as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material);
      assert.equal(materials.find(m => m.name === 'Paint_' + v.edition)?.color.getHexString(),spec.color);
      assert.ok(materials.some(m => m.name === 'Brake'),v.id);
      for (let i=0; i<4; i++) {
        const axle = i<2 ? spec : roadRearAxle(v) ?? spec;
        const expected = new THREE.Vector3((i%2?1:-1)*axle.halfTrack, axle.radius, (i<2?-1:1)*spec.halfBase);
        const hub = scene.getObjectByName(v.edition + '_hub' + i)!;
        assert.ok(expected.distanceTo(hub.position)<.0001, v.id+' wheel '+i);
      }
    } finally { disposeObject(scene); }
  }
});
