import * as THREE from 'three';
import { emitters } from './vehicle-lamps';

// Locate the rear-facing part of each tail lens in vehicle coordinates. This
// also handles imported bodies with their own pivots and non-uniform scales.
export class DrivingLamps {
  private readonly beams = new Set<THREE.MeshStandardMaterial>();
  private readonly reverse = new THREE.Group();
  private children = -1;

  constructor(private readonly root: THREE.Group) {
    this.reverse.name = 'reverse-lights';
    this.reverse.visible = false;
    root.add(this.reverse);
  }

  private bind() {
    const root = this.root;
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert(), transform = new THREE.Matrix4();
    const p = new THREE.Vector3(), anchors = [new THREE.Vector3(), new THREE.Vector3()];
    const scores = [-Infinity, -Infinity];
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      const mat = node.material;
      if (emitters.has(mat.name) || node.name === 'vehicle-light' || node.name === 'motorcycle-light') this.beams.add(mat);
      if (this.reverse.children.length || (mat.name !== 'Brake' && !node.name.endsWith('-brake'))) return;
      transform.multiplyMatrices(inverse, node.matrixWorld);
      const positions = node.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i).applyMatrix4(transform);
        if (p.z < .25 || Math.abs(p.x) < .035) continue;
        const side = Number(p.x > 0);
        const score = p.z - .28 * Math.abs(Math.abs(p.x) - .52) - .08 * p.y;
        if (score > scores[side]) { scores[side] = score; anchors[side].copy(p); }
      }
    });
    // The open-wheel chassis has no headlamp meshes. Fit slim auxiliary
    // strips along the swept leading edge of the front wing.
    if (!this.beams.size && root.getObjectByName('kite_body')) {
      const strip = new THREE.BoxGeometry(.18, .03, .041);
      const material = new THREE.MeshStandardMaterial({ name: 'Beam', color: '#384046', emissive: '#fff2d8' });
      for (const side of [-1, 1]) {
        const light = new THREE.Mesh(strip, material);
        light.name = 'wing-low-beam';
        light.position.set(side * .76, .164, -2.47);
        light.rotation.y = -side * .2;
        root.add(light);
      }
      this.beams.add(material);
    }
    this.children = root.children.length;
    if (this.reverse.children.length || !anchors.some(p => p.z)) return;
    const lens = new THREE.BoxGeometry(.135, .055, .035);
    const white = new THREE.MeshBasicMaterial({ color: '#f0faff', toneMapped: false });
    for (const anchor of anchors) if (anchor.z) {
      const lamp = new THREE.Mesh(lens, white);
      lamp.position.copy(anchor); lamp.position.z += .022;
      this.reverse.add(lamp);
    }
  }

  update(beam: boolean, reverse: boolean) {
    // GLB vehicles attach the completed body to the root asynchronously.
    if (this.children !== this.root.children.length) this.bind();
    for (const mat of this.beams) mat.emissiveIntensity = beam ? 2.4 : .12;
    this.reverse.visible = reverse;
  }
}
