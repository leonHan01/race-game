import * as THREE from 'three';
import { tintGeometry, vehicleSurface } from './vehicle-geometry';
import type { VehicleMaterials } from './vehicle-model';

type Add = (key: keyof VehicleMaterials, part: THREE.BufferGeometry) => void;

// Keep each aperture together across the narrow strips cut by the bumper
// builder. Only the outer perimeter should receive a polished return.
export function lampSeat(geometry: THREE.BufferGeometry) {
  geometry.userData.lampSeat = true;
  return geometry;
}

/** A turned projector cartridge. All dimensions are measured before the
 * bumper bend so the shell, reflector and glass share the same optical axis. */
export function addProjector(add: Add, x: number, y: number, radius: number, seat: number) {
  const steps = 16;
  const lathe = (section: [number, number][]) => {
    const last = section.length-1;
    const part = vehicleSurface(steps,last,(u,v) => {
      const [r,h] = section[Math.round(v*last)];
      const angle = 2*Math.PI*u;
      return [x+radius*r*Math.cos(angle), y+radius*r*Math.sin(angle), seat-radius*h];
    });
    // Use the section tangent at both copies of the UV seam. Averaging
    // triangle normals separately there would split the reflected strip.
    const n = part.attributes.normal;
    for (let i=0; i<=steps; i++) for (let j=0; j<=last; j++) {
      const [r,h] = section[Math.max(0,j-1)], [rr,hh] = section[Math.min(last,j+1)];
      const angle = 2*Math.PI*i/steps, len = Math.hypot(rr-r,hh-h);
      n.setXYZ(i*section.length+j,(h-hh)*Math.cos(angle)/len,(h-hh)*Math.sin(angle)/len,(r-rr)/len);
    }
    return part;
  };
  // A dark barrel behind the rim, then a concave silver reflector with a
  // narrow rolled highlight. Separate the normals at the material breaks.
  add('trim',lathe([[.92,.29],[1,.22],[1,-.32]]));
  add('alloy',tintGeometry(lathe([[.48,.04],[.71,.11],[.86,.29],[.92,.29]]),'#a4b6c4'));
  add('alloy',tintGeometry(lathe([[.425,.23],[.48,.22],[.48,.04]]),'#28323d'));
  const lens = new THREE.SphereGeometry(1,steps,3,0,Math.PI*2,0,Math.PI/2)
    .scale(radius*.425,radius*.15,radius*.425).rotateX(-Math.PI/2)
    .translate(x,y,seat-radius*.23);
  add('light',lens);
}

/** Press a shallow spherical crown into flat GLB inserts. Each row runs
 * across the lens, from one fixed mounting edge to the other. */
export function crownInsert(geometry: THREE.BufferGeometry, part: number[], rails: number) {
  const {position:p,normal:n,lampProfile:q} = geometry.attributes;
  const last = part.length-1;
  const midRow = Math.floor(part.length/rails/2)*rails;
  const across = new THREE.Vector3().fromBufferAttribute(p,part[last])
    .sub(new THREE.Vector3().fromBufferAttribute(p,part[0]));
  const up = new THREE.Vector3().fromBufferAttribute(p,part[midRow+rails-1])
    .sub(new THREE.Vector3().fromBufferAttribute(p,part[midRow]));
  const width = across.length(), height = up.length();
  if (!n || height < .004 || height > .04) return;
  across.normalize().multiplyScalar(Math.sign(across.x));
  up.normalize();
  const axis = new THREE.Vector3().crossVectors(across,up).normalize();
  if (axis.z > 0) axis.negate();
  // Skip already rounded lenses, folded faces and inserts on the flank.
  const normal = new THREE.Vector3();
  if (axis.z > -.25 || !part.every(i => normal.fromBufferAttribute(n,i).dot(axis) > .985)) return;
  const rise = Math.min(.0024, .125*height, .125*width);
  for (const [j,i] of part.entries()) {
    const u = q.getX(i), v = q.getY(i);
    const edge = j%rails === 0 || j%rails === rails-1 || j<rails || j>=part.length-rails;
    if (!edge) {
      const sag = rise*Math.max(0,1-u*u-v*v);
      p.setXYZ(i,p.getX(i)+axis.x*sag,p.getY(i)+axis.y*sag,p.getZ(i)+axis.z*sag);
    }
    normal.copy(axis).addScaledVector(across,4*rise*u/width).addScaledVector(up,4*rise*v/height).normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  // The original GLB bounds only enclose the planar insert.
  geometry.boundingBox = geometry.boundingSphere = null;
}

/** A bare two-rail ribbon has no sample between the mounting edges. Add
 * one ridge to the existing draw, keeping split bevels and tubes intact. */
export function crownRibbons(geometry: THREE.BufferGeometry, strips: number[][]) {
  const {position,normal} = geometry.attributes;
  const index = geometry.index;
  if (!normal || !index || geometry.groups.length || Object.keys(geometry.morphAttributes).length) return;
  const p = new THREE.Vector3(), q = new THREE.Vector3(), axis = new THREE.Vector3();
  const pairs: number[] = [];
  const ends = new Set<number>();
  const row = new Int32Array(position.count).fill(-1);
  for (const strip of strips) {
    // Reject thin side walls and folds. Only the outward, flat-topped
    // face of a guide gets a crown, including around the bumper return.
    let eligible = true;
    for (let j=0; j<strip.length; j+=2) {
      const a = strip[j], b = strip[j+1];
      p.fromBufferAttribute(position,a);
      q.fromBufferAttribute(position,b);
      const width = p.distanceTo(q);
      axis.fromBufferAttribute(normal,a);
      const tip = j === 0 || j === strip.length-2;
      if (width < (tip ? .00001 : .006) || width > .05 || axis.dot(q.fromBufferAttribute(normal,b)) < .98 ||
          axis.z*Math.sign(p.z) + axis.x*Math.sign(p.x) < .42) {
        eligible = false;
        break;
      }
    }
    if (!eligible) continue;
    ends.add(pairs.length/2);
    ends.add((pairs.length+strip.length)/2-1);
    for (const i of strip) {
      row[i] = pairs.length >> 1;
      pairs.push(i);
    }
  }
  if (!pairs.length) return;

  // Each triangle owns one transverse edge. Replace it with the half
  // quad starting at that edge's first vertex, preserving its winding.
  const count = position.count, indices: number[] = [];
  for (let i=0; i<index.count; i+=3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
    if (row[a] < 0) {
      indices.push(a,b,c);
      continue;
    }
    const first = row[a] === row[b] ? a : row[b] === row[c] ? b : c;
    const opposite = first === a ? c : first === b ? a : b;
    const r = row[first], s = row[opposite];
    if (Math.abs(r-s) !== 1) return;
    const other = pairs[2*s + Number(first !== pairs[2*r])];
    indices.push(first,count+r,other,other,count+r,count+s);
  }
  const total = count+pairs.length/2;
  for (const [name,attr] of Object.entries(geometry.attributes)) {
    const data = new (attr.array.constructor as THREE.TypedArrayConstructor)(total*attr.itemSize);
    const out = new THREE.BufferAttribute(data,attr.itemSize,attr.normalized);
    if (attr instanceof THREE.InterleavedBufferAttribute) {
      // The GLB packs a fourth padding short after each XYZ normal.
      for (let i=0; i<count; i++) for (let k=0; k<attr.itemSize; k++) {
        data[i*attr.itemSize+k] = attr.array[i*attr.data.stride+attr.offset+k];
      }
    } else data.set(attr.array);
    for (let j=0; j<pairs.length; j+=2) {
      for (let k=0; k<attr.itemSize; k++) {
        out.setComponent(count+j/2,k,(attr.getComponent(pairs[j],k)+attr.getComponent(pairs[j+1],k))*.5);
      }
    }
    geometry.setAttribute(name,out);
  }
  geometry.setIndex(indices);
  const {position:pos,normal:n} = geometry.attributes;
  for (let j=0; j<pairs.length; j+=2) {
    const a = pairs[j], b = pairs[j+1], mid = count+j/2;
    p.fromBufferAttribute(pos,b).sub(q.fromBufferAttribute(pos,a));
    // Keep each end flush with its existing cap and adjoining trim.
    const width = p.length(), rise = ends.has(j/2) ? 0 : Math.min(.0016,.115*width);
    p.normalize();
    axis.fromBufferAttribute(n,mid).normalize();
    q.fromBufferAttribute(pos,mid).addScaledVector(axis,rise);
    pos.setXYZ(mid,q.x,q.y,q.z);
    n.setXYZ(mid,axis.x,axis.y,axis.z);
    for (const i of [a,b]) {
      q.copy(axis).addScaledVector(p,(i===a ? -4 : 4)*rise/width).normalize();
      n.setXYZ(i,q.x,q.y,q.z);
    }
  }
  geometry.boundingBox = geometry.boundingSphere = null;
}
