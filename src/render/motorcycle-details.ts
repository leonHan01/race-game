import * as THREE from 'three';
import type { VehicleId } from '../content/vehicles';
import { tintGeometry } from './vehicle-geometry';

/** Sweep a shallow V into the casing itself. The beads stay circular and the
 * crown still reaches the rolling radius at the four cardinal points. */
export function roadTread(casing: number[][], id: VehicleId) {
  const cuts = id === 'apex' ? 12 : 16;
  const sweep = id === 'iron' ? 0.068 : id === 'apex' ? 0.185 : 0.133;
  const step = 2 * Math.PI / cuts;
  const phases = [0, 0.045, 0.09, 0.545];
  const tyre = new THREE.LatheGeometry(casing.map(([x, r]) => new THREE.Vector2(r, x)), cuts * phases.length);
  const position = tyre.getAttribute('position'), normal = tyre.getAttribute('normal');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const [x, radius] = casing[i % casing.length];
    const ring = Math.floor(i / casing.length), phase = ring % phases.length;
    const shoulder = THREE.MathUtils.smoothstep(Math.abs(x), 0.075, 0.106);
    const width = Math.abs(x) / .109;
    const angle = (Math.floor(ring / phases.length) + phases[phase]) * step + sweep * width * (1.35 - .35*width);
    const depth = phase === 1 ? 1 - shoulder : 0;
    const sin = Math.sin(angle), cos = Math.cos(angle), r = radius - 0.006 * depth;
    position.setXYZ(i, x, cos * r, sin * r);
    // Tilt both lips into the channel. Fade into the continuous sidewall
    // as the groove runs out, without pinching the circular bead.
    const radial = Math.hypot(normal.getX(i), normal.getZ(i));
    const tilt = (phase === 0 ? .23 : phase === 2 ? -.23 : 0) * (1 - shoulder);
    normal.setXYZ(i, normal.getY(i), cos * radial - sin * tilt, sin * radial + cos * tilt);
    const shade = .46 + .54 * THREE.MathUtils.smoothstep(radius, .261, .395);
    colors.fill(shade * (1 - .94 * depth), i * 3, i * 3 + 3);
  }
  tyre.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tyre.normalizeNormals();
  return tyre;
}

/** Two straight runs tangent to both sprockets, with a continuous return around each hub. */
export function finalDrive(rearZ: number, rearY: number) {
  const frontZ = 0.174, frontY = 0.546, small = 0.077, large = 0.147;
  const dz = rearZ - frontZ, dy = rearY - frontY;
  const tilt = Math.atan2(dy, dz), wrap = Math.acos((small - large) / Math.hypot(dz, dy));
  const outline = (offset: number) => new THREE.Shape()
    .absarc(rearZ, rearY, large + offset, tilt - wrap, tilt + wrap, false)
    .absarc(frontZ, frontY, small + offset, tilt + wrap, tilt + 2 * Math.PI - wrap, false);
  const band = outline(0.014);
  band.holes.push(outline(-0.014));
  return new THREE.ExtrudeGeometry(band, { depth: 0.027, curveSegments: 4, bevelEnabled: false })
    .rotateY(-Math.PI / 2).translate(-0.123, 0, 0);
}

// Compact block numerals for the rider's lower back and the two short plate brackets.
const glyphs: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '4': 'fgbc', '5': 'afgcd',
  '6': 'afgecd', '7': 'abc', '9': 'abfgcd',
};
const strokes = {
  a: [0, 0.81, 0.56, 1], b: [0.39, 0.5, 0.56, 0.81], c: [0.39, 0.19, 0.56, 0.5],
  d: [0, 0, 0.56, 0.19], e: [0, 0.19, 0.17, 0.5], f: [0, 0.5, 0.17, 0.81],
  g: [0.17, 0.414, 0.39, 0.586],
};

export function riderNumber(id: VehicleId, plate = false) {
  const number = id === 'apex' ? '06' : id === 'trail' ? '45' : id === 'ember' ? '75' : id === 'iron' ? '12' : '09';
  const positions: number[] = [], index: number[] = [];
  function vertex(u: number, v: number) {
    const x = (u - 0.62 + (v - 0.5) * 0.115) * 0.104;
    if (plate) positions.push(x, 0.929 + v * 0.08, 1.345);
    else {
      // Follow the two central facets between the belt and the shoulder chevron.
      const y = 0.18 + v * 0.244;
      const z = 0.135 + (y - 0.14) / 0.30 * 0.011 - Math.abs(x) * 0.141;
      positions.push(x, y, z + 0.003);
    }
  }
  for (let i = 0; i < number.length; i++) {
    for (const key of glyphs[number[i]]) {
      const [u, v, end, top] = strokes[key as keyof typeof strokes];
      const x = i * 0.68, k = positions.length / 3;
      vertex(u + x, v); vertex(end + x, v); vertex(end + x, top); vertex(u + x, top);
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return plate ? tintGeometry(geometry, '#242b30') : geometry;
}
