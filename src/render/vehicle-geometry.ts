import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];

/** Bevelled small fittings; the body itself is a continuous, wheel-cut surface. */
export function fitting(size: Point, position: Point, radius = 0.02) {
  const [w, h, d] = size; const r = Math.min(radius, w / 3, h / 3, d / 3);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2 + r);
  shape.lineTo(w / 2 - r, -h / 2 + r); shape.lineTo(w / 2 - r, h / 2 - r);
  shape.lineTo(-w / 2 + r, h / 2 - r); shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, steps: 1, bevelEnabled: true,
    bevelSegments: 2, bevelSize: r, bevelThickness: r, curveSegments: 1 }).translate(position[0], position[1], position[2] - d / 2 + r);
}

export function tube(points: Point[], radius: number, segments = 12) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), segments, radius, 4, false);
}

/** A small indexed patch; winding stays explicit for mirrored body surfaces. */
export function vehicleSurface(rows: number, columns: number, point: (u: number, v: number) => [number, number, number], reverse = false) {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    positions.push(...point(i / rows, j / columns)); uv.push(j / columns, i / rows);
    if (i < rows && j < columns) {
      const a = i * (columns + 1) + j, b = a + columns + 1;
      indices.push(...(reverse ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

/** Metal finishes share one material and draw call, with local colour multipliers. */
export function tintGeometry(geometry: THREE.BufferGeometry, tint: THREE.ColorRepresentation) {
  const color = new THREE.Color(tint); const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function mergeVehicleGeometry(parts: THREE.BufferGeometry[]) {
  // A coloured brake disc may share a batch with uncoloured spokes/body fittings.
  if (parts.some(part => part.hasAttribute('color'))) {
    for (const part of parts) if (!part.hasAttribute('color')) tintGeometry(part, '#ffffff');
  }
  // Preserve shared vertices, UV seams and hard normals from the source patches.
  // Expanding every indexed patch tripled the body and wheel attribute buffers.
  for (const part of parts) if (!part.index) {
    part.setIndex(Array.from({ length: part.getAttribute('position').count }, (_, i) => i));
  }
  const result = mergeGeometries(parts)!;
  new Set(parts).forEach(part => part.dispose());
  return result;
}
