import * as THREE from 'three';

const FORWARD = new THREE.Vector3(0, 0, 1);

/** A single batch of short, hot trails in the road plane under the two trucks. */
export class BoardSparks extends THREE.InstancedMesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial> {
  private readonly streak = new THREE.Object3D();
  private readonly velocity = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor() {
    super(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }), 24);
    this.name = 'board-scrape-sparks';
    this.frustumCulled = false;
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  update(time: number, strength: number, yaw: number, forward: number, wheelbase: number, width: number, low: boolean) {
    this.count = Math.ceil((low ? 12 : 24) * Math.sqrt(strength));
    this.material.opacity = Math.min(1, 3 * strength);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < this.count; i++) {
      // Deterministic phases keep a paused frame still and avoid a particle pool.
      const seed = (i * .618034 + .21) % 1;
      const phase = time * (6 + 4 * seed) + i * .381966;
      const age = phase % 1;
      const spread = Math.sin(41 * i + 19 * Math.floor(phase));
      const x = -Math.sign(s) * forward * width * .45;
      const z = (i % 2 ? 1 : -1) * wheelbase * .5;
      const lift = .08 + .17 * seed;
      const length = (.32 + 1.16 * strength) * (.38 + seed * .62);
      const streak = this.streak;
      streak.position.set(c * x + s * z + spread * age * .48,
        .025 + 4 * lift * age * (1 - age), c * z - s * x + forward * length * age);
      this.velocity.set(spread * .48, 4 * lift * (1 - 2 * age), forward * length);
      streak.quaternion.setFromUnitVectors(FORWARD, this.velocity.normalize());
      const radius = (.009 + .012 * seed) * (1 - .76 * age);
      streak.scale.set(radius, radius, (.045 + .11 * strength) * (1 - .72 * age));
      streak.updateMatrix();
      this.setMatrixAt(i, streak.matrix);
      this.color.setRGB(1, .15 + .64 * (1 - age), .025 + .25 * (1 - age) ** 4);
      this.setColorAt(i, this.color.multiplyScalar(1 - age * age));
    }
    this.instanceMatrix.needsUpdate = true;
    this.instanceColor!.needsUpdate = true;
  }
}
