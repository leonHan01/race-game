import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getVehicle } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishPaintNormals } from '../src/render/finish-panels.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

test('paint reflections meet across mirrored UV seams without washing out hard returns', () => {
  const g = new THREE.BufferGeometry();
  const p = [], n = [], uv = [];
  for (const side of [-1,1]) for (const tilt of [0,.18,Math.PI/2]) {
    p.push(side,0,0, side,0,.04, side,.05,0);
    for (let i=0; i<3; i++) {
      n.push(side*Math.cos(tilt),Math.sin(tilt),0);
      uv.push(tilt,i/2);
    }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(Array.from({length:p.length/3},(_,i)=>i));
  const before = g.attributes.position.array.slice(), pattern = g.attributes.uv.array.slice();
  finishPaintNormals(g);
  const normal = g.attributes.normal;
  for (const start of [0,9]) {
    assert.equal(normal.getX(start),normal.getX(start+3));
    assert.equal(normal.getY(start),normal.getY(start+3));
    assert.ok(normal.getY(start)>.08 && normal.getY(start)<.10);
    assert.equal(normal.getY(start+6),1);
  }
  assert.equal(normal.getX(0),-normal.getX(9));
  assert.deepEqual(g.attributes.position.array,before);
  assert.deepEqual(g.attributes.uv.array,pattern);
  g.dispose();
});

test('hatch front arches carry the shoulder over the middle rail without pinching', () => {
  for (const id of ['swift','falcon','coast']) for (const detail of ['player','rival'] as const) {
    const body = buildVehicleBody(getVehicle(id),createVehicleMaterials('#eee','#555',detail),detail);
    try {
      const paint = body.getObjectByName('vehicle-paint')!;
      for (const side of [-1,1]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
        // Above the lip, compare the middle rail against the neighbouring
        // stations in the unscaled body frame, before the lamp return.
        const widths = [.88,.90,.92,.94,.96,.98].map(y => {
          ray.ray.origin.set(2*side,y,-1.66);
          const hit = ray.intersectObject(paint).find(h => side*h.face!.normal.x > .8);
          assert.ok(hit, id + ' missing wing at ' + y);
          return side*hit.point.x;
        });
        assert.ok(Math.max(...widths)-Math.min(...widths) < .003, id + ' arch crease');
      }
    } finally { disposeObject(body); }
  }
});

test('lower front quarters widen smoothly into the arch across the separate nose joint', () => {
  for (const id of ['comet','vortex','pulse']) for (const detail of ['player','rival'] as const) {
    const body = buildVehicleBody(getVehicle(id),createVehicleMaterials('#eee','#555',detail),detail);
    try {
      const paint = body.getObjectByName('vehicle-paint')!;
      for (const height of [.275,.32,.36]) {
        const widths = [];
        for (const side of [-1,1]) {
          const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
          let last = 0, step = 0;
          for (let j=0; j<=13; j++) {
            ray.ray.origin.set(2*side,height,-1.98+.02*j);
            // The separate raised arch lip overlaps the last COMET
            // station. Follow the continuous sheet immediately under it.
            const hit = ray.intersectObject(paint).find(h => side*h.face!.normal.x > .8);
            assert.ok(hit,id);
            const width = side*hit.point.x;
            assert.ok(width>=last-.0001,id+' pinched nose');
            if (j>=2) assert.ok(Math.abs(width-last-step)<.004,id+' abrupt bend');
            if (side<0) widths.push(width);
            else assert.ok(Math.abs(width-widths[j])<.0015,id+' asymmetric wing');
            step=width-last;
            last=width;
          }
        }
      }
    } finally { disposeObject(body); }
  }
});
