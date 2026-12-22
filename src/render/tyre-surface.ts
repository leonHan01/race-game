import { wheelMaterial } from './wheel-material';
import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';

type Pattern = 'All terrain' | 'Track tread' | 'Road tread' | 'Touring sipes' | 'Sport sipes'
  | 'Semi-slick' | 'Smooth casing';
const width = 256, height = 192;
const treads = new Map<Pattern, Uint8Array>();

export function treadNormalMap(body: VehicleDefinition['body']) {
  const mud = body === 'raid' || body === 'truck' || body === 'suv';
  const track = body === 'prototype' || body === 'supercar' || body === 'coupe';
  return treadTexture(mud ? 'All terrain' : track ? 'Track tread' : 'Road tread');
}

/** One quarter of a tyre. The profile runs between the two beads, U wraps
 * around the axle. Sample at texel centres to keep the join seamless. */
function bakeTread(pattern: Pattern) {
  const mud = pattern === 'All terrain';
  const smooth = pattern === 'Smooth casing';
  const track = pattern === 'Track tread' || pattern === 'Sport sipes' || pattern === 'Semi-slick';
  const mouldedShoulder = pattern === 'Touring sipes' || pattern === 'Sport sipes';
  const drains = pattern === 'Track tread' || pattern === 'Road tread';
  const pitch = mud ? 9 : track ? 14 : 12;
  const pixels = new Uint8Array(width * height * 4);
  const waves = new Float64Array(width);
  const spacing = new Float64Array(width);
  for (let i = 0; i < width; i++) {
    const u = (i + .5) / width;
    waves[i] = .14 * (1 + Math.cos(2 * Math.PI * u * 48));
    // A repeating pitch variation breaks up the uniform spacing between blocks.
    spacing[i] = pitch * u + .09 * Math.sin(6 * Math.PI * u) + .035 * Math.sin(10 * Math.PI * u);
  }
  const groove = (distance: number, size: number) =>
    1 - THREE.MathUtils.smoothstep(Math.abs(distance), size * .38, size);
  function writeDepth(row: Float32Array, j: number) {
    const v = (j + .5) / height - .5, t = Math.abs(v);
    // Rounded sidewall mould lines give way to longitudinal drain channels.
    const bead = .57*groove(t-.474,.009) + .34*groove(t-.456,.008)
      + .24*groove(t-.336,.007) + .39*groove(t-.314,.01);
    const ribs = drains ? Math.max(groove(t - .056, .014), groove(t - .124, .012)) : 0;
    // The imported road tyres already have grooves and separate shoulder cuts.
    const shoulder = 1 - (mouldedShoulder ? THREE.MathUtils.smoothstep(t, .14, .173)
      : THREE.MathUtils.smoothstep(t, .206, .273));
    const start = mud ? .004 : mouldedShoulder ? (track ? .076 : .023) : track ? .12 : .062;
    const cutMask = THREE.MathUtils.smoothstep(t, start, start + .024) * shoulder;
    const sipeMask = THREE.MathUtils.smoothstep(t, start+.04, start+.07) * shoulder;
    const shoulderMask = groove(t-.285,.028) + .42 * groove(t-.421,.018);
    const sweep = (mud ? 1.7 : track ? 5.1 : 3.3) * t * (1.32 - 1.9*t);
    for (let i = 0; i < width; i++) {
      const mould = bead + waves[i] * shoulderMask;
      if (smooth || !shoulder) {
        row[i] = mould;
        continue;
      }
      const phase = spacing[i] - sweep + (v < 0 ? .5 : 0);
      const lateral = groove(phase - Math.round(phase), mud ? .17 : track ? .074 : .092);
      const centre = mud ? groove(v - .024 * Math.sin(2 * Math.PI * spacing[i]), .021) : 0;
      const slit = phase - .46 - .09 * Math.sin(62*t);
      const sipe = groove(slit - Math.round(slit), .05) * sipeMask;
      row[i] = mould - Math.max(ribs, centre, lateral * cutMask, sipe*.49);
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
  return pixels;
}

export function treadTexture(pattern: Pattern) {
  let pixels = treads.get(pattern);
  if (!pixels) {
    pixels = bakeTread(pattern);
    treads.set(pattern, pixels);
  }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.name = pattern;
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Dry groove occlusion and packed mud use the same depth, including at
// distant mip levels. The mud shader also runs on untextured tyre blocks.
export const tyreColour = `
  #include <color_fragment>
  #ifdef USE_NORMALMAP
    float treadDepth = texture2D(normalMap, vNormalMapUv).a;
    // Both wheel layouts span four tread repeats. Keep the unwrapped U so
    // the scrubbed shoulder and balance dot pass only once per revolution.
    float shoulder = abs(vNormalMapUv.y - .5);
    float scuff = (1. - smoothstep(.03, .23, abs(vNormalMapUv.x - 1.72)))
      * (1. - smoothstep(.06, .17, abs(shoulder - .19)));
    diffuseColor.rgb *= (1.0 - .68 * treadDepth) * (1. + .4 * scuff);
    vec2 mark = (vec2(vNormalMapUv.x, shoulder) - vec2(2.63, .36)) / vec2(.018, .028);
    float edge = length(mark);
    float footprint = max(fwidth(mark.x), fwidth(mark.y));
    float aa = clamp(footprint * .5, .08, 1.);
    float ink = (1. - smoothstep(1. - aa, 1. + aa, edge)) * (1. - smoothstep(1., 2.5, footprint));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.57, .34, .065), ink);
  #endif`;

export function shadeTread(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', tyreColour);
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
  return wheelMaterial({ color: '#d4d9dd', roughness: .285, map });
}
