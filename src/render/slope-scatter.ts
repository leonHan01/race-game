import * as THREE from 'three';

// Tile the small features that would be sub-pixel meshes from the road.
// RG = shrub shadow and leaf light, BA = gravel shadow and stone light.
// Both share a single filtered fetch, including the distant mip levels.
export function slopeScatter(random: () => number) {
  const size = 256, pixels = new Uint8Array(size * size * 4);
  function dab(cx: number, cy: number, radius: number, channel: number) {
    const angle = random() * 2 * Math.PI, c = Math.cos(angle), s = Math.sin(angle);
    const aspect = .5 + .49 * random(), light = .63 + .37 * random();
    const reach = Math.ceil(radius * 1.65);
    const ix = Math.floor(cx), iy = Math.floor(cy);
    const fx = cx - ix, fy = cy - iy;
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const x = (i - fx) / radius, y = (j - fy) / radius;
      const u = c*x + s*y, v = (c*y - s*x) / aspect;
      const d = u*u + v*v;
      const k = (((iy + j) & (size - 1)) * size + ((ix + i) & (size - 1))) * 4 + channel;
      const shadow = (x + .23) ** 2 + (y + .38) ** 2;
      if (shadow < 1.42) pixels[k] = Math.max(pixels[k], 215 * (1 - shadow / 1.42));
      if (d >= 1) continue;
      const rim = Math.min(1, (1 - d) * radius);
      const tone = Math.max(.08, .68 + .28*x + .54*y - .27*d);
      pixels[k] = Math.max(pixels[k], 255 * rim);
      pixels[k+1] = Math.max(pixels[k+1], 255 * rim * tone * light);
    }
  }
  for (let i = 0; i < 126; i++) {
    const x = random() * size, y = random() * size;
    // Irregular clumps with overlapping, progressively smaller lobes.
    const r = 2 + random() * 5;
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4, d = r * random() * 1.54;
      dab(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.31 + .65 * random()), 0);
    }
  }
  for (let i = 0; i < 245; i++) {
    const x = random() * size, y = random() * size;
    for (let j = 0; j < 12; j++) {
      const r = .9 + random() ** 3 * 3.7;
      dab(x + (random() - .5) * 24, y + (random() - .5) * 15, r, 2);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
