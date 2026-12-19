import * as THREE from 'three';

const limit = 0.4;
const maxSine = Math.sin(limit), maxCosineDelta = 1 - Math.cos(limit);

/**
 * Sleeves are the first vertices of the fork trim batch. Counter-rotate their
 * shoulders while the gloves turn rigidly with the bars. Rodrigues' formula
 * separates the two constant deltas from the angle, so steering only updates
 * two weights per frame. No CPU vertex uploads or extra draw calls.
 */
export function steeringSleeves(fork: THREE.Group, axis: THREE.Vector3, weights: number[]) {
  const mesh = fork.getObjectByName('motorcycle-trim') as THREE.Mesh;
  const geometry: THREE.BufferGeometry = mesh.geometry;
  // Bound each moving vertex at the four corners of the weight range. Applying
  // the maximum sleeve displacement to the entire fork would inflate its width.
  const bounds = new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute);
  geometry.morphTargetsRelative = true;
  const p = new THREE.Vector3(), tangent = new THREE.Vector3(), radial = new THREE.Vector3();
  for (const key of ['position', 'normal'] as const) {
    const source = geometry.getAttribute(key);
    const sine = new Float32Array(source.count * 3), cosine = new Float32Array(source.count * 3);
    weights.forEach((weight, i) => {
      p.fromBufferAttribute(source, i);
      tangent.crossVectors(p, axis);
      radial.crossVectors(tangent, axis);
      tangent.multiplyScalar(weight * maxSine).toArray(sine, i * 3);
      radial.multiplyScalar(weight * maxCosineDelta).toArray(cosine, i * 3);
      if (key === 'position') {
        bounds.expandByPoint(p.add(tangent));
        bounds.expandByPoint(p.add(radial));
        bounds.expandByPoint(p.addScaledVector(tangent, -2));
        bounds.expandByPoint(p.sub(radial));
      }
    });
    geometry.morphAttributes[key] = [new THREE.BufferAttribute(sine, 3), new THREE.BufferAttribute(cosine, 3)];
  }
  geometry.boundingBox = bounds;
  geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  mesh.updateMorphTargets();
  const influence = mesh.morphTargetInfluences!;
  return (steering: number, drift: number, speed: number) => {
    // Smaller steering lock at speed. The rotation axis runs along the raked fork.
    const angle = THREE.MathUtils.clamp(-steering * 0.25 - drift * 0.5, -limit, limit) / (1 + Math.abs(speed) * 0.035);
    fork.quaternion.setFromAxisAngle(axis, angle);
    influence[0] = Math.sin(angle) / maxSine;
    influence[1] = (1 - Math.cos(angle)) / maxCosineDelta;
  };
}
