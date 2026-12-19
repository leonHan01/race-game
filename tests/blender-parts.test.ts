import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { JET_AIRFRAMES, airframeSurfaces, airframeSurfacePoint, wingRings, finRings, airframeBodyRings, airframeDuct } from '../src/content/airframes.ts';
import { bikePart, blenderPart, cockpitPart, flatNozzle, jetPart, mainWing, sportsNose, classicCab, hatchback, utilityCab, wingPart } from '../src/render/blender-parts.ts';
import bikeParts from '../src/render/generated/bikes.json' with { type: 'json' };
import parts from '../src/render/generated/parts.json' with { type: 'json' };

test('the rolled exhaust tip keeps a circular cross section in the Blender bake', () => {
  const pipe = blenderPart('tailpipe');
  pipe.computeBoundingBox();
  const size = pipe.boundingBox!.getSize(new THREE.Vector3());
  assert.ok(size.x > 0.14 && Math.abs(size.x - size.y) < 1e-6, 'exhaust ring must be round');
  pipe.dispose();
});

test('Blender inserts keep outward winding and unit normals when mirrored and batched', () => {
  const check = (name: string, geometry: THREE.BufferGeometry) => {
    const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
    const index = geometry.index!;
    assert.equal(position.count, normal.count);
    assert.equal(position.count, geometry.getAttribute('uv').count);
    const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), face = a.clone(), average = a.clone();
    for (let i = 0; i < index.count; i += 3) {
      average.setScalar(0);
      for (let k = 0; k < 3; k++) {
        const j = index.getX(i + k);
        assert.ok(j < position.count);
        face.fromBufferAttribute(normal, j);
        assert.ok(Math.abs(face.length() - 1) < 1e-5, name);
        average.add(face);
      }
      THREE.Triangle.getNormal(a.fromBufferAttribute(position, index.getX(i)),
        b.fromBufferAttribute(position, index.getX(i + 1)), c.fromBufferAttribute(position, index.getX(i + 2)), face);
      assert.ok(face.dot(average.normalize()) > 0.5, name);
    }
    geometry.dispose();
  };
  for (const part of ['seat', 'helmet', 'helmet-accent', 'coaming'] as const) check(part, cockpitPart(part));
  for (const inside of [false, true]) check('flat-nozzle', flatNozzle(inside));
  for (const model of ['muscle', 'retro', 'roadster'] as const) for (const detailed of [true, false]) {
    for (const [finish, geometry] of Object.entries(classicCab(model, detailed))) {
      if (geometry) check(model + '-' + finish, geometry);
    }
  }
  for (const model of ['swift', 'falcon', 'coast'] as const) for (const detailed of [true, false]) {
    for (const [finish, geometry] of Object.entries(hatchback(model, detailed))) {
      check(model + '-' + finish, geometry);
    }
  }
  for (const body of ['truck', 'suv', 'van', 'raid'] as const) for (const detailed of [true, false]) {
    for (const [finish, geometry] of Object.entries(utilityCab(body, detailed))) {
      check(body + '-' + finish, geometry);
    }
  }
  for (const mirror of [false, true]) {
    for (const frame of JET_AIRFRAMES) {
      for (const part of ['body', 'nose', 'duct', 'throat', 'root', 'fin'] as const) {
        if ((part === 'root' || part === 'fin') && !frame.finX.length) continue;
        check(frame.id + '-' + part, jetPart(frame.id, part, mirror));
      }
    }
    for (const body of ['prototype','supercar','coupe'] as const) {
      for (const [finish,part] of Object.entries(sportsNose(body,mirror))) {
        if (part) check(body+'-'+finish,part);
      }
    }
    for (const name of Object.keys(parts) as (keyof typeof parts)[]) check(name, blenderPart(name, mirror));
    for (const name of Object.keys(bikeParts) as (keyof typeof bikeParts)[]) check(name, bikePart(name, mirror));
  }
});

test('the tapered fins in Blender match the sections used by the markings and contact hull', () => {
  for (const frame of JET_AIRFRAMES) {
    if (!frame.finX.length) continue;
    const mesh = jetPart(frame.id, 'fin');
    const positions = mesh.getAttribute('position');
    const verts = Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
    const [root, tip] = finRings(frame);
    for (const point of [...root, ...tip]) {
      const target = new THREE.Vector3(...point);
      assert.ok(verts.some(v => v.distanceTo(target) < 2e-6), frame.id);
    }
    assert.ok(tip[1][0] < root[1][0] / 2, frame.id);
    mesh.dispose();
  }
});

test('each lofted main wing retains its authored span and thickness with independent buffers', () => {
  for (const frame of JET_AIRFRAMES) {
    const original = airframeSurfaces(frame)[0];
    const span = Math.max(...original.outline.map(([x]) => x));
    for (const side of [-1, 1]) {
      const wing = mainWing(frame.id, side);
      wing.computeBoundingBox();
      const bounds = wing.boundingBox!;
      assert.ok(Math.abs((side < 0 ? -bounds.min.x : bounds.max.x) - span) < 1e-5, frame.id);
      assert.ok(Math.abs(bounds.max.y - bounds.min.y - original.thickness) < 1e-5, frame.id);
      const copy = mainWing(frame.id, side);
      assert.notEqual(copy.index!.array, wing.index!.array);
      assert.notEqual(copy.getAttribute('position').array, wing.getAttribute('position').array);
      wing.dispose(); copy.dispose();
    }
  }
});

test('wing tips taper and the baked skins follow the geometry used by markings and contacts', () => {
  const ray = new THREE.Raycaster();
  const material = new THREE.MeshBasicMaterial();
  for (const frame of JET_AIRFRAMES) for (const surface of airframeSurfaces(frame)) {
    const name = frame.id + '/' + surface.kind;
    const mesh = new THREE.Mesh(wingPart(frame.id, surface.kind, 1), material);
    const attr = mesh.geometry.getAttribute('position');
    const vertices = Array.from({ length: attr.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(attr, i));
    const rings = wingRings(surface);
    for (const p of rings.flat()) {
      const target = new THREE.Vector3(...p);
      assert.ok(vertices.some(v => v.distanceTo(target) < 2e-6), name);
    }
    const tip = new THREE.Box3().setFromPoints(vertices.filter(v => Math.abs(v.x - rings.at(-1)![0][0]) < 1e-5));
    assert.ok(tip.max.y - tip.min.y < surface.thickness * 0.4, name);
    for (const span of [0.23, 0.61, 0.89]) for (const chord of [0.08, 0.46, 0.9]) {
      const [x, y, z] = airframeSurfacePoint(surface, span, chord, 0);
      ray.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit && Math.abs(hit.point.y - y) < 2e-6, name + ' ' + [span, chord, hit?.point.y, y]);
    }
    mesh.geometry.dispose();
  }
  material.dispose();
});

test('baked shells and inlet lips use the same sections as the flight contact hull', () => {
  for (const frame of JET_AIRFRAMES) {
    const points = (part: 'body' | 'nose' | 'duct') => {
      const mesh = jetPart(frame.id, part), p = mesh.getAttribute('position');
      const coords = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
      mesh.dispose();
      return coords;
    };
    const shell = [...points('body'), ...points('nose')];
    const duct = points('duct');
    const target = new THREE.Vector3();
    for (const [rings, vertices] of [[airframeBodyRings(frame), shell], [airframeDuct(frame), duct]] as const) {
      for (const point of rings.flat()) {
        target.set(...point);
        assert.ok(vertices.some(v => v.distanceTo(target) < 0.000002), frame.id + ' ' + point);
      }
    }
  }
});
