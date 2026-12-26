import type { InstancedBufferAttribute, InstancedMesh } from 'three';

// WebGL clears the list after each upload. Reuse one range per stream even
// when a culled batch has been rewritten several times between draws.
const prefixes = new WeakMap<InstancedBufferAttribute, { start: number; count: number }>();

export function markPrefix(attribute: InstancedBufferAttribute, count: number) {
  if (!count) return;
  attribute.clearUpdateRanges();
  if (count < attribute.count) {
    let range = prefixes.get(attribute);
    if (!range) {
      range = { start: 0, count: 0 };
      prefixes.set(attribute, range);
    }
    range.count = count * attribute.itemSize;
    attribute.updateRanges.push(range);
  }
  attribute.needsUpdate = true;
}

/** Effects with their own visibility checks don't need new bounding spheres. */
export function markInstances(mesh: InstancedMesh, colorsChanged = true) {
  markPrefix(mesh.instanceMatrix, mesh.count);
  if (colorsChanged && mesh.instanceColor) markPrefix(mesh.instanceColor, mesh.count);
}

/** The caller has rewritten the populated prefix. Commit it before applying
 * any distance or quality limit so those changes never need another upload. */
export function commitInstances(mesh: InstancedMesh, count: number, colorsChanged = true) {
  mesh.count = count;
  if (!count) {
    mesh.boundingSphere?.makeEmpty();
    return;
  }
  markInstances(mesh, colorsChanged);
  mesh.computeBoundingSphere();
}
