import * as THREE from 'three';
import type { VehicleId } from '../content/vehicles';
import { bikePart } from './blender-parts';
import { tintGeometry } from './vehicle-geometry';
import type { VehicleMaterials } from './vehicle-model';

type Point = [number, number, number];
type Tools = {
  add(key: keyof VehicleMaterials, geometry: THREE.BufferGeometry): void;
  box(size: Point, position: Point): THREE.BufferGeometry;
  oval(size: Point, position: Point): THREE.BufferGeometry;
  bar(start: Point, end: Point, radius: number): THREE.BufferGeometry;
  curve(points: Point[], radius: number): THREE.BufferGeometry;
};

// Contact points in chassis coordinates. Each grip and peg also drives the rider pose.
const fit = {
  ember: { shoulderY: 1.61, shoulderZ: -0.23, hipY: 1.235, gripY: 1.214, gripZ: -0.66, pegZ: 0.33, exhaust: [0.34, 0.566, 1.18] },
  iron:  { shoulderY: 1.656, shoulderZ: 0.167, hipY: 1.104, gripY: 1.482, gripZ: -0.452, pegZ: -0.263, exhaust: [0.348, 0.37, 1.324] },
  north: { shoulderY: 1.822, shoulderZ: 0.005, hipY: 1.317, gripY: 1.39, gripZ: -0.62, pegZ: 0.162, exhaust: [0.335, 0.477, 1.306] },
} as const;

export function roadBike(id: VehicleId) {
  return id === 'ember' || id === 'iron' || id === 'north' ? { id, ...fit[id] } : undefined;
}

/** Bodywork shares the existing seven chassis batches, including lights and switchable livery. */
export function addRoadBody(id: keyof typeof fit, detailed: boolean, tools: Tools) {
  const { add, box, oval, bar, curve } = tools;
  if (id === 'north') {
    add('paint', bikePart('north-nose'));
    add('glass', bikePart('north-screen'));
    add('trim', box([0.528, 0.165, 0.055], [0, 1.189, -1.143]));
    add('paint', oval([0.32, 0.195, 0.47], [0, 1.108, -0.202]));
    add('trim', oval([0.229, 0.105, 0.43], [0, 1.124, 0.497]));
    add('trim', oval([0.241, 0.113, 0.365], [0, 1.21, 0.912]));
    add('trim', bikePart('undertray'));
    add('paint', box([0.435, 0.142, 0.322], [0, 1.125, 1.182]));
    add('brake', box([0.343, 0.06, 0.033], [0, 1.135, 1.351]));
    if (detailed) {
      for (const z of [1.157, 1.26]) add('alloy', box([0.45, 0.024, 0.044], [0, 1.295, z]));
    }
    for (const side of [-1, 1]) {
      add('light', bikePart('north-lamp', side < 0));
      add('paint', bikePart('north-fin', side < 0));
      add('trim', oval([0.018, 0.113, 0.145], [side * 0.419, 1.091, -0.781]));
      add('accent', bar([side * 0.431, 1.145, -0.877], [side * 0.431, 1.064, -0.682], 0.014));
      add('trim', bikePart('north-case', side < 0));
      add('paint', bikePart('north-lid', side < 0));
      add('accent', box([0.014, 0.045, 0.692], [side * 0.492, 0.981, 0.985]));
      add('brake', box([0.215, 0.048, 0.024], [side * 0.343, 0.99, 1.401]));
      add('trim', bar([side * 0.309, 1.334, -0.936], [side * 0.489, 1.429, -0.846], 0.029));
      add('paint', oval([0.091, 0.059, 0.087], [side * 0.478, 1.441, -0.833]));
      if (detailed) {
        add('glass', oval([0.073, 0.039, 0.017], [side * 0.478, 1.441, -0.759]));
        add('alloy', box([0.019, 0.076, 0.106], [side * 0.504, 1.032, 0.914]));
        add('alloy', curve([[side * 0.252, 0.49, -0.133], [side * 0.433, 0.65, -0.355],
          [side * 0.438, 0.874, -0.457], [side * 0.294, 0.981, -0.43]], 0.022));
        add('alloy', bikePart('rack-rail', side < 0));
        add('alloy', bar([side * 0.192, 1.18, 1.23], [side * 0.231, 1.287, 1.23], 0.017));
      }
    }
    return;
  }

  const cruiser = id === 'iron';
  add('paint', bikePart(cruiser ? 'iron-tank' : 'ember-tank'));
  add('accent', bikePart(cruiser ? 'iron-tank-accent' : 'ember-tank-accent'));
  // Recess the lens into the chrome rim, ahead of the fork bridge.
  const lampY = cruiser ? 1.159 : 1.217, radius = cruiser ? 0.143 : 0.179;
  add('trim', oval([radius, radius, 0.166], [0, lampY, -0.866]));
  add('alloy', new THREE.CylinderGeometry(radius, radius, .099, detailed ? 28 : 5)
    .rotateX(-Math.PI / 2).translate(0, lampY, -.9825));
  if (detailed) {
    // Raised daylight ring, recessed reflector, metal retaining lip and convex lens.
    const ring = (inner: number, outer: number, z: number) =>
      new THREE.RingGeometry(inner * radius, outer * radius, 28).rotateY(Math.PI).translate(0, lampY, z);
    add('trim', ring(.48, .89, -1.038));
    add('light', ring(.74, .84, -1.046));
    add('alloy', ring(.54, .62, -1.048));
    add('light', new THREE.SphereGeometry(1, 24, 4, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(radius * .56, .035, radius * .56).rotateX(-Math.PI / 2).translate(0, lampY, -1.045));
  } else {
    add('light', oval([radius * .86, radius * .86, .044], [0, lampY, -1.03]));
  }
  add('trim', bar([-0.181, lampY, -0.745], [0.181, lampY, -0.745], 0.042));
  for (const side of [-1, 1]) {
    add('paint', bikePart(cruiser ? 'iron-cover' : 'ember-cover', side < 0));
    const x = side * 0.185;
    add('trim', bar([x, 1.096, -0.624], [x, 0.907, 0.307], 0.034));
    const mountY = cruiser ? 0.902 : 1.044;
    add('alloy', bar([x, 0.455, 0.947], [x, mountY, 0.608], 0.032));
    add('trim', bar([x, mountY, 0.415], [x, mountY, 0.806], 0.031));
    if (cruiser) add('trim', bar([x, 0.905, 0.61], [x, 0.723, 0.694], 0.023));
    if (detailed) {
      add('alloy', curve([[x, 1.085, -0.574], [x, 0.459, -0.424], [x, 0.355, -0.156], [x, 0.495, 0.311]], 0.027));
    }
  }
  if (cruiser) {
    add('trim', oval([0.229, 0.081, 0.306], [0, 0.913, 0.343]));
    add('paint', bikePart('iron-fender'));
    add('trim', box([0.25, 0.079, 0.081], [0, 0.806, 1.344]));
    add('brake', box([0.218, 0.046, 0.043], [0, 0.811, 1.392]));
  } else {
    add('trim', oval([0.211, 0.078, 0.386], [0, 1.051, 0.414]));
    add('paint', bikePart('ember-cowl'));
    add('trim', oval([0.132, 0.062, 0.072], [0, 1.045, 1.053]));
    add('brake', oval([0.109, 0.041, 0.038], [0, 1.047, 1.106]));
  }
  add('trim', oval([0.235, 0.159, 0.231], [0, 0.522, 0.024]));
  add('alloy', tintGeometry(bar([-0.253, 0.51, 0.04], [0.253, 0.51, 0.04], 0.142), '#6c737c'));
  if (detailed) {
    add('alloy', bar([-0.266, 0.51, 0.04], [0.266, 0.51, 0.04], 0.109));
    add('trim', bar([-0.271, 0.51, 0.04], [0.271, 0.51, 0.04], 0.082));
  }
  // Exposed cooling fins follow the respective V-twin or parallel-twin cylinder banks.
  for (const angle of cruiser ? [-0.57, 0.57] : [-0.25]) {
    const bank = (w: number, h: number, distance: number) =>
      box([w, h, cruiser ? 0.188 : 0.266], [0, distance, 0]).rotateX(angle).translate(0, 0.532, -0.04);
    add('trim', bank(0.422, 0.405, 0.226));
    add('alloy', bank(0.472, 0.053, 0.424));
    if (detailed) for (let i = 0; i < 6; i++) {
      add('alloy', tintGeometry(bank(0.464, 0.016, 0.144 + i * 0.045), '#9da6ac'));
    }
  }
}
