import * as THREE from 'three';

/** Tileable value noise. The texture size and starting grid width must be powers of two. */
export function noiseField(size: number, seed: number, gridWidth = 8) {
  const field = new Float32Array(size * size);
  for (let width = gridWidth, weight = 0.46; width <= size; width *= 2, weight *= 0.55) {
    const grid = Float32Array.from({ length: width * width }, () =>
      ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296));
    const step = size / width;
    for (let y = 0; y < size; y++) {
      const a = Math.floor(y / step) * width, b = (a + width) % grid.length;
      const v = THREE.MathUtils.smoothstep(y % step, 0, step);
      for (let x = 0; x < size; x++) {
        const l = Math.floor(x / step), r = (l + 1) % width;
        const u = THREE.MathUtils.smoothstep(x % step, 0, step);
        field[y * size + x] += weight * THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(grid[a + l], grid[a + r], u), THREE.MathUtils.lerp(grid[b + l], grid[b + r], u), v);
      }
    }
  }
  return field;
}
