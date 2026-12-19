import * as THREE from 'three';
import wear from '../simulation/granite-wear.json';
import { terrainSurface } from '../simulation/free-roam';
import { bankDistance, creekWidth, creekX, MOUNTAIN_STEP, SUMMIT_Z, trailX } from '../simulation/mountain';
import { hollows, TRAIL_STEP, trailWear } from '../simulation/trail-wear';

const terrain = (x: number, z: number) => terrainSurface(x, z, false, true);
const divisions = MOUNTAIN_STEP / TRAIL_STEP;

// Replace only cells touching the trail. Each fine triangle lies within one
// original triangle, so interpolation agrees with tyre queries even at seams.
export function trailBed(ground: THREE.Mesh<THREE.PlaneGeometry>) {
  const base = ground.geometry, original = base.index!;
  const { width: size, widthSegments: cells } = base.parameters;
  const step = MOUNTAIN_STEP, stride = cells + 1;
  let patch: THREE.Mesh | undefined;
  // Keep the shared grid untouched. Allocate a private index only for
  // tiles that actually intersect the road, then reuse it on recycling.
  let index: THREE.BufferAttribute | undefined;
  return (x0: number, z0: number) => {
    if (patch) {
      ground.remove(patch);
      patch.geometry.dispose();
      patch = undefined;
      index!.array.set(original.array);
      index!.needsUpdate = true;
    }
    if (x0 > 66 || x0 + size < -66 || z0 >= 0 || z0 + size <= SUMMIT_Z) return;
    const pos: number[] = [], color: number[] = [], trail: number[] = [], faces: number[] = [];
    const ids = new Map<number, number>();
    const pitch = cells * divisions + 1;
    const { position: p, color: c, normal } = base.attributes;
    const normals: number[] = [], offsets: number[] = [];
    for (let j = 0; j < cells; j++) {
      const z = z0 + j * step;
      if (z < SUMMIT_Z || z >= 0) continue;
      const middle = trailX(z + step / 2);
      for (let i = 0; i < cells; i++) {
        const x = x0 + i * step;
        if (Math.abs(x + step / 2 - middle) > 8.5) continue;
        if (!index) {
          index = original.clone();
          base.setIndex(index);
        }
        const k = (j * cells + i) * 6;
        index.array.fill(0, k, k + 6);
        const a = j * stride + i;
        const vertex = (u: number, v: number) => {
          const key = (j * divisions + v) * pitch + i * divisions + u;
          const known = ids.get(key);
          if (known !== undefined) return known;
          const id = pos.length / 3;
          ids.set(key, id);
          const wx = x + u * TRAIL_STEP, wz = z + v * TRAIL_STEP;
          const far = u + v > divisions;
          const b = far ? a + stride + 1 : a;
          const du = far ? 1 - v / divisions : u / divisions;
          const dv = far ? 1 - u / divisions : v / divisions;
          const mix = (attr: typeof p, channel: number) =>
            attr.getComponent(b, channel) * (1 - du - dv) + attr.getComponent(a + 1, channel) * du
            + attr.getComponent(a + stride, channel) * dv;
          const wearHeight = trailWear(wx, wz);
          offsets.push(wearHeight);
          pos.push(wx - ground.position.x, mix(p, 1) + wearHeight, wz - ground.position.z);
          normals.push(mix(normal, 0), mix(normal, 1), mix(normal, 2));
          color.push(mix(c, 0), mix(c, 1), mix(c, 2));
          trail.push(wx - trailX(wz), bankDistance(wx,wz), trailWear(wx,wz,true), 0);
          return id;
        };
        for (let v = 0; v < divisions; v++) for (let u = 0; u < divisions; u++) {
          const tl = vertex(u,v), tr = vertex(u+1,v), bl = vertex(u,v+1), br = vertex(u+1,v+1);
          faces.push(tl,bl,tr, bl,br,tr);
        }
      }
    }
    if (!index || !faces.length) return;
    index.needsUpdate = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setAttribute('trail', new THREE.Float32BufferAttribute(trail, 4));
    // Carry the parent slope across the fine patch and add only the change
    // from tyre depressions. Independent triangle normals leave a bright seam.
    const axis = new THREE.Vector3();
    const offsetAt = (key: number, x: number, z: number) => {
      const id = ids.get(key);
      return id === undefined ? trailWear(x, z) : offsets[id];
    };
    for (const [key, id] of ids) {
      const x = pos[id * 3] + ground.position.x, z = pos[id * 3 + 2] + ground.position.z;
      const left = key % pitch === 0 ? -1 : key - 1;
      const right = key % pitch === pitch - 1 ? -1 : key + 1;
      const dx = (offsetAt(left, x - TRAIL_STEP, z) - offsetAt(right, x + TRAIL_STEP, z)) / (2 * TRAIL_STEP);
      const dz = (offsetAt(key - pitch, x, z - TRAIL_STEP) - offsetAt(key + pitch, x, z + TRAIL_STEP)) / (2 * TRAIL_STEP);
      axis.fromArray(normals, 3 * id);
      axis.x += axis.y * dx;
      axis.z += axis.y * dz;
      axis.normalize().toArray(normals, 3 * id);
    }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setIndex(faces);
    patch = new THREE.Mesh(g, ground.material);
    patch.name = 'granite-roadbed';
    ground.add(patch);
  };
}

// Only closed depressions can retain standing water. The land clips each
// horizontal sheet at a level below the lowest point on its perimeter.
function standingWater(root: THREE.Object3D) {
  const vertices: number[] = [];
  for (const [s,offset] of hollows) {
    const x = Math.round((trailX(-s)+offset)*2)/2;
    let rim = Infinity, low = Infinity;
    for (let i = -3; i <= 3; i++) for (let j = -4; j <= 4; j++) {
      const h = terrain(x+i/2,-s+j/2);
      if (Math.abs(i) === 3 || Math.abs(j) === 4) rim = Math.min(rim,h);
      else low = Math.min(low,h);
    }
    const y = Math.min(low + .075, rim - .008);
    if (y < low + .015) continue;
    const a = x-1.5, b = x+1.5, z = -s;
    vertices.push(a,y,z-2, a,y,z+2, b,y,z-2, b,y,z-2, a,y,z+2, b,y,z+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const pools = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: '#654631', roughness: .13, metalness: .14, transparent: true, opacity: .78, depthWrite: false,
  }));
  pools.name = 'granite-pools';
  root.add(pools);
}

export function trailGravel(root: THREE.Object3D, size: number) {
  standingWater(root);
  const { p, c, i } = wear.pebble;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p.map(n => n/1000), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c.map(n => n/1000), 3));
  geometry.setIndex(i);
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tint = new THREE.Color(), transform = new THREE.Object3D();
  const normal = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  let seed = 756083;
  const random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
  const groups: THREE.InstancedMesh[] = [];
  for (let start = 0; start > SUMMIT_Z; start -= size) {
    const stones = new THREE.InstancedMesh(geometry,material,960);
    stones.name = 'granite-shingle';
    stones.position.z = start;
    let centerZ = 0, spread = 0;
    for (let k = 0; k < 960; k++) {
      // Alternate road and stream clusters so low detail retains both.
      const stream = k % 24 >= 16;
      if (k % 8 === 0) {
        const z = Math.max(start - size, SUMMIT_Z) + 3;
        centerZ = z + random() * (start - z - 6);
        spread = stream ? creekWidth(centerZ) * random() : random() < .58 ? 2.1 + 2.2*random() : 1.9*random();
        if (random() < .5) spread *= -1;
      }
      const z = centerZ + (random()-.5)*3;
      const x = (stream ? creekX(z) : trailX(z)) + spread + (random()-.5)*1.56;
      const radius = (stream ? .09 : .027) + random() ** 2 * (stream ? .235 : .098);
      const y = terrain(x,z);
      normal.set(y-terrain(x+.18,z),.18,y-terrain(x,z+.18)).normalize();
      transform.position.set(x,y,z-start);
      transform.quaternion.setFromUnitVectors(up,normal);
      transform.rotateY(random()*Math.PI*2);
      transform.scale.set(radius, radius*(.29+.31*random()), radius*(.57+.48*random()));
      transform.updateMatrix();
      stones.setMatrixAt(k,transform.matrix);
      tint.set(random() < .48 ? '#766856' : '#918c82').multiplyScalar(.45 + random()*1.12);
      stones.setColorAt(k,tint);
    }
    stones.computeBoundingSphere();
    groups.push(stones);
    root.add(stones);
  }
  return (row: number, low: boolean) => groups.forEach((stones, i) => {
    stones.visible = Math.abs(row + i + 1) <= 1;
    stones.count = low ? 480 : 960;
  });
}
