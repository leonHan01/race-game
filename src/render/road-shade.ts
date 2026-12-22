import * as THREE from 'three';
import type { RidgeShade } from './gunma-forest';
import type { crownSprays } from './vegetation';
import type { Track } from '../simulation/track';
import type { PassSites } from './mountain-pass';

// Light comes over the uphill shoulder. The same vector drives the sky.
export const PASS_SUN = { x: 220, y: 330, z: 450 };

// The grid runs east and south. Sweep from the sun-facing edge once,
// carrying the height of the highest obstruction down each light ray.
// Store height instead of darkness so a tall crown can emerge into sunlight.
export function ridgeShade(positions: Float64Array, colors: Float64Array, columns: number, rows: number): RidgeShade {
  const stride = columns + 1;
  const x0 = positions[0], z0 = positions[2];
  const dx = positions[3] - x0, dz = z0 - positions[stride * 3 + 2];
  const shift = dz * PASS_SUN.x / (dx * PASS_SUN.z), drop = dz * PASS_SUN.y / PASS_SUN.z;
  const horizon = new Float32Array(stride * (rows + 1));
  const { lerp, smoothstep } = THREE.MathUtils;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const n = i * stride + j, y = positions[3 * n + 1];
    const source = j + shift, k = (i - 1) * stride + Math.floor(source);
    const ray = !i || source >= columns ? y : lerp(horizon[k], horizon[k + 1], source % 1) - drop;
    horizon[n] = Math.max(y, ray);
    const shadow = smoothstep(ray - y, 1, 17);
    colors[n * 3] *= 1 - .43 * shadow;
    colors[n * 3 + 1] *= 1 - .34 * shadow;
    colors[n * 3 + 2] *= 1 - .18 * shadow;
  }
  return (x, y, z) => {
    const u = (x - x0) / dx, v = (z0 - z) / dz;
    if (u < 0 || u >= columns || v < 0 || v >= rows) return 0;
    const n = Math.floor(v) * stride + Math.floor(u);
    const a = lerp(horizon[n], horizon[n + 1], u % 1);
    const b = lerp(horizon[n + stride], horizon[n + stride + 1], u % 1);
    return smoothstep(lerp(a, b, v % 1) - y, 1, 17);
  };
}

// A single 8-bit strip follows the road, including both shoulders and the
// paint. Bake once per stage, avoiding shadow-map passes over the forest.
export function roadShade(track: Track, sites: PassSites, ridge?: RidgeShade) {
  const width = 64, length = track.length + 230;
  const rows = Math.min(4096, Math.ceil(length));
  const pixels = new Uint8Array(width * rows);
  const edge = track.shoulderEdge;
  for (let j = 0; j < rows; j++) {
    const d = (j + .5) * length / rows - 130;
    const depth = 1 - THREE.MathUtils.smoothstep(Math.abs(d - sites.tunnel), 30, 40);
    const lamp = .066 * (1 + Math.cos((d - sites.tunnel) * Math.PI / 3));
    const frame = track.sample(d);
    const shadow = ridge ? ridge(frame.x, frame.y, frame.z) * (1 - depth) : 0;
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
      pixels[j * width + i] = Math.round(255 * rail * (1 - .24 * shadow) * (1 - depth * (.79 - lamp * u)));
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
      if (ridge) material.userData.ridgeShade = true;
      material.onBeforeCompile = shader => {
        // Match the two rows of amber housings in the vault. Add only
        // reflected lamp light, independent of daylight or the sun shadow.
        if (material.userData.gunmaRoad) {
          shader.uniforms.passSpan = { value: new THREE.Vector2(length, sites.tunnel + 130) };
          shader.fragmentShader = 'uniform vec2 passSpan;\n' + shader.fragmentShader.replace(
            '#include <opaque_fragment>', `
            #ifdef USE_AOMAP
              float portalD = vAoMapUv.y * passSpan.x - passSpan.y;
              if (abs(portalD) < 39.) {
                float lamp = .58 + .42*cos(portalD*1.04719755);
                float kerb = abs(vAoMapUv.x - .5)*2.;
                float pool = (1. - smoothstep(35.,39.,abs(portalD))) * (.18 + kerb*kerb*lamp);
                outgoingLight += vec3(.132,.066,.022) * pool * (.26 + diffuseColor.rgb);
              }
            #endif
            #include <opaque_fragment>`);
        }
        shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>',
          `#include <aomap_fragment>
          ${ridge ? `
          // Skylight still fills the shadow. Where near leaf shadows resolve,
          // fade out the coarse direct-light mask without opening the tunnel.
          float canopyShade = smoothstep(.35, .55, ambientOcclusion) * (1. - ambientOcclusion);
          reflectedLight.indirectDiffuse *= 1. + vec3(.22, .46, .8) * canopyShade;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vec2 lightEdge = abs(vDirectionalShadowCoord[0].xy - .5);
            float nearSun = 1. - smoothstep(.34, .49, max(lightEdge.x, lightEdge.y));
            ambientOcclusion += .77 * canopyShade * nearSun;
          #endif` : ''}
          reflectedLight.directDiffuse *= ambientOcclusion;
          reflectedLight.directSpecular *= ambientOcclusion;`);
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
  // Use the planted instance's actual yaw, lean and asymmetric spread.
  // Reproject near the shadow centre to follow switchbacks and road grade.
  const point = new THREE.Vector3();
  function branches(matrix: THREE.Matrix4, sprays: ReturnType<typeof crownSprays>) {
    const m = matrix.elements;
    const spread = (Math.hypot(m[0], m[1], m[2]) + Math.hypot(m[8], m[9], m[10])) * .5;
    if (!spread) return;
    const sunX = PASS_SUN.x / PASS_SUN.y, sunZ = PASS_SUN.z / PASS_SUN.y;
    const root = track.project(m[12], m[14]);
    point.set(0, 7, 0).applyMatrix4(matrix);
    const rise = point.y - root.y;
    const road = track.project(point.x - rise * sunX, point.z - rise * sunZ);
    const along = sunX * road.tx + sunZ * road.tz;
    const across = sunX * road.rx + sunZ * road.rz;
    const grade = track.grade(road.distance);
    for (const { center, radius } of sprays) {
      point.copy(center).applyMatrix4(matrix);
      const dx = point.x - road.x, dz = point.z - road.z;
      const station = dx * road.tx + dz * road.tz;
      const fall = (point.y - road.y - grade * station) / (1 - grade * along);
      if (fall <= 0) continue;
      const lane = dx * road.rx + dz * road.rz - fall * across;
      const r = radius * spread + Math.min(.62, fall * .024);
      if (Math.abs(lane) >= edge + r) continue;
      const row = (road.distance + station - fall * along + 130) * rows / length;
      const col = (lane / edge + 1) * width / 2;
      const rx = r * width / (2 * edge), ry = r * rows / length;
      for (let j = Math.max(0, Math.floor(row - ry)); j < Math.min(rows, row + ry); j++) {
        const v = (j + .5 - row) / ry;
        for (let i = Math.max(0, Math.floor(col - rx)); i < Math.min(width, col + rx); i++) {
          const u = (i + .5 - col) / rx;
          const d2 = u * u + v * v;
          if (d2 >= 1) continue;
          const gap = Math.sin(i * 1.37 + j * .91) * Math.cos(i * .42 - j * 2.17);
          const density = 1 - THREE.MathUtils.smoothstep(d2 + gap * .23, .06, 1);
          const n = j * width + i;
          pixels[n] = Math.min(pixels[n], Math.round(255 * (1 - (.49 - gap * .18) * density)));
        }
      }
    }
  }
  return { tree, branches, bind };
}
