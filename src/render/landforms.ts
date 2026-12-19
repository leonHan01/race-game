import * as THREE from 'three';
import type { Landscape } from '../content/landscapes';
import type { Track } from '../simulation/track';
import type { terrainSampler } from './roadside';
import { PASS_SUN } from './road-shade';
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
  cell: number, stone: THREE.Color, kind: Landscape | undefined, passMask?: Float32Array) {
  const crests: { x: number; z: number }[] = [];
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
    tint.lerp(stone, rock).multiplyScalar(light);
    const weight = passMask?.[(k - 1) / 3];
    if (weight) {
      // Broad seams and sheltered drainage lines survive texture minification
      // and remain visible when the fine ground shader is disabled.
      const x = positions[k - 1], z = positions[k + 1];
      // Reuse the grade and curvature already computed for the relief.
      // Keep gentle ridge shoulders, not the near-vertical cliff faces.
      if (weight > .8 && hollow < -.145 && grade < .74) crests.push({ x, z });
      const fold = terrainNoise(x * .68, z * .71);
      const rib = terrainNoise(x * 1.6 + 35 * fold, z * 1.4 - 27 * fold);
      const ledge = smoothstep(grade + .47 * rib - .27 * hollow, .54, 1.25);
      const draw = smoothstep(hollow - .09 * rib, -.08, .2);
      tint.lerp(stone, weight * .56 * ledge);
      if (kind !== 'desert' && kind !== 'wasteland') {
        const shelter = weight * draw * (1 - ledge);
        tint.r *= 1 - .46 * shelter;
        tint.g *= 1 - .24 * shelter;
        tint.b *= 1 + .13 * shelter;
      }
      tint.multiplyScalar(1 + weight * (.22 * fold + .15 * rib - .2 * draw));
    }
    tint.toArray(colors, k - 1);
  }
  return crests;
}

/** A buried rim, an off-centre shoulder and a worn summit. Spend all
 * twenty triangles on the visible surface; the open base is below grade. */
function ridgeShelf() {
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  for (let i = 0; i < 14; i++) {
    const top = i >= 8;
    const a = top ? (i - 8) * Math.PI / 3 + .18 : i * Math.PI / 4;
    const chip = Math.sin(4.27 * i + .4);
    const radius = top ? .68 + .095 * chip : 1.01 + .12 * chip;
    const x = radius * Math.cos(a), z = radius * Math.sin(a);
    points.push(x + (top ? .09 : 0), top ? .35 + .16 * x + .11 * chip : -.46 + .09 * chip, z * .91);
    const tint = top ? .91 + .12 * chip : .39 + .08 * chip;
    colors.push(tint, tint * (top ? 1 : 1.12), tint * .89);
  }
  points.push(.17, .64, -.09);
  colors.push(1.24, 1.21, 1.15);
  // Walk the unequal rings in angular order, avoiding long diagonal faces.
  for (let i = 0, j = 0; i < 8 || j < 6;) {
    const low = i % 8, high = 8 + j % 6;
    if ((i + 1) / 8 < (j + 1) / 6) {
      i++;
      indices.push(low, high, i % 8);
    } else {
      j++;
      indices.push(low, high, 8 + j % 6);
    }
  }
  for (let i = 0; i < 6; i++) indices.push(8 + i, 14, 8 + (i + 1) % 6);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  // Soften the ring edges while keeping the planes of the fracture visible.
  geometry.computeVertexNormals();
  const shelf = geometry.toNonIndexed();
  shelf.computeVertexNormals();
  const face = new THREE.Vector3(), corner = new THREE.Vector3();
  const normals = shelf.attributes.normal;
  for (let i = 0; i < indices.length; i++) {
    face.fromBufferAttribute(normals, i).lerp(corner.fromBufferAttribute(geometry.attributes.normal, indices[i]), .82).normalize();
    normals.setXYZ(i, face.x, face.y, face.z);
  }
  return shelf;
}

export function buildRidgeStone(root: THREE.Object3D, track: Track, stone: THREE.Color, passRange: number,
  sample: ReturnType<typeof terrainSampler>, distance: (x: number, z: number) => number,
  shade: (x: number, z: number, radius: number, strength: number) => void, random: () => number) {
  const geometry = ridgeShelf();
  const material = new THREE.MeshLambertMaterial({ name: 'bedrock', vertexColors: true });
  material.userData.passRange = passRange;
  const limit = Math.min(960, Math.ceil(track.length / 10));
  const mesh = new THREE.InstancedMesh(geometry, material, limit);
  mesh.name = 'pass-ridge-stone';
  mesh.count = 0;
  const transform = new THREE.Object3D(), slope = new THREE.Vector2(), tint = new THREE.Color();
  const turf = new THREE.Color();
  // Offset along the contour, offset downhill, relative width.
  const ledge = [[0, 0, .99], [1.02, .12, .67], [-.83, .34, .48], [.4, .81, .28],
    [-.41, 1.16, .18], [.54, 1.59, .11]];
  for (let i = 0; i < limit && mesh.count < limit; i++) {
    const d = (i * .618034 % 1) * track.length;
    const centre = track.position(d, (i % 2 ? -1 : 1) * (98 + random() * 326));
    const y = sample(centre.x, centre.z, undefined, undefined, slope);
    if (!Number.isFinite(y) || slope.lengthSq() < .22) continue;
    // The main ledge runs along a contour. Smaller fragments migrate
    // downslope, rather than lining up at equal intervals on the crest.
    slope.normalize();
    const dx = slope.x, dz = slope.y, size = 7 + 10 * random();
    for (let j = 0; j < ledge.length && mesh.count < limit; j++) {
      const phase = 1.79 * i + 4.23 * j;
      const offset = size * (ledge[j][0] + .32 * Math.sin(phase));
      const fall = size * (ledge[j][1] + .24 * Math.cos(phase));
      const x = centre.x + dz * offset - dx * fall, z = centre.z - dx * offset - dz * fall;
      if (distance(x, z) < 76) continue;
      const base = sample(x, z, turf, undefined, slope);
      if (!Number.isFinite(base)) continue;
      // Re-sample each stone's own triangle so even the small toes bite
      // into the hillside across a change in grade.
      const chip = j >= 4;
      const r = size * ledge[j][2] * (chip ? 1 + .38 * Math.sin(phase) : .8 + .42 * random());
      const yaw = Math.atan2(slope.x, slope.y);
      const pitch = -Math.atan(slope.length());
      transform.position.set(x, base - .054 * r, z);
      if (chip) transform.rotation.set(pitch, yaw, 0, 'YXZ');
      else transform.rotation.set(pitch, yaw + .16 * (random() - .5), .17 * (random() - .5), 'YXZ');
      // Break the repetition of lit facets along the same contour without
      // tipping the entire shelf away from the ground normal.
      transform.rotateY(phase);
      transform.scale.set(r, (chip ? .54 : .43 + .33 * random()) * r, r * (.64 + .21 * Math.sin(phase)));
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count, transform.matrix);
      const light = chip ? .91 + .3 * Math.sin(phase) : .77 + .39 * random();
      mesh.setColorAt(mesh.count++, tint.copy(stone).lerp(turf, .19 + j * .056).multiplyScalar(light));
      shade(x, z, r * 1.8, .16);
    }
  }
  root.add(mesh);
  return { mesh, count: mesh.count };
}

/** One stage-local RG8 mask for canopy shade and loose stone. Keep the
 * ground mesh coarse; a vertex can be farther apart than an entire grove. */
export function slopeCover(minX: number, maxZ: number, width: number, depth: number,
  forest: THREE.InstancedMesh | undefined, rocks: THREE.InstancedMesh, scrub?: THREE.InstancedMesh) {
  const cols = Math.min(512, Math.ceil(width / 2)), rows = Math.min(1024, Math.ceil(depth / 2));
  const pixels = new Uint8Array(cols * rows * 2);
  const sx = cols / width, sz = rows / depth;
  function stamp(x: number, z: number, radius: number, channel: number, strength: number) {
    const cx = (x - minX) * sx - .5, cz = (maxZ - z) * sz - .5;
    const rx = Math.max(1.25, radius * sx), rz = Math.max(1.25, radius * sz);
    for (let j = Math.max(0, Math.ceil(cz - rz)); j <= Math.min(rows - 1, cz + rz); j++) {
      const dz = ((j - cz) / rz) ** 2;
      for (let i = Math.max(0, Math.ceil(cx - rx)); i <= Math.min(cols - 1, cx + rx); i++) {
        const weight = 1 - dz - ((i - cx) / rx) ** 2;
        if (weight <= 0) continue;
        const k = (j * cols + i) * 2 + channel;
        pixels[k] += (255 - pixels[k]) * weight * weight * strength;
      }
    }
  }
  function paint(layer: THREE.InstancedMesh, stone: boolean) {
    const m = layer.instanceMatrix.array;
    const retained = Math.ceil(layer.count / 2);
    for (let i = 0; i < layer.count; i++) {
      const n = i * 16, x = m[n + 12], z = m[n + 14];
      const size = Math.hypot(m[n], m[n+1], m[n+2]);
      // Only bake strong contact under the prefix retained on low quality.
      const strength = i < retained ? 1 : .48;
      if (layer === scrub) stamp(x, z, size * 2.15, 0, .78 * strength);
      else if (stone) {
        stamp(x, z, size * 2.54, 1, strength);
        // Continue the deposit down the fall line under the larger rocks.
        if (size > 5) stamp(x + 3 * m[n+4], z + 3 * m[n+6], size * 2.38, 1, .65 * strength);
      } else {
        stamp(x, z, size * 5.1, 0, .86 * strength);
        const h = m[n+5] * 4;
        stamp(x - h * PASS_SUN.x / PASS_SUN.y, z - h * PASS_SUN.z / PASS_SUN.y, size * 6, 0, .67 * strength);
      }
    }
  }
  if (forest) paint(forest, false);
  paint(rocks, true);
  if (scrub) paint(scrub, false);
  const map = new THREE.DataTexture(pixels, cols, rows, THREE.RGFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return { map, bounds: new THREE.Vector4(minX, maxZ, 1 / width, -1 / depth) };
}
