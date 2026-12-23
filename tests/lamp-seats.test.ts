import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { deckPositions, shapeSideProfile } from '../src/render/side-profile.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';

const fitted = ['aventador', 'p1', 'veyron', 'f458', 'laferrari', 'gtr', 'r35zero'];

async function load(id: string) {
  const v = getVehicle(id);
  const path = v.suspension ? '/offroad/' + v.id : roadAssetPath(v);
  const file = new URL('../public' + path + '.glb', import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, '');
  if (v.velocity) fitVelocityBody(scene, v);
  const body = scene.getObjectByName((v.edition ?? v.id) + '_body')!;
  finishCoachwork(body, v.edition ?? v.id, v.bodyAsset);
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
  // Sample the uninterrupted painted strip between the actual lamp cutout
  // and the wheel opening. Both boundaries change with height on the P1.
  const sections = {
    aventador: [[.43,-2.125,-1.8],[.47,-2.18,-1.8],[.51,-2.18,-1.8]],
    p1: [[.38,-2.02,-1.81],[.43,-1.96,-1.79],[.47,-1.91,-1.75]],
    veyron: [[.38,-1.93,-1.76],[.43,-1.93,-1.74],[.47,-1.93,-1.74]],
  };
  for (const [id, bands] of Object.entries(sections)) {
    const { v, scene, body } = await load(id);
    try {
      shapeSideProfile(body, v);
      scene.updateMatrixWorld(true);
      const paint = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Paint_' + (v.edition ?? id))!;
      for (const side of [-1, 1]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-side,0,0));
        for (const [height,start,stop] of bands) {
          let previous = 0;
          for (let z=start; z<=stop; z+=.015) {
            ray.ray.origin.set(2*side, height, z);
            const hit = ray.intersectObject(paint)[0];
            assert.ok(hit && side*hit.point.x>.61 && side*hit.point.x >= previous-.001, id + ' wing at ' + z);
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
    ['m4', 730, 710, -1980, 3], ['g6', 811, 843, -1960, 8],
    ['p7', 835, 664, -2057, 6], ['huracan', 841, 519, -1931, 6],
    ['gt3rs', 778, 491, -1887, 4], ['gt3rsakura', 874, 500, -1906, 2],
    ['m4clubsport', 880, 740, -1860, 14],
    ['model3', 778, 696, -1918, 14], ['mega', 835, 747, -2239, 10],
    ['jesko', 880, 488, -2103, 2],
    ['f296rosso', 914, 578, -2011, 3], ['f488gt3', 915, 567, -1952, 4],
    ['amggt', 886, 714, -1798, 8], ['r8lms', 922, 614, -2039, 2],
    ['nismogt3', 942, 692, -1948, 8], ['nismogt3', 859, 753, 2202, 2],
    ['gtr', 803, 771, 2178, 2], ['f458', 780, 850, 1903, 18],
    ['m4clubsport', 930, 820, 1870, 3],
    ['exigegt3', 804, 477, -1657, 1],
    // The outer rays also cross the separate trailing edge of the foil.
    ['veyron', 739, 837, 1904, 25],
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
  await checkSections(1, .39, [
    ['oryx', 792,769,-1958, 75,0, 12],
    ['jetv8', 880,557,-2107, 0,75, 8],
    ['suprasanyo', 746,930,1817, 75,0, 10],
    ['laurel', 785,510,-1721, 75,0, 7],
    ['p911', 817,643,1790, 75,0, 10],
    ['g6', 765,1156,2038, 75,0, 8],
    ['model3', 780,701,-1928, 55,-55, 12],
    ['su7', 789,755,-2093, 75,0, 6],
    ['mega', 835,750,-2248, 0,75, 13],
    ['mega', 890,1008,2336, 0,75, 9],
    ['a6l', 935,683,-1864, 55,55, 6],
    ['a7', 947,639,-1781, 0,75, 9],
    ['f296oro', 926,596,-1998, 0,75, 9],
    ['mustanggt3', 880,557,-2107, 0,75, 8],
    ['missionx', 864,554,-2006, 0,75, 10],
    ['vantagegt3', 910,679,-1916, 0,75, 11],
    ['scg003c', 887,607,-1958, 0,75, 10],
  ]);
});

test('front arch lips and lamp shoulders stay fair in the high three-quarter view', async () => {
  // 160 mm sections through the former crease, checked on both sides.
  await checkSections(1.18, .8, [
    ['coast', 951,761,-1836, 0,80, 3],
    ['swift', 841,739,-1482, 0,80, 3],
    ['falcon', 947,765,-1626, 0,80, 3],
    ['m4clubsport', 983,885,1830, 0,80, 4],
    ['scg003c', 917,611,-1953, 57,-57, 7],
    ['xkrgt3', 899,659,-1982, 57,-57, 4],
    ['nismogt3', 973,670,-1885, 57,-57, 6],
    ['f488gt3', 925,577,-1955, 57,-57, 8],
    ['model3', 790,698,-1938, 57,-57, 7],
  ]);
});

test('lower lamp edges blend into the bumper on both sides at bumper height', async () => {
  await checkSections(.66, .09, [
    ['oryx', 866,890,-1831, 68,0, 12],
    ['r8lms', 1000,522,-1766, 48,-48, 5],
    ['senna', 710,386,2157, 0,68, 10],
    ['rx7fd', 531,607,2068, 48,-48, 10],
    ['p1', 880,320,1797, 48,48, 7],
    ['p1', 764,511,-2005, 0,68, 6],
    ['su7', 975,642,-1816, 0,68, 6],
    ['swift', 750,403,-1713, 68,0, 11],
    ['falcon', 824,770,-1938, 68,0, 4],
    ['nomad', 892,707,-2263, 68,0, 6],
    ['thunder', 875,784,-2233, 68,0, 5],
    ['vortex', 905,634,2181, 68,0, 10],
    ['neon', 804,747,-1990, 68,0, 4],
    ['neon', 804,732,2000, 48,-48, 10],
    ['coast', 840,776,-2235, 68,0, 5],
    ['pulse', 882,466,2280, 68,0, 10],
    ['model3', 798,622,-1982, 48,-48, 8],
    ['model3', 660,481,2267, 0,68, 9],
    ['su7', 708,644,2377, 0,68, 8],
    ['g6', 921,543,-1925, 0,68, 3],
    ['p7', 659,559,2427, 48,-48, 10],
    ['a7', 944,541,-1838, 48,-48, 6],
    ['a7', 685,622,2400, 0,68, 7],
    ['m4', 690,590,2320, 0,68, 10],
    ['amggt', 716,488,2115, 0,68, 10],
    ['p911', 724,521,-1986, 68,0, 9],
    ['p911', 657,498,2114, 0,68, 9],
    ['gtr', 878,498,-1901, 68,0, 9],
    ['gtr', 710,683,2219, 68,0, 6],
    ['f458', 732,664,1947, 68,0, 6],
    ['veyron', 939,399,-1848, 68,0, 9],
    ['chiron', 769,445,-2031, 48,48, 10],
    ['rx7fd', 815,349,-1709, 0,68, 9],
    ['quartz', 614,594,1784, 48,-48, 10],
    ['spire', 761,540,1834, 48,-48, 9],
    ['su7ultra', 671,570,2418, 0,68, 8],
    ['gt3rs', 857,307,-1833, 68,0, 9],
    ['gt3rs', 676,644,2159, 48,-48, 10],
    ['gt3rsakura', 737,649,2183, 48,-48, 9],
    // Follow the continuous wing just outside the raised pop-up housing.
    ['ae86', 827,631,-1857, 68,0, 9],
    ['m4clubsport', 875,570,2100, 0,68, 11],
    ['r35zero', 878,497,-1902, 68,0, 10],
    ['r35zero', 712,683,2218, 68,0, 9],
    ['a3sport', 615,617,1998, 0,68, 7],
    ['m4gt3', 750,550,2280, 0,68, 10],
    ['m4pixel', 690,550,2320, 0,68, 5],
    ['m4gaha', 815,530,2230, 0,68, 9],
    ['nismogt3', 777,687,2240, 68,0, 5],
    ['suprasanyo', 741,573,1994, 0,68, 6],
    ['kz1r', 876,623,-1878, 48,-48, 11],
    ['vipergt3r', 656,551,2069, 0,68, 7],
    ['laferrari', 732,626,1946, 68,0, 9],
    ['rs992', 857,307,-1833, 68,0, 9],
    ['rs992', 676,644,2159, 48,-48, 10],
    ['aero', 657,875,2318, 0,68, 8],
  ]);
});

// Original paint coordinates, projected half-chord and allowed absolute deviation (mm).
type Section = [id: string, x: number, y: number, z: number, u: number, v: number, limit: number];
async function checkSections(lateral: number, elevation: number, sections: Section[]) {
  for (const [id,x,y,z,u,v,limit] of sections) {
    const vehicle = getVehicle(id);
    const imported = roadSpec(vehicle) || vehicle.suspension ? await load(id) : undefined;
    const body = imported?.body ?? buildVehicleBody(vehicle,createVehicleMaterials('#fff','#222'),'player',undefined,true);
    const scene = imported?.scene ?? body;
    try {
      if (imported) shapeSideProfile(body, vehicle);
      else body.scale.set(...vehicle.scale);
      scene.updateMatrixWorld(true);
      const paint = body.children.find(m => m instanceof THREE.Mesh && (m.name === 'vehicle-paint' || m.material.name === 'Paint_' + (vehicle.edition ?? id)))!;
      for (const side of [-1, 1]) {
        const end = Math.sign(z);
        const center = new THREE.Vector3(side*x,y,z).multiplyScalar(.001);
        const out = new THREE.Vector3(lateral*side,elevation,end).normalize();
        const across = new THREE.Vector3(-side,0,lateral*end).normalize();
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
}

test('bumper returns stay fair across neighbouring strips on both sides of the car', async () => {
  // World positions in mm, view direction and section direction in the image.
  // Sweep a 40 mm wide band around each former hollow, independently of the
  // shading normals. The oblique rear view also covers the 458 lamp shoulder.
  const bands = [
    ['p911',799,308,-1911,3.5,.46,true],
    ['p7',725,567,2409,.24,.08,true],
    ['f458',776,866,1935,1.26,.85,false],
    ['oryx',820,771,-1986,1,.39,false],
  ] as const;
  for (const [id,x,y,z,yaw,pitch,vertical] of bands) {
    const {v,scene,body} = await load(id);
    try {
      shapeSideProfile(body,v);
      scene.updateMatrixWorld(true);
      const paint = body.children.find(m=>m instanceof THREE.Mesh && m.material.name==='Paint_'+id)!;
      for (const side of [-1,1]) {
        const end = Math.sign(z);
        const center = new THREE.Vector3(side*x,y,z).multiplyScalar(.001);
        const out = new THREE.Vector3(side*yaw,pitch,end).normalize();
        const across = new THREE.Vector3(-side,0,yaw*end).normalize();
        const up = new THREE.Vector3().crossVectors(out,across).multiplyScalar(-end*side);
        const ray = new THREE.Raycaster(new THREE.Vector3(),out.clone().negate());
        const depth = (offset: number,t: number) => {
          ray.ray.origin.copy(center).add(out)
            .addScaledVector(vertical ? across : up,offset)
            .addScaledVector(vertical ? up : across,t);
          const hit = ray.intersectObject(paint)[0];
          assert.ok(hit,id+' missing paint');
          return hit.distance*1000;
        };
        // The outer strips may reach the raised lamp surround. Measure
        // inward sag only, across the same 120 mm chord on every strip.
        for (let k=-4; k<=4; k++) {
          const offset = k*.005;
          const sag = depth(offset,0)-(depth(offset,-.06)+depth(offset,.06))/2;
          assert.ok(sag<10,id+' inward sag on side '+side+' strip '+k+' is '+sag+' mm');
        }
      }
    } finally { disposeObject(scene); }
  }
});
