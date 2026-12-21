import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { AIRCRAFT, getAircraft } from '../src/content/aircraft.ts';
import { LONGBOARDS, MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES, getVehicle } from '../src/content/vehicles.ts';
import type { Race } from '../src/simulation/race.ts';
import { UI } from '../src/ui/ui.ts';
import { aircraftThumbnail } from '../src/ui/aircraft-thumbnail.ts';
import { vehicleThumbnail } from '../src/ui/vehicle-thumbnail.ts';

test('every selectable vehicle has a distinct, lazy-loaded garage render', () => {
  const images = new Set<string>();
  const previews = [
    ...[...VEHICLES, ...OFFROAD_VEHICLES, ...LONGBOARDS, ...MOUNTAIN_BIKES].map(v => [v.id, vehicleThumbnail(v)]),
    ...AIRCRAFT.map(v => [v.id, aircraftThumbnail(v)]),
    ['tomcat-swept', aircraftThumbnail(getAircraft('tomcat'), 300)],
  ];
  for (const [id, html] of previews) {
    assert.match(html, /^<img /, id);
    assert.match(html, /loading="lazy"/);
    assert.match(html, /decoding="async"/);
    const src = html.match(/src="([^"]+)"/)?.[1];
    assert.ok(src && (src.endsWith('/' + id + '.webp') || src.endsWith('/' + id + '.png')), id);
    const data = readFileSync(new URL('../public' + src, import.meta.url));
    if (src.endsWith('.webp')) assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    else assert.equal(data.toString('ascii', 1, 4), 'PNG');
    const digest = createHash('sha256').update(data).digest('hex');
    assert.ok(!images.has(digest), 'duplicate garage image for ' + src);
    images.add(digest);
  }
});

test('garage buttons use the matching image in each discipline, including shared flight and road IDs', () => {
  const content = { innerHTML: '' };
  const ui = { get: () => content, dialog: { dataset: {}, open: true, querySelectorAll: () => [], querySelector: () => null } };
  const cars = VEHICLES.filter(v => v.mode === 'car');
  const bikes = VEHICLES.filter(v => v.mode === 'motorcycle');
  const check = (models: typeof VEHICLES, options: Partial<Race> = {}) => {
    const vehicle = models[0];
    const race = { phase: 'menu', eventId: 'race', track: { definition: {} }, vehicle, vehicleId: vehicle.id,
      vehicleMode: vehicle.mode, isFlying: false, isAircraft: !!options.isFlying || !!options.isMixedJet, ...options } as Race;
    UI.prototype.openDialog.call(ui as unknown as UI, 'garage', race);
    const buttons = [...content.innerHTML.matchAll(/<button [^>]*data-vehicle="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
    assert.deepEqual([...new Set(buttons.map(([, id]) => id))].sort(), models.map(v => v.id).sort());
    for (const [, id, body] of buttons) {
      const image = race.isFlying ? aircraftThumbnail(getAircraft(id)) : vehicleThumbnail(getVehicle(id));
      assert.ok(body.includes(image), id);
    }
  };
  check([...cars, getVehicle('apex')]);
  check([...bikes, getVehicle('falcon')]);
  check(cars, { eventId: 'drift' });
  check(OFFROAD_VEHICLES, { eventId: 'free', isFree: true, isMountain: true });
  check(LONGBOARDS, { isLongboard: true });
  check(MOUNTAIN_BIKES, { isMTB: true });
  check(MOUNTAIN_BIKES, { eventId: 'free', isFree: true, isMTB: true });
  check(AIRCRAFT, { isFlying: true });
  check(AIRCRAFT, { eventId: 'free', isFree: true, isFlying: true });
  check(AIRCRAFT, { eventId: 'free', isFree: true, isFlying: true, phase: 'paused' });
});
