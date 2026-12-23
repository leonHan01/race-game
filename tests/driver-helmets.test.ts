import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { driverHelmetIds, driverHelmets, readDriverHelmet, resolveDriverHelmet } from '../src/content/driver-helmet-choice.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Driver } from '../src/render/driver.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { driverHelmetPicker } from '../src/ui/driver-helmet-picker.ts';
import { settings } from '../src/settings.ts';

test('the car helmet picker offers every Blender design and remembers a fixed choice', () => {
  const previous = settings.driverHelmet;
  try {
    assert.equal(readDriverHelmet('legacy'), 'auto');
    const automatic = new Set(driverHelmetIds.map((_, i) => resolveDriverHelmet('auto', 'falcon', i)));
    assert.deepEqual(automatic, new Set(driverHelmetIds));
    for (const id of driverHelmetIds) {
      settings.driverHelmet = readDriverHelmet(id);
      const picker = driverHelmetPicker();
      assert.equal(picker.match(/ selected/g)?.length, 1);
      assert.ok(picker.includes(`value="${id}" selected>${driverHelmets[id].name}`));
      assert.equal(resolveDriverHelmet(id, 'jesko', 'team'), id);
    }
  } finally { settings.driverHelmet = previous; }
});

test('helmet swaps change only the head, keep winding and preserve the shared draw budget', () => {
  const d = new Driver(getVehicle('falcon'));
  const g = d.mesh.geometry;
  const { position, normal, color, skinIndex, wheelSurface } = g.attributes;
  const head = d.mesh.skeleton.bones.indexOf(d.head);
  let count = 0;
  while (count < position.count && skinIndex.getX(count) === head) count++;
  assert.ok(count > 0 && count < position.count);
  const attributes = [position, normal, color];
  const rest = attributes.map(a => a.array.slice(3 * count));
  const indices = g.index!.array;
  const triangles = indices.filter(i => i < count).length / 3;
  assert.ok(triangles > 0 && triangles <= 864);
  assert.equal(g.groups.length, 0);
  assert.equal(wheelSurface.count, position.count);
  const shapes = new Set<string>(), paints = new Set<string>();
  const tri = new THREE.Triangle(), n = new THREE.Vector3(), face = new THREE.Vector3();
  for (const style of driverHelmetIds) {
    d.setHelmet(style);
    assert.equal(d.mesh.geometry, g);
    attributes.forEach((a,i) => assert.deepEqual(a.array.slice(3 * count), rest[i]));
    shapes.add(position.array.slice(0, 3 * count).join());
    paints.add(color.array.slice(0, 3 * count).join());
    for (let j = 0; j < 3 * triangles; j += 3) {
      const a = indices[j], b = indices[j+1], c = indices[j+2];
      tri.setFromAttributeAndIndices(position, a, b, c);
      assert.ok(tri.getArea() > 1e-10, style);
      tri.getNormal(face);
      const alignment = [a,b,c].reduce((sum,i) => sum + n.fromBufferAttribute(normal,i).dot(face), 0);
      assert.ok(alignment > 0, style);
    }
  }
  assert.equal(shapes.size, driverHelmetIds.length);
  assert.equal(paints.size, driverHelmetIds.length);
  disposeObject(d.mesh);
});
