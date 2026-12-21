import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RiderModel } from '../src/render/longboard-rider-model.ts';
import { RiderRig } from '../src/render/longboard-rider-pose.ts';
import { MountainBikeRider } from '../src/render/mountain-bike-rider.ts';
import { LONGBOARD } from '../src/content/vehicles.ts';
import { idleLongboardPose } from '../src/simulation/longboard-motion.ts';
import { longboardAppearance } from '../src/settings.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('the seat rounds over both thighs and blends back into the waistband', () => {
  const ray = new THREE.Raycaster();
  for (const detailed of [true, false]) for (const outfit of ['leathers', 'varsity'] as const) {
    const rider = new RiderModel(undefined, outfit, detailed);
    try {
      const depth = (x: number, y: number) => {
        ray.ray.origin.set(x, y, .3);
        ray.ray.direction.set(0, 0, -1);
        return ray.intersectObject(rider.pelvis)[0].point.z;
      };
      for (const side of [-1, 1]) {
        const peak = depth(side * .06, -.05);
        assert.ok(peak > depth(0, -.05) + .015);
        assert.ok(peak > depth(side * .125, -.05));
        assert.ok(peak > depth(side * .06, -.095));
        assert.ok(depth(0, .03) > depth(side * .06, .03));
      }
    } finally { disposeObject(rider.root); }
  }
});

test('the centre fold keeps its shading through pants colour changes', () => {
  for (const detailed of [true, false]) {
    const rider = new RiderModel(undefined, 'varsity', detailed);
    try {
      const { position, color } = rider.pelvis.geometry.attributes;
      const initial = color.array.slice();
      rider.setPantsColor('white');
      let shaded = 0;
      for (let i = 0; i < position.count; i++) {
        if (position.getZ(i) < .09 || Math.abs(position.getX(i)) > .001 || Math.abs(position.getY(i) + .05) > .02) continue;
        assert.ok(color.getX(i) > 0 && color.getX(i) < color.getX(0));
        shaded++;
      }
      assert.ok(shaded > 0);
      rider.setPantsColor('auto');
      assert.deepEqual(color.array, initial);
    } finally { disposeObject(rider.root); }
  }
});

// Sample the rendered shape including the GPU fold targets.
function displacement(leg: THREE.Mesh, from: number, to: number, back = true) {
  const p = leg.geometry.attributes.position;
  const base = new THREE.Vector3(), bent = new THREE.Vector3();
  let peak = 0;
  for (let i = 0; i < p.count; i++) {
    base.fromBufferAttribute(p, i);
    if (base.y < from || base.y > to || (back ? base.z < .04 : base.z > -.04)) continue;
    peak = Math.max(peak, leg.getVertexPosition(i, bent).distanceTo(base));
  }
  return peak;
}

test('a board tuck gathers the back of the shorts without lifting bare skin or the hip anchor', () => {
  const rider = new RiderModel(undefined, 'alpine');
  const rig = new RiderRig(rider, LONGBOARD.board!);
  const sample = (tuck: number) => {
    rig.update({ ...idleLongboardPose(), tuck }, 0, 0, 18);
    rider.updateWind(0, 0, 0, 0, tuck, false);
    return displacement(rider.legs[0], .21, .29);
  };
  try {
    const relaxed = sample(0);
    assert.ok(sample(1) > relaxed + .006);
    const leg = rider.legs[0];
    assert.ok(displacement(leg, .08, .17, false) > .006);
    assert.equal(displacement(leg, 0, .065), 0);
    assert.equal(displacement(leg, .29, .41), 0);
    assert.equal(sample(0), relaxed);
  } finally { disposeObject(rider.root); }
});

test('pedalling alternates knee folds between trouser legs at the same speed', () => {
  const crank = new THREE.Group(), fork = new THREE.Group();
  crank.position.set(0, .344, .14);
  fork.position.set(0, .892, -.368);
  for (const compact of [false, true]) {
    const bike = new MountainBikeRider({ ...longboardAppearance(), outfit: 'alpine', pantsLength: 'long' }, compact);
    const rider = bike.model;
    try {
      for (const sign of [-1, 1]) {
        crank.rotation.x = sign * Math.PI / 2;
        bike.pose(fork, crank, 0, .4, 0);
        rider.updateWind(4, 0, 0, 0, 0, false);
        const raised = sign < 0 ? 0 : 2, extended = 2 - raised;
        for (const [part, from, to] of [[0, .25, .35], [1, .07, .15]]) {
          const deep = displacement(rider.legs[raised + part], from, to);
          const flat = displacement(rider.legs[extended + part], from, to);
          assert.ok(deep > flat + .005 && deep < .015);
        }
      }
    } finally { disposeObject(rider.root); }
  }
});
