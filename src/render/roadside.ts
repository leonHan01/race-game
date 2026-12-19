import * as THREE from 'three';
import { patchGeometry } from './hillside';
import type { Landscape } from '../content/landscapes';
import type { Track } from '../simulation/track';
import { landmarkMaterial, landmarks } from './landmarks';

/** Interpolate on the actual rendered triangle, including coarse cells on long stages. */
export function terrainSampler(terrain: THREE.BufferGeometry, columns: number, rows: number, x0: number, z0: number, width: number, depth: number) {
  const { position, color, normal } = terrain.attributes;
  function sample(x: number, z: number, tint?: THREE.Color, direction?: THREE.Vector3, slope?: THREE.Vector2) {
    const gx = (x - x0) * columns / width, gz = (z0 - z) * rows / depth;
    const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
    if (i < 0 || j < 0 || i >= columns || j >= rows) return NaN;
    const origin = j * (columns + 1) + i;
    // Mirror the cell when the contour runs through the opposite corners.
    const flipped = terrain.index!.getX(6 * (j * columns + i) + 2) === origin + columns + 2;
    const s = flipped ? 1 - u : u;
    const lower = s + v > 1;
    const left = origin + Number(flipped), right = origin + Number(!flipped);
    const a = lower ? right + columns + 1 : left, b = right, c = left + columns + 1;
    const wa = Math.abs(1 - s - v), wb = lower ? 1 - v : s, wc = lower ? 1 - s : v;
    if (slope) {
      const y = position.getY(a);
      const du = lower ? y - position.getY(c) : position.getY(b) - y;
      const dv = lower ? y - position.getY(b) : position.getY(c) - y;
      slope.set((flipped ? -du : du) * columns / width, -dv * rows / depth);
    }
    if (tint) tint.setRGB(
      color.getX(a) * wa + color.getX(b) * wb + color.getX(c) * wc,
      color.getY(a) * wa + color.getY(b) * wb + color.getY(c) * wc,
      color.getZ(a) * wa + color.getZ(b) * wb + color.getZ(c) * wc);
    if (direction) direction.set(
      normal.getX(a) * wa + normal.getX(b) * wb + normal.getX(c) * wc,
      normal.getY(a) * wa + normal.getY(b) * wb + normal.getY(c) * wc,
      normal.getZ(a) * wa + normal.getZ(b) * wb + normal.getZ(c) * wc).normalize();
    return position.getY(a) * wa + position.getY(b) * wb + position.getY(c) * wc;
  }
  return sample;
}

export function buildRoadside(scene: THREE.Object3D, track: Track, landscape: Landscape,
  sample: (x: number, z: number) => number, distance: (x: number, z: number) => number, random: () => number,
  shade: (x: number, z: number, radius: number, strength: number) => void) {
  const transform = new THREE.Object3D(), color = new THREE.Color();
  const formations = landscape === 'mountains' || landscape === 'desert';

  function batch(large: boolean) {
    const spacing = large ? (formations ? 135 : landscape === 'fields' ? 520 : 290) : landscape === 'prairie' ? 7 : 23;
    const count = Math.min(large ? 125 : 820, Math.ceil(track.length / spacing));
    const ridge = landscape === 'mountains' && large;
    const geometry = ridge ? patchGeometry('gneiss') : large ? landmarks[landscape].large() : landmarks[landscape].small();
    const material = landmarkMaterial(landscape, large);
    if (formations && (large || landscape === 'mountains')) {
      material.name = 'bedrock';
      material.userData.landscape = landscape === 'desert' ? 'wasteland' : landscape;
      if (ridge) material.color.set('#707782');
    }
    const objects = new THREE.InstancedMesh(geometry, material, count);
    objects.name = landscape + (large ? '-landmarks' : '-details');
    objects.count = 0;
    // Cluster features around a few sites, leaving open vistas between them.
    // Choose small sites out of order so low quality still covers the route.
    let remaining = 0, anchor = 0, side = 1, setback = 0;
    const wind = random() * 6.28;
    const buildings = large && (landscape === 'fields' || landscape === 'wasteland');
    for (let i = 0; i < count; i++) {
      if (remaining === 0) {
        remaining = buildings ? 1 : 1 + Math.floor(random() * (large ? 3 : 6));
        anchor = large ? (i + .12 + random() * .73) * track.length / count : random() * track.length;
        side = random() < .5 ? 1 : -1;
        setback = large ? 20 + random() * 85 : random() ** 2 * 30;
      }
      remaining--;
      const d = Math.min(track.length, anchor);
      anchor += large ? 69 + random() * 56 : 5 + random() * 9;
      const frame = track.sample(d);
      const size = large ? .79 + random() * .56 : .65 + random() * .78;
      const clearance = large ? (formations ? 42 : 26) * size : track.definition.downhill ? 21 : 7;
      for (let attempt = 0; attempt < 3; attempt++) {
        const lane = track.shoulderEdge + clearance + setback + random() * (large ? 26 : 8);
        const offset = (attempt === 1 ? -side : side) * lane;
        const x = frame.x + frame.rx * offset, z = frame.z + frame.rz * offset;
        // Check the nearest segment, which can be a different arm of a hairpin.
        if (distance(x, z) < track.shoulderEdge + clearance) continue;
        const y = sample(x, z);
        if (!Number.isFinite(y)) continue;
        if (buildings) {
          const r = 16 * size;
          const rise = Math.max(...[sample(x + r, z), sample(x - r, z), sample(x, z + r), sample(x, z - r)].map(h => Math.abs(h - y)));
          if (!(rise < 3.5 * size)) continue;
        }
        if (large) shade(x, z, (formations ? 31 : buildings ? 22 : 11) * size, formations ? .49 : .32);
        // Bury the foot in exposed rock and keep loose stones off sheer faces.
        const incline = landscape === 'mountains'
          ? Math.hypot(sample(x + 2, z) - sample(x - 2, z), sample(x, z + 2) - sample(x, z - 2)) / 4 : 0;
        if (!Number.isFinite(incline) || (landscape === 'mountains' && !large && incline > .87)) continue;
        const sink = landscape === 'mountains' ? (ridge ? 4 + Math.min(6, incline * 4) : .69) * size : 0;
        transform.position.set(x, y - sink, z);
        transform.scale.set(size, size * (formations ? .72 + random() * .7 : 1), size);
        transform.rotation.y = landscape === 'prairie' && large ? wind + .22 * random()
          : buildings ? frame.heading + random() - .5
          : ridge ? frame.heading + (offset < 0 ? Math.PI : 0) + .69 * random() - .35 : random() * 6.28;
        transform.updateMatrix();
        objects.setMatrixAt(objects.count, transform.matrix);
        objects.setColorAt(objects.count++, color.setScalar(.76 + random() * .39));
        break;
      }
    }
    scene.add(objects);
    return objects;
  }
  batch(true);
  return batch(false);
}
