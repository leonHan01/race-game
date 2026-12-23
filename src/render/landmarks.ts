import * as THREE from 'three';
import { mapGeometry } from './map-details';
import type { Landscape } from '../content/landscapes';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

// One vertex-coloured mesh per motif. The lower portions extend through the slope.
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const drum = (r: number, h: number, sides = 10) => new THREE.CylinderGeometry(r, r, h, sides);
const paint = (g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) => tintGeometry(g.translate(x, y, z), color);

function oilField() {
  const iron = '#392e2a', rust = '#9d4524', bone = '#f5c777';
  const parts = [
    paint(drum(6, 15, 14), rust, -10, 3, -3),
    paint(new THREE.CylinderGeometry(1, 6.2, 2, 14), iron, -10, 11.5, -3),
    paint(drum(6.04, 1.2, 14), bone, -10, 7, -3),
    paint(drum(6.13, .48, 14), iron, -10, 10.5, -3),
    paint(box(9, 1.1, 9), iron, 3, 18),
    paint(box(5.4, 2, 5.4), rust, 3, 31),
    paint(drum(.24, 8), iron, 3, 35),
    paint(box(7, 2, .18).rotateZ(-.12), '#b62613', 6.5, 37),
    paint(box(10, .63, .18).rotateZ(-.08), '#e45321', 8, 35.6),
  ];
  for (const side of [-1, 1]) {
    for (const face of [-1, 1]) {
      parts.push(paint(box(.72, 36, .72).rotateZ(side * .111).rotateX(-face * .111), iron, 3 + side * 3.4, 13, face * 3.4));
      for (let i = 0; i < 4; i++) {
        const span = 4.47 - i * .89;
        const brace = box(.39, Math.hypot(8, 2 * span), .42).rotateZ(side * Math.atan(span / 4)).rotateX(-face * .111);
        parts.push(paint(brace, i % 2 ? iron : rust, 3, 4 + 8 * i, face * span));
      }
    }
    const x = 12 + side * 1.6;
    const top = 21 + side * 4;
    parts.push(paint(drum(1.04, top + 5, 8), iron, x, (top - 5) / 2, -5));
    for (const drop of [1, 4]) parts.push(paint(drum(1.09, 1.5, 8), bone, x, top - drop, -5));
  }
  return mergeVehicleGeometry(parts);
}

function scrap() {
  const parts = [
    paint(box(3, 1.8, .16).rotateZ(.22), '#702f1e', 0, 1.6),
    paint(box(.23, 4.5, .24).rotateZ(.24), '#453734', .86, 1),
    paint(box(.24, 3.7, .24).rotateZ(-.17), '#453734', -.95, .85),
    paint(box(2.8, .36, .2).rotateZ(.22), '#ef822a', 0, 1.85),
  ];
  for (let i = 0; i < 3; i++) {
    parts.push(paint(drum(.78, .45, 9), '#292424', 1.5 + i * .066, .17 + i * .47, 1));
  }
  return mergeVehicleGeometry(parts);
}

function turbine() {
  const parts = [
    paint(new THREE.CylinderGeometry(.76, 1.7, 48, 10), '#deded7', 0, 20),
    paint(drum(1.63, 1.6), '#c95234', 0, 2),
    paint(box(2.5, 2.4, 5), '#e3e5e5', 0, 44, -.9),
    paint(drum(1.55, 1.9).rotateX(Math.PI / 2), '#859ba2', 0, 44, 2.1),
  ];
  for (let i = 0; i < 3; i++) {
    const spin = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0).rotateZ(i * Math.PI * 2 / 3);
    parts.push(paint(spin(new THREE.CylinderGeometry(.28, 1.14, 18, 5).scale(1, 1, .38), 10), '#f8f5ed', 0, 44, 2.2));
    parts.push(paint(spin(drum(.29, 2.5, 5).scale(1, 1, .38), 20.2), '#e95836', 0, 44, 2.2));
  }
  const rotor = parts.slice(4).reduce((n, g) => n + g.attributes.position.count, 0);
  const geometry = mergeVehicleGeometry(parts);
  const moving = new Float32Array(geometry.attributes.position.count);
  moving.fill(1, moving.length - rotor);
  geometry.setAttribute('rotor', new THREE.BufferAttribute(moving, 1));
  return geometry;
}

function wildflowers() {
  return mapGeometry('poppies').scale(1.36, 1.04, 1.3);
}

function farm() {
  const parts = [
    paint(box(13, 12, 19), '#a03b25', 0, 2),
    paint(new THREE.CylinderGeometry(1, 1, 19, 3).rotateX(-Math.PI / 2).scale(7.5, 10 / 3, 1), '#863525', 0, 29 / 3),
    paint(drum(3.8, 21, 12), '#b3aa93', 12, 6, -3),
    paint(new THREE.ConeGeometry(4, 3.5, 12), '#42505b', 12, 18.25, -3),
  ];
  for (const side of [-1, 1]) {
    parts.push(paint(box(9.1, .6, 21).rotateZ(-side * .655), '#343941', 3.55 * side, 10.45));
    parts.push(paint(box(6, 6.8, .2), '#4f3027', 0, 2.5, 9.55 * side));
    parts.push(paint(box(6.8, .5, .24), '#ffe6ac', 0, 6, 9.55 * side));
    for (const x of [-3.15, 3.15]) parts.push(paint(box(.45, 8, .24), '#ffe6ac', x, 2, 9.55 * side));
  }
  for (let i = 0; i < 4; i++) parts.push(paint(drum(3.92, .25, 12), '#716453', 12, 4 + 4 * i, -3));
  return mergeVehicleGeometry(parts);
}

function bales() {
  const parts = [];
  for (const x of [-1.4, 1.4]) {
    parts.push(paint(drum(1.25, 2.3).rotateX(Math.PI / 2), '#e7ad4a', x, 1));
    for (const z of [-.73, .73]) parts.push(paint(drum(1.28, .11).rotateX(Math.PI / 2), '#956532', x, 1, z));
  }
  return mergeVehicleGeometry(parts);
}

// Offset fracture planes run through each layer, including the recessed
// bands below the sandstone cap. The buried apron meets uneven slopes.
function formation(slabs: number[][], sandstone = false) {
  const profile = sandstone ? [
    [-.62, 1.55, '#964c34'], [.16, 1.15, '#bd6434'], [.34, .83, '#d7854b'],
    [.55, .8, '#ad4c32'], [.59, .73, '#82392c'], [.64, .84, '#e18a4b'],
    [.88, .76, '#c66838'], [.94, .75, '#f4ac65'], [.99, .62, '#dd8a50'], [1, .39, '#e6a66f'],
  ] as const : [
    [-.85, 1.34, '#293638'], [.12, 1.02, '#465b52'], [.43, .88, '#69777a'],
    [.47, .72, '#44525c'], [.8, .61, '#74828a'], [.94, .46, '#959e9c'], [1, .24, '#acb1a9'],
  ] as const;
  const xyz: number[] = [], colors: number[] = [], faces: number[] = [];
  const shade = new THREE.Color();
  const sides = 15;
  for (const [x, z, height, radius, lean] of slabs) {
    for (const [row, [level, width, tint]] of profile.entries()) {
      const base = xyz.length / 3;
      for (let i = 0; i < sides; i++) {
        const angle = i * Math.PI * 2 / sides + x * .41;
        const fissure = .71 * Math.sin(3 * angle + x) + .29 * Math.cos(5 * angle - z);
        const r = radius * width * (.94 + .115 * fissure + .026 * Math.sin(row * 2.3 + 2 * angle));
        const tilt = (sandstone ? .031 : .093) * (Math.cos(angle) + fissure * .34);
        xyz.push(x + lean * level + r * Math.cos(angle), height * (level + tilt), z + .76 * r * Math.sin(angle));
        shade.set(tint).multiplyScalar(.87 + .23 * fissure + .08 * Math.sin(x)).toArray(colors, colors.length);
        const a = base + i, b = base + (i + 1) % sides;
        if (row) faces.push(a - sides, a, b, a - sides, b, b - sides);
        if (row === profile.length - 1 && i > 0 && i < sides - 1) faces.push(base, b, a);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

function crags() {
  return formation([[-15, 4, 6, 11, 4], [-6, -4, 12, 16, 4], [3, 4, 8, 13, 5], [11, -3, 15, 12, 5], [18, 6, 5, 7, 3]]);
}

function outcrop() {
  return formation([[-1.3, .2, 1.1, .85, .36], [-.3, -.1, 2.6, 1.34, .73], [1.3, .7, 1.6, .8, .3]]);
}

function sandstone() {
  return formation([[-12, -4, 19, 7, .6], [0, 1, 36, 12, -2], [9, -6, 34, 6, -1], [14, 6, 12, 6, 1.5]], true);
}

function cactus() {
  const parts = [paint(drum(.36, 5.7, 7), '#467143', 0, 2)];
  for (const side of [-1, 1]) {
    const y = 1.7 + side * .48;
    parts.push(paint(drum(.23, 1.25, 6).rotateZ(side * 1.24), '#486d39', side * .59, y));
    parts.push(paint(drum(.24, 1.63, 6), '#608247', side * 1.09, y + .85));
  }
  return mergeVehicleGeometry(parts);
}

export const landmarks = {
  wasteland: { large: oilField, small: scrap },
  prairie: { large: turbine, small: wildflowers },
  fields: { large: farm, small: bales },
  mountains: { large: crags, small: outcrop },
  desert: { large: sandstone, small: cactus },
} satisfies Record<Landscape, Record<'large' | 'small', () => THREE.BufferGeometry>>;

export function landmarkMaterial(landscape: Landscape, large: boolean) {
  const rock = landscape === 'mountains' || (large && landscape === 'desert');
  return new THREE.MeshLambertMaterial({
    name: rock ? 'bedrock' : landscape === 'prairie' && large ? 'turbine' : 'landmark',
    side: landscape === 'prairie' && !large ? THREE.DoubleSide : THREE.FrontSide,
    vertexColors: true, flatShading: !rock,
  });
}
