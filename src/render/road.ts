import * as THREE from 'three';
import type { Track, TrackFrame } from '../simulation/track';

export const ROAD_SURFACE_OFFSET = .04;

// Retain non-uniform factory proportions when the same model changes stages.
// Apply to each vehicle root, never to a fleet's world-space positions.
const nativeScales = new WeakMap<THREE.Object3D, THREE.Vector3>();
export function fitVehicleToTrack(root: THREE.Object3D, track: Track) {
  const native = nativeScales.get(root);
  if (native) root.scale.copy(native);
  if (track.vehicleScale === 1) {
    nativeScales.delete(root);
    return;
  }
  if (!native) nativeScales.set(root, root.scale.clone());
  root.scale.multiplyScalar(track.vehicleScale);
}

/** Free terrain and city streets are built directly on the height field. */
export function carGroundOffset(track: Track) {
  const { city, freeRoam, freeCourse } = track.definition;
  return city || (freeRoam && !freeCourse) ? 0 : ROAD_SURFACE_OFFSET;
}

export function ribbon(track: Track, left: number, right: number, y: number | ((lane: number) => number),
  material: THREE.Material, step?: number, start?: number, end?: number) {
  return new THREE.Mesh(ribbonGeometry(track, [left, right], y, step, start, end), material);
}

// Share intermediate vertices across the shoulder profile. Keep the same
// diagonal on both verges and reverse only the winding on the left.
export function ribbonGeometry(track: Track, lanes: number[], y: number | ((lane: number) => number),
  step = track.roadStep, start = track.closed ? 0 : -130, end = track.length + (track.closed ? 0 : 100)) {
  const stride = lanes.length, reverse = lanes[0] > lanes[1];
  // Arc-length sums can exceed a whole number of steps by a few ulps.
  const count = Math.ceil((end - start) / step - 1e-9);
  const vertexCount = (count + 1) * stride;
  const vertices = new Float32Array(vertexCount * 3), uvs = new Float32Array(vertexCount * 2);
  const Index = vertexCount > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(count * (stride - 1) * 6);
  let frame: TrackFrame | undefined, vertex = 0, uv = 0, cursor = 0;
  for (let i = 0; i <= count; i++) {
    // Mountain banks use equal spans, including the last section.
    const d = i === count ? end : track.mountainPass ? start + (end - start) * i / count : start + i * step;
    frame = track.sample(d, frame);
    for (const lane of lanes) {
      vertices[vertex++] = frame.x + frame.rx * lane;
      vertices[vertex++] = frame.y + (typeof y === 'number' ? y : y(lane));
      vertices[vertex++] = frame.z + frame.rz * lane;
      // Centreline-relative UVs stay continuous across separate shoulder strips.
      uvs[uv++] = lane / 5; uvs[uv++] = d / 5;
    }
    if (i < count) for (let j = 0; j < stride - 1; j++) {
      const n = i * stride + j, next = n + stride;
      indices[cursor++] = n;
      indices[cursor++] = reverse ? next : n + 1;
      indices[cursor++] = reverse ? n + 1 : next;
      indices[cursor++] = n + 1;
      indices[cursor++] = reverse ? next : next + 1;
      indices[cursor++] = reverse ? next + 1 : next;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1)); geometry.computeVertexNormals();
  if (track.closed && start === 0 && end === track.length) {
    const normal = geometry.attributes.normal;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let j = 0; j < stride; j++) {
      const finish = count * stride + j;
      a.fromBufferAttribute(normal, j).add(b.fromBufferAttribute(normal, finish)).normalize();
      normal.setXYZ(j, a.x, a.y, a.z);
      normal.setXYZ(finish, a.x, a.y, a.z);
    }
  }
  return geometry;
}
