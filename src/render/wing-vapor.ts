import * as THREE from 'three';
import { airframeSurfacePoint, airframeSurfaces, airframeWingTransform, type FlightFrame } from '../content/airframes';
import type { VehiclePose } from '../presentation';

const SAMPLES = 12;
const INDICES_PER_STEP = 12;

/** Two short, feathered ribbons in a single draw. Samples stay where the tips shed them. */
export class WingVapor {
  private readonly trails = [-1, 1].map(() => Array.from({ length: SAMPLES }, () => new THREE.Vector3()));
  private readonly fades = new Float64Array(SAMPLES);
  private head = 0;
  private readonly width = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly positions = new THREE.BufferAttribute(new Float32Array(SAMPLES * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly colors = new THREE.BufferAttribute(new Float32Array(SAMPLES * 6 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly positionRange = { start: 0, count: 0 };
  private readonly colorRange = { start: 0, count: 0 };
  private readonly tip;
  private count = 0;
  private time = -1;
  private roll = 0;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(private readonly frame: FlightFrame) {
    this.tip = frame.nozzle === 'none' ? frame.wake : 'deck' in frame ? [frame.foil[2][0], .06, frame.foil[2][1]] : airframeSurfacePoint(airframeSurfaces(frame)[0], 0.99, 0.92);
    const geometry = new THREE.BufferGeometry();
    const indices = new Uint8Array(2 * (SAMPLES - 1) * INDICES_PER_STEP);
    let cursor = 0;
    for (let side = 0; side < 2; side++) for (let i = 0; i < SAMPLES - 1; i++) {
      for (let edge = 0; edge < 2; edge++) {
        const n = (side * SAMPLES + i) * 3 + edge;
        indices[cursor++] = n; indices[cursor++] = n + 1; indices[cursor++] = n + 3;
        indices[cursor++] = n + 1; indices[cursor++] = n + 4; indices[cursor++] = n + 3;
      }
    }
    const tint = frame.nozzle === 'none' ? new THREE.Color(frame.finish.accent) : new THREE.Color(.76, .93, 1);
    for (let i = 0; i < this.colors.count; i++) this.colors.setXYZW(i, tint.r, tint.g, tint.b, 0);
    geometry.setAttribute('position', this.positions); geometry.setAttribute('color', this.colors);
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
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
    this.head = (this.head + SAMPLES - 1) % SAMPLES;
    let first = 0, end = 0;
    for (let side = 0; side < 2; side++) {
      const history = this.trails[side];
      const point = history[this.head];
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
      // Keep the first transparent row to finish the fade, and use the
      // original (untrimmed) neighbours for its camera-facing tangent.
      let distance = 0, rows = 1;
      while (rows < this.count && distance < length) {
        const index = this.head + rows;
        distance += history[index % SAMPLES].distanceTo(history[(index - 1) % SAMPLES]);
        this.fades[rows++] = Math.min(1, distance / length);
      }
      // Butt the active strips together around the fixed gap in the index
      // buffer. Both tips draw in the original order with a single upload span.
      const start = side ? SAMPLES : SAMPLES - rows;
      if (side) end = start + rows; else first = start;
      for (let i = 0; i < rows; i++) {
        const index = this.head + i;
        const p = history[index % SAMPLES], fade = this.fades[i];
        const n = (start + i) * 3;
        this.tangent.subVectors(i + 1 < this.count ? history[(index + 1) % SAMPLES] : p, i ? history[(index - 1) % SAMPLES] : p);
        this.width.subVectors(camera, p).cross(this.tangent).normalize().multiplyScalar((0.065 + fade * 0.24) * scale);
        for (let j = -1; j <= 1; j++) {
          this.positions.setXYZ(n + j + 1, p.x + j * this.width.x, p.y + j * this.width.y, p.z + j * this.width.z);
        }
        this.colors.setW(n + 1, i === rows - 1 ? 0 : strength * (1 - fade) ** 2);
      }
    }
    if (!this.mesh.visible) return;
    this.mesh.geometry.setDrawRange(first * INDICES_PER_STEP, (end - first - 2) * INDICES_PER_STEP);
    this.positionRange.start = first * 9; this.positionRange.count = (end - first) * 9;
    this.colorRange.start = first * 12; this.colorRange.count = (end - first) * 12;
    this.positions.updateRanges[0] = this.positionRange;
    this.colors.updateRanges[0] = this.colorRange;
    this.positions.needsUpdate = this.colors.needsUpdate = true;
  }
}
