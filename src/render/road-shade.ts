import * as THREE from 'three';
import type { Track } from '../simulation/track';
import type { PassSites } from './mountain-pass';

// Light comes over the uphill shoulder. The same vector drives the sky.
export const PASS_SUN = { x: 220, y: 330, z: 450 };

// A single 8-bit strip follows the road, including both shoulders and the
// paint. Bake once per stage, avoiding shadow-map passes over the forest.
export function roadShade(track: Track, sites: PassSites) {
  const width = 64, length = track.length + 230;
  const rows = Math.min(4096, Math.ceil(length));
  const pixels = new Uint8Array(width * rows);
  const edge = track.shoulderEdge;
  for (let j = 0; j < rows; j++) {
    const d = (j + .5) * length / rows - 130;
    const depth = 1 - THREE.MathUtils.smoothstep(Math.abs(d - sites.tunnel), 30, 40);
    const lamp = .066 * (1 + Math.cos((d - sites.tunnel) * Math.PI / 3));
    const frame = track.sample(d);
    const across = (PASS_SUN.x * frame.rx + PASS_SUN.z * frame.rz) / PASS_SUN.y;
    const along = (PASS_SUN.x * frame.tx + PASS_SUN.z * frame.tz) / PASS_SUN.y;
    const pitch = length / Math.ceil(length / 4);
    const station = (d + 130 + .43 * along) / pitch;
    const post = 1 - THREE.MathUtils.smoothstep(Math.abs(station - Math.round(station)), .02, .26);
    for (let i = 0; i < width; i++) {
      // Project the beam onto the sun-facing shoulder. Soften narrow posts
      // to the strip's texel size instead of rendering real-time shadows.
      const lane = (i + .5) * 2 / width - 1;
      const u = Math.abs(lane);
      const inset = (1 - u) * edge;
      const light = across * Math.sign(lane);
      const beam = 1 - THREE.MathUtils.smoothstep(Math.abs(inset - .65 * light), .09, .23 + .27 * Math.abs(light));
      const cast = (beam * .35 + post * .18 * (1 - THREE.MathUtils.smoothstep(inset, 0, .9))) *
        THREE.MathUtils.smoothstep(light, 0, .43) * (1 - depth);
      const rail = (1 - .28 * THREE.MathUtils.smoothstep(u, .79, 1)) * (1 - cast);
      pixels[j * width + i] = Math.round(255 * rail * (1 - depth * (.79 - lamp * u)));
    }
  }
  const ao = new THREE.DataTexture(pixels, width, rows, THREE.RedFormat);
  ao.channel = 1;
  ao.magFilter = THREE.LinearFilter;
  ao.minFilter = THREE.LinearMipmapLinearFilter;
  ao.generateMipmaps = ao.needsUpdate = true;
  function bind(geo: THREE.BufferGeometry, material: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial) {
    const uv = geo.getAttribute('uv'), coords = [];
    for (let n = 0; n < uv.count; n++) {
      coords.push(.5 + 5 * uv.getX(n) / (2 * edge), (130 + 5 * uv.getY(n)) / length);
    }
    geo.setAttribute('uv1', new THREE.Float32BufferAttribute(coords, 2));
    material.aoMap = ao;
    if (material instanceof THREE.MeshStandardMaterial) {
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>',
          '#include <aomap_fragment>\nreflectedLight.directDiffuse *= ambientOcclusion;\nreflectedLight.directSpecular *= ambientOcclusion;');
      };
    }
  }
  function tree(x: number, y: number, z: number, size: number) {
    if (!size) return;
    const road = track.project(x, z);
    const frame = track.sample(road.distance);
    // Project the crown along the daylight direction at the local grade.
    const across = -(PASS_SUN.x * frame.rx + PASS_SUN.z * frame.rz) / PASS_SUN.y;
    const along = -(PASS_SUN.x * frame.tx + PASS_SUN.z * frame.tz) / PASS_SUN.y;
    const top = y - frame.y + 11 * size;
    if (top < 1 || Math.abs(road.lane) > edge + top * Math.abs(across) + size * 4) return;
    for (let b = 0; b < 11; b++) {
      const height = top - b * .78 * size;
      if (height <= 0) break;
      const lane = road.lane + height * across;
      const d = road.distance + height * along;
      const r = (.94 + .18 * b) * size;
      const row = (d + 130) * rows / length, reach = r * rows / length;
      if (Math.abs(lane) > edge + r) continue;
      for (let j = Math.max(0, Math.floor(row - reach)); j < Math.min(rows, row + reach); j++) {
        const v = ((j + .5) - row) / reach;
        for (let i = 0; i < width; i++) {
          const u = (((i + .5) * 2 / width - 1) * edge - lane) / r;
          const distance = u * u + v * v;
          if (distance >= 1) continue;
          const gap = Math.sin(i * .61 + j * 4.71 + b) * Math.sin(i * .96 - j * .79);
          const shade = 1 - .53 * (1 - THREE.MathUtils.smoothstep(distance + .22 * gap, .12, 1)) + .12 * gap;
          const n = j * width + i;
          pixels[n] = Math.min(pixels[n], Math.round(255 * shade));
        }
      }
    }
  }
  return { tree, bind };
}
