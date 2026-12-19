import * as THREE from 'three';
import { airframeSurfacePoint, airframeSurfaces, airframeWingTransform, type FlightFrame } from '../content/airframes';
import type { VehiclePose } from '../presentation';

const SAMPLES = 12;

/** Two short, feathered ribbons in a single draw. Samples stay where the tips shed them. */
export class WingVapor {
  private readonly trails = [-1, 1].map(() => Array.from({ length: SAMPLES }, () => new THREE.Vector3()));
  private readonly width = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly positions = new THREE.BufferAttribute(new Float32Array(SAMPLES * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly colors = new THREE.BufferAttribute(new Float32Array(SAMPLES * 6 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly tip;
  private count = 0;
  private time = -1;
  private roll = 0;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(private readonly frame: FlightFrame) {
    this.tip = 'deck' in frame ? [frame.foil[2][0], .06, frame.foil[2][1]] : airframeSurfacePoint(airframeSurfaces(frame)[0], 0.99, 0.92);
    const geometry = new THREE.BufferGeometry();
    const indices: number[] = [];
    for (let side = 0; side < 2; side++) for (let i = 0; i < SAMPLES - 1; i++) {
      for (let edge = 0; edge < 2; edge++) {
        const n = (side * SAMPLES + i) * 3 + edge;
        indices.push(n, n + 1, n + 3, n + 1, n + 4, n + 3);
      }
    }
    geometry.setAttribute('position', this.positions); geometry.setAttribute('color', this.colors); geometry.setIndex(indices);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true,
      depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false }));
    this.mesh.name = 'wing-vapor'; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }

  reset() { this.count = 0; this.time = -1; this.mesh.visible = false; }

  update(pose: VehiclePose, matrix: THREE.Matrix4, camera: THREE.Vector3, boost: number) {
    const dt = pose.elapsed - this.time;
    if (dt === 0) return;
    if (dt < 0 || dt > 0.15) this.reset();
    const roll = this.count ? Math.min(1, Math.abs(pose.flightRoll - this.roll) / dt / 7) : 0;
    this.roll = pose.flightRoll; this.time = pose.elapsed;
    const load = Math.max(roll, Math.abs(pose.steerVisual), Math.abs(pose.pitch) * 2, boost);
    const speed = THREE.MathUtils.smoothstep(pose.speed, 25, 150);
    const strength = speed * (0.16 + 0.53 * load);
    this.count = Math.min(SAMPLES, this.count + 1);
    this.mesh.visible = strength > 0.01 && this.count > 1;
    const scale = 'deck' in this.frame ? .4 : 1;
    const length = (4 + speed * 4 + load * 3) * scale;
    for (let side = 0; side < 2; side++) {
      const history = this.trails[side];
      const point = history.pop()!; history.unshift(point);
      const sign = side ? 1 : -1;
      const [x, y, z] = this.tip;
      point.set(x * sign, y, z);
      if (this.frame.sweep) {
        const t = airframeWingTransform(this.frame, pose.speed, sign);
        point.set(t.x + (point.x - t.x) * t.cos + (z - t.z) * t.sin, y,
          t.z - (point.x - t.x) * t.sin + (z - t.z) * t.cos);
      }
      point.applyMatrix4(matrix);
      if (!this.mesh.visible) continue;
      let distance = 0;
      for (let i = 0; i < SAMPLES; i++) {
        const p = history[Math.min(i, this.count - 1)];
        if (i) distance += p.distanceTo(history[Math.min(i - 1, this.count - 1)]);
        const fade = Math.min(1, distance / length);
        const n = (side * SAMPLES + i) * 3;
        this.tangent.subVectors(history[Math.min(i + 1, this.count - 1)], history[Math.max(0, Math.min(i, this.count - 1) - 1)]);
        this.width.subVectors(camera, p).cross(this.tangent).normalize().multiplyScalar((0.065 + fade * 0.24) * scale);
        for (let j = -1; j <= 1; j++) {
          this.positions.setXYZ(n + j + 1, p.x + j * this.width.x, p.y + j * this.width.y, p.z + j * this.width.z);
          this.colors.setXYZW(n + j + 1, 0.76, 0.93, 1, j || i >= this.count - 1 ? 0 : strength * (1 - fade) ** 2);
        }
      }
    }
    this.positions.needsUpdate = this.colors.needsUpdate = this.mesh.visible;
  }
}
