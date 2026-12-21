import * as THREE from 'three';
import type { OffroadSpec, VehicleDefinition } from '../content/vehicles';
import { shadeTread, treadTexture } from './tyre-surface';

const { smoothstep, clamp } = THREE.MathUtils;

/** Split the +Y meridian of the indexed Blender lathe. Triangles on the
 * closing sector must interpolate towards U=1, never back across the tyre. */
function splitSeam(g: THREE.BufferGeometry, turns: Float32Array) {
  // GT3 RS and Supra GT500 share one index buffer across different axles.
  const index = g.index!.clone();
  g.setIndex(index);
  const copies = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) {
    if (Math.max(turns[index.getX(i)], turns[index.getX(i+1)], turns[index.getX(i+2)]) < .75) continue;
    for (let j = i; j < i+3; j++) {
      const src = index.getX(j);
      if (turns[src] !== 0) continue;
      if (!copies.has(src)) copies.set(src, turns.length + copies.size);
      index.setX(j, copies.get(src)!);
    }
  }
  const count = turns.length + copies.size;
  for (const [key, source] of Object.entries(g.attributes)) {
    // Preserve the packed normal and baked RGBA stream, including interleaved normals.
    const ArrayType = source.array.constructor as THREE.TypedArrayConstructor;
    const size = source.itemSize;
    const attr = new THREE.BufferAttribute(new ArrayType(count * size), size, source.normalized);
    if (source instanceof THREE.InterleavedBufferAttribute) {
      const { stride, array } = source.data;
      for (let i = 0; i < source.count; i++) {
        const base = i * stride + source.offset;
        for (let c = 0; c < size; c++) attr.array[i*size+c] = array[base+c];
      }
    } else attr.array.set(source.array);
    for (const [src, dest] of copies) attr.copyAt(dest, attr, src);
    g.setAttribute(key, attr);
  }
}

function wrapCasing(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const turns = new Float32Array(p.count);
  let crown = 0, bead = Infinity, halfWidth = 0;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y,z);
    const angle = Math.atan2(z,y) / (Math.PI*2);
    turns[i] = Math.abs(angle) < 1e-6 ? 0 : angle < 0 ? 1 + angle : angle;
    halfWidth = Math.max(halfWidth, Math.abs(p.getX(i)));
    crown = Math.max(crown, r);
    bead = Math.min(bead, r);
  }
  splitSeam(g, turns);
  const { position, color } = g.attributes;
  const uv = new THREE.Uint16BufferAttribute(position.count * 2, 2, true);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / halfWidth;
    const depth = crown - Math.hypot(position.getY(i), position.getZ(i));
    // Ignore the first 12 mm of depth when unwrapping, so the physical
    // drain channels don't pull the fine cuts sideways at their edges.
    const wall = clamp((depth - .012) / (crown - bead - .012), 0, 1);
    const v = .5 + .24*x + Math.sign(x) * wall * (.5 - .24*Math.abs(x));
    uv.setXY(i, turns[i] ?? 1, v);
    const groove = (1 - smoothstep(Math.abs(x), .69, .8)) * smoothstep(depth, .002, .008);
    const tint = (1 - .47*groove) * (1 - .24*wall);
    color.setXYZ(i, tint * color.getX(i), tint * color.getY(i), tint * color.getZ(i));
  }
  g.setAttribute('uv', uv);
}

function shadeBlocks(g: THREE.BufferGeometry, {radius, width}: OffroadSpec, casingRadius: number) {
  const height = radius - casingRadius;
  const { position, color } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getY(i), position.getZ(i));
    // Follow the shoulder falloff in blender-offroad.py so the outer
    // chevrons keep a light top even on the deep crawler tread.
    const x = Math.abs(position.getX(i)) * 2 / width;
    const top = radius - Math.max(0, x-.69) * height * 2.55;
    const tint = .53 + .47*smoothstep(r, top-height, top);
    color.setXYZ(i, tint * color.getX(i), tint * color.getY(i), tint * color.getZ(i));
  }
}

export function prepareCarTyres(wheels: THREE.Object3D[], vehicle: VehicleDefinition) {
  const slick = (vehicle.edition ?? vehicle.id) === 'kite';
  const pattern = slick || vehicle.suspension ? 'Smooth casing' : vehicle.edition ? 'Semi-slick'
    : vehicle.sports || vehicle.racer ? 'Sport sipes' : 'Touring sipes';
  const done = new Set<THREE.BufferGeometry>();
  let rubber: THREE.MeshStandardMaterial | undefined;
  for (const wheel of wheels) {
    const parts = wheel.children.filter((m): m is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
      m instanceof THREE.Mesh && m.material instanceof THREE.MeshStandardMaterial);
    const tyre = parts.find(m => m.material.name === 'Sidewall');
    if (!tyre) continue;
    if (!rubber) {
      rubber = tyre.material.clone();
      rubber.roughness = slick ? .59 : vehicle.suspension ? .81 : .7;
      rubber.normalMap = treadTexture(pattern);
      rubber.normalMap.repeat.x = 4;
      rubber.onBeforeCompile = shadeTread;
    }
    tyre.material = rubber;
    if (!done.has(tyre.geometry)) {
      wrapCasing(tyre.geometry);
      done.add(tyre.geometry);
    }
    if (!vehicle.suspension) continue;
    const blocks = parts.find(m => m.material.name === 'Mud');
    if (blocks && !done.has(blocks.geometry)) {
      shadeBlocks(blocks.geometry, vehicle.suspension, tyre.geometry.boundingBox!.max.y);
      done.add(blocks.geometry);
    }
  }
}
