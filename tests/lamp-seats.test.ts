import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { deckPositions, shapeSideProfile } from '../src/render/side-profile.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';

const fitted = ['aventador', 'p1', 'veyron', 'f458', 'laferrari', 'gtr', 'r35zero'];

async function load(id: string) {
  const v = getVehicle(id);
  const file = new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
  if (v.velocity) fitVelocityBody(scene, v);
  const body = scene.getObjectByName((v.edition ?? v.id) + '_body')!;
  finishCoachwork(body, v.edition ?? v.id);
  return { v, scene, body };
}

test('side fitting translates each pair of lamp assemblies without stretching the emitters', async () => {
  for (const id of fitted) {
    const { v, scene, body } = await load(id);
    try {
      const lights = body.children.filter(m => m instanceof THREE.Mesh &&
        ['Daylight', 'Beam', 'Brake'].includes(m.material.name)) as THREE.Mesh[];
      const original = lights.map(m => m.geometry.attributes.position.clone());
      shapeSideProfile(body, v);
      for (const end of [-1, 1]) {
        const offsets: number[] = [];
        const sides = new Set<number>();
        for (const [j, mesh] of lights.entries()) {
          const p = mesh.geometry.attributes.position, raw = original[j];
          for (let i=0; i<p.count; i++) {
            if (end*p.getZ(i) < 1.7) continue;
            // Exclude the R35 centre stop lamp and low bumper reflectors.
            const y = raw.getY(i) + body.position.y;
            if (end > 0 && (id === 'gtr' || id === 'r35zero') && (y < .7 || y > .95)) continue;
            sides.add(Math.sign(p.getX(i)));
            offsets.push(p.getY(i) - raw.getY(i));
          }
        }
        assert.ok(sides.has(-1) && sides.has(1), id + ' missing lamps at ' + end);
        assert.ok(Math.max(...offsets) - Math.min(...offsets) < 1e-6, id + ' distorted lamps at ' + end);
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('paint widens continuously behind the lamp towards the front wheel', async () => {
  for (const [id, start, stop] of [['aventador', -2.18, -1.8], ['p1', -2.07, -1.76], ['veyron', -1.93, -1.77]] as const) {
    const { v, scene, body } = await load(id);
    try {
      shapeSideProfile(body, v);
      scene.updateMatrixWorld(true);
      const paint = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Paint_' + (v.edition ?? id))!;
      for (const side of [-1, 1]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-side,0,0));
        for (const level of [.35, .39, .43]) {
          let previous = 0;
          for (let z=start; z<=stop; z+=.015) {
            ray.ray.origin.set(2*side, roadSpec(v)!.height*level, z);
            const hit = ray.intersectObject(paint)[0];
            assert.ok(hit && side*hit.point.x >= previous-.001, id + ' wing at ' + z);
            previous = side*hit.point.x;
          }
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('transitions from lamp seats to panels remain invertible on both ends', () => {
  for (const id of fitted) {
    const v = getVehicle(id), body = new THREE.Group();
    const g = new THREE.PlaneGeometry(5, 1.4, 250, 140).rotateY(Math.PI/2).translate(.65,.7,0);
    body.add(new THREE.Mesh(g));
    const p = g.attributes.position, raw = p.clone();
    shapeSideProfile(body, v);
    const deck = deckPositions(g);
    for (let i=0; i<p.count; i++) {
      if (i>=251) assert.ok(p.getY(i-251) > p.getY(i), id + ' folded panel');
      assert.ok(Math.abs(deck.getY(i)-raw.getY(i)) < 1e-6, id + ' deck inverse');
    }
    disposeObject(body);
  }
});

test('paint on both wings stays within the local recess allowance at lamp corners', async () => {
  // Centre of a 3 × 3 grid and max inward sag across a 150 mm chord, in mm.
  // Use oblique rays so the samples follow the turn from the end to the side.
  const patches = [
    ['p1', 766, 508, -1998, 4], ['p1', 809, 738, 1802, 6],
    ['veyron', 851, 607, -1815, 5], ['p911', 774, 577, -1864, 10],
    ['gtr', 792, 672, -1980, 3], ['r35zero', 792, 672, -1980, 3],
    ['m4', 796, 714, -1966, 3], ['g6', 811, 843, -1960, 8],
    ['p7', 835, 664, -2057, 6], ['huracan', 841, 519, -1931, 6],
    ['gt3rs', 778, 491, -1887, 4], ['gt3rsakura', 874, 500, -1906, 2],
    ['m4clubsport', 862, 753, -1885, 14],
    ['model3', 778, 696, -1918, 14], ['mega', 835, 747, -2239, 10],
    ['avatr12', 839, 748, -2091, 5], ['jesko', 880, 488, -2103, 2],
    ['f296rosso', 914, 578, -2011, 3], ['f488gt3', 915, 567, -1952, 4],
    ['amggt', 886, 714, -1798, 8], ['r8lms', 922, 614, -2039, 2],
    ['nismogt3', 942, 692, -1948, 8], ['nismogt3', 859, 753, 2202, 2],
    ['gtr', 803, 771, 2178, 2], ['f458', 780, 850, 1903, 18],
    ['m4clubsport', 987, 850, 1855, 3],
  ] as const;
  for (const [id, x, y, z, limit] of patches) {
    const { v, scene, body } = await load(id);
    try {
      shapeSideProfile(body, v);
      scene.updateMatrixWorld(true);
      const paint = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Paint_' + (v.edition ?? id))!;
      for (const side of [-1, 1]) {
        const center = new THREE.Vector3(side*x, y, z).multiplyScalar(.001);
        const out = new THREE.Vector3(side, .4, Math.sign(z)).normalize();
        const across = new THREE.Vector3(-side, 0, Math.sign(z)).normalize();
        const up = new THREE.Vector3().crossVectors(out, across);
        const ray = new THREE.Raycaster(new THREE.Vector3(), out.clone().negate());
        const depth = (a: number, b: number) => {
          ray.ray.origin.copy(center).add(out).addScaledVector(across, a).addScaledVector(up, b);
          const hit = ray.intersectObject(paint)[0];
          assert.ok(hit, id + ' missing paint near ' + [side, z, a, b]);
          return hit.distance * 1000;
        };
        for (const a of [-.04, 0, .04]) for (const b of [-.04, 0, .04]) {
          const sag = depth(a,b) - (depth(a-.075,b) + depth(a+.075,b))/2;
          assert.ok(sag < limit, id + ' inward fold at ' + [side, z, a, b] + ' of ' + sag + ' mm');
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('lamp shoulders fair into both wings across vertical and diagonal sections', async () => {
  // Fixed points on the original paint in mm, half-chord in the projected
  // horizontal / vertical axes, then the allowed inward deviation in mm.
  const sections = [
    ['model3', 780,701,-1928, 55,-55, 12],
    ['su7', 789,755,-2093, 75,0, 6],
    ['mega', 835,750,-2248, 0,75, 13],
    ['mega', 890,1008,2336, 0,75, 18],
    ['avatr12', 854,742,-2089, 0,75, 8],
    ['a6l', 935,683,-1864, 55,55, 6],
    ['a7', 947,639,-1781, 0,75, 9],
    ['miura', 837,568,-1535, 55,-55, 9],
    ['f296oro', 926,596,-1998, 0,75, 9],
    ['mustanggt3', 880,557,-2107, 0,75, 14],
    ['missionx', 864,554,-2006, 0,75, 10],
    ['vantagegt3', 910,679,-1916, 0,75, 11],
    ['scg003c', 887,607,-1958, 0,75, 10],
    ['brzsilver', 629,916,1471, 75,0, 16],
  ] as const;
  for (const [id,x,y,z,u,v,limit] of sections) {
    const { v: vehicle, scene, body } = await load(id);
    try {
      shapeSideProfile(body, vehicle);
      scene.updateMatrixWorld(true);
      const paint = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Paint_' + (vehicle.edition ?? id))!;
      for (const side of [-1, 1]) {
        const end = Math.sign(z);
        const center = new THREE.Vector3(side*x,y,z).multiplyScalar(.001);
        const out = new THREE.Vector3(side,.39,end).normalize();
        const across = new THREE.Vector3(-side,0,end).normalize();
        const up = new THREE.Vector3().crossVectors(out,across).multiplyScalar(-end*side);
        const delta = across.multiplyScalar(u*.001).addScaledVector(up,v*.001);
        const ray = new THREE.Raycaster(new THREE.Vector3(),out.clone().negate());
        const depth = (t: number) => {
          ray.ray.origin.copy(center).add(out).addScaledVector(delta,t);
          const hit = ray.intersectObject(paint)[0];
          assert.ok(hit, id+' missing paint at '+[side,z,t]);
          return hit.distance * 1000;
        };
        const sag = depth(0) - (depth(-1)+depth(1))/2;
        assert.ok(Math.abs(sag)<limit, id+' lamp shoulder at '+[side,z]+' deviates by '+sag+' mm');
      }
    } finally {
      disposeObject(scene);
    }
  }
});
