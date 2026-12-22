import * as THREE from 'three';

// Longer than a live mark. Bounded timestamps keep sub-frame precision on long runs.
const PERIOD = 16;

// A small repeating alpha mask. Longitudinal grooves and broken edges leave
// the asphalt grain visible through the deposited rubber.
export function scuffTexture() {
  const width = 64, height = 128;
  const pixels = new Uint8Array(width * height * 4);
  let seed = 17;
  const noise = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let x = 0; x < width; x++) {
    const edge = Math.abs((x + .5) * 2 / width - 1);
    const groove = .68 + .32 * noise();
    for (let y = 0; y < height; y++) {
      const soft = 1 - THREE.MathUtils.smoothstep(edge + .12 * (noise() - .5), .55, 1);
      const value = soft * groove * (.75 + .25 * noise());
      pixels[(width * y + x) * 4 + 1] = Math.round(255 * value); // alphaMap samples green
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** A fixed pool of contact ribbons drawn in one batch, including four-wheel slides. */
export class SkidMarks {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly positions: THREE.BufferAttribute;
  private readonly fade: THREE.BufferAttribute;
  private readonly uv?: THREE.BufferAttribute;
  private readonly clock = { value: 0 };
  private readonly birth: Float64Array;
  private readonly tyres: THREE.Vector3[] = [];
  private readonly previous: { point: THREE.Vector3; x: number; z: number; distance: number; touching: boolean }[];
  private connected = 0;
  private cursor = 0;
  private count = 0;
  private lastTime = -1;

  constructor(private readonly capacity = 256, private readonly lifetime = 7, tread?: THREE.Texture) {
    this.positions = new THREE.BufferAttribute(new Float32Array(capacity * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.fade = new THREE.BufferAttribute(new Float32Array(capacity * 4 * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.birth = new Float64Array(capacity);
    this.previous = Array.from({ length: tread ? 4 : 2 }, () => ({ point: new THREE.Vector3(), x: 0, z: 0, distance: 0, touching: false }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('markFade', this.fade);
    if (tread) {
      this.uv = new THREE.BufferAttribute(new Float32Array(capacity * 4 * 2), 2).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('uv', this.uv);
    }
    // Repeat only the indices so a wrapped ring still draws the live interval
    // in chronological order, without moving vertices or issuing a second draw.
    const indices = new Uint16Array(this.capacity * 6 * 2);
    for (let i = 0; i < this.capacity; i++) {
      const v = i * 4;
      indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
    }
    indices.copyWithin(this.capacity * 6, 0, this.capacity * 6);
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setDrawRange(0, 0);
    const material = new THREE.MeshBasicMaterial({
      color: tread ? '#0c1016' : '#594936', transparent: true, opacity: tread ? .91 : .3,
      alphaMap: tread ?? null, depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    material.customProgramCacheKey = () => `skid-${this.lifetime}`;
    material.onBeforeCompile = shader => {
      shader.uniforms.markClock = this.clock;
      shader.vertexShader = `attribute vec2 markFade;
        uniform float markClock;
        varying float markOpacity;
        ` + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float markAge = markClock - markFade.x;
          if (markAge < 0.0) markAge += ${PERIOD}.0;
          float remaining = max(0.0, 1.0 - markAge / ${this.lifetime}.0);
          markOpacity = remaining * remaining * markFade.y;`);
      shader.fragmentShader = 'varying float markOpacity;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= markOpacity;');
    };
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  reset() {
    this.connected = 0; this.cursor = 0; this.count = 0; this.lastTime = -1;
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  update(left: THREE.Vector3, right: THREE.Vector3 | null, intensity: number, time: number) {
    this.tyres[0] = left;
    if (right) this.tyres[1] = right;
    this.drawContacts(this.tyres, right ? 2 : 1, intensity, time);
  }

  protected drawContacts(points: THREE.Vector3[], contacts: number, intensity: number | readonly number[], time: number) {
    if (time < this.lastTime) this.reset();
    if (time === this.lastTime) return;
    this.lastTime = time;
    this.clock.value = time % PERIOD;
    const previousCount = this.count;
    while (this.count && time - this.birth[(this.cursor + this.capacity - this.count) % this.capacity] >= this.lifetime) this.count--;
    if (!this.count) this.cursor = 0;
    const start = this.cursor;
    for (let i = 0; i < contacts; i++) {
      const next = points[i];
      const previous = this.previous[i];
      const strength = typeof intensity === 'number' ? intensity : intensity[i];
      if (strength < .16) {
        previous.touching = false;
        continue;
      }
      if (contacts !== this.connected || !previous.touching) {
        previous.point.copy(next);
        previous.distance = 0;
        previous.touching = true;
      } else this.addSegment(i, next, strength, time);
    }
    this.connected = contacts;
    if (start === this.cursor && previousCount === this.count) return;
    if (start !== this.cursor) {
      const added = (this.cursor + this.capacity - start) % this.capacity;
      this.upload(this.positions, start, added);
      this.upload(this.fade, start, added);
      if (this.uv) this.upload(this.uv, start, added);
    }
    const oldest = (this.cursor + this.capacity - this.count) % this.capacity;
    this.mesh.geometry.setDrawRange(oldest * 6, this.count * 6);
    this.mesh.visible = this.count > 0;
  }

  private upload(attribute: THREE.BufferAttribute, start: number, count: number) {
    const stride = attribute.itemSize * 4;
    const first = Math.min(count, this.capacity - start);
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(start * stride, first * stride);
    if (first < count) attribute.addUpdateRange(0, (count - first) * stride);
    attribute.needsUpdate = true;
  }

  protected halfWidth(intensity: number, _index: number) {
    return this.uv ? (this.connected === 1 ? .072 : .046 + .026 * intensity) : .15 + intensity * .065;
  }

  private addSegment(index: number, next: THREE.Vector3, intensity: number, time: number) {
    const trail = this.previous[index];
    const previous = trail.point;
    const dx = next.x - previous.x; const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz);
    if (length < (this.uv ? .28 : .45)) return;
    // Never join tyre tracks across a reset, rescue, or discontinuity.
    if (length > 6) { previous.copy(next); trail.distance = 0; return; }
    const halfWidth = this.halfWidth(intensity, index);
    const x = -dz / length * halfWidth; const z = dx / length * halfWidth;
    const offset = this.cursor * 4;
    const ay = previous.y + 0.025; const by = next.y + 0.025;
    // Share the previous edge around a bend. Advance the grain in metres,
    // independently of paint rate or the changing wheel angle.
    const ax = trail.distance ? trail.x : x, az = trail.distance ? trail.z : z;
    if (this.uv) {
      const v = trail.distance + length;
      this.uv.setXY(offset, 0, trail.distance);
      this.uv.setXY(offset + 1, 1, trail.distance);
      this.uv.setXY(offset + 2, 0, v);
      this.uv.setXY(offset + 3, 1, v);
      trail.distance = v;
      trail.x = x; trail.z = z;
    }
    this.positions.setXYZ(offset, previous.x - ax, ay, previous.z - az);
    this.positions.setXYZ(offset + 1, previous.x + ax, ay, previous.z + az);
    this.positions.setXYZ(offset + 2, next.x - x, by, next.z - z);
    this.positions.setXYZ(offset + 3, next.x + x, by, next.z + z);
    for (let i = 0; i < 4; i++) this.fade.setXY(offset + i, this.clock.value, intensity);
    this.birth[this.cursor] = time;
    this.cursor = (this.cursor + 1) % this.capacity; this.count = Math.min(this.capacity, this.count + 1);
    previous.copy(next);
  }
}
