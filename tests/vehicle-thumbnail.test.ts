import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { OFFROAD_VEHICLES, VEHICLES } from '../src/content/vehicles.ts';
import { vehicleThumbnail } from '../src/ui/vehicle-thumbnail.ts';

test('every car and motorcycle has a distinct, lazy-loaded garage render', () => {
  const images = new Set<string>();
  for (const vehicle of [...VEHICLES, ...OFFROAD_VEHICLES]) {
    const html = vehicleThumbnail(vehicle);
    assert.match(html, /^<img /, vehicle.id);
    assert.match(html, /loading="lazy"/);
    const src = html.match(/src="([^"]+)"/)?.[1];
    assert.ok(src && new RegExp(`/${vehicle.id}[.](webp|png)$`).test(src), vehicle.id);
    const data = readFileSync(new URL('../public' + src, import.meta.url));
    if (src.endsWith('.webp')) assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    else assert.equal(data.toString('ascii', 1, 4), 'PNG');
    const digest = createHash('sha256').update(data).digest('hex');
    assert.ok(!images.has(digest), `duplicate garage image for ${vehicle.id}`);
    images.add(digest);
  }
});
