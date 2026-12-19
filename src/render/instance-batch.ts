import type { InstancedBufferAttribute, InstancedMesh } from 'three';

function markPrefix(attribute: InstancedBufferAttribute, count: number) {
  attribute.clearUpdateRanges();
  if (count < attribute.count) attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

/** The caller has rewritten the populated prefix. Commit it before applying
 * any distance or quality limit so those changes never need another upload. */
export function commitInstances(mesh: InstancedMesh, count: number, colorsChanged = true) {
  mesh.count = count;
  if (!count) {
    mesh.boundingSphere?.makeEmpty();
    return;
  }
  markPrefix(mesh.instanceMatrix, count);
  if (colorsChanged && mesh.instanceColor) markPrefix(mesh.instanceColor, count);
  mesh.computeBoundingSphere();
}
