import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bumperPatches, pressingPatches } from '../src/render/bumper-patches.ts';
import { blendReturns } from '../src/render/bumper-surface.ts';

test('bumper corrections preserve orientation, including at overlapping supports', () => {
  for (const [id,patches] of Object.entries({...bumperPatches,...pressingPatches})) {
    for (const [x,,z,r,dx,dy,dz] of patches!) {
      // For (1-rho²)³ the maximum radial derivative is below 1.72.
      // Each bend therefore has positive determinant everywhere, as does
      // their composition. No support crosses the symmetry plane.
      assert.ok(x>r && Math.abs(z)>r,id);
      assert.ok(1.72*Math.hypot(dx,dy,dz)/r<.25,id);
    }
  }
});

test('a split bumper and wing move together even on a non-uniformly scaled car', () => {
  const scale = [.8,.9,1.2];
  const origin = .3;
  const g = new THREE.PlaneGeometry(.5,.5,40,40);
  g.translate(1,.54/.9-origin,-2.1/1.2);
  const p = g.attributes.position, original = p.clone(), uv = g.attributes.uv.clone();
  const split = g.toNonIndexed();
  for (const surface of [g,split]) {
    blendReturns(surface,origin,[[800,540,-2100,120,4,1,-10],[859,540,-2100,116,3,0,-4]],undefined,scale);
  }
  const index = g.index!.array;
  const a = new THREE.Vector3(), b = a.clone();
  for (let i=0; i<index.length; i++) {
    a.fromBufferAttribute(p,index[i]);
    b.fromBufferAttribute(split.attributes.position,i);
    assert.ok(a.equals(b));
    if (Math.abs(a.x-1)>.23) assert.ok(a.equals(b.fromBufferAttribute(original,index[i])));
  }
  assert.deepEqual(g.attributes.uv.array,uv.array);
  assert.ok((original.getZ(840)-p.getZ(840))*scale[2]>.01);
  g.dispose();
  split.dispose();
});
