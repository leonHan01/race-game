import * as THREE from 'three';
import { gunmaProfile, type gunmaForest } from './gunma-forest';
import wood from './generated/tree-bark.json';
import broadleaf from './generated/broadleaf.json';
import type { Track } from '../simulation/track';
import type { StageDefinition } from '../content/stages';
import spruce from './generated/spruce.json';
import { terrainNoise } from '../simulation/ground';
import { isMesa, panoramaFor } from './horizon';
import { foliageNormals, understoryMaterial, understoryPatch } from './ecology';

// A single shared trunk mesh. The fluted root collar continues under the
// ground, and the forks disappear into the lower leaf clusters.
export function treeTrunk(height: number, leafy: boolean, bamboo: boolean) {
  // Match the bent bole and scaffold limbs in the Blender forest library.
  // Keep the straight bamboo culms and the low, spreading desert form.
  if (!bamboo && height >= 9) {
    const { p, c, i } = leafy ? wood.broadleaf : wood.spruce;
    const trunk = new THREE.BufferGeometry();
    trunk.setAttribute('position', new THREE.Float32BufferAttribute(p.map(v => v * .001), 3));
    trunk.setAttribute('color', new THREE.Float32BufferAttribute(c.map(v => v * .01), 3));
    trunk.setIndex(i);
    trunk.computeVertexNormals();
    return trunk;
  }
  const points: number[] = [], colors: number[] = [], index: number[] = [];
  const sides = 8;
  const rings = [[-1, .48, .47], [.34, .32, .72], [1.22, .205, .99], [height - 1, .043, .79]];
  for (let j = 0; j < rings.length; j++) {
    const [y, radius, light] = rings[j];
    for (let i = 0; i < sides; i++) {
      const angle = i * 2 * Math.PI / sides;
      const rib = Math.sin(2.57 * i + .37);
      const r = bamboo ? .118 - .004 * y : radius * (1 + rib * (j < 2 ? .38 : .095));
      points.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const tint = light * (1 + .18 * rib);
      colors.push(tint, tint, tint * (.91 + j * .03));
      if (!j) continue;
      const a = (j - 1) * sides + i, b = (j - 1) * sides + (i + 1) % sides;
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  if (leafy && !bamboo) for (let j = 0; j < 3; j++) {
    const angle = 2.4 * j, x = Math.cos(angle), z = Math.sin(angle);
    const start = points.length / 3;
    for (const top of [0, 1]) for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5;
      const width = top ? .034 : .125;
      const r = top * 1.96 + Math.cos(a) * width;
      const lateral = Math.sin(a) * width;
      points.push(x * r - z * lateral, height * (.21 + .069 * j + top * .32) - width * Math.cos(a), z * r + x * lateral);
      colors.push(.87, .84, .8);
      if (top) {
        const b = start + (i+1)%5;
        index.push(start+i, start+i+5, b, b, start+i+5, b+5);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function usesSpruce(stage: StageDefinition) {
  if (stage.scenery?.landscape) return stage.scenery.landscape === 'mountains';
  if (stage.surfaceCode === 'SNOW') return true;
  return ['cedar-descent', 'mist-descent', 'ridge-descent', 'terrace-descent'].includes(stage.id);
}

export function roadsideCanopy(stage: StageDefinition) {
  const bamboo = !stage.scenery?.landscape && stage.id === 'bamboo-descent';
  const dry = isMesa(stage);
  const leafy = !usesSpruce(stage) && stage.id !== 'granite-pass' &&
    (bamboo || dry || stage.scenery?.trees === 'broadleaf' || ['maple-descent', 'sunset-descent', 'jade-serpent', 'amber-ridge', 'maple-ring'].includes(stage.id));
  const model = leafy ? broadleaf : spruce;
  const geometry = new THREE.BufferGeometry();
  geometry.name = leafy ? 'broadleaf' : 'spruce';
  const positions = model.p.map(n => n * .001), colors = model.c.map(n => n * .01);
  const uv = model.uv.slice(), indices = model.i.slice();
  if (leafy && !dry && !bamboo) {
    // Stagger the branch tips around the scaffold, leaving their attachment
    // points in place. Break the circular skirt and shade the inner leaves.
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i+1], z = positions[i+2];
      const tip = THREE.MathUtils.smoothstep(Math.hypot(x, z), .65, 3.75);
      const side = Math.sin(.68 * x - .84 * z + .53 * y);
      positions[i] += tip * (.13 * x * side + .28);
      positions[i+1] += tip * (.52 * side - .67);
      // Ease off the upward sweep of the stem at the end of each spray.
      // Its two outer rows still fan out above and below the attachment.
      const stem = 1 - Math.abs(uv[2 * i / 3 + 1] * 4 - 1);
      positions[i+1] -= tip * stem * .72;
      positions[i+2] -= tip * .11 * z * side;
      const light = .52 + .34 * tip + .08 * side;
      colors[i] *= light;
      colors[i+1] *= light;
      colors[i+2] *= light + .09;
    }
    // Each exported spray is a strip of three root/tip pairs. Turn alternate
    // strips into rounded leaf clusters facing outwards along the limb so
    // the crown also has volume when viewed level with the branches.
    for (let first = 0; first < positions.length / 3; first += 12) {
      const end = (first + 3) * 3;
      const x = positions[end], y = positions[end+1], z = positions[end+2];
      const radius = Math.hypot(x, z);
      const width = 1.34 + radius * .28;
      const lift = .14 + .29 * Math.sin(first);
      const taper = THREE.MathUtils.smoothstep(y, 4, 9);
      for (let row = -1; row <= 1; row++) {
        const along = (row === 0 ? .81 : .52) + (.08 - .26 * taper) * row;
        for (const side of [-1, 1]) {
          const vertex = first + (row+1)*2 + (side+1)/2;
          const lateral = width * side / radius;
          positions[3*vertex] = along * x - lateral * z;
          positions[3*vertex+1] = y + lift + width * (.65 * row + .14 + .16 * side);
          positions[3*vertex+2] = along * z + lateral * x;
          uv[2*vertex] = (first % 24 ? .5 : 0) + (side+1) * .25;
          uv[2*vertex+1] = .67 + .165 * (row+1);
          const light = (.76 + row * .19) * (1 + .13 * Math.cos(first));
          colors[3*vertex] = light * .89;
          colors[3*vertex+1] = light;
          colors[3*vertex+2] = light * .94;
        }
      }
    }
  }
  if (!leafy) {
    // Curl the outer needles down without moving branch roots. Seat the
    // highest spray on the tapered end of the 11.84 m spruce trunk.
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i+1], z = positions[i+2];
      const tip = THREE.MathUtils.smoothstep(Math.hypot(x, z), .15, 2.85);
      const growth = Math.sin(2.4 * y + .72 * x - .51 * z);
      const spread = 1 + tip * (.09 + .13 * growth);
      positions[i] *= spread;
      positions[i+1] -= tip * (.21 - .24 * growth) + .55 * THREE.MathUtils.smoothstep(y, 11.8, 12.1);
      positions[i+2] *= spread;
      const light = .94 + .24 * THREE.MathUtils.smoothstep(y, 1, 11) + .1 * growth;
      colors[i] *= light;
      colors[i+1] *= light;
      colors[i+2] *= 1.06 - .06 * growth;
    }
    // Narrow upright sprays fill the hollow centre seen from the road.
    // Rotate the same needle tiles so their stem points up the trunk.
    for (const [base, length, width] of [[1.72, 4.85, 1.89], [5.14, 4.47, 1.48], [8.43, 3.9, .92]]) {
      for (let j = 0; j < 3; j++) {
        const first = positions.length / 3;
        const angle = base + j * Math.PI / 3;
        for (const v of [0, 1]) for (const u of [0, 1]) {
          const r = (2 * u - 1) * width * (1 - .36 * v);
          positions.push(Math.cos(angle) * r, base + v * length + .14 * r, Math.sin(angle) * r);
          uv.push((j % 2 + v) * .5, u * .5);
          const tint = .57 + base * .041 + v * .24;
          colors.push(.89 * tint, tint, 1.02 * tint);
        }
        indices.push(first, first+1, first+2, first+2, first+1, first+3);
      }
    }
  }
  if (!dry && !bamboo) {
    // The two inner profiles fill gaps between the main limbs at eye level.
    // Start above the fork to leave the actual trunk and roots exposed.
    for (const axis of [0, 1]) {
      const first = positions.length / 3;
      const angle = .39 + axis * 1.57;
      for (const v of [0, 1]) for (const u of [0, 1]) {
        const r = (2 * u - 1) * (leafy ? 3.94 : 3.16);
        const y = leafy ? 2.98 + v * (6.83 + .34 * axis) : 1.36 + v * (10.98 + .22 * axis);
        positions.push(Math.cos(angle)*r, y, Math.sin(angle)*r);
        uv.push((axis + u) * .5, .5 + .5 * ((leafy ? .31 : .115) * (1-v) + v));
        const light = leafy ? .49 + .49 * v : .67 + .45 * v;
        colors.push(.84 * light, light, .97 * light);
      }
      indices.push(first, first+1, first+2, first+2, first+1, first+3);
    }
  }
  const profile = gunmaProfile(stage);
  if (profile && leafy) {
    // Raise the low, outer sprays while keeping the inner forks anchored.
    // Birch loses more lower branches than the spreading maple canopy.
    for (let i = 0; i < positions.length; i += 3) {
      const r = Math.hypot(positions[i], positions[i+2]);
      const outer = THREE.MathUtils.smoothstep(r, .45, 2.9);
      const lower = 1 - THREE.MathUtils.smoothstep(positions[i+1], 2.5, 8.4);
      positions[i+1] += profile.lift * outer * lower;
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  foliageNormals(geometry, leafy ? 4 : 3.3, leafy ? 10 : 12);
  if (profile && leafy) {
    // Blend the rounded normal of each spray into the whole crown. Lower
    // leaves then face into shade instead of reflecting the same sky as the tips.
    const normals = geometry.attributes.normal;
    const radial = new THREE.Vector3(), normal = new THREE.Vector3();
    crownSprays(geometry).forEach(({ center }, group) => {
      for (let i = 12 * group; i < 12 * group + 6; i++) {
        radial.fromBufferAttribute(geometry.attributes.position, i).sub(center).normalize();
        normal.fromBufferAttribute(normals, i).addScaledVector(radial, .72).normalize();
        normals.setXYZ(i, normal.x, normal.y, normal.z);
      }
    });
  }
  if (leafy && dry) geometry.scale(1, .55, 1).translate(0, 1.5, 0);
  if (bamboo) geometry.scale(.34, 1.21, .34).translate(0, 1.32, 0);
  return geometry;
}

// Read the centre pair of each rounded spray after pruning. Exclude the
// two flat filler cards at the end, which repeat the same branches.
export function crownSprays(geometry: THREE.BufferGeometry) {
  const p = geometry.attributes.position;
  const sprays = [];
  for (let i = 0; i + 11 < p.count; i += 12) {
    const left = new THREE.Vector3().fromBufferAttribute(p, i + 2);
    const right = new THREE.Vector3().fromBufferAttribute(p, i + 3);
    const radius = left.distanceTo(right) * .43;
    sprays.push({ center: left.lerp(right, .5), radius });
  }
  return sprays;
}

// Two intersecting profiles, each from a different model in the top
// half of the atlas. A narrow footprint limits alpha overdraw on hills.
export function sapling() {
  const geometry = new THREE.BufferGeometry();
  const p: number[] = [], uv: number[] = [], c: number[] = [], indices: number[] = [];
  for (const axis of [0, 1]) {
    const start = p.length / 3;
    for (const v of [0, 1]) for (const u of [0, 1]) {
      const x = (u - .5) * 6.6;
      p.push(axis ? 0 : x, v * (axis ? 10.42 : 10.2), axis ? x : 0);
      uv.push((axis + u) / 2, (1 + v) / 2);
      c.push(.68 + .55 * v, .78 + .41 * v, .91 + .17 * v);
    }
    indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return foliageNormals(geometry, 3.6, 10);
}

export function buildTreeline(root: THREE.Object3D, track: Track, stage: StageDefinition,
  sample: (x: number, z: number, slope?: THREE.Vector2) => number, distance: (x: number, z: number) => number,
  shade: (x: number, z: number, radius: number, strength: number) => void, random: () => number,
  ledges?: THREE.InstancedMesh, crests: readonly { x: number; z: number }[] = [], woods?: ReturnType<typeof gunmaForest>) {
  const meadow = track.mountainPass && (stage.scenery?.landscape === 'prairie' || stage.scenery?.landscape === 'fields');
  const limit = meadow ? Math.min(5600, Math.ceil(track.length * .54))
    : track.mountainPass ? Math.min(8300, Math.ceil(track.length * 1.47))
    : Math.min(6200, Math.ceil(track.length * stage.theme.density * .72));
  const trees = new THREE.InstancedMesh(sapling(),
    new THREE.MeshLambertMaterial({ name: 'foliage', side: THREE.DoubleSide, vertexColors: true }), limit);
  trees.name = 'mountain-forest';
  const spruce = usesSpruce(stage) || (!stage.scenery?.trees && !/jade|amber|maple|bamboo/.test(stage.id));
  const deciduous = new THREE.Color(stage.theme.trees)
    .lerp(new THREE.Color(panoramaFor(stage) === 'autumn' ? '#a3743b' : '#728048'), .48).multiplyScalar(1.51);
  if (meadow) deciduous.multiply(new THREE.Color(.41, .52, .61));
  if (woods) trees.material.userData.gunmaTree = true;
  trees.material.userData[spruce ? 'conifers' : 'broadleaf'] = true;
  trees.count = 0;
  const shadeTint = new THREE.Color(.91, 1.25, 1.52), sunTint = new THREE.Color(1.61, 1.48, 1.01);
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  // Reserve a small part of the same four-triangle pool for scrub rooted
  // just below the rock lip. Use the actual ledge axes and sample the soil
  // again, so the roots stay on the slope and clear of the exposed face.
  if (ledges) {
    const m = ledges.instanceMatrix.array, slope = new THREE.Vector2();
    const budget = Math.floor(limit * .12);
    for (let i = 0; i < ledges.count && trees.count < budget; i++) {
      const n = i * 16;
      const radius = Math.hypot(m[n], m[n+1], m[n+2]);
      if (radius < 8) continue;
      const downhill = Math.atan2(m[n+4], m[n+6]);
      const dx = Math.sin(downhill), dz = Math.cos(downhill);
      for (let j = 0; j < 4 && trees.count < budget; j++) {
        const phase = i * 1.72 + j * 2.4;
        const along = .54 * j - .81 + .29 * Math.sin(phase);
        const below = 1.19 + .4 * Math.cos(phase);
        const x = m[n+12] + radius * (along * dz + below * dx);
        const z = m[n+14] + radius * (below * dz - along * dx);
        if (woods?.pasture(x, z)) continue;
        const y = sample(x, z, slope);
        if (!Number.isFinite(y) || slope.lengthSq() > (spruce ? 1.46 : 4.6) || distance(x, z) < track.shoulderEdge + 26) continue;
        const size = .65 + .25 * Math.sin(phase * 1.17);
        transform.position.set(x, y - .63 * size, z);
        transform.rotation.y = phase;
        transform.scale.set(size, size * (spruce ? .81 : .54), size * .91);
        transform.updateMatrix();
        trees.setMatrixAt(trees.count, transform.matrix);
        if (woods) woods.tint(deciduous, x, y + 3 * size, z, Math.cos(phase));
        tint.copy(spruce ? shadeTint : deciduous).multiplyScalar(.77 + .28 * Math.cos(phase));
        trees.setColorAt(trees.count++, tint);
      }
    }
  }
  const slope = new THREE.Vector2();
  // Vary the length of the stand and leave side shoots along the contour.
  // Shorter groups in open meadow distribute the same pool across more sites.
  const pass = track.mountainPass;
  for (let i = 0; i < limit / (pass ? 4 : 10) && trees.count < limit; i++) {
    const d = track.length * (pass ? i * .618034 % 1 : random());
    const side = pass ? (i % 2 ? 1 : -1) : (random() < .5 ? -1 : 1);
    const outer = pass && (meadow ? i % 5 < 3 : i % 5 === 0);
    // Interleave crests and open slopes so the half-density prefix still
    // silhouettes ridges along the whole course, including the final bends.
    const crest = crests.length && i % 3 === 0 ? crests[Math.floor((i / 3 * .618034 % 1) * crests.length)] : undefined;
    const centre = crest ?? track.position(d, side * (outer ? 190 + random() * 238
      : pass ? 47 + random() ** 1.6 * 178 : 29 + random() ** 2 * 80));
    if (pass && !Number.isFinite(sample(centre.x, centre.z, slope))) continue;
    const pocket = pass ? terrainNoise(centre.x * .64, centre.z * .83) : 0;
    const angle = pass ? Math.atan2(-slope.x, slope.y) + (random() - .5) * 1.38 : random() * Math.PI;
    const width = crest ? 22 + random() * 34 : pass ? 17 + random() * 51 : 9 + 24 * random();
    const age = (crest ? 1.09 : outer ? .96 : .73) + random() * .76;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const count = pass ? Math.round(4 + (meadow ? 18 : 28) * random() ** 1.4 * (1 + .48 * pocket)) : 22;
    const thicket = pass && !crest && (pocket < -.47 || slope.lengthSq() > 1.6);
    for (let j = 0; j < count && trees.count < limit; j++) {
      const a = j * 2.4 + random() * .62, radius = Math.sqrt((j + random()) / count);
      const u = Math.cos(a) * width * radius;
      const v = pass ? Math.sin(a) * (7 + 16 * radius) * radius + 8 * Math.sin(u * .11 + angle)
        : Math.sin(a) * 35 * radius;
      const x = centre.x + cos*u - sin*v;
      const z = centre.z + sin*u + cos*v;
      if (distance(x, z) < track.shoulderEdge + (pass ? 26 : 12) || woods?.pasture(x, z)) continue;
      const y = sample(x, z, slope);
      if (!Number.isFinite(y)) continue;
      // The pass sampler returns the gradient of the triangle under the root.
      const incline = pass ? slope.length()
        : Math.hypot(sample(x + 3, z) - sample(x - 3, z), sample(x, z + 3) - sample(x, z - 3)) / 6;
      const exposure = terrainNoise(x * 1.24, z * 1.13);
      const edge = pass ? radius ** 3 : 0;
      const scrub = pass && (thicket || incline > 1.19 + .31 * exposure || (!crest && edge > .61 + .22 * pocket));
      if (!Number.isFinite(incline) || incline > (scrub ? 2.15 : 1.24) + .39 * exposure) continue;
      const size = age * (.79 + random() * .76 - .35 * radius) * (1 - .31 * edge);
      const yaw = random() * Math.PI;
      const habit = pass ? Math.sin(3 * a + yaw) : 0;
      const spread = size * (woods?.spread ?? (meadow ? 1.29 : 1)) * (1 + .26 * edge);
      const height = size * (.78 + random() * .51) * (woods?.height ?? 1);
      transform.rotation.set(.043 * habit, yaw, .067 * habit, 'YXZ');
      if (scrub) {
        // Sink the stem under the surface. Only the spreading crown remains.
        transform.position.set(x, y - .77 * size, z);
        transform.scale.set(size * 1.16, size * (.48 + .11 * habit), size * .84);
      } else {
        transform.position.set(x, y - .45 * size, z);
        transform.scale.set(spread * (1 + .21 * habit), height, spread * (1 - .16 * habit));
      }
      transform.updateMatrix();
      trees.setMatrixAt(trees.count, transform.matrix);
      tint.copy(shadeTint).lerp(sunTint, .22 + .29 * exposure + .48 * random()).multiplyScalar(.77 + .57 * random());
      if (woods) woods.tint(deciduous, x, y + (scrub ? 3 : 7) * height, z, habit);
      if (!spruce) tint.multiply(deciduous);
      if (pass) {
        tint.r *= .87 + .22 * habit + .42 * edge;
        tint.g *= .93 + .16 * edge;
        tint.b *= 1.07 - .18 * habit;
      }
      trees.setColorAt(trees.count++, tint);
      shade(x, z, scrub ? 7 : meadow ? 19 : 10, (scrub ? .07 : meadow ? .19 : .09) * size);
    }
  }
  root.add(trees);
  return { mesh: trees, count: trees.count };
}

// Low, spreading scrub follows the ground between groves. Two crossed
// sprays share the existing understory atlas and the verge quality switch.
export function buildSlopeScrub(root: THREE.Object3D, track: Track, stage: StageDefinition,
  sample: (x: number, z: number, slope: THREE.Vector2) => number, distance: (x: number, z: number) => number,
  ledges: THREE.InstancedMesh, forest: ReturnType<typeof buildTreeline>['mesh'], random: () => number) {
  const limit = Math.min(3800, Math.ceil(.48 * track.length));
  const mesh = new THREE.InstancedMesh(understoryPatch(3, true), understoryMaterial(800), limit);
  mesh.name = 'pass-scrub';
  mesh.material.userData.passRange = forest.material.userData.passRange;
  mesh.count = 0;
  const pose = new THREE.Object3D(), slope = new THREE.Vector2();
  const p = { x: 0, y: 0, z: 0 };
  const leaf = new THREE.Color(stage.theme.trees).lerp(new THREE.Color(stage.theme.ground), .12);
  const tint = new THREE.Color();
  for (let i = 0; i < limit && mesh.count < limit; i++) {
    // Mix woodland margins and the feet of outcrops into the open ground
    // throughout the prefix, including when only half the plants are drawn.
    const source = i % 4 === 0 ? ledges : i % 4 === 1 ? forest : undefined;
    track.positionInto(p, (i * .618034 % 1) * track.length, (random() < .5 ? -1 : 1) * (58 + 335 * random()));
    if (source?.count) {
      const m = source.instanceMatrix.array, n = Math.floor(source.count * random()) * 16;
      p.x = m[n + 12]; p.z = m[n + 14];
    }
    if (!Number.isFinite(sample(p.x, p.z, slope))) continue;
    const angle = Math.atan2(-slope.x, slope.y) + random() - .5;
    const c = Math.cos(angle), s = Math.sin(angle);
    const count = 3 + Math.floor(10 * random()), scale = 1.2 + 1.74 * random();
    for (let j = 0; j < count && mesh.count < limit; j++) {
      const u = (j - count * .5 + random()) * (2.2 + random() * 2.8);
      const v = (source ? 9 : 0) + 5 * Math.sin(u * .19) + 7 * (random() - .5);
      const x = p.x + c*u + s*v, z = p.z + s*u - c*v;
      const y = sample(x, z, slope);
      if (!Number.isFinite(y) || slope.lengthSq() > 2.8 || distance(x, z) < track.shoulderEdge + 30) continue;
      const width = scale * (.54 + .69 * random());
      // Both profiles meet at the stem. Only bury the collar on a steep
      // slope; shearing the entire crown flattens its outline from below.
      pose.position.set(x, y - (.11 + .09 * slope.length()) * width, z);
      pose.rotation.y = random() * Math.PI;
      pose.scale.set(width, width * (.72 + .46 * random()), width * .86);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, pose.matrix);
      tint.copy(leaf).multiplyScalar(.61 + .62 * random());
      tint.r *= .85 + .54 * random();
      mesh.setColorAt(mesh.count++, tint);
    }
  }
  root.add(mesh);
  return { mesh, count: mesh.count };
}
