import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** A shallow lens with a rolled perimeter for the add-on light modules. */
export function auxiliaryLens(width: number, height: number, depth: number) {
  const geometry = new RoundedBoxGeometry(width, height, depth, 1, .006);
  const p = geometry.getAttribute('position');
  const profile = new THREE.Int8BufferAttribute(new Int8Array(p.count * 4), 4, true);
  for (let i = 0; i < p.count; i++) {
    profile.setXYZW(i, 2*p.getX(i)/width, 2*p.getY(i)/height, -1, 0);
  }
  geometry.setAttribute('lampProfile', profile);
  return geometry;
}

/**
 * A material batch can contain both projector discs and a full-width light
 * guide. Recover their individual apertures once, without splitting the draw
 * or touching livery UVs. XY is the local aperture, Z selects a round (+1),
 * rectangular (-1), swept (.25) or unclassified (0) lens. W is the bore.
 */
export function mapLampProfiles(geometry: THREE.BufferGeometry) {
  if (geometry.hasAttribute('lampProfile')) return;
  const p = geometry.getAttribute('position'), index = geometry.index?.array;
  const profile = new THREE.Int8BufferAttribute(new Int8Array(p.count * 4), 4, true);
  geometry.setAttribute('lampProfile', profile);
  // Without shared indices a triangle is not a reliable aperture.
  if (!index) return;
  const parent = new Uint32Array(p.count), boundary = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) parent[i] = i;
  function root(i: number) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i+1], c = index[i+2];
    parent[root(b)] = root(a);
    parent[root(c)] = root(a);
    // In a consistently wound fan each neighbour enters and leaves once.
    // At an open edge only the two different end indices survive the sum.
    boundary[a] += b-c;
    boundary[b] += c-a;
    boundary[c] += a-b;
  }
  // The swept guides have up to five rails. Mark the two shoulders one
  // edge in from the perimeter, leaving the centre rail at zero.
  const shoulder = new Uint8Array(p.count);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i+1], c = index[i+2];
    if (boundary[a] || boundary[b] || boundary[c]) shoulder[a] = shoulder[b] = shoulder[c] = 1;
  }
  const islands = new Map<number, number[]>();
  for (let i = 0; i < p.count; i++) {
    const key = root(i);
    const part = islands.get(key);
    if (part) part.push(i);
    else islands.set(key, [i]);
  }

  const box = new THREE.Box3(), point = new THREE.Vector3();
  for (const part of islands.values()) {
    if (part.length < 4) continue;
    box.makeEmpty();
    for (const i of part) box.expandByPoint(point.fromBufferAttribute(p, i));
    const { min, max } = box;
    const width = max.x - min.x, height = max.y - min.y, depth = max.z - min.z;
    // Ignore thin bevels, end caps seen edge-on and longitudinal strips.
    const frontal = Math.min(width,height) >= .006 && depth <= Math.max(width,height) * 1.35;
    const x = (i: number) => 2 * (p.getX(i) - min.x) / width - 1;
    const y = (i: number) => 2 * (p.getY(i) - min.y) / height - 1;
    let outer = 0, inner = 1, corners = 0, quadrants = 0;
    if (frontal) for (const i of part) {
      const u = x(i), v = y(i), r2 = u*u + v*v;
      inner = Math.min(inner, r2);
      outer = Math.max(outer, r2);
      const bit = 1 << (Number(u > 0) + 2 * Number(v > 0));
      if (Math.abs(u) > .84 && Math.abs(v) > .84) corners |= bit;
      if (Math.abs(u) > .35 && Math.abs(v) > .35 && r2 > .72) quadrants |= bit;
    }
    const round = frontal && part.length >= 10 && width/height > .65 && width/height < 1.55 &&
      outer < 1.29 && quadrants === 15;
    const shape = round ? 1 : corners === 15 ? -1 : 0;
    if (!shape) {
      let edges = 0, centre = false;
      for (const i of part) {
        if (boundary[i]) edges++;
        if (!shoulder[i]) centre = true;
      }
      if (edges < part.length * .28) {
        // A tubular light pipe (e.g. One:1) is open only at its ends.
        // Its transverse normal follows the section even around the wing.
        const normal = geometry.getAttribute('normal');
        const horizontal = Math.max(width,depth) > 3*height && height < .09;
        const vertical = height > 3*Math.max(width,depth) && width < .09;
        if (normal && part.length >= 20 && (horizontal || vertical)) {
          for (const i of part) profile.setXYZW(i, horizontal ? normal.getY(i) : normal.getX(i), 0, .25, 0);
        }
        continue;
      }
      if (edges === part.length) continue;
      for (const i of part) {
        const rim = boundary[i] ? 1 : centre && shoulder[i] ? .5 : 0;
        profile.setXYZW(i, rim, 0, .25, 0);
      }
      continue;
    }
    // Flat polygon caps often have perimeter vertices only, with no centre.
    const bore = round && inner > .055 && inner < .86 ? Math.sqrt(inner) : 0;
    for (const i of part) profile.setXYZW(i, x(i), y(i), shape, bore);
  }
}
