import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { rivalCarLineup } from '../src/content/rival-cars.ts';
import { roadAssetPath, roadSpec, VEHICLES } from '../src/content/vehicles.ts';

test('every garage car gets five distinct high-performance rivals, including a GT3 and a special edition', () => {
  const seen = new Set<string>();
  for (const player of VEHICLES.filter(car => car.mode === 'car')) {
    for (const stage of ['pine', 'valley', 'forest-ring']) {
      const grid = rivalCarLineup(player.id, stage);
      assert.equal(grid.length, 5);
      assert.equal(new Set([player, ...grid].map(car => car.edition ?? car.id)).size, 6, player.id);
      assert.ok(grid.some(car => car.body === 'prototype'));
      assert.equal(grid.filter(car => !car.edition && car.body === 'supercar').length, 2);
      assert.ok(grid.some(car => car.type === 'GT3'));
      assert.ok(grid.some(car => car.edition && car.type !== 'GT3'));
      for (const car of grid) {
        assert.ok(VEHICLES.includes(car));
        assert.equal(car.mode, 'car');
        assert.ok(car.topSpeed >= 250 && car.acceleration >= 19.5 && car.grip >= 1.1, car.id);
        if (seen.has(car.id)) continue;
        seen.add(car.id);
        if (roadSpec(car)) assert.ok(existsSync(new URL('../public' + roadAssetPath(car) + '.glb', import.meta.url)), car.id);
        if (car.edition) assert.ok(existsSync(new URL('../public/editions/' + car.id + '.webp', import.meta.url)), car.id);
      }
    }
  }
});

test('the grid is stable for retries and varies by course and player selection', () => {
  const ids = (player: string, stage: string) => rivalCarLineup(player, stage).map(car => car.id);
  const original = ids('falcon', 'pine');
  assert.notDeepEqual(original, ids('falcon', 'valley'));
  assert.notDeepEqual(original, ids('swift', 'pine'));
  assert.deepEqual(original, ids('falcon', 'pine'));
});
