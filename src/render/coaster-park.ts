import * as THREE from 'three';
import type { Track } from '../simulation/track';

/** Three static instanced batches; no lights, animation loop or extra textures. */
export function buildCoasterPark(scene: THREE.Object3D, track: Track) {
  const theme = track.definition.coaster;
  if (!theme) return;
  const group = new THREE.Group(); group.name = 'coaster-park';
  const transform = new THREE.Object3D();
  const paint = new THREE.MeshStandardMaterial({ color: theme.rail, roughness: 0.7, metalness: 0.15 });
  const bright = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const rail = new THREE.Color(theme.rail); const accent = new THREE.Color(theme.accent);
  const pairs = Math.min(100, Math.ceil(track.length / 150));
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 6, 5), paint, pairs * 2);
  poles.name = 'coaster-pennant-poles';
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 2.2,-0.1,0, 0,-1.4,0], 3));
  const flags = new THREE.InstancedMesh(triangle, bright, pairs * 2); flags.name = 'coaster-pennants';
  for (let i = 0; i < pairs; i++) for (let side = 0; side < 2; side++) {
    const distance = (i + 0.5) * track.length / pairs;
    const frame = track.sample(distance); const direction = side ? 1 : -1;
    const lane = direction * (track.boundaryEdge + 2.6); const p = track.position(distance, lane);
    const ground = track.surfaceHeight(p.x, p.z, { ...frame, distance, lane });
    transform.position.set(p.x, ground + 3, p.z); transform.rotation.set(0, frame.heading, 0);
    transform.scale.setScalar(1); transform.updateMatrix(); poles.setMatrixAt(i * 2 + side, transform.matrix);
    transform.position.y = ground + 5.8; transform.rotation.y += direction < 0 ? Math.PI : 0;
    transform.updateMatrix(); flags.setMatrixAt(i * 2 + side, transform.matrix);
    flags.setColorAt(i * 2 + side, i % 2 ? rail : accent);
  }
  // Entry hoops stay on the flat launch straight, well before any flight corridor.
  const hoops = new THREE.InstancedMesh(new THREE.TorusGeometry(track.roadWidth / 2 + 3.2, 0.24, 6, 32, Math.PI), bright, 4);
  hoops.name = 'coaster-entry-hoops';
  for (let i = 0; i < hoops.count; i++) {
    const frame = track.sample(85 + i * 40);
    transform.position.set(frame.x, frame.y - 0.2, frame.z); transform.rotation.set(0, frame.heading, 0);
    transform.scale.setScalar(1); transform.updateMatrix(); hoops.setMatrixAt(i, transform.matrix);
    hoops.setColorAt(i, i % 2 ? rail : accent);
  }
  group.add(poles, flags, hoops); scene.add(group);
}
