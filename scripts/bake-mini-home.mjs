// node scripts/bake-mini-home.mjs /path/to/Home.glb
// Static, geometry-only racing edition of the supplied Y-up apartment.
// Keep the authored room transforms, material swatches and floor joints.
// Do not ship the interior editor, personal pictures or their metadata.
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const file = readFileSync(process.argv[2]);
const end = 20 + file.readUInt32LE(12);
const gltf = JSON.parse(file.toString('utf8', 20, end));
const array = id => {
  const a = gltf.accessors[id], view = gltf.bufferViews[a.bufferView];
  const offset = file.byteOffset + end + 8 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  if (a.componentType === 5126 && a.type === 'VEC3') return new Float32Array(file.buffer, offset, a.count * 3);
  if (a.componentType === 5123 && a.type === 'SCALAR') return new Uint16Array(file.buffer, offset, a.count);
  throw Error('Unexpected accessor ' + id);
};
await MeshoptSimplifier.ready;
const batches = new Map();
const openDoors = new Set([38, 39, 73, 79, 87]);
for (const root of gltf.scenes[gltf.scene].nodes) {
  const node = gltf.nodes[root];
  const { gid, role } = node.extras;
  if (openDoors.has(gid) || role === 'ceiling' || role === 'reserved') continue;
  const transform = new THREE.Matrix4().compose(
    new THREE.Vector3().fromArray(node.translation ?? [0, 0, 0]),
    new THREE.Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]).normalize(),
    new THREE.Vector3(1, 1, 1));
  for (const child of node.children) {
    const mesh = gltf.meshes[gltf.nodes[child].mesh];
    for (const primitive of mesh.primitives) {
      const mat = gltf.materials[primitive.material].name;
      const source = array(primitive.attributes.POSITION);
      const normals = array(primitive.attributes.NORMAL);
      const original = Uint32Array.from(array(primitive.indices));
      const floor = role === 'floor';
      // Preserve thin walls and support legs. Simplify curved upholstery most.
      let indices = original;
      if (!floor && original.length > 240) {
        const error = role === 'low' || gid === 165 || gid === 166 ? .004 : .009;
        [indices] = MeshoptSimplifier.simplify(original, source, 3,
          Math.max(72, Math.floor(original.length * .12 / 3) * 3), error, ['ErrorAbsolute', 'Permissive']);
      }
      if (!indices.length) continue;
      const [remap, count] = MeshoptSimplifier.compactMesh(indices);
      const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
      const normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
      const rgb = new THREE.BufferAttribute(new Uint8Array(count * 3), 3, true);
      const color = new THREE.Color('#' + (mat.match(/^[0-9a-f]{6}/i)?.[0] ?? 'd3bfa7'));
      for (let i = 0; i < remap.length; i++) {
        const j = remap[i], k = i * 3;
        if (j >= count) continue;
        positions.setXYZ(j, source[k], source[k + 1], source[k + 2]);
        normal.setXYZ(j, normals[k], normals[k + 1], normals[k + 2]);
        const value = floor ? .9 : .69 + .31 * THREE.MathUtils.smoothstep(source[k + 1], 0, .43);
        rgb.setXYZ(j, color.r * value, color.g * value, color.b * value);
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', positions);
      geom.setAttribute('normal', normal);
      geom.setAttribute('color', rgb);
      geom.setIndex(new THREE.BufferAttribute(indices, 1));
      geom.applyMatrix4(transform);
      geom.computeBoundingBox();
      const box = geom.boundingBox;
      const center = box.getCenter(new THREE.Vector3());
      // Flush door sills with the driving surface. Keep a low-profile frame.
      if (floor && node.name.includes('门槛')) geom.translate(0, -box.max.y, 0);
      const key = floor ? 'floor' : gid === 165 || gid === 166 ? 'bed-' + gid
        : 'room-' + Math.floor(center.x / 2.6) + '-' + Math.floor(center.z / 2.6);
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(geom);
    }
  }
}
const scene = new THREE.Scene();
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide });
let triangles = 0;
for (const [name, parts] of batches) {
  const geometry = mergeGeometries(parts);
  triangles += geometry.index.count / 3;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  scene.add(mesh);
}
// GLTFExporter needs just the Blob to ArrayBuffer part of the browser reader.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};
const result = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync(new URL('../public/scenery/mini-home.glb', import.meta.url), new Uint8Array(result));
console.log({ batches: batches.size, triangles, bytes: result.byteLength });
