import * as THREE from 'three';

const CAPACITY = 256;
const LIFETIME = 7;
// Longer than a live mark. Bounded timestamps keep sub-frame precision on long runs.
const PERIOD = 16;

/** A bounded, single-draw-call pool of gravel scuffs left by the rear tyres. */
export class SkidMarks {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly positions = new THREE.BufferAttribute(new Float32Array(CAPACITY * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly fade = new THREE.BufferAttribute(new Float32Array(CAPACITY * 4 * 2), 2).setUsage(THREE.DynamicDrawUsage);
  private readonly clock = { value: 0 };
  private readonly birth = new Float64Array(CAPACITY);
  private readonly previous = [new THREE.Vector3(), new THREE.Vector3()];
  private connected = false;
  private cursor = 0;
  private count = 0;
  private lastTime = -1;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('markFade', this.fade);
    // Repeat only the indices so a wrapped ring still draws the live interval
    // in chronological order, without moving vertices or issuing a second draw.
    const indices = new Uint16Array(CAPACITY * 6 * 2);
    for (let i = 0; i < CAPACITY; i++) {
      const v = i * 4;
      indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
    }
    indices.copyWithin(CAPACITY * 6, 0, CAPACITY * 6);
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setDrawRange(0, 0);
    const material = new THREE.MeshBasicMaterial({
      color: '#594936', transparent: true, opacity: 0.3, depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    material.onBeforeCompile = shader => {
      shader.uniforms.markClock = this.clock;
      shader.vertexShader = `attribute vec2 markFade;
        uniform float markClock;
        varying float markOpacity;
        ` + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float markAge = markClock - markFade.x;
          if (markAge < 0.0) markAge += ${PERIOD}.0;
          float remaining = max(0.0, 1.0 - markAge / ${LIFETIME}.0);
          markOpacity = remaining * remaining * markFade.y;`);
      shader.fragmentShader = 'varying float markOpacity;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= markOpacity;');
    };
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  reset() {
    this.connected = false; this.cursor = 0; this.count = 0; this.lastTime = -1;
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  update(left: THREE.Vector3, right: THREE.Vector3 | null, intensity: number, time: number) {
    if (time === this.lastTime) return;
    this.lastTime = time;
    this.clock.value = time % PERIOD;
    const previousCount = this.count;
    while (this.count && time - this.birth[(this.cursor + CAPACITY - this.count) % CAPACITY] >= LIFETIME) this.count--;
    if (!this.count) this.cursor = 0;
    const start = this.cursor;
    if (intensity < 0.16) this.connected = false;
    else if (!this.connected) {
      this.previous[0].copy(left); this.previous[1].copy(right ?? left); this.connected = true;
    } else {
      this.addSegment(this.previous[0], left, intensity, time);
      if (right) this.addSegment(this.previous[1], right, intensity, time);
    }
    if (start === this.cursor && previousCount === this.count) return;
    if (start !== this.cursor) {
      const added = (this.cursor + CAPACITY - start) % CAPACITY;
      this.upload(this.positions, start, added);
      this.upload(this.fade, start, added);
    }
    const oldest = (this.cursor + CAPACITY - this.count) % CAPACITY;
    this.mesh.geometry.setDrawRange(oldest * 6, this.count * 6);
    this.mesh.visible = this.count > 0;
  }

  private upload(attribute: THREE.BufferAttribute, start: number, count: number) {
    const stride = attribute.itemSize * 4;
    const first = Math.min(count, CAPACITY - start);
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(start * stride, first * stride);
    if (first < count) attribute.addUpdateRange(0, (count - first) * stride);
    attribute.needsUpdate = true;
  }

  private addSegment(previous: THREE.Vector3, next: THREE.Vector3, intensity: number, time: number) {
    const dx = next.x - previous.x; const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.45) return;
    // Never join tyre tracks across a reset, rescue, or discontinuity.
    if (length > 6) { previous.copy(next); return; }
    const halfWidth = 0.15 + intensity * 0.065;
    const x = -dz / length * halfWidth; const z = dx / length * halfWidth;
    const offset = this.cursor * 4;
    const ay = previous.y + 0.025; const by = next.y + 0.025;
    this.positions.setXYZ(offset, previous.x - x, ay, previous.z - z);
    this.positions.setXYZ(offset + 1, previous.x + x, ay, previous.z + z);
    this.positions.setXYZ(offset + 2, next.x - x, by, next.z - z);
    this.positions.setXYZ(offset + 3, next.x + x, by, next.z + z);
    for (let i = 0; i < 4; i++) this.fade.setXY(offset + i, this.clock.value, intensity);
    this.birth[this.cursor] = time;
    this.cursor = (this.cursor + 1) % CAPACITY; this.count = Math.min(CAPACITY, this.count + 1);
    previous.copy(next);
  }
}
