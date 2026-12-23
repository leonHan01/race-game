import * as THREE from 'three';
import { fadeMountainFog } from './terrain-fog';

// Continue each perimeter segment outwards at its own elevation. The four
// corners stay level, matching a height query clamped to the terrain rectangle.
export function courseEdge(scene: THREE.Object3D, terrain: THREE.BufferGeometry, columns: number, rows: number, passRange = 1) {
  const source = terrain.getAttribute('position'), tint = terrain.getAttribute('color');
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const outer: { vertex: number; source: number; dx: number; dz: number }[] = [];
  function vertex(i: number, dx = 0, dz = 0) {
    const vertex = positions.length / 3;
    positions.push(source.getX(i), source.getY(i), source.getZ(i));
    colors.push(tint.getX(i), tint.getY(i), tint.getZ(i));
    if (dx || dz) outer.push({ vertex, source: i, dx, dz });
  }
  function strip(first: number, step: number, count: number, dx: number, dz: number) {
    for (let n = 0; n <= count; n++) {
      const i = first + step * n, a = positions.length / 3;
      vertex(i);
      vertex(i, dx, dz);
      if (n) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  }
  const stride = columns + 1;
  strip(0, 1, columns, 0, 1);
  strip(columns, stride, rows, 1, 0);
  strip(source.count - 1, -1, columns, 0, -1);
  strip(rows * stride, -stride, rows, -1, 0);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const i = (dx > 0 ? columns : 0) + (dz < 0 ? rows * stride : 0);
    const a = positions.length / 3;
    vertex(i);
    vertex(i, dx, 0);
    vertex(i, 0, dz);
    vertex(i, dx, dz);
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  const points = new THREE.Float32BufferAttribute(positions, 3);
  geometry.setAttribute('position', points);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const apron = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  apron.material.customProgramCacheKey = () => `course-edge-${passRange}`;
  apron.material.onBeforeCompile = shader => fadeMountainFog(shader, passRange);
  apron.name = 'free-course-surroundings';
  apron.frustumCulled = false;
  // Keep the moving perimeter out of the static chunk index.
  scene.add(new THREE.Group().add(apron));

  let extent = 0;
  function extend(x: number, z: number) {
    const need = Math.max(0, source.getX(0) - x, x - source.getX(columns), z - source.getZ(0), source.getZ(source.count - 1) - z);
    if (need + 4000 < extent) return;
    extent = need + 12000;
    for (const p of outer) {
      points.setX(p.vertex, source.getX(p.source) + p.dx * extent);
      points.setZ(p.vertex, source.getZ(p.source) + p.dz * extent);
    }
    points.needsUpdate = true;
    geometry.computeBoundingSphere();
    geometry.computeVertexNormals();
  }
  extend(0, 0);
  return extend;
}
