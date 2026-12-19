import * as THREE from 'three';
import { marshMud } from '../simulation/mud-flats';

// A single filtered height texture follows the car. Keep recently visited
// patches in world coordinates so a return trip restores the same impressions.
const SCALE = 16; // samples per metre
const PAGE = 128, METRES = PAGE / SCALE, SIDE = 5, SIZE = SIDE * PAGE;
const MAX_PAGES = 256; // 4 MiB, allocated only where tyres actually cut mud
export const RUT_LEVEL = 32, RUT_UNITS = 480; // room on either side of zero for banks and cuts
const { clamp, smoothstep } = THREE.MathUtils;

export class MudRuts {
  private readonly pixels = new Uint8Array(SIZE * SIZE).fill(RUT_LEVEL);
  readonly texture = new THREE.DataTexture(this.pixels, SIZE, SIZE, THREE.RedFormat);
  readonly window = new THREE.Vector3(0, 0, SIZE / SCALE);
  private readonly pages = new Map<string, Uint8Array>();
  private readonly local: (Uint8Array | undefined)[] = new Array(SIDE * SIDE);
  private readonly previous = Array.from({ length: 6 }, () => ({ x: 0, z: 0, depth: 0, distance: 0 }));
  private left = NaN;
  private top = NaN;
  private dirty = false;

  constructor() {
    this.texture.name = 'mud-rut-depth';
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
  }

  reset(keepTracks = false) {
    for (const last of this.previous) last.depth = last.distance = 0;
    if (keepTracks) return;
    this.pages.clear();
    this.local.fill(undefined);
    this.pixels.fill(RUT_LEVEL);
    this.texture.needsUpdate = true;
  }

  private key(column: number, row: number) {
    return (this.left + column) + ',' + (this.top + row);
  }

  // Texture coordinates follow the rebased scene, storage never does.
  center(x: number, z: number, offsetX = 0, offsetZ = 0) {
    const left = Math.floor(x / METRES) - 2, top = Math.floor(z / METRES) - 2;
    this.window.set(left * METRES + offsetX, top * METRES + offsetZ, SIZE / SCALE);
    if (left === this.left && top === this.top) return;
    this.left = left;
    this.top = top;
    this.pixels.fill(RUT_LEVEL);
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
      const key = this.key(i, j), page = this.pages.get(key);
      this.local[j * SIDE + i] = page;
      if (!page) continue;
      this.pages.delete(key);
      this.pages.set(key, page);
      for (let row = 0; row < PAGE; row++) {
        this.pixels.set(page.subarray(row * PAGE, (row + 1) * PAGE), (j * PAGE + row) * SIZE + i * PAGE);
      }
    }
    this.dirty = true;
  }

  private write(x: number, z: number, height: number) {
    const index = z * SIZE + x, old = this.pixels[index];
    // Keep the deepest pass. A raised rim may never fill an existing cut.
    if (height === RUT_LEVEL) return;
    if (height > RUT_LEVEL ? height <= old : old > RUT_LEVEL || height >= old) return;
    const i = Math.floor(x / PAGE), j = Math.floor(z / PAGE);
    let page = this.local[j * SIDE + i];
    if (!page) {
      page = new Uint8Array(PAGE * PAGE).fill(RUT_LEVEL);
      this.local[j * SIDE + i] = page;
      this.pages.set(this.key(i, j), page);
      if (this.pages.size > MAX_PAGES) this.pages.delete(this.pages.keys().next().value!);
    }
    page[(z % PAGE) * PAGE + x % PAGE] = this.pixels[index] = height;
    this.dirty = true;
  }

  // Sweep the full contact width between frames, including turns and reverse.
  // When a wheel stops, it can still dig a deeper pocket in the same place.
  press(wheel: number, x: number, z: number, width: number, sink: number) {
    const last = this.previous[wheel];
    if (sink < .001 || marshMud(x, z) <= .15) { last.depth = 0; return; }
    const depth = Math.min(.45, sink);
    if (x === last.x && z === last.z && Math.abs(depth - last.depth) < .5 / RUT_UNITS) return;
    if (!last.depth || Math.hypot(x - last.x, z - last.z) > 8) {
      last.x = x; last.z = z; last.depth = depth; last.distance = 0;
    }
    const dx = x - last.x, dz = z - last.z;
    const length = Math.hypot(dx, dz), inv = length > 1e-6 ? 1 / length : 0;
    const ax = (last.x - this.left * METRES) * SCALE, az = (last.z - this.top * METRES) * SCALE;
    const pad = (width * .5 + .24) * SCALE;
    const minX = Math.max(0, Math.floor(ax + Math.min(0, dx * SCALE) - pad));
    const maxX = Math.min(SIZE - 1, Math.ceil(ax + Math.max(0, dx * SCALE) + pad));
    const minZ = Math.max(0, Math.floor(az + Math.min(0, dz * SCALE) - pad));
    const maxZ = Math.min(SIZE - 1, Math.ceil(az + Math.max(0, dz * SCALE) + pad));
    for (let j = minZ; j <= maxZ; j++) for (let i = minX; i <= maxX; i++) {
      const px = (i + .5 - ax) / SCALE, pz = (j + .5 - az) / SCALE;
      const t = inv ? clamp((px * dx + pz * dz) * inv * inv, 0, 1) : 1;
      const d = last.depth + (depth - last.depth) * t;
      const edge = Math.hypot(px - dx * t, pz - dz * t) - width * .5 - .15 * d;
      if (edge > .17) continue;
      const cut = 1 - smoothstep(edge, -.075, .054);
      const rim = 1 - smoothstep(Math.abs(edge - .095), 0, .075);
      const across = Math.abs(px * dz - pz * dx) * inv;
      const tread = .91 + .09 * Math.cos((last.distance + length * t + .65 * across) * 25);
      this.write(i, j, RUT_LEVEL + Math.round(RUT_UNITS * ((.009 + d * tread) * cut - .14 * d * rim)));
    }
    last.x = x; last.z = z; last.depth = depth; last.distance += length;
  }

  commit() {
    if (this.dirty) this.texture.needsUpdate = true;
    this.dirty = false;
  }
}
