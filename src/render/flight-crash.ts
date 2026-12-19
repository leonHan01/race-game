import * as THREE from 'three';
import type { TrackPoint } from '../simulation/track';

/** One short impact burst and a smoke plume; two batches, no textures or lights. */
export class FlightCrashEffect {
  readonly group = new THREE.Group();
  private age = -1;
  private readonly transform = new THREE.Object3D();
  private readonly sparks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: '#ffad4e', transparent: true, depthWrite: false, toneMapped: false }), 24);
  private readonly smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: '#343b3c', transparent: true, opacity: 0.65, depthWrite: false, roughness: 1, flatShading: true }), 10);
  constructor() {
    this.group.name = 'flight-crash'; this.group.add(this.sparks, this.smoke); this.group.visible = false;
    for (const mesh of [this.sparks, this.smoke]) { mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  }
  get active() { return this.age >= 0 && this.age < 1.8; }
  reset() { this.age = -1; this.group.visible = false; }
  update(position: TrackPoint, floor: number, dt: number) {
    if (this.age < 0) this.age = 0;
    this.age = Math.min(1.8, this.age + Math.max(0, Math.min(dt, 0.1)));
    this.group.visible = true; this.group.position.set(position.x, floor + 0.1, position.z);
    const time = this.age;
    this.sparks.visible = time < 1.2;
    this.sparks.material.opacity = Math.max(0, 1 - time / 1.2);
    for (let i = 0; i < this.sparks.count; i++) {
      const angle = i * 2.39996; const speed = 3 + i % 7;
      this.transform.position.set(Math.cos(angle) * speed * time, Math.max(0.1, (4 + i % 5) * time - 5 * time * time), Math.sin(angle) * speed * time);
      this.transform.rotation.set(i + time * 2, angle, i * 0.3);
      this.transform.scale.setScalar((0.18 + i % 4 * 0.08) * Math.max(0, 1 - time / 1.2));
      this.transform.updateMatrix(); this.sparks.setMatrixAt(i, this.transform.matrix);
    }
    for (let i = 0; i < this.smoke.count; i++) {
      const angle = i * 2.39996; const spread = 0.5 + i % 3 * 0.4;
      this.transform.position.set(Math.cos(angle) * spread + time * 0.6, 0.65 + time * (0.9 + i * 0.24), Math.sin(angle) * spread);
      this.transform.rotation.set(i * 0.2, angle, 0);
      this.transform.scale.setScalar((0.45 + i % 4 * 0.15) * (0.4 + time * 1.2));
      this.transform.updateMatrix(); this.smoke.setMatrixAt(i, this.transform.matrix);
    }
    this.sparks.instanceMatrix.needsUpdate = this.smoke.instanceMatrix.needsUpdate = true;
  }
}
