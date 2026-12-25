import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { railBounds } from '../simulation/track-collision';
import type { BodyStrike } from '../simulation/body-damage';
import { isGlass } from './door-frame';
import { lampEnd } from './lamp-fit';

export interface BodySurface {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>;
  frame: THREE.Matrix4;
}

export type BrokenPart = 'bumper' | 'mirror' | 'lamp-left' | 'lamp-right' | 'door' | 'hood' | 'trunk' | 'wheel';
export type LooseParts = Map<BrokenPart, THREE.BufferGeometry>;

export function isLampPart(mesh: THREE.Mesh) {
  const name = Array.isArray(mesh.material) ? '' : mesh.material.name;
  return !!lampEnd(mesh) || mesh.name === 'lamp-covers' || mesh.name === 'lamp-chambers' ||
    name === 'Garnet lens' || name === 'Amber';
}

// Most cars batch both mirrors with the paint and bright metal. Locate the
// reflective inset outside the front window, then include its cap and stalk.
function mirrorMount(parts: BodySurface[], originals: Map<THREE.Mesh, THREE.BufferGeometry>,
  vehicle: VehicleDefinition, hit: BodyStrike) {
  const side = Math.sign(hit.x);
  if (Math.abs(hit.nx) < .45 || !side || hit.z > .55 || hit.z < -2) return;
  const spec = roadSpec(vehicle), trail = vehicle.suspension;
  const width = spec ? spec.bodyWidth/2 : trail ? trail.halfTrack + .06 : vehicle.scale[0];
  const low = trail ? trail.radius + .64 : spec ? .57*spec.height : .96*vehicle.scale[1];
  const p = new THREE.Vector3(), best = new THREE.Vector3();
  let outer = .91*width;
  for (const {mesh, frame} of parts) {
    const name = mesh.material.name;
    if (!['Bright rim', 'Skidplate', 'Polished chrome'].includes(name) &&
        !['vehicle-alloy','vehicle-trim'].includes(mesh.name)) continue;
    const pos = (originals.get(mesh) ?? mesh.geometry).attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos,i).applyMatrix4(frame);
      if (p.x*side <= outer || p.z < -1.55 || p.z > .08 || p.y < low || p.y > low + .65) continue;
      outer = p.x*side;
      best.copy(p);
    }
  }
  if (!best.x || Math.hypot(best.z-hit.z, best.y-hit.y, best.x-hit.x) > 1.04) return;
  return best;
}

// Bake a compact independent mesh from the actual bent triangles. No wheel,
// livery texture or live brake-light material is retained by a flying part.
export class Piece {
  private readonly vertices: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly point = new THREE.Vector3();
  private readonly tint = new THREE.Color();
  private readonly shade = new THREE.Color();

  append(mesh: BodySurface['mesh'], frame: THREE.Matrix4, faces: Iterable<number>) {
    const {position, color} = mesh.geometry.attributes;
    const material = mesh.material;
    const slots = new Map<number, number>();
    for (const i of faces) {
      let slot = slots.get(i);
      if (slot === undefined) {
        slot = this.vertices.length/3;
        slots.set(i, slot);
        this.point.fromBufferAttribute(position,i).applyMatrix4(frame);
        this.vertices.push(this.point.x,this.point.y,this.point.z);
        this.tint.copy(material.color);
        if (color && material.vertexColors) this.tint.multiply(this.shade.fromBufferAttribute(color,i));
        this.colors.push(this.tint.r,this.tint.g,this.tint.b);
      }
      this.indices.push(slot);
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices,3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors,3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Select faces in undented road coordinates. Compact only the instance's
 * index buffer, keeping rest vertex IDs intact for later dents and decals. */
export function detach(parts: BodySurface[], originals: Map<THREE.Mesh, THREE.BufferGeometry>,
  vehicle: VehicleDefinition, hit: BodyStrike, flying: boolean): LooseParts {
  const mirror = !hit.blast && mirrorMount(parts, originals, vehicle, hit);
  const end = Math.sign(hit.z);
  const {nose, tail} = railBounds(vehicle);
  const road = roadSpec(vehicle);
  const length = end < 0 ? nose : tail;
  const bumperTop = vehicle.suspension ? vehicle.suspension.radius + .36
    : road ? Math.min(.65, road.height*.39) : .71*vehicle.scale[1];
  const frontOrRear = hit.blast || (Math.abs(hit.z) > length - .62 && hit.y < bumperTop + .48);
  const side = Math.sign(hit.x);
  const center = Math.abs(hit.x) < .22;
  const onMirror = (p: THREE.Vector3) => mirror && p.x*side > Math.abs(mirror.x)-.26 &&
    Math.abs(p.z-mirror.z+.06) < .16 && Math.abs(p.y-mirror.y) < .14;
  const pieces = new Map<BrokenPart, Piece>();
  if (frontOrRear || mirror) for (const {mesh, frame} of parts) {
    if (isGlass(mesh) || !mesh.material.color) continue;
    const lamp = isLampPart(mesh) || mesh.parent?.name === 'reverse-lights';
    const source = originals.get(mesh) ?? mesh.geometry;
    const pos = source.attributes.position;
    const current = mesh.geometry;
    const count = Math.min(current.drawRange.count, current.index?.count ?? pos.count);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const removed = new Map<BrokenPart, number[]>();
    let kept = 0;
    const at = (i: number) => current.index ? current.index.getX(i) : i;
    for (let t = 0; t+2 < count; t+=3) {
      const i = at(t), j = at(t+1), k = at(t+2);
      a.fromBufferAttribute(pos,i).applyMatrix4(frame);
      b.fromBufferAttribute(pos,j).applyMatrix4(frame);
      c.fromBufferAttribute(pos,k).applyMatrix4(frame);
      const x = (a.x+b.x+c.x)/3, y = (a.y+b.y+c.y)/3, z = (a.z+b.z+c.z)/3;
      let part: BrokenPart | undefined;
      if (mirror && onMirror(a) && onMirror(b) && onMirror(c)) {
        part = 'mirror';
      } else if (frontOrRear && z*end > length - .84 &&
          (hit.blast || center || Math.min(a.x*side,b.x*side,c.x*side) >= -.035)) {
        if (lamp) {
          if (hit.blast || Math.hypot(x-hit.x,y-hit.y,z-hit.z) < .78) part = x < 0 ? 'lamp-left' : 'lamp-right';
        } else if (z*end > length - .42 && y < bumperTop &&
            Math.min(a.z*end,b.z*end,c.z*end) > length - .72 && Math.max(a.y,b.y,c.y) < bumperTop+.12) {
          part = 'bumper';
        }
      }
      if (part) {
        if (!originals.has(mesh)) {
          originals.set(mesh,source);
          mesh.geometry = source.clone();
        }
        if (!mesh.geometry.index) mesh.geometry.setIndex(new THREE.BufferAttribute(
          Uint32Array.from({length:pos.count}, (_, n) => n), 1));
        if (flying && mesh.visible && mesh.parent?.visible) {
          let faces = removed.get(part);
          if (!faces) removed.set(part, faces = []);
          faces.push(i,j,k);
        }
      } else {
        if (kept < t) {
          const index = mesh.geometry.index!;
          index.setX(kept,i); index.setX(kept+1,j); index.setX(kept+2,k);
        }
        kept += 3;
      }
    }
    if (kept === count) continue;
    mesh.geometry.setDrawRange(0,kept);
    mesh.geometry.index!.needsUpdate = true;
    for (const [part, faces] of removed) {
      let piece = pieces.get(part);
      if (!piece) pieces.set(part, piece = new Piece());
      piece.append(mesh,frame,faces);
    }
  }
  const result: LooseParts = new Map();
  for (const [kind, piece] of pieces) result.set(kind,piece.geometry());
  return result;
}
