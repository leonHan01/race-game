import * as THREE from 'three';
import type { CLOUD, SWORD } from '../content/magic-rides';
import { settings } from '../settings';
import { mergeVehicleGeometry } from './vehicle-geometry';

type Mount = typeof CLOUD | typeof SWORD;
const { smoothstep, clamp } = THREE.MathUtils;
const CAPACITY = 20;

/** Small three-lobed clouds share one draw. Their offsets inherit the mount's
 * travel, but retain the direction of release even during an inverted roll. */
class CloudPuffs {
  private readonly particles = Array.from({ length: CAPACITY }, () => ({
    origin: new THREE.Vector3(), velocity: new THREE.Vector3(), age: 1, life: 0, size: 0,
  }));
  private readonly colors = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly matrix = new THREE.Matrix4();
  private readonly point = new THREE.Vector3();
  private cursor = 0;
  private credit = 1;
  readonly mesh: THREE.InstancedMesh;

  constructor() {
    const geometry = mergeVehicleGeometry([
      new THREE.SphereGeometry(.72, 7, 5).translate(0, .17, 0),
      new THREE.SphereGeometry(.53, 6, 4).translate(-.54, -.03, 0),
      new THREE.SphereGeometry(.46, 6, 4).translate(.55, -.07, 0),
    ], 'solid');
    geometry.setAttribute('color', this.colors);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({
      emissive: '#8198ab', transparent: true, depthWrite: false, vertexColors: true,
    }), CAPACITY);
    this.mesh.name = 'cloud-puffs';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.reset();
  }

  reset() {
    this.credit = 1; this.cursor = 0;
    for (const p of this.particles) p.life = 0;
    this.mesh.count = 0; this.mesh.visible = false;
  }

  update(rotation: THREE.Quaternion, speed: number, boost: number, dt: number, low: boolean, opacity: number) {
    const rush = smoothstep(speed, 0, 245);
    this.mesh.quaternion.copy(rotation).invert();
    for (const p of this.particles) p.age += dt;
    // Carry fractional births across frames, including the sub-frame age of a new puff.
    const rate = (10 + 7 * rush + 14 * boost) * (low ? .5 : 1);
    if (speed > .1) {
      this.credit += rate * dt;
      while (this.credit >= 1) {
        this.credit--;
        const n = this.cursor++, p = this.particles[n % CAPACITY];
        const side = n % 2 ? 1 : -1;
        const u = (n * .618034) % 1, v = (n * .414214) % 1;
        p.age = this.credit / rate;
        p.life = .5 + .13 * u;
        p.size = (.085 + .1 * v) * (1 + .32 * boost);
        p.origin.set(side * (.43 + .24 * u), -.21 - .13 * v, .66).applyQuaternion(rotation);
        p.velocity.set(side * (.65 + 1.35 * v), -.25 - .64 * u, 2.35 + 2.1 * rush + 1.45 * boost).applyQuaternion(rotation);
      }
    }
    let count = 0;
    for (const p of this.particles) {
      if (p.age >= p.life) continue;
      const t = p.age / p.life;
      this.point.copy(p.origin).addScaledVector(p.velocity, p.age);
      this.point.y -= 2.6 * p.age * p.age;
      const r = p.size * (.65 + .65 * smoothstep(t, 0, .38) - .88 * smoothstep(t, .56, 1));
      this.matrix.makeScale(r, r * .91, r).setPosition(this.point);
      this.mesh.setMatrixAt(count, this.matrix);
      this.colors.setXYZW(count++, .91, .97, 1, opacity * .88 * (1 - smoothstep(t, .34, 1)));
    }
    this.mesh.visible = count > 0;
    this.mesh.count = count;
    if (count) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.colors.needsUpdate = true;
    }
  }
}

// Two layered streams on either side. Each cross-section has a bright heart,
// a coloured rim and transparent edges. All four strips share one buffer.
const STEPS = 20, WIDTH = 5;
function boostStreams(frame: Mount, tint?: THREE.ColorRepresentation) {
  const cloud = frame.id === 'cloud';
  const count = 4 * (STEPS + 1) * WIDTH;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
  const rim = new THREE.Color(tint ?? (cloud ? '#56beff' : '#00c9c5'));
  const core = new THREE.Color(cloud ? '#ffffff' : '#dafffa');
  const indices: number[] = [], fade = [0, .6, 1, .6, 0];
  for (let strip = 0; strip < 4; strip++) {
    for (let i = 0; i <= STEPS; i++) for (let j = 0; j < WIDTH; j++) {
      const n = (strip * (STEPS + 1) + i) * WIDTH + j;
      const color = j === 2 ? core : rim;
      const alpha = fade[j] * (1 - smoothstep(i / STEPS, .24, 1));
      colors.setXYZW(n, color.r, color.g, color.b, alpha);
      if (i < STEPS && j < WIDTH - 1) indices.push(n, n + WIDTH, n + 1, n + 1, n + WIDTH, n + WIDTH + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions); geometry.setAttribute('color', colors); geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, toneMapped: false,
  }));
  mesh.name = frame.id + '-boost'; mesh.visible = false; mesh.frustumCulled = false;
  const [x, y, z] = frame.wake;
  const across = [-1, -.28, 0, .28, 1];
  function update(time: number, power: number, speed: number, opacity: number) {
    mesh.visible = power > 0;
    if (!mesh.visible) return;
    mesh.material.opacity = power * opacity;
    const length = (cloud ? 2.3 : 2.75) * (.76 + .54 * smoothstep(speed, 0, 260)) * power;
    let n = 0;
    for (let side = -1; side <= 1; side += 2) for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i <= STEPS; i++) {
        const t = i / STEPS;
        const angle = (cloud ? 8 : 3) * t - time * (cloud ? 8 : 13) + layer * Math.PI;
        const sin = Math.sin(angle), cos = Math.cos(angle);
        // The mist winds around the long white tail. The sword splits into
        // straight tapered blades of light, with a finer moving outer edge.
        const radius = cloud ? .29 * t : layer * .12 * t;
        const cx = side * (x + t * (cloud ? .46 : .18 + .46 * layer) + radius * cos);
        const cy = y + radius * sin + (cloud ? -.18 * t : layer * .17 * t);
        const pulse = cloud ? 0 : Math.max(0, Math.cos(13 * t - 14 * time)) ** 8;
        const width = cloud ? (.19 + .22 * t) * (1 - t ** 4) : (.17 - .08 * layer) * (1 - t) * (1 + .55 * pulse);
        const tilt = cloud ? angle * .5 : .5 + layer * 1.57;
        const dx = side * width * Math.cos(tilt), dy = width * Math.sin(tilt);
        const depth = z + length * t * (cloud ? 1 : 1 - .32 * layer);
        for (const offset of across) positions.setXYZ(n++, cx + offset * dx, cy + offset * dy, depth);
      }
    }
    positions.needsUpdate = true;
  }
  return { mesh, update };
}

/** Uses the same boost and reset signals as jet exhaust, without adding engines. */
export class MagicWake {
  readonly group = new THREE.Group();
  private readonly puffs?: CloudPuffs;
  private readonly streams;
  private readonly opacity: number;
  private power = 0;
  private time = 0;

  constructor(frame: Mount, ghostTint?: THREE.ColorRepresentation) {
    this.opacity = ghostTint === undefined ? 1 : .26;
    this.group.name = frame.id + '-wake';
    if (frame.id === 'cloud') {
      this.puffs = new CloudPuffs();
      this.group.add(this.puffs.mesh);
    }
    this.streams = boostStreams(frame, ghostTint);
    this.group.add(this.streams.mesh);
    this.group.visible = false;
  }

  update(boosting: boolean, speed: number, dt: number, reduced = false) {
    const step = clamp(dt, 0, .1);
    if (!step) return;
    this.power = THREE.MathUtils.damp(this.power, boosting ? 1 : 0, boosting ? 22 : 10, step);
    if (this.power < .005) this.power = 0;
    if (reduced) this.puffs?.reset();
    else {
      this.time += step;
      this.puffs?.update(this.group.parent?.quaternion ?? this.group.quaternion, speed, this.power, step,
        settings.quality === 'low' || this.opacity < 1, this.opacity);
    }
    this.streams.update(reduced ? 0 : this.time, this.power, speed, this.opacity);
    this.group.visible = this.streams.mesh.visible || !!this.puffs?.mesh.visible;
  }

  reset() {
    this.time = this.power = 0;
    this.puffs?.reset();
    this.group.visible = this.streams.mesh.visible = false;
  }
}
