import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AIRCRAFT, getAircraft } from '../src/content/aircraft.ts';
import { isMixedAircraft, mixedVehicle } from '../src/content/mixed.ts';
import { DEFAULT_CAR, getVehicle, OFFROAD_VEHICLES, roadAssetPath, roadSpec, VEHICLES } from '../src/content/vehicles.ts';
import { sharedWraps } from '../src/content/shared-wraps.ts';
import { showroomModels } from '../src/ui/showroom-catalog.ts';
import { vehicleThumbnail } from '../src/ui/vehicle-thumbnail.ts';
import { retired } from './retired-cars.ts';

test('retired cars leave the garage and old ground saves resolve to an available car', () => {
  for (const id of retired) {
    assert(![...VEHICLES,...OFFROAD_VEHICLES,...showroomModels].some(v=>v.id===id),id);
    assert(!sharedWraps.some(wrap => wrap.source.id === id), id);
    assert.equal(getVehicle(id).id,DEFAULT_CAR);
    assert.equal(mixedVehicle(id).mixedId,DEFAULT_CAR);
  }
  for (const id of ['broncor','wrangler318','nsx90','fvision','r35nismo','anvil','raptor']) {
    assert.equal(getVehicle(id).id,id);
    assert(showroomModels.some(v=>v.id===id));
  }
});

test('legacy mixed aircraft keys still select the aircraft after the ground car is removed', () => {
  for (const id of ['swift','falcon','comet','nomad','thunder','vortex','summit']) {
    const plane = getAircraft(id);
    assert.equal(plane.id,id);
    assert(AIRCRAFT.includes(plane));
    assert.equal(mixedVehicle(id,true).mixedId,'flight:'+id);
    assert(isMixedAircraft(mixedVehicle('flight:'+id)));
    assert.equal(mixedVehicle('flight:'+id).name,plane.name);
  }
});

test('both AMG GT safety cars are selectable and only their body and label differ', () => {
  const original=getVehicle('amggt'), updated=getVehicle('amggtcc');
  assert.equal(original.id,'amggt');
  assert.equal(updated.id,'amggtcc');
  assert(showroomModels.includes(original) && showroomModels.includes(updated));
  assert.notEqual(roadAssetPath(original),roadAssetPath(updated));
  assert.deepEqual({...updated,id:original.id,name:original.name,description:original.description},original);
});

test('every remaining showroom entry has its preview and chassis assets', () => {
  for (const v of showroomModels) {
    const preview=vehicleThumbnail(v).match(/src="([^"]+)"/)?.[1];
    assert(preview && existsSync(new URL('../public'+preview,import.meta.url)),v.id);
    const path=v.suspension ? '/offroad/'+v.id : roadSpec(v) ? roadAssetPath(v) : undefined;
    if (path) assert(existsSync(new URL('../public'+path+'.glb',import.meta.url)),v.id);
  }
});
