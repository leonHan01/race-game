import * as THREE from 'three';
import type { DriverHelmetId } from '../content/driver-helmet-choice';
import helmets from './generated/driver-helmets.json';

// Blender bakes a common index buffer and material layout for all designs.
// The helmet comes first in the skinned mesh so only its vertices need updating.
export function driverHelmet() {
  const shell = new THREE.BufferGeometry();
  const count = helmets.s.length / 2;
  for (const name of ['position', 'normal', 'color']) {
    shell.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  }
  shell.setAttribute('wheelSurface', new THREE.Uint8BufferAttribute(helmets.s, 2, true));
  shell.setIndex(helmets.i);
  applyDriverHelmet(shell, 'heritage');
  return shell;
}

export function applyDriverHelmet(geometry: THREE.BufferGeometry, id: DriverHelmetId) {
  const { p, n, c } = helmets.variants[id];
  const { position, normal, color } = geometry.attributes;
  const tint = new THREE.Color();
  for (let i = 0; i < c.length; i++) {
    const j = i * 3;
    position.setXYZ(i, p[j] / 1e5, p[j+1] / 1e5, p[j+2] / 1e5);
    normal.setXYZ(i, n[j] / 32767, n[j+1] / 32767, n[j+2] / 32767);
    tint.setHex(c[i]);
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  for (const attribute of [position, normal, color] as THREE.BufferAttribute[]) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, c.length * 3);
    attribute.needsUpdate = true;
  }
}
