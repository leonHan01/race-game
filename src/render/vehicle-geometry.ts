import * as THREE from 'three';
import { mergeAttributes } from 'three/addons/utils/BufferGeometryUtils.js';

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
  const count = (rows + 1) * (columns + 1);
  const positions = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const Index = count > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(rows * columns * 6);
  let cursor = 0;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const a = i * (columns + 1) + j, u = i / rows, v = j / columns;
    const p = point(u, v);
    positions[a * 3] = p[0]; positions[a * 3 + 1] = p[1]; positions[a * 3 + 2] = p[2];
    uv[a * 2] = v; uv[a * 2 + 1] = u;
    if (i < rows && j < columns) {
      const b = a + columns + 1;
      indices[cursor++] = a;
      indices[cursor++] = reverse ? a + 1 : b;
      indices[cursor++] = reverse ? b : a + 1;
      indices[cursor++] = a + 1;
      indices[cursor++] = reverse ? b + 1 : b;
      indices[cursor++] = reverse ? b : b + 1;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1)); geometry.computeVertexNormals();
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

/** Taper across the axle only. The leading and trailing corners keep the
 * original rolling radius, with the base shaded where it meets the casing. */
export function treadBlock(width: number, height: number, depth: number) {
  const block = tintGeometry(new THREE.BoxGeometry(width, height, depth), '#fff');
  const { position, color } = block.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0) position.setX(i, .86 * position.getX(i));
    else color.setXYZ(i, .43, .43, .43);
  }
  block.computeVertexNormals();
  return block;
}

/** Static patches share a layout except for optional RGB tint. Write flat
 * triangles and pre-indexed patches into the same final index buffer. */
export function mergeVehicleGeometry(parts: THREE.BufferGeometry[], layout: 'textured' | 'solid' | 'silhouette' = 'textured') {
  let vertices = 0, elements = 0;
  for (const part of parts) {
    const count = part.attributes.position.count;
    vertices += count;
    elements += part.index?.count ?? count;
  }
  const Index = vertices > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(elements);
  const colors = layout !== 'silhouette' && parts.some(part => part.hasAttribute('color')) ? new Float32Array(vertices * 3) : null;
  let base = 0, cursor = 0;
  for (const part of parts) {
    const count = part.attributes.position.count, index = part.index;
    if (index) {
      for (let i = 0; i < index.count; i++) indices[cursor++] = base + index.array[i];
    } else {
      for (let i = 0; i < count; i++) indices[cursor++] = base + i;
    }
    if (colors) {
      if (part.attributes.color) colors.set(part.attributes.color.array, base * 3);
      else colors.fill(1, base * 3, (base + count) * 3);
    }
    base += count;
  }
  const result = new THREE.BufferGeometry();
  result.setIndex(new THREE.BufferAttribute(indices, 1));
  for (const key of Object.keys(parts[0].attributes)) {
    if (key === 'color' || (layout !== 'textured' && key === 'uv') || (layout === 'silhouette' && key === 'normal')) continue;
    result.setAttribute(key, mergeAttributes(parts.map(part => part.attributes[key] as THREE.BufferAttribute)));
  }
  if (colors) result.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  new Set(parts).forEach(part => part.dispose());
  return result;
}

/** Turn an axial section about the wheel's X axis. Walk the outside from
 * left to right, then return along the inside. Tint each station separately. */
export function wheelProfile(stations: [x: number, radius: number, tint: THREE.ColorRepresentation][], segments: number) {
  const geometry = new THREE.LatheGeometry(stations.map(([x,r]) => new THREE.Vector2(r,x)), segments)
    .rotateZ(-Math.PI / 2);
  const palette = stations.map(([,,tint]) => new THREE.Color(tint));
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i++) palette[i % palette.length].toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
