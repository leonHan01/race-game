import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { getStage, STAGES } from '../src/content/stages.ts';
import { eventStageAllowed } from '../src/content/events.ts';
import { FREE_MAPS, getFreeMap } from '../src/content/free-maps.ts';
import { CITIES, CITY_STAGES, CITY_CLEARANCE, HIKARI_PASS, nearestCityStreet, onCityStreet } from '../src/content/city-maps.ts';
import { Track } from '../src/simulation/track.ts';
import { landscapeNames, landscapeStage, supportsLandscape, type LandscapeSetting } from '../src/content/landscapes.ts';
import { groundCoverFor } from '../src/render/ground-cover.ts';
import { panoramaFor } from '../src/render/horizon.ts';
import { stageWeather } from '../src/settings.ts';
import { buildCity } from '../src/render/city.ts';
import { buildVelocityMap, levelClearing } from '../src/render/velocity-maps.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { UI } from '../src/ui/ui.ts';
import { freeDialog } from '../src/ui/free-ui.ts';
import type { Race } from '../src/simulation/race.ts';

const lengths = { tsukuba: 2045, monza: 5793, bahrain: 5412, eifelring: 10275, monaco: 3337, 'red-mesa': 3300, kelo: 3950, kirisame: 3333 };

test('Velocity entries appear in the stage filter and all ten maps are searchable in free exploration', () => {
  const ids = Object.keys(lengths);
  assert.deepEqual(STAGES.filter(stage => stage.velocity).map(s => s.id), ids);
  assert.equal(FREE_MAPS.filter(stage => stage.velocity).length, 10);
  const content = { innerHTML: '' };
  const ui = { stageFilter: 'velocity', get: () => content, dialog: { dataset: {}, open: true, querySelectorAll: () => [], querySelector: () => null } };
  const menu = { phase: 'menu', eventId: 'race', mode: 'classic', stageId: 'monza', track: new Track(getStage('monza')),
    vehicleId: 'falcon', vehicle: { name: 'Falcon' }, difficulty: 'medium' } as unknown as Race;
  UI.prototype.openDialog.call(ui as unknown as UI, 'stage', menu);
  assert.deepEqual([...content.innerHTML.matchAll(/data-stage="([^"]+)"/g)].map(m => m[1]), ids);
  const picker = freeDialog('stage', menu)!;
  assert.equal(picker.match(/ · Velocity/g)?.length, 10);
  assert.equal(picker.match(/value="(hikari|gotham)\/\d+"/g)?.length, 36);
  assert.doesNotMatch(content.innerHTML + picker, /undefined|NaN/);
});

test('Velocity retains native scenery and matching horizons across all saved background choices', () => {
  const horizons = {
    tsukuba: 'woods', monza: 'woods', bahrain: 'desert', eifelring: 'woods', monaco: 'coast',
    'red-mesa': 'wasteland', kelo: 'mountains', kirisame: 'autumn', hikari: 'coast', gotham: 'coast',
  };
  for (const [id, expected] of Object.entries(horizons)) {
    const original = getStage(id);
    for (const stage of [original, getFreeMap(id)]) {
      assert.equal(stage.id, id);
      assert.equal(stage.theme, original.theme);
      assert.equal(stage.scenery, original.scenery);
      assert.equal(supportsLandscape(stage), false);
      if (id === 'kirisame') assert.equal(groundCoverFor(stage), 'autumn');
      if (id === 'bahrain' || id === 'red-mesa') assert.equal(groundCoverFor(stage), 'sand');
      if (id === 'kelo') assert.equal(groundCoverFor(stage), 'snow');
      for (const preference of Object.keys(landscapeNames) as LandscapeSetting[]) {
        const visual = landscapeStage(stage, preference);
        assert.equal(visual, stage);
        assert.equal(panoramaFor(visual), expected, id);
      }
      assert.deepEqual(stageWeather(stage, { night: true, rain: true }), { night: true, rain: true });
    }
  }
  assert.equal(landscapeStage(getStage('pine'), 'fields').scenery?.landscape, 'fields');
});

test('Velocity mileage, bend clearance, surface types and event eligibility', () => {
  for (const [id, metres] of Object.entries(lengths)) {
    const stage = getStage(id), track = new Track(stage);
    assert.equal(stage.id, id);
    assert.ok(track.closed && Math.abs(track.length - metres) < .001);
    assert.ok(eventStageAllowed('race', stage));
    assert.equal(getFreeMap(id).points, stage.points);
    for (let d = 0; d < track.length; d += 3) {
      assert.ok(Math.abs(track.curvature(d)) * (track.shoulderEdge + 4) < .8, id);
      for (const side of [-1, 1]) {
        const p = track.position(d, side * (track.shoulderEdge + 4));
        assert.ok(Math.abs(track.project(p.x, p.z, d).distance - d) < 3, id);
      }
    }
  }
  assert.equal(getStage('red-mesa').jumps?.length, 4);
  assert.equal(getStage('kelo').surfaceCode, 'SNOW');
  assert.ok(getStage('kelo').grip < getStage('red-mesa').grip);
});

test('city blocks, all 36 starts, west pass, bridges and vehicle transfer share the same geometry', () => {
  for (const stage of CITY_STAGES) {
    const id = stage.city!, city = CITIES[id];
    assert.equal(getStage(id), stage);
    assert.equal(getFreeMap(id), stage);
    assert.ok(!eventStageAllowed('race', stage));
    assert.equal(stageWeather(stage, { night: false, rain: false }).night, id === 'gotham');
    assert.equal(new Set(city.starts.map(s => s.x + ',' + s.z)).size, id === 'hikari' ? 11 : 25);
    for (const { x, z } of city.starts) {
      for (let offset = 0; offset <= 80; offset += 4) assert.ok(onCityStreet(id, x, z - offset, 3));
    }
    for (const { x, z } of city.blocks) {
      assert.ok(!onCityStreet(id, x, z));
      const p = nearestCityStreet(id, x, z);
      assert.ok(onCityStreet(id, p.x, p.z, 3));
    }
    for (const { x, z, length, eastWest } of city.streets) {
      for (let d = -length / 2; d <= length / 2; d += 5) assert.ok(onCityStreet(id, eastWest ? x + d : x, eastWest ? z : z + d, 3));
    }
  }
  const bridges = CITIES.gotham.streets.filter(s => s.bridge);
  assert.equal(bridges.length, 5);
  for (const { x, z } of bridges) assert.ok(!onCityStreet('gotham', x, z + 25));
  const track = new Track(getStage('hikari'));
  assert.ok(HIKARI_PASS.every(p => onCityStreet('hikari', p.x, p.z, 3)));
  assert.ok(Math.max(...HIKARI_PASS.map(p => track.surfaceHeight(p.x, p.z))) > 50);
  for (const p of [HIKARI_PASS[0], HIKARI_PASS.at(-1)!]) assert.equal(track.surfaceHeight(p.x, p.z), 0);
});

test('offline landmark batches are finite, the pad is level and city rooftops clear the flight floor', () => {
  for (const stage of FREE_MAPS.filter(s => s.velocity)) {
    const root = new THREE.Group();
    try {
      if (stage.city) buildCity(root, stage.city);
      else buildVelocityMap(root, new Track(stage), () => 23);
      const bounds = new THREE.Box3().setFromObject(root);
      assert.ok(!bounds.isEmpty() && [...bounds.min, ...bounds.max].every(Number.isFinite), stage.id);
      if (stage.city) assert.ok(bounds.max.y < CITY_CLEARANCE - 10);
      if (stage.id === 'monaco') assert.ok(root.getObjectByName('marina'));
      if (stage.id === 'kelo') assert.ok(root.getObjectByName('frozen-lake'));
      if (stage.id === 'hikari') assert.ok(root.getObjectByName('hikari-pass'));
      if (stage.id === 'kirisame') {
        const pad = root.getObjectByName('drift-pad') as THREE.Mesh<THREE.CircleGeometry>;
        assert.equal(pad.geometry.parameters.radius, 84);
        const sample = new Float64Array([-108, 9, 0, -24, 17, 0, -192, 6, 0]);
        levelClearing(stage, sample);
        for (const i of [1, 4, 7]) assert.ok(Math.abs(sample[i] - pad.position.y) < .05);
      }
    } finally { disposeObject(root); }
  }
});
