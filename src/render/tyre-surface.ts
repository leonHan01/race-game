import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';

/** One quarter of a tyre. The profile runs between the two beads, U wraps
 * around the axle. Sample at texel centres to keep the join seamless. */
export function treadNormalMap(body: VehicleDefinition['body']) {
  const mud = body === 'raid' || body === 'truck' || body === 'suv';
  const track = body === 'prototype' || body === 'supercar' || body === 'coupe';
  const width = 256, height = 192;
  const pixels = new Uint8Array(width * height * 4);
  const waves = new Float64Array(width);
  const offsets = mud ? new Float64Array(width) : null;
  for (let i = 0; i < width; i++) {
    const u = (i + .5) / width;
    waves[i] = .14 * Math.cos(2 * Math.PI * u * 48);
    if (offsets) offsets[i] = .024 * Math.sin(18 * Math.PI * u);
  }
  const groove = (distance: number, size: number) =>
    1 - THREE.MathUtils.smoothstep(Math.abs(distance), size * .38, size);
  function writeDepth(row: Float32Array, j: number) {
    const v = (j + .5) / height - .5, t = Math.abs(v);
    // Rounded sidewall mould lines give way to longitudinal drain channels.
    const bead = .57*groove(t-.474,.009) + .34*groove(t-.456,.008)
      + .24*groove(t-.336,.007) + .39*groove(t-.314,.01);
    const ribs = mud ? 0 : Math.max(groove(t - .056, .014), groove(t - .124, .012));
    const shoulder = 1 - THREE.MathUtils.smoothstep(t, .206, .273);
    const cutMask = THREE.MathUtils.smoothstep(t, mud ? .004 : track ? .126 : .068, mud ? .035 : track ? .14 : .09);
    const sipeStart = THREE.MathUtils.smoothstep(t,.133,.169);
    const sipeEnd = 1 - THREE.MathUtils.smoothstep(t,.24,.287);
    const shoulderMask = groove(t-.285,.028);
    for (let i = 0; i < width; i++) {
      const u = (i + .5) / width;
      const phase = u * (mud ? 9 : track ? 14 : 12) - t * (mud ? 1.7 : 3.3) + (v < 0 ? .5 : 0);
      const lateral = groove(phase - Math.round(phase), mud ? .17 : .092);
      const cut = lateral * cutMask;
      const centre = offsets ? groove(t - offsets[i], .021) : 0;
      const sipe = groove(phase - Math.floor(phase) - .48, .046) * sipeStart * sipeEnd;
      const ribsAtShoulder = waves[i] * shoulderMask;
      row[i] = bead + ribsAtShoulder - Math.max(ribs, centre, cut * shoulder, sipe*.49);
    }
  }
  // Central differences need just three rows. Only the circumference wraps.
  let prev = new Float32Array(width), row = new Float32Array(width), next = new Float32Array(width);
  writeDepth(row, 0);
  for (let j = 0; j < height; j++) {
    if (j + 1 < height) writeDepth(next, j + 1);
    else next.fill(0);
    for (let i = 0; i < width; i++) {
      const k = j * width + i;
      const x = row[i ? i - 1 : width - 1] - row[i === width - 1 ? 0 : i + 1];
      const y = prev[i] - next[i];
      const scale = 127 / Math.hypot(x,y,1);
      pixels[4*k] = Math.round(128 + x*scale);
      pixels[4*k+1] = Math.round(128 + y*scale);
      pixels[4*k+2] = Math.round(128 + scale);
      // Normals use RGB. Retain the authored cut depth for packed mud.
      pixels[4*k+3] = Math.round(255 * THREE.MathUtils.clamp(-row[i], 0, 1));
    }
    const spare = prev; prev = row; row = next; next = spare;
  }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.name = mud ? 'All terrain' : track ? 'Track tread' : 'Road tread';
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** One rotating friction surface shared by all four rims. The untouched
 * corners are neutral for the barrel, forged spokes, hub and fasteners. */
const ROTOR_SIZE = 256;
let rotorPixels: Uint8Array | undefined;
function bakeRotor(size: number) {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) * 2 / size - 1, v = (y + .5) * 2 / size - 1;
    const r = Math.hypot(u, v);
    if (r > 1.012) continue;
    const phase = Math.atan2(v, u) * 5 / Math.PI;
    const grain = Math.sin(897 * r) * .04 + Math.sin(317 * r) * .056 + Math.sin(186 * r) * .032;
    let value = r < .49 ? .15 : r < .52 ? .46 : r < .555 ? .23 : r > .967 ? .37 : .79 + grain;
    // Ten sectors of three angled, countersunk vent holes.
    for (let row = 0; row < 3; row++) {
      const t = phase - .116 * row;
      const distance = Math.hypot((t - Math.round(t)) * .628 * r, r - (.626 + .137 * row));
      if (distance < .029) value = distance < .021 ? .017 : .29;
    }
    const i = (y * size + x) * 4;
    data[i] = Math.round(242 * value);
    data[i+1] = Math.round(248 * value);
    data[i+2] = Math.round(254 * value);
  }
  return data;
}

export function rimMaterial() {
  // CPU pixels are immutable. Each car owns its disposable GPU texture.
  rotorPixels ??= bakeRotor(ROTOR_SIZE);
  const map = new THREE.DataTexture(rotorPixels, ROTOR_SIZE, ROTOR_SIZE);
  map.name = 'Drilled rotor';
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    color: '#d4d9dd', metalness: .79, roughness: .285, vertexColors: true, map,
  });
}
