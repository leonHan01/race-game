import * as THREE from 'three';
import library from './generated/ecology.json';

type Stone = keyof typeof library;

export function weathered(name: string): name is Stone {
  return Object.hasOwn(library, name);
}

export function rockGeometry(name: Stone) {
  const { p, c, i } = library[name];
  const geometry = new THREE.BufferGeometry();
  geometry.name = name;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p.map(v => v * .001), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c.map(v => v * .001), 3));
  geometry.setIndex(i);
  if (name === 'erratic') fractureEdges(geometry);
  geometry.computeVertexNormals();
  return geometry;
}

// Refine the exposed rim of the small field stones. Share each split edge
// across its neighbours to keep the silhouette closed under grazing light.
function fractureEdges(geometry: THREE.BufferGeometry) {
  const positions = Array.from(geometry.attributes.position.array);
  const colors = Array.from(geometry.attributes.color.array);
  const index = geometry.index!.array, count = positions.length / 3;
  const faces: number[] = [], edges = new Map<number, number>();
  const midpoint = (a: number, b: number) => {
    const key = Math.min(a,b) * count + Math.max(a,b);
    const known = edges.get(key);
    if (known !== undefined) return known;
    const id = positions.length / 3;
    edges.set(key, id);
    const fracture = Math.sin(key * 12.13) * Math.cos(key * 2.4);
    const length = .5 * (1.026 + .082 * fracture);
    for (let axis = 0; axis < 3; axis++) {
      positions.push((positions[3*a + axis] + positions[3*b + axis]) * length);
      colors.push((colors[3*a + axis] + colors[3*b + axis]) * (.49 + .11 * fracture));
    }
    return id;
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i+1], c = index[i+2];
    const ab = midpoint(a,b), bc = midpoint(b,c), ca = midpoint(c,a);
    faces.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
}

export function understoryMaterial(range: number) {
  const material = new THREE.MeshLambertMaterial({ name: 'foliage', side: THREE.DoubleSide, vertexColors: true });
  material.userData.understory = true;
  material.userData.drawDistance = range;
  return material;
}

// Light the volume occupied by the leaves, independent of the orientation
// of each atlas sheet. Even an edge-on spray catches some skylight.
export function foliageNormals(geometry: THREE.BufferGeometry, radius: number, height: number) {
  const p = geometry.attributes.position;
  const n = new THREE.Vector3();
  const directions = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp(p.getY(i) / height, 0, 1);
    n.set(p.getX(i) / radius, .48 + .81 * t, p.getZ(i) / radius).normalize().toArray(directions, 3 * i);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(directions, 3));
  return geometry;
}

// Tilt the footprint of a yawed patch without leaning its stems downhill.
// Clamp at sharp cuts where a single tuft may straddle two different faces.
export function rootPatch(matrix: THREE.Matrix4, slope: THREE.Vector2) {
  const m = matrix.elements;
  const weight = 1 / Math.max(1, slope.length() / .95);
  m[1] = weight * (m[0] * slope.x + m[2] * slope.y);
  m[9] = weight * (m[8] * slope.x + m[10] * slope.y);
  return matrix;
}

// Each pair of cells holds two silhouettes of one species. Offset the
// roots along the bank and twist the tips to break up the crossed planes.
export function understoryPatch(tile: 0 | 1 | 2 | 3, distant = false) {
  const shrub = tile === 3;
  const xyz: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  const cards = distant ? 2 : shrub ? 7 : 4;
  for (let j = 0; j < cards; j++) {
    const a = distant ? j*Math.PI/2 : j*2.4 + .17*Math.sin(3*j), s = Math.sin(a), c = Math.cos(a);
    const width = (shrub ? 1.21 : .94) * (1 - .15*Math.sin(j*2.7)**2);
    const spread = j && !distant ? (shrub ? .42 : .29) : 0;
    const species = tile === 0 && j === 2 ? 1 : tile;
    const col = 2*(species%2) + (j%2);
    const h = (shrub ? 1.87 : 1.09) * (.83 + .17*Math.cos(j*2.12));
    const k = xyz.length / 3;
    for (const v of [0,1]) for (const u of [0,1]) {
      const x = (u*2 - 1) * width * (.89 + .11*v) + .09*v*Math.cos(j);
      const z = spread * (1 + v*.67) + x*v*.16;
      const y = v*h*(1 + .17*x*Math.sin(j)) - .09;
      xyz.push(c*x - s*z, y, s*x + c*z + (shrub ? 0 : (j-1.5)*.28));
      uv.push((col + (j%3 ? u : 1-u))*.25, (Math.floor(species/2)+v)*.5);
      const light = (.57 + .96*v) * (1 - .026*j);
      colors.push(light*(.86+.045*j),light,light*(1.06-.054*j));
    }
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  return foliageNormals(geometry, shrub ? 1.5 : 1.1, shrub ? 1.8 : 1);
}
