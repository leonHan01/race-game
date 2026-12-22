import * as THREE from 'three';
import { rims, type RimStyle } from '../content/rims';
import { tintGeometry } from './vehicle-geometry';
import { wheelSurface } from './wheel-material';

/** A machined bevel surrounds the face, with dark cast sides. The local
 * X axis is the axle. Two-wheelers show both faces between the brakes. */
export function rimSpokes(style: RimStyle, radius: number, halfDepth: number, center = 0) {
  const { outline, count, color } = rims[style];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * radius / 100, y * radius / 100)));
  const bevel = Math.min(.012 * radius, halfDepth * .35);
  const spoke = new THREE.ExtrudeGeometry(shape, {
    depth: 2 * (halfDepth - bevel), bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
  }).rotateY(Math.PI / 2).translate(center - halfDepth + bevel, 0, 0);
  // Dish the casting behind the bolt heads, rising to meet the rolled lip.
  if (center) {
    const p = spoke.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - .032 * (1 - p.getY(i) / radius));
    spoke.computeVertexNormals();
  }
  const face = new THREE.Color(color), side = new THREE.Color('#394754'), edge = new THREE.Color('#f5fafc');
  const tint = tintGeometry(spoke, face).attributes.color;
  const finish = wheelSurface(spoke);
  const { normal, position } = spoke.attributes;
  for (let i = 0; i < normal.count; i++) {
    const x = Math.abs(normal.getX(i));
    const tone = x < .3 ? side : x < .95 ? edge : face;
    const shade = .58 + .42 * THREE.MathUtils.smoothstep(position.getY(i) / radius, .2, .6);
    tint.setXYZ(i, tone.r * shade, tone.g * shade, tone.b * shade);
    finish.setXY(i, tone === side ? .46 : tone === edge ? .16 : .26, tone === side ? .52 : .79);
  }
  return Array.from({ length: count }, (_, i) => i ? spoke.clone().rotateX(i * 2 * Math.PI / count) : spoke);
}
