import * as THREE from 'three';
import type { Landscape } from '../content/landscapes';
import { terrainNoise } from '../simulation/ground';

const { smoothstep } = THREE.MathUtils;

// Metres of relief outside the road corridor. Use world coordinates for the
// folds so two nearby arms of a hairpin share the same ridge or gully.
export function landform(kind: Landscape | undefined, x: number, z: number, wave: number) {
  const swell = terrainNoise(x * .46 + 51, z * .46 - 37);
  const ridge = terrainNoise(x + 28 * swell, z - 35 * swell);
  const wash = terrainNoise(1.8 * x - 16 * ridge, 1.65 * z + 14 * ridge);
  const channel = 1 - smoothstep(Math.abs(wash - .34 * ridge), .01, .27);
  switch (kind) {
    case 'mountains': {
      const spur = 1 - Math.sqrt(.024 + ridge * ridge);
      const ravine = 1 - smoothstep(Math.abs(swell - ridge * .26), 0, .29);
      // A broken crest above a deeply cut drainage basin. Bend each
      // secondary ridge with the larger fold so they merge downslope.
      const rib = terrainNoise(x * .83 + 52 * swell, z * .94 + 18 * ridge);
      const spurHeight = smoothstep(rib + .37 * swell, -.55, .68);
      // Branch gullies across the face, keeping the long drainage
      // divide intact. The two fields meet at the foot of each spur.
      const fork = 1 - smoothstep(Math.abs(wash - .51 * rib + .13 * swell), .018, .34);
      const cap = smoothstep(ridge + .34 * rib, .03, .62);
      return 8 + 47 * swell + 34 * spur ** 2 + 26 * spurHeight + 14 * cap
        - 18 * ravine - 5 * channel - 10 * fork * (1 - spurHeight * .57);
    }
    case 'wasteland': {
      // Broad, low terraces leave sightlines to the distant buttes. Avoid
      // cutting narrow channels through the tops of the caprock.
      const shelf = swell + .19 * ridge;
      const apron = smoothstep(shelf, -.33, .14);
      const cap = smoothstep(shelf, .19, .51);
      return 4 + 15 * apron + 22 * cap + (6 * ridge - 4 * channel) * (1 - .82 * cap);
    }
    case 'desert': {
      const crest = wave + 1.4 * swell;
      return 14 + 12 * Math.sin(crest) - 3 * Math.sin(2 * crest) + 4 * ridge;
    }
    case 'prairie': return 6 + 19 * swell + 8 * ridge - 3 * channel;
    case 'fields': {
      const level = 3.3 * swell + .67 * ridge;
      const terrace = Math.floor(level);
      return 5 + 4.1 * (terrace + smoothstep(level - terrace, .18, .79)) + wash;
    }
    default: return 3 + 10 * swell + 6 * ridge - 3 * channel;
  }
}

// Round isolated points without moving the surveyed road or its apron.
// A separable 1:2:1 kernel includes diagonal neighbours, so a ridge can
// cross the grid at any angle without acquiring a sawtooth outline.
export function softenTerrain(positions: number[] | Float64Array, mask: Float32Array, columns: number, rows: number, downhill: boolean) {
  const stride = columns + 1;
  const previous = new Float32Array(mask.length);
  // A wide pass across sharp divides before filtering locally keeps
  // broad spurs intact while softening stepped crests at switchbacks.
  for (const r of (downhill ? [2, 2, 1, 1, 1] : [2, 1, 1, 1])) {
    for (let n = 0; n < previous.length; n++) previous[n] = positions[n * 3 + 1];
    for (let i = r; i <= rows-r; i++) for (let j = r; j <= columns-r; j++) {
      const n = i * stride + j;
      if (!mask[n]) continue;
      const north = n - r*stride, south = n + r*stride;
      const sides = previous[n - r] + previous[n + r] + previous[north] + previous[south];
      const corners = previous[north - r] + previous[north + r] + previous[south - r] + previous[south + r];
      const average = (4 * previous[n] + 2 * sides + corners) / 16;
      const weight = r === 2 ? .57 * smoothstep(Math.abs(previous[n] - average), 1.5, 9) : .8;
      positions[n * 3 + 1] = THREE.MathUtils.lerp(previous[n], average, mask[n] * weight);
    }
  }
}

// Follow the contour with the shorter diagonal, not a fixed slash across
// every slope. Derive normals from the grid so the choice can't bias light.
export function terrainGeometry(positions: number[] | Float64Array, colors: number[] | Float64Array, columns: number, rows: number, mask: Float32Array) {
  const stride = columns + 1;
  const heights = (n: number) => positions[n * 3 + 1];
  // WebGL reserves 0xffff for primitive restart.
  const Index = positions.length / 3 > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(columns * rows * 6);
  let cursor = 0;
  const normals = new Float32Array(positions.length);
  const direction = new THREE.Vector3();
  for (let i = 0, n = 0; i <= rows; i++) for (let j = 0; j <= columns; j++, n++) {
    const w = j ? n - 1 : n, e = j < columns ? n + 1 : n;
    const north = i ? n - stride : n, south = i < rows ? n + stride : n;
    const dx = positions[e * 3] - positions[w * 3];
    const dz = positions[north * 3 + 2] - positions[south * 3 + 2];
    direction.set((heights(w) - heights(e)) / dx, 1, (heights(south) - heights(north)) / dz)
      .normalize().toArray(normals, n * 3);
    if (i === rows || j === columns) continue;
    const opposite = south + 1;
    const diagonal = mask[n] && mask[e] && mask[south] && mask[opposite]
      && Math.abs(heights(n) - heights(opposite)) < Math.abs(heights(e) - heights(south));
    indices[cursor++] = n;
    indices[cursor++] = e;
    indices[cursor++] = diagonal ? opposite : south;
    indices[cursor++] = diagonal ? n : e;
    indices[cursor++] = opposite;
    indices[cursor++] = south;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

// Bake rock exposure, shadow in concave folds and light on grass-covered
// crests into the shared vertices. No extra surfaces or per-frame work.
export function shadeLandforms(positions: number[] | Float64Array, colors: number[] | Float64Array, columns: number, rows: number,
  cell: number, stone: THREE.Color, kind: Landscape | undefined) {
  const step = (columns + 1) * 3;
  const tint = new THREE.Color();
  const bare = kind === 'desert' ? .17 : kind === 'fields' || kind === 'prairie' ? .45 : .88;
  for (let i = 1; i < rows; i++) for (let j = 1; j < columns; j++) {
    const k = i * step + 3 * j + 1;
    const w = positions[k - 3], e = positions[k + 3], n = positions[k - step], s = positions[k + step];
    const grade = Math.hypot(e - w, n - s) / (2 * cell);
    const hollow = (.25 * (e + w + n + s) - positions[k]) / cell;
    const alpine = kind === 'mountains';
    // Moist channels keep their green cover. Wind-scoured shoulders and
    // projecting faces expose granite, even within the same contour.
    const patch = alpine ? terrainNoise(positions[k - 1] * 1.35, positions[k + 1] * 1.16) : 0;
    const exposure = alpine ? grade - .47 * hollow + .44 * patch : grade + hollow * .29;
    const rock = bare * smoothstep(exposure, alpine ? .62 : .36, alpine ? 1.28 : 1.04);
    const light = 1.08 - .33 * smoothstep(hollow, -.14, .28);
    tint.fromArray(colors, k - 1);
    if (alpine) {
      const shelter = smoothstep(hollow, -.05, .27);
      tint.offsetHSL(.031 + .037 * shelter - .038 * patch, -.055, -.04 + .058 * patch - .036 * shelter);
    }
    tint.lerp(stone, rock).multiplyScalar(light).toArray(colors, k - 1);
  }
}
