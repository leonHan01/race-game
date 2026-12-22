import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

// Deep stone footings take up the last metre of cross-slope. Use one batch
// for timber, metal roofing and warm windows, with no local light sources.
function chalet() {
  const parts: THREE.BufferGeometry[] = [];
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, pitch = 0) {
    parts.push(tintGeometry(new THREE.BoxGeometry(w, h, d).rotateZ(pitch).translate(x, y, z), color));
  }
  box(0, -.6, 0, 9.3, 3, 7.4, '#645f56');
  box(0, 2.6, 0, 9, 3.6, 7, '#985b38');
  box(0, 4, 0, 9.3, .42, 7.35, '#4a3026');
  const gable = new THREE.CylinderGeometry(1, 1, 7, 3).rotateX(-Math.PI / 2)
    .scale(5.2, 1.8, 1).translate(0, 5.2, 0);
  parts.push(tintGeometry(gable, '#b07547'));
  for (const side of [-1, 1]) {
    box(2.64 * side, 5.5, 0, 6.26, .37, 8.6, '#33454d', -.54 * side);
    box(0, 2, 3.55 * side, 1.45, 2.8, .16, '#432a25');
    for (const offset of [-2.76, 2.76]) {
      box(offset, 2.59, 3.56 * side, 2.05, 1.75, .2, '#523827');
      box(offset, 2.6, 3.69 * side, 1.72, 1.42, .08, '#ffbf61');
      box(offset, 2.6, 3.76 * side, .12, 1.48, .09, '#523827');
      box(4.54 * side, 2.58, offset * .64, .14, 1.5, 1.55, '#ffbf61');
    }
  }
  box(-2.7, 6.3, 1, 1.02, 3.5, 1.04, '#784739');
  box(-2.7, 8, 1, 1.3, .35, 1.3, '#49352d');
  return mergeVehicleGeometry(parts, 'solid');
}

export function buildChalets(scene: THREE.Object3D, track: Track, height: (x: number, z: number) => number,
  distance: (x: number, z: number) => number, shade: (x: number, z: number, r: number, strength: number) => void) {
  const sites: THREE.Vector3[] = [];
  const reserved = (x: number, z: number) => sites.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 144);
  const pose = new THREE.Object3D();
  const matrices: THREE.Matrix4[] = [];
  for (const [i, fraction] of [.095, .39, .71, .91].entries()) {
    for (let j = 0; j < 16; j++) {
      const frame = track.sample(track.length * fraction + Math.floor(j / 2) * 13);
      const lane = ((i + j) % 2 ? -1 : 1) * (track.shoulderEdge + 19 + j % 4 * 4);
      const x = frame.x + frame.rx * lane, z = frame.z + frame.rz * lane;
      if (reserved(x, z) || distance(x, z) < track.shoulderEdge + 16) continue;
      const y = height(x, z);
      if (!Number.isFinite(y)) continue;
      const rise = Math.max(...[-6, 6].flatMap(a => [-5, 5].map(b => Math.abs(height(x + a, z + b) - y))));
      if (!(rise < 1.15)) continue;
      sites.push(new THREE.Vector3(x, y, z));
      pose.position.set(x, y, z);
      pose.rotation.y = frame.heading + Math.PI / 2 + .19 * Math.sin(i * 4);
      pose.updateMatrix();
      matrices.push(pose.matrix.clone());
      shade(x, z, 10, .4);
      break;
    }
  }
  if (!sites.length) return;
  const lights = { value: 0 };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.windowLight = lights;
    shader.fragmentShader = 'uniform float windowLight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `if (vColor.r > .95) outgoingLight += vec3(1.75, .62, .135) * windowLight;
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.InstancedMesh(chalet(), material, sites.length);
  mesh.name = 'roadside-chalets';
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  scene.add(mesh);
  return { lights, reserved };
}
