import * as THREE from 'three';

/** Dispose each shared resource once when replacing a stage or vehicle. */
export function disposeObject(root: THREE.Object3D, sharedEnvironment?: THREE.Texture | null) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  if (sharedEnvironment) textures.delete(sharedEnvironment);
  geometries.forEach(geometry => geometry.dispose()); textures.forEach(texture => texture.dispose());
}
