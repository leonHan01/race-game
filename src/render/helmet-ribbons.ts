import * as THREE from 'three';
import { ribbonUV } from './ribbon-print';
import { windLoad } from '../longboard-wind';
import { defaultHelmet, helmets, type HelmetChoice } from '../content/helmets';

type Mount = readonly [number, number, number];
// Each strap has its own free length, flutter rate and initial phase.
const lengths = [.598, .542, .576, .521, .613];
const rates = [.9, 1.2, 1, 1.1, .8];
const streams = lengths.length;
const segments = 8;
// Distance along the mount, width and depth in mm, then finish.
const socket = [
  [-13, 25, 22, '#313748'], [3, 26, 22, '#c5ccd6'], [8, 23, 19, '#f4f7ff'],
  [11, 16, 13, '#222631'], [34, 22, 12, '#101420'], [40, 19, 9, '#303548'],
] as const;

/** A narrow sky reflection across the eyes, with violet at the curved edges. */
export function mirrorVisor(lens: THREE.BufferGeometry) {
  lens.computeBoundingBox();
  const { min, max } = lens.boundingBox!;
  const p = lens.getAttribute('position');
  const tint = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  const smoke = new THREE.Color('#10182f'), sky = new THREE.Color('#51e8fb');
  const violet = new THREE.Color('#844bed'), color = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = (p.getY(i) - min.y) / (max.y - min.y);
    const edge = Math.abs(p.getX(i)) / Math.max(-min.x, max.x);
    const band = Math.exp(-16 * (v - .59 + .13 * edge ** 2) ** 2);
    color.lerpColors(sky, violet, edge ** 2).lerp(smoke, 1 - .88 * band);
    tint.setXYZ(i, color.r, color.g, color.b);
  }
  lens.setAttribute('color', tint);
}

/** Five woven tails anchored to the back of the shell. Local +Z points out of the helmet. */
export class HelmetRibbons {
  geometry = new THREE.BufferGeometry();
  private readonly steps: number;
  private readonly scale: number;
  private readonly root: THREE.Vector3;
  private readonly rows: number;
  private readonly phases = new Float64Array(streams);
  private phaseOffset = 0;
  private turn = 0;
  private still = false;
  private offset = 0;
  private readonly vertexCount: number;
  private accentCount = 0;
  private positions: THREE.BufferAttribute;
  private normals: THREE.BufferAttribute;
  private colors: THREE.BufferAttribute;
  private readonly tangent = new THREE.Vector3();
  private readonly across = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();

  constructor(detailed: boolean, head?: Mount, private readonly choice: HelmetChoice = defaultHelmet) {
    this.steps = !detailed ? 8 : head ? 11 : 16;
    this.scale = head ? 1.45 : detailed ? 1 : 1.08;
    // Place the beveled socket on the sloping rear shell, clear of the visor.
    this.root = head ? new THREE.Vector3(0, .126, .191) : new THREE.Vector3(0, .087, detailed ? .126 : .14);
    if (head) this.root.add(new THREE.Vector3(...head));
    this.rows = choice.ribbons ? (this.steps + 1) * 2 : 0;
    const count = this.vertexCount = choice.ribbons ? streams * this.rows + segments * socket.length : 0;
    this.positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.normals = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const indices: number[] = [];
    for (let s = 0; this.rows && s < streams; s++) {
      for (let j = 0; j < this.steps; j++) {
        const k = s * this.rows + j * 2;
        indices.push(k, k+2, k+1, k+1, k+2, k+3);
      }
    }
    if (this.rows) this.addSocket(indices);
    this.geometry.setAttribute('position', this.positions);
    this.geometry.setAttribute('normal', this.normals);
    this.geometry.setAttribute('color', this.colors);
    this.geometry.setIndex(indices);
    this.geometry.computeVertexNormals();
    this.bind(this.geometry);
  }

  private addSocket(indices: number[]) {
    const base = streams * this.rows;
    const mm = .001 * this.scale;
    for (const [ring, [along, width, depth, finish]] of socket.entries()) {
      const color = new THREE.Color(finish);
      for (let j = 0; j < segments; j++) {
        const angle = 2 * Math.PI * j / segments;
        const x = width * Math.cos(angle), y = depth * Math.sin(angle);
        const a = base + ring * segments + j;
        this.positions.setXYZ(a, this.root.x + mm * x, this.root.y + mm * (.8*y + .6*along),
          this.root.z + mm * (.8*along - .6*y));
        this.colors.setXYZ(a, color.r, color.g, color.b);
        if (ring) {
          const b = j === segments - 1 ? a + 1 - segments : a + 1;
          indices.push(a-segments, b-segments, a, b-segments, b, a);
        }
      }
    }
    const top = base + (socket.length - 1) * segments;
    for (let j = 1; j < segments-1; j++) indices.push(top, top+j, top+j+1);
    // Seat the five folded ends just inside the cap.
    this.root.y += 22.8 * mm;
    this.root.z += 30.4 * mm;
  }

  /** Bikes append these vertices to their accent mesh. Upload only the animated tail range. */
  bind(geometry: THREE.BufferGeometry, fixedPaintVertices = 0) {
    this.geometry = geometry;
    this.positions = geometry.getAttribute('position') as THREE.BufferAttribute;
    this.normals = geometry.getAttribute('normal') as THREE.BufferAttribute;
    this.colors = geometry.getAttribute('color') as THREE.BufferAttribute;
    this.offset = this.positions.count - this.vertexCount;
    this.accentCount = this.offset - fixedPaintVertices;
    if (!this.rows) return;
    ribbonUV(geometry, this.offset, this.rows);
    this.positions.setUsage(THREE.DynamicDrawUsage);
    this.normals.setUsage(THREE.DynamicDrawUsage);
    this.still = false;
    this.update(0, 0, 0, 0, false);
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += .65;
  }

  setColors(shell: string, accent: string) {
    const style = helmets[this.choice.style];
    const paint = new THREE.Color(style.shell || shell), trim = new THREE.Color(style.trim || accent);
    const hsl = paint.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
    if (hsl.s < .15) trim.getHSL(hsl, THREE.SRGBColorSpace);
    this.phaseOffset = hsl.h * Math.PI * 2;
    const bikeAccent = new THREE.Color(accent);
    for (let i = 0; i < this.accentCount; i++) this.colors.setXYZ(i, bikeAccent.r, bikeAccent.g, bikeAccent.b);
    // Let the printed weave carry the color. A faint helmet tint on the
    // folded hem keeps the print legible even with a dark livery.
    const dye = new THREE.Color();
    for (let s = 0; this.rows && s < streams; s++) {
      dye.set(0xffffff).lerp(s % 2 ? trim : paint, .04 + .012*s);
      for (let j = 0; j <= this.steps; j++) {
        const i = this.offset + s * this.rows + 2 * j;
        const fold = j === 0 ? .46 : j === this.steps ? .78 : 1;
        this.colors.setXYZ(i, dye.r * fold, dye.g * fold, dye.b * fold);
        this.colors.setXYZ(i+1, fold, fold, fold);
      }
    }
    this.colors.needsUpdate = true;
  }

  update(speed: number, steering: number, yaw: number, dt: number, reduced: boolean) {
    if (!this.rows) return;
    const load = windLoad(speed);
    const still = load === 0 || reduced;
    if (still && this.still) return;
    this.still = still;
    const step = THREE.MathUtils.clamp(dt, 0, .1);
    // Lift saturates first. Keep flutter building through top gear and nitro.
    const rush = still ? 0 : THREE.MathUtils.smoothstep(speed, 24, 101);
    const advance = step * (6 + 21 * load + 13 * rush);
    this.turn = still ? 0 : THREE.MathUtils.lerp(this.turn, steering, 1 - Math.exp(-7 * step));
    const wind = reduced ? 0 : 1 - (1 - load) ** 2;
    const heading = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const cross = reduced ? 0 : THREE.MathUtils.clamp(-heading - this.turn * .46, -1.15, 1.15) * wind;
    const { root, tangent, across, normal } = this;
    for (let s = 0; s < streams; s++) {
      const side = 2 * s / (streams - 1) - 1;
      const length = lengths[s] * Math.sqrt(this.scale);
      const phase = this.phases[s] = still ? 0 : (this.phases[s] + advance * rates[s]) % (Math.PI * 20);
      const offset = this.phaseOffset + 2.4 * (s - 2);
      const gust = .21 * rush * Math.sin(.6 * phase + offset);
      let x = root.x + side * .009 * this.scale, y = root.y + .003 * side * this.scale;
      let z = root.z - .002 * side * this.scale;
      for (let j = 0; j <= this.steps; j++) {
        const t = j / this.steps;
        const wave = t * (7 + 3 * wind + 1.5 * rush) - phase + offset;
        const flutter = wind * t * (1 + .82 * rush);
        // The clamp fixes the first fold. The free ends catch independent
        // crosswinds while the entire bundle still trails the turn.
        const bend = THREE.MathUtils.smoothstep(t, 0, .28);
        const sway = .13 * wind * Math.sin(.4 * phase + offset);
        const azimuth = side * (.25 - .18 * wind * bend) + (cross + sway) * bend + .38 * flutter * Math.sin(wave);
        const elevation = .55 + (gust - .38 - (1 - wind) * 1.60) * bend + .46 * flutter * Math.sin(wave * 1.3);
        const flat = Math.cos(elevation);
        tangent.set(Math.sin(azimuth) * flat, Math.sin(elevation), Math.cos(azimuth) * flat);
        if (j) {
          x += tangent.x * length / this.steps;
          y += tangent.y * length / this.steps;
          z += tangent.z * length / this.steps;
        }
        const twist = .14 * side + t * .24 + .82 * flutter * Math.sin(wave + .6 + side * .42);
        across.set(Math.cos(azimuth), 0, -Math.sin(azimuth)).applyAxisAngle(tangent, twist);
        normal.crossVectors(tangent, across);
        const width = (.009 + .009 * Math.min(1, t * 8)) * Math.sqrt(this.scale);
        for (let edge = 0; edge < 2; edge++) {
          const k = this.offset + s * this.rows + 2 * j + edge;
          const w = edge ? width : -width;
          this.positions.setXYZ(k, x + w * across.x, y + w * across.y, z + w * across.z);
          this.normals.setXYZ(k, normal.x, normal.y, normal.z);
        }
      }
    }
    for (const attr of [this.positions, this.normals]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(this.offset * 3, streams * this.rows * 3);
      attr.needsUpdate = true;
    }
  }
}
