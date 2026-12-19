import * as THREE from 'three';
import type { TrackPoint } from '../simulation/track';

/** One static alpha mask, including the darker tyre contacts. Its coordinates
 * are in the same local space as the hubs, before the vehicle root scale. */
export function contactShadow(halfWidth: number, halfLength: number, track: number,
  base: number, tyreWidth: number, terrain = false, middleAxle = false) {
  const bike = track === 0;
  const width = halfWidth * (bike ? 3.9 : 3.1), length = halfLength * 2.85;
  const size = 96;
  // Three's alphaMap samples green. Keep the black tint on the material and
  // mirror the mask across both axes, including the optional centre axle.
  const stride = size * 2;
  const pixels = new Uint8Array(size * stride);
  for (let y = 0; y < size / 2; y++) {
    const z = Math.abs((y + .5) / size - .5) * length;
    const dz = (middleAxle ? Math.min(z, Math.abs(z - base)) : z - base) / (bike ? .21 : tyreWidth * .45 + .09);
    const row = y * stride;
    for (let i = 0; i < size / 2; i++) {
      const x = Math.abs((i + .5) / size - .5) * width;
      const dx = (x - track) / (tyreWidth * .61 + .03);
      const patch = .91 * Math.exp(-dx * dx - dz * dz);
      // Rounded rectangular penumbra falls away faster under the bumpers.
      const u = x / halfWidth, v = z / halfLength;
      const body = (terrain ? .43 : bike ? .51 : .67) * Math.exp(-1.5 * (u ** 4 + v ** 6));
      const alpha = Math.round(255 * (body + (1 - body) * patch));
      pixels[row + i * 2 + 1] = pixels[row + (size - 1 - i) * 2 + 1] = alpha;
    }
    pixels.copyWithin((size - 1 - y) * stride, row, row + stride);
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RGFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  const plane = new THREE.PlaneGeometry(width, length, terrain ? 8 : 1, terrain ? 10 : 1).rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
    color: 0x000000, alphaMap: map, transparent: true, depthWrite: false,
  }));
  // Off-road shadows are projected onto the terrain by Offroader.articulate.
  shadow.name = terrain ? 'terrain-shadow' : bike ? 'motorcycle-shadow' : 'rally-contact-shadow';
  return shadow;
}

const bindings = new WeakMap<THREE.Object3D, { shadow: THREE.Mesh; rotation: THREE.Matrix4 } | null>();
const frame = new THREE.Matrix4(); const inverse = new THREE.Matrix4();
const position = new THREE.Vector3(); const scale = new THREE.Vector3();
const rotation = new THREE.Quaternion(); const angles = new THREE.Euler(0, 0, 0, 'YXZ');

/** Project the existing cheap contact shadow onto the road while the body flies. */
export function placeGroundShadow(group: THREE.Group, p: TrackPoint, height: number, heading: number, roadPitch: number, roll = 0) {
  let binding = bindings.get(group);
  if (binding === undefined) {
    const shadow = group.getObjectByName('rally-contact-shadow') ?? group.getObjectByName('motorcycle-shadow');
    binding = shadow instanceof THREE.Mesh ? { shadow, rotation: new THREE.Matrix4().makeRotationFromQuaternion(shadow.quaternion) } : null;
    bindings.set(group, binding);
  }
  if (!binding) return;
  const { shadow } = binding;
  const spread = 1 + Math.min(10, height) * 0.035;
  position.set(p.x, p.y - height + 0.1, p.z);
  scale.copy(group.scale).multiplyScalar(spread);
  rotation.setFromEuler(angles.set(roadPitch, heading, roll));
  frame.compose(position, rotation, scale).multiply(binding.rotation);
  inverse.copy(group.matrixWorld).invert();
  shadow.matrixAutoUpdate = false;
  shadow.matrix.copy(inverse.multiply(frame)); shadow.matrixWorldNeedsUpdate = true;
  (shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 1 - height / 16);
}
