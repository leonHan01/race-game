import * as THREE from 'three';
import type { Dent } from '../simulation/body-damage';
import { isGlass } from './door-frame';
import { isLampPart } from './breakaway';
import { damageFinish } from './damage-finish';

const PAINT = 0, GLASS = 1, LAMP = 2;
interface Surface {
  mesh: THREE.Mesh;
  source: THREE.BufferGeometry;
  frame: THREE.Matrix4;
  kind: number;
}
interface Patch {
  surface: Surface;
  vertices: number[];
  coords: number[];
  triangles: number[];
}

function kindOf(mesh: THREE.Mesh) {
  const name = Array.isArray(mesh.material) ? '' : mesh.material.name;
  if (isGlass(mesh)) return GLASS;
  if (isLampPart(mesh)) return LAMP;
  if (name.startsWith('Paint_') || /^vehicle-(paint|accent|number)$/.test(mesh.name)) return PAINT;
}

// Iterate the authored triangles, not just nearby vertices. A large pane or
// a flat door can span the entire impact with all three corners outside it.
function faces(surface: Surface, visit: (face: THREE.Triangle, i: number, j: number, k: number) => void) {
  const { source, frame, mesh } = surface;
  // Project in the original frame, but never draw on a face torn off the car.
  const { position } = source.attributes, { index, drawRange } = mesh.geometry;
  const face = new THREE.Triangle();
  const count = Math.min(drawRange.count, index?.count ?? position.count);
  for (let t = 0; t+2 < count; t+=3) {
    const i = index ? index.getX(t) : t, j = index ? index.getX(t+1) : t+1, k = index ? index.getX(t+2) : t+2;
    face.a.fromBufferAttribute(position,i).applyMatrix4(frame);
    face.b.fromBufferAttribute(position,j).applyMatrix4(frame);
    face.c.fromBufferAttribute(position,k).applyMatrix4(frame);
    visit(face,i,j,k);
  }
}

function anchor(parts: Surface[], kind: number, hit: THREE.Vector3, reach: number, side: number) {
  const query = hit.clone(), near = new THREE.Vector3(), center = new THREE.Vector3(), axis = new THREE.Vector3();
  // Bias toward the interior of the pane rather than hiding a star under its seal.
  if (kind === GLASS) query.y += .42;
  if (kind === LAMP) query.x = side * Math.max(.38, Math.abs(hit.x)*.83);
  let best = Infinity;
  for (const part of parts) {
    if (part.kind !== kind) continue;
    faces(part, face => {
      face.closestPointToPoint(query, near);
      if (near.distanceToSquared(hit) > reach*reach) return;
      if (kind === LAMP && (near.x*side < 0 || near.z*hit.z <= 0)) return;
      const distance = near.distanceToSquared(query);
      if (distance >= best || face.getArea() < 1e-10) return;
      best = distance;
      center.copy(near);
      face.getNormal(axis);
    });
  }
  if (best < Infinity) return { center, axis };
}

function project(parts: Surface[], patches: Patch[], dent: Dent, kind: number, side = 0) {
  const { x, y, z, strength, nx, nz, scuff = 0 } = dent;
  const end = Math.abs(nz) > .48;
  const reach = kind === PAINT ? .59 : kind === LAMP ? .26 + .58*strength : .25 + (end ? 1.89 : .77)*strength;
  const mount = anchor(parts, kind, new THREE.Vector3(x,y,z), reach, side);
  if (!mount) return;
  const { center, axis } = mount;
  // Align gouges with sliding and keep the starburst in the actual pane.
  if (kind !== GLASS) axis.set(nx, 0, nz);
  const u = Math.abs(axis.y) > .99999 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(axis.z,0,-axis.x).normalize();
  const v = new THREE.Vector3().crossVectors(axis,u).normalize();
  const angle = Math.sin(37*x + 5*y + 13*z) * (kind === PAINT ? .13 : 1.2);
  u.applyAxisAngle(axis,angle);
  v.applyAxisAngle(axis,angle);
  const span = kind === PAINT ? .31 + .26*strength + .44*scuff
    : kind === LAMP ? .12 + .27*strength : .15 + .45*strength;
  u.divideScalar(span);
  v.divideScalar(kind === PAINT ? .10 + .16*strength + .055*scuff : span);
  axis.divideScalar(kind === GLASS ? .16 : .29);
  const uv = (p: THREE.Vector3) => {
    p.sub(center);
    return p.set(p.dot(u), p.dot(v), p.dot(axis));
  };
  for (const surface of parts) {
    if (surface.kind !== kind) continue;
    const vertices: number[] = [], coords: number[] = [], triangles: number[] = [];
    const emitted = new Map<number,number>();
    function add(i: number, p: THREE.Vector3) {
      let slot = emitted.get(i);
      if (slot === undefined) {
        slot = vertices.length;
        emitted.set(i, slot);
        vertices.push(i);
        coords.push(p.x,p.y,p.z,kind);
      }
      triangles.push(slot);
    }
    faces(surface, (face,i,j,k) => {
      const a = uv(face.a), b = uv(face.b), c = uv(face.c);
      if (Math.min(a.x,b.x,c.x)>1 || Math.max(a.x,b.x,c.x)<-1 ||
          Math.min(a.y,b.y,c.y)>1 || Math.max(a.y,b.y,c.y)<-1 ||
          Math.min(a.z,b.z,c.z)>1 || Math.max(a.z,b.z,c.z)<-1) return;
      add(i,a); add(j,b); add(k,c);
    });
    if (vertices.length) patches.push({ surface, vertices, coords, triangles });
  }
}

function makePatches(parts: Surface[], dent: Dent) {
  const patches: Patch[] = [];
  project(parts, patches, dent, PAINT);
  if (dent.strength >= .38) project(parts, patches, dent, GLASS);
  if (dent.strength >= .28) {
    if (dent.x <= .12) project(parts, patches, dent, LAMP, -1);
    if (dent.x >= -.12) project(parts, patches, dent, LAMP, 1);
  }
  return patches;
}

/** One transparent batch per damaged car. Project a hit once in rest space,
 * then follow its exact triangle indices as subsequent blows bend the panel. */
export class DamageMarks {
  private readonly parts: Surface[] = [];
  private cache = new WeakMap<Dent, Patch[]>();
  private overlay?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  invalidate() { this.cache = new WeakMap(); }

  collect(mesh: THREE.Mesh, source: THREE.BufferGeometry, frame: THREE.Matrix4) {
    const kind = kindOf(mesh);
    if (kind !== undefined) this.parts.push({mesh, source, frame, kind});
  }

  update(body: THREE.Object3D, bodyFrame: THREE.Matrix4, dents: readonly Dent[]) {
    const points: number[] = [], marks: number[] = [], indices: number[] = [];
    // The B-pillar runs at a different angle on glass than on the lower
    // skin. Keep the two sets of original faces separate for hinge cuts.
    const rest = dents.some(d => d.fracture) ? {
      points: [] as number[], lateral: [] as number[], faces: [[],[],[]] as number[][],
    } : undefined;
    const local = bodyFrame.clone().invert(), p = new THREE.Vector3();
    for (const dent of dents) {
      const patches = this.cache.get(dent) ?? makePatches(this.parts, dent);
      this.cache.set(dent, patches);
      for (const {surface, vertices, coords, triangles} of patches) {
        const pos = surface.mesh.geometry.attributes.position;
        const offset = points.length / 3;
        for (const i of vertices) {
          p.fromBufferAttribute(pos,i).applyMatrix4(surface.frame).applyMatrix4(local);
          points.push(p.x,p.y,p.z);
          if (rest) {
            p.fromBufferAttribute(surface.source.attributes.position,i).applyMatrix4(surface.frame).applyMatrix4(local);
            rest.points.push(p.x,p.y,p.z);
            rest.lateral.push(surface.kind === GLASS ? surface.source.attributes.normal.getX(i) : 0);
          }
        }
        for (const value of coords) marks.push(value);
        for (const index of triangles) {
          indices.push(offset + index);
          rest?.faces[surface.kind].push(offset + index);
        }
      }
    }
    if (!points.length) { this.dispose(); return; }
    this.overlay?.geometry.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute('mark', new THREE.Float32BufferAttribute(marks,4));
    geometry.setIndex(indices);
    if (!this.overlay) {
      this.overlay = new THREE.Mesh(geometry,damageFinish());
      this.overlay.name = 'impact-marks';
      this.overlay.renderOrder = 2;
      body.add(this.overlay);
    } else this.overlay.geometry = geometry;
    if (rest) return {
      position: new THREE.Float32BufferAttribute(rest.points,3),
      normal: new THREE.Float32BufferAttribute(rest.lateral,1),
      paint: rest.faces[PAINT], glass: rest.faces[GLASS], lamps: rest.faces[LAMP],
    };
  }

  dispose() {
    this.overlay?.removeFromParent();
    this.overlay?.geometry.dispose();
    this.overlay?.material.dispose();
    this.overlay = undefined;
  }
}
