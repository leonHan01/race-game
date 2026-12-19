import * as THREE from 'three';
import type { Track } from '../simulation/track';

export function ribbon(track: Track, left: number, right: number, y: number | ((lane: number) => number), material: THREE.Material, step = track.definition.venue || track.hasJumps ? 2 : 5, start = track.closed ? 0 : -130, end = track.length + (track.closed ? 0 : 100)) {
  const vertices: number[] = []; const uvs: number[] = []; const indices: number[] = [];
  const count = Math.ceil((end - start) / step);
  for (let i = 0; i <= count; i++) {
    // Mountain banks use equal spans, including the last section.
    const d = track.definition.downhill ? start + (end - start) * i / count : Math.min(end, start + i * step);
    const frame = track.sample(d);
    for (const lane of [left, right]) {
      vertices.push(frame.x + frame.rx * lane, frame.y + (typeof y === 'number' ? y : y(lane)), frame.z + frame.rz * lane);
      // Centreline-relative UVs stay continuous across separate shoulder strips.
      uvs.push(lane / 5, d / 5);
    }
    if (i < count) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}
