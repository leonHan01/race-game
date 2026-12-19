import * as THREE from 'three';
import wood from './generated/tree-bark.json';
import broadleaf from './generated/broadleaf.json';
import type { Track } from '../simulation/track';
import type { StageDefinition } from '../content/stages';
import spruce from './generated/spruce.json';
import { terrainNoise } from '../simulation/ground';
import { isMesa } from './horizon';
import { foliageNormals } from './ecology';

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
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(model.p.map(n => n * .001), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(model.c.map(n => n * .01), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(model.uv, 2));
  geometry.setIndex(model.i);
  foliageNormals(geometry, leafy ? 4 : 3.3, leafy ? 10 : 12);
  if (leafy && dry) geometry.scale(1, .55, 1).translate(0, 1.5, 0);
  if (bamboo) geometry.scale(.34, 1.21, .34).translate(0, 1.32, 0);
  return geometry;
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
  sample: (x: number, z: number) => number, distance: (x: number, z: number) => number,
  shade: (x: number, z: number, radius: number, strength: number) => void, random: () => number) {
  const limit = stage.downhill ? Math.min(8300, Math.ceil(track.length * 1.47))
    : Math.min(6200, Math.ceil(track.length * stage.theme.density * .72));
  const trees = new THREE.InstancedMesh(sapling(),
    new THREE.MeshLambertMaterial({ name: 'foliage', side: THREE.DoubleSide, vertexColors: true }), limit);
  trees.name = 'mountain-forest';
  const spruce = usesSpruce(stage) || (!stage.scenery?.trees && !/jade|amber|maple|bamboo/.test(stage.id));
  const deciduous = new THREE.Color(stage.theme.trees)
    .lerp(new THREE.Color(stage.weather.includes('秋晴') ? '#a3743b' : '#728048'), .48).multiplyScalar(1.51);
  trees.material.userData[spruce ? 'conifers' : 'broadleaf'] = true;
  trees.count = 0;
  const shadeTint = new THREE.Color(.91, 1.25, 1.52), sunTint = new THREE.Color(1.61, 1.48, 1.01);
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  for (let i = 0; i < limit / 10 && trees.count < limit; i++) {
    const d = track.length * random();
    const side = random() < .5 ? 1 : -1;
    const centre = track.position(d, side * (stage.downhill ? 47 + random() ** 1.6 * 178 : 29 + random() ** 2 * 80));
    const angle = random() * Math.PI;
    const width = 9 + 24 * random();
    const age = .73 + random() * .76;
    for (let j = 0; j < 22 && trees.count < limit; j++) {
      const a = j * 2.4 + random() * .62, radius = Math.sqrt((j + random()) / 22);
      const u = Math.cos(a) * width * radius, v = Math.sin(a) * 35 * radius;
      const x = centre.x + Math.cos(angle)*u - Math.sin(angle)*v;
      const z = centre.z + Math.sin(angle)*u + Math.cos(angle)*v;
      if (distance(x, z) < track.shoulderEdge + (stage.downhill ? 26 : 12)) continue;
      const y = sample(x, z);
      // Leave exposed stone along steep scarps. Taller trees cluster
      // below the crest, with younger growth at the edge of the stand.
      const incline = Math.hypot(sample(x + 3, z) - sample(x - 3, z), sample(x, z + 3) - sample(x, z - 3)) / 6;
      const pocket = terrainNoise(x * 1.24, z * 1.13);
      if (!Number.isFinite(y + incline) || incline > 1.24 + .39 * pocket) continue;
      const size = age * (.79 + random() * .76 - .35 * radius);
      transform.position.set(x, y - .45 * size, z);
      transform.rotation.y = random() * Math.PI;
      transform.scale.set(size, size * (.78 + random() * .51), size);
      transform.updateMatrix();
      trees.setMatrixAt(trees.count, transform.matrix);
      tint.copy(shadeTint).lerp(sunTint, .22 + .29 * pocket + .48 * random()).multiplyScalar(.77 + .57 * random());
      if (!spruce) tint.multiply(deciduous);
      trees.setColorAt(trees.count++, tint);
      shade(x, z, 10, .09 * size);
    }
  }
  root.add(trees);
  return { mesh: trees, count: trees.count };
}
