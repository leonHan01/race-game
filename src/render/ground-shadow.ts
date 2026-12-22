import * as THREE from 'three';
import type { RoadAxle } from '../content/vehicles';
import type { TrackPoint } from '../simulation/track';

/** One static alpha mask, including the darker tyre contacts. Its coordinates
 * are in the same local space as the hubs, before the vehicle root scale. */
export function contactShadow(halfWidth: number, halfLength: number, track: number,
  base: number, tyreWidth: number, car?: { nose: number; terrain?: boolean; middleAxle?: boolean; middleAxleZ?: number; rearAxle?: RoadAxle }) {
  const { nose, terrain, middleAxle, middleAxleZ = 0, rearAxle } = car ?? {};
  const bike = track === 0;
  const width = halfWidth * (bike ? 3.9 : 3.1), length = halfLength * 2.85;
  const size = 96;
  // Three samples green for alpha. Only mirror rows when both axles and overhangs match.
  const stride = size * 2;
  const pixels = new Uint8Array(size * stride);
  const tail = nose === undefined ? halfLength : 2 * halfLength - nose;
  const symmetric = !rearAxle && !middleAxleZ && (nose === undefined || nose === tail);
  for (let y = 0; y < (symmetric ? size / 2 : size); y++) {
    const z = Math.abs((y + .5) / size - .5) * length;
    const axle = y < size / 2 ? rearAxle : undefined;
    const tyre = axle?.width ?? tyreWidth;
    const dz = (middleAxle ? Math.min(Math.abs((y < size / 2 ? z : -z) - middleAxleZ), Math.abs(z - base)) : z - base) / (bike ? .21 : tyre * .45 + .09);
    // With the plane rotated onto XZ, the first data row is at positive Z.
    const v = z / (y < size / 2 ? tail : nose ?? halfLength);
    const row = y * stride;
    for (let i = 0; i < size / 2; i++) {
      const x = Math.abs((i + .5) / size - .5) * width;
      const dx = (x - (axle?.halfTrack ?? track)) / (tyre * .61 + .03);
      const u = x / halfWidth;
      let patch = .91 * Math.exp(-dx * dx - dz * dz);
      let body = (terrain ? .43 : bike ? .51 : .67) * Math.exp(-1.5 * (u ** 4 + v ** 6));
      if (nose !== undefined) {
        // Tight footprint inside the soft tyre shadow. A low rocker casts
        // a narrower, darker edge than the raised floor of an off-roader.
        const footprint = Math.exp(-3.3 * (dx ** 4 + dz ** 4));
        patch = .62 * patch + .42 * footprint;
        const floor = Math.exp(-1.48 * (u ** 8 + v ** 10));
        body = .69 * body + (terrain ? .126 : .314) * floor;
      }
      const alpha = Math.round(255 * (body + (1 - body) * patch));
      pixels[row + i * 2 + 1] = pixels[row + (size - 1 - i) * 2 + 1] = alpha;
    }
    if (symmetric) pixels.copyWithin((size - 1 - y) * stride, row, row + stride);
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
