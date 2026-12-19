import * as THREE from 'three';
import { getAirframe } from '../content/airframes';
import { SQUAD, type AirCombat } from '../simulation/air-combat';
import type { TrackPoint } from '../simulation/track';
import { buildFighterJet } from './fighter-jet';

/** Shared geometry for the three drones. All plasma, trails and sparks use one draw call. */
export class AirCombatView {
  readonly group = new THREE.Group();
  private readonly jets: THREE.Group[];
  private readonly particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), 96);
  private readonly transform = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly direction = new THREE.Vector3();
  private readonly axis = new THREE.Vector3(0, 0, 1);

  constructor() {
    this.group.name = 'air-combat';
    const model = buildFighterJet(getAirframe('manta'), '#e85c38', '#fff4bc');
    model.setSpeed(245);
    this.jets = Array.from({ length: SQUAD }, (_, i) => {
      const jet = i ? model.group.clone() : model.group;
      jet.scale.setScalar(1.55);
      this.group.add(jet);
      return jet;
    });
    this.particles.name = 'combat-trails';
    this.particles.frustumCulled = false;
    this.particles.visible = false;
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.particles.count * 3), 3)
      .setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.particles);
  }

  private glow(x: number, y: number, z: number, r: number, color: number, length = r) {
    if (this.particles.count >= this.particles.instanceMatrix.count) return;
    const obj = this.transform;
    obj.position.set(x, y, z); obj.scale.set(r, r, length); obj.updateMatrix();
    const i = this.particles.count++;
    this.particles.setMatrixAt(i, obj.matrix);
    this.particles.setColorAt(i, this.tint.setHex(color));
  }

  update(fight: AirCombat, player: TrackPoint, origin: TrackPoint, reduced: boolean) {
    this.group.position.set(origin.x - player.x, origin.y - player.y, origin.z - player.z);
    this.particles.count = 0;
    this.transform.quaternion.identity();
    fight.drones.forEach((d, i) => {
      const jet = this.jets[i];
      jet.visible = d.hp > 0;
      jet.position.set(d.x, d.y, d.z);
      jet.rotation.set(0, fight.heading, d.bank, 'YXZ');
      if (d.flash > 0 && !reduced) this.glow(d.x, d.y, d.z, 3.6, 0xffefb1);
      if (d.burst > 0) {
        const t = 1 - d.burst / 0.6;
        for (let j = 0; j < (reduced ? 5 : 14); j++) {
          const angle = j * 2.4, r = 2 + t * (7 + j % 4);
          this.glow(d.x + r * Math.cos(angle), d.y + r * Math.sin(angle), d.z + r * Math.sin(j),
            (1 - t) * 2.6, j % 3 ? 0xff752e : 0xffecaa);
        }
      }
    });
    if (fight.warning) {
      const d = fight.drones[fight.warning.drone];
      for (let j = 0; j < 8; j++) {
        const t = Math.max(0, fight.incoming - j * 0.029);
        this.glow(d.x + (player.x - d.x) * t, d.y + (player.y - d.y) * t + 6 * Math.sin(t * Math.PI),
          d.z + (player.z - d.z) * t, (8 - j) * 0.25, j ? 0xff392e : 0xffb187);
      }
    }
    for (const shot of fight.bolts) {
      const { start, end, missile } = shot;
      const x = player.x + start.x, y = player.y + start.y, z = player.z + start.z;
      const dx = end.x - x, dy = end.y - y, dz = end.z - z;
      const head = shot.age / shot.duration;
      this.direction.set(dx, dy, dz).normalize();
      this.transform.quaternion.setFromUnitVectors(this.axis, this.direction);
      for (let j = 0; j < (missile ? 14 : 2); j++) {
        const t = head - j * (missile ? 0.019 : 0.05);
        if (t < 0) break;
        const arc = missile ? Math.sin(t * Math.PI) : 0;
        this.glow(x + dx * t + arc * start.x * 6, y + dy * t + arc * 5, z + dz * t + arc * start.z * 6,
          missile ? (14 - j) * 0.054 : 0.26, j === 0 ? 0xffffee : missile ? 0xffb63d : 0x55ffff,
          missile ? (j === 0 ? 2.3 : 1.5) : 4.6);
      }
    }
    const { count, instanceMatrix, instanceColor } = this.particles;
    this.particles.visible = count > 0;
    if (!count) return;
    instanceMatrix.clearUpdateRanges();
    instanceMatrix.addUpdateRange(0, count * 16);
    instanceMatrix.needsUpdate = true;
    if (instanceColor) {
      instanceColor.clearUpdateRanges();
      instanceColor.addUpdateRange(0, count * 3);
      instanceColor.needsUpdate = true;
    }
  }
}
