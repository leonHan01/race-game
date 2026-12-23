import * as THREE from 'three';
import { rims, type RimDesign, type RimStyle } from '../content/rims';
import { tintGeometry, wheelProfile } from './vehicle-geometry';
import { coatPart, wheelSurface } from './wheel-material';

/** A machined bevel surrounds the face, with dark cast sides. The local
 * X axis is the axle. Two-wheelers show both faces between the brakes. */
export function rimSpokes(style: RimStyle, radius: number, halfDepth: number, center = 0) {
  const { outline, windows, count, color, crossed, beadlock, vane }: RimDesign = rims[style];
  const points = (path: RimDesign['outline']) => path.map(([x, y]) => new THREE.Vector2(x * radius / 100, y * radius / 100));
  const shape = new THREE.Shape(points(outline));
  for (const hole of windows ?? []) shape.holes.push(new THREE.Path(points(hole)));
  // Crossed wires occupy opposite halves of the barrel. Leave a small
  // overlap at the crossings, with no coincident faces.
  const depth = crossed ? halfDepth * .56 : halfDepth;
  function cast(profile: THREE.Shape, thickness: number) {
    const bevel = Math.min(.012 * radius, thickness * .35);
    return new THREE.ExtrudeGeometry(profile, {
      depth: 2 * (thickness - bevel), bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
    }).rotateY(Math.PI / 2).translate(bevel - thickness, 0, 0);
  }
  const spoke = cast(shape, depth).translate(halfDepth - depth, 0, 0);
  const layers = crossed ? [spoke, spoke.clone().rotateY(Math.PI)] : [spoke];
  const parts: THREE.BufferGeometry[] = [];
  function repeat(layer: THREE.BufferGeometry) {
    for (let i = 0; i < count; i++) parts.push(i ? layer.clone().rotateX(i * 2 * Math.PI / count) : layer);
  }
  for (const layer of layers) {
    finishSpoke(layer, radius, center, color, crossed || count === 1);
    repeat(layer);
  }
  if (vane) {
    // Recess the aero inserts between the two machined faces. They stay
    // inside the spoke envelope and share the casting's draw call.
    const blade = cast(new THREE.Shape(points(vane.outline)), halfDepth * .55);
    finishSpoke(blade, radius, center, vane.color, true);
    repeat(blade.rotateX(-THREE.MathUtils.degToRad(vane.angle)));
  }
  if (beadlock) parts.push(...lockRing(radius, halfDepth, center));
  return parts;
}

function finishSpoke(spoke: THREE.BufferGeometry, radius: number, center: number, color: string, radial: boolean) {
  const p = spoke.attributes.position;
  const distance = (i: number) => (radial ? Math.hypot(p.getY(i), p.getZ(i)) : p.getY(i)) / radius;
  // Dish the casting behind the bolt heads, rising to meet the rolled lip.
  if (center) {
    for (let i = 0; i < p.count; i++) p.setX(i, center + p.getX(i) - .032 * (1 - distance(i)));
    spoke.computeVertexNormals();
  }
  const face = new THREE.Color(color), side = new THREE.Color('#394754'), edge = new THREE.Color('#f5fafc');
  const tint = tintGeometry(spoke, face).attributes.color;
  const finish = wheelSurface(spoke);
  const { normal } = spoke.attributes;
  for (let i = 0; i < normal.count; i++) {
    const x = Math.abs(normal.getX(i));
    const tone = x < .3 ? side : x < .95 ? edge : face;
    const shade = .58 + .42 * THREE.MathUtils.smoothstep(distance(i), .2, .6);
    tint.setXYZ(i, tone.r * shade, tone.g * shade, tone.b * shade);
    finish.setXY(i, tone === side ? .46 : tone === edge ? .16 : .26, tone === side ? .52 : .79);
  }
}

// A machined retaining ring sits in front of the short spokes. The hex bolts
// pass through it so both sides show a head on a two-wheeler.
function lockRing(radius: number, halfDepth: number, center: number) {
  const depth = halfDepth * 1.18;
  const ring = wheelProfile([
    [-depth, .82 * radius, '#c2b39d'], [-depth, .97 * radius, '#e6d5b9'],
    [depth, .97 * radius, '#e6d5b9'], [depth, .82 * radius, '#c2b39d'],
    [depth * .8, .80 * radius, '#544a40'], [-depth * .8, .80 * radius, '#544a40'],
    [-depth, .82 * radius, '#c2b39d'],
  ], 48).translate(center, 0, 0);
  const bolt = new THREE.CylinderGeometry(radius * .033, radius * .033, halfDepth * 2.9, 6)
    .rotateZ(Math.PI / 2).translate(center, radius * .89, 0);
  coatPart(tintGeometry(bolt, '#363e48'), .28, .83);
  return [coatPart(ring, .23, .8), ...Array.from({ length: 16 }, (_, i) =>
    i ? bolt.clone().rotateX(i * Math.PI / 8) : bolt)];
}
