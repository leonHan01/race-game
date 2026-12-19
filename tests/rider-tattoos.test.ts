import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RiderModel } from '../src/render/longboard-rider-model.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('tattoos wrap once with a smooth seam and leave cuffs and socks unprinted', () => {
  for (const detailed of [true, false]) {
    const rider = new RiderModel(undefined, 'alpine', detailed);
    const segments = detailed ? 24 : 12;
    const skin = new THREE.Color('#cd8966'), color = new THREE.Color();
    for (const part of [...rider.arms, rider.legs[1], rider.legs[3]]) {
      assert.equal(part.material, rider.arms[0].material);
      const { uv, position, normal, color: colors } = part.geometry.attributes;
      assert.equal(uv.count, position.count);
      let printed = 0;
      for (let i = 0; i < uv.count; i++) {
        if (color.fromBufferAttribute(colors, i).getHex() !== skin.getHex()) {
          assert.equal(uv.getX(i), 0);
          assert.equal(uv.getY(i), 0);
          continue;
        }
        printed++;
        if (i % (segments + 1)) continue;
        const last = i + segments;
        assert.ok(Math.abs(uv.getX(last) - uv.getX(i) - 1) < 1e-6);
        assert.equal(uv.getY(last), uv.getY(i));
        for (const attr of [position, normal]) {
          const a = new THREE.Vector3().fromBufferAttribute(attr, i);
          assert.ok(a.distanceTo(new THREE.Vector3().fromBufferAttribute(attr, last)) < 1e-6);
        }
      }
      assert.ok(printed > 0);
      assert.equal(printed === uv.count, part.name.endsWith('-upper-arm'));
    }
    const row = (mesh: THREE.Mesh) => mesh.geometry.attributes.uv.getY(0);
    assert.equal(new Set([rider.arms[1], rider.arms[3], rider.legs[1], rider.legs[3]].map(row)).size, 4);
    disposeObject(rider.root);
  }
});

test('covered legs and leathers stay clean while compact riders share ink but keep their own calf designs', () => {
  const covered = new RiderModel(undefined, 'alpine', false, undefined, 'long');
  const alpine = new RiderModel(undefined, 'alpine', false, covered);
  const bloom = new RiderModel(undefined, 'bloom', false, covered);
  const leather = new RiderModel(undefined, 'leathers', false);
  for (const part of [...covered.legs, ...leather.arms, ...leather.legs]) {
    assert.ok(!part.geometry.hasAttribute('uv'));
    assert.notEqual(part.material, covered.arms[0].material);
  }
  assert.equal(bloom.legs[1].material, covered.arms[0].material);
  assert.equal(alpine.arms[1].geometry, covered.arms[1].geometry);
  assert.notEqual(alpine.legs[1].geometry.attributes.uv.getY(0), bloom.legs[1].geometry.attributes.uv.getY(0));
  const group = new THREE.Group();
  group.add(covered.root, alpine.root, bloom.root, leather.root);
  disposeObject(group);
});
