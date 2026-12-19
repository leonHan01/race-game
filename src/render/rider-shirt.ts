import * as THREE from 'three';
import { riderKits, type ShirtId } from '../content/rider-kits';
import { windLoad } from '../longboard-wind';

type Ring = [y: number, width: number, depth: number, color?: string];
const navy = '#123344', cream = '#fff3d8', orange = '#fa682f';

// UV print on the cloth itself, so it folds with the back panel in a tuck.
function backPrint(cut: ShirtId, compact: boolean) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const scale = compact ? .5 : 1;
  canvas.width = 1024 * scale; canvas.height = 512 * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1024, 512);
  ctx.translate(512, 197);
  ctx.textAlign = 'center';
  if (cut === 'alpine') {
    ctx.fillStyle = orange;
    ctx.beginPath(); ctx.arc(0, -14, 88, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) ctx.fillRect(-90, -26 + 14 * i, 180, 3 + i);
    ctx.fillStyle = navy;
    ctx.fill(new Path2D('M-128 60 L-65 -10 -49 3 -9 -62 30 -11 53 -29 127 60 Z'));
    ctx.fillStyle = '#fff';
    ctx.fill(new Path2D('M-9 -50 L-30 -5 -9 -19 17 9 Z M53 -19 L39 8 53 1 81 26Z'));
    ctx.fillStyle = navy;
    ctx.font = '900 39px Arial, sans-serif'; ctx.fillText('DUSTLINE', 0, 101, 245);
  } else if (cut === 'varsity') {
    ctx.fillStyle = '#e7472b'; ctx.fillRect(-512, -125, 1024, 350);
    ctx.fillStyle = cream; ctx.font = 'bold 36px Arial, sans-serif'; ctx.fillText('RIDGELINE', 0, -62, 224);
    ctx.font = '900 210px Arial, sans-serif'; ctx.lineWidth = 13; ctx.strokeStyle = navy;
    ctx.strokeText('27', 0, 108, 230); ctx.fillText('27', 0, 108, 230);
  } else {
    const kit = riderKits[cut];
    ctx.fillStyle = kit.body;
    ctx.fillRect(-512, -165, 1024, kit.loose ? 460 : 430);
    ctx.save();
    ctx.translate(-124, -103);
    ctx.scale(2.48, 2.16);
    for (const [ink, path] of kit.art) {
      ctx.fillStyle = ink;
      ctx.fill(new Path2D(path));
    }
    ctx.restore();
    ctx.fillStyle = cut === 'checkers' ? '#24212b' : kit.trim;
    ctx.font = '900 32px Arial, sans-serif';
    ctx.fillText(kit.label!, 0, 119, 222);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Rings run from the pinned shoulder or collar to the free cuff or hem. */
class Fabric extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  private readonly rest?: Float32Array;
  private readonly flow = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private readonly stride: number;
  private readonly hemY: number;
  private readonly hem: { nx: number; nz: number; lift: number; exposure: number }[];
  constructor(name: string, rings: Ring[], color: string, readonly side: number, cut: ShirtId, compact: boolean) {
    const segments = compact ? (side ? 10 : 24) : (side ? 24 : 56);
    const xyz: number[] = [], rgb: number[] = [], uv: number[] = [], indices: number[] = [];
    const hem: Fabric['hem'] = [];
    // Sample travelling folds between the pattern seams. Leave narrow
    // contrasting stripes intact and turn the edge in at the hem.
    const sections: Ring[] = [];
    rings.forEach((ring, i) => {
      const prev = rings[i - 1];
      if (!compact && prev && Math.abs(ring[0] - prev[0]) > .028 && prev[3] === ring[3]) {
        sections.push([(ring[0] + prev[0]) / 2, (ring[1] + prev[1]) / 2, (ring[2] + prev[2]) / 2, ring[3]]);
      }
      sections.push(ring);
    });
    sections.forEach(([y, w, d, trim], row) => {
      const dye = new THREE.Color(trim ?? color);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments, a = (u - .5) * Math.PI * 2;
        const nx = Math.sin(a), nz = Math.cos(a);
        if (!row && !side && !compact) hem.push({ nx, nz, lift: 0, exposure: THREE.MathUtils.smoothstep(nz, -.86, .4) });
        const fold = 1 + (.018 + .024 * row / sections.length) * Math.sin(8 * a + 5 * y);
        xyz.push(nx * w * fold, y, nz * d * fold);
        rgb.push(dye.r, dye.g, dye.b);
        uv.push(u, (y + .08) * 2);
        if (row && i) {
          const b = row * (segments + 1) + i, t = b - segments - 1;
          if (side) indices.push(t - 1, t, b, t - 1, b, b - 1);
          else indices.push(t - 1, b - 1, b, t - 1, b, t);
        }
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    const position = new THREE.Float32BufferAttribute(xyz, 3);
    if (!compact) position.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', position);
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += .14;
    super(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .95, side: THREE.DoubleSide, map: side ? null : backPrint(cut, compact),
    }));
    this.name = name;
    this.stride = segments + 1;
    this.hem = hem;
    this.hemY = Math.min(...rings.map(ring => ring[0]));
    if (!compact) this.rest = new Float32Array(xyz);
  }

  // The hip sockets support the sides but never lift them. Only the two
  // samples down each thigh can gather the hem as the knee comes up.
  private fitHem(thighs: THREE.Vector3[]) {
    for (const edge of this.hem) {
      edge.lift = 0;
      for (let j = 0; j < thighs.length; j += 3) {
        const raised = THREE.MathUtils.smoothstep(thighs[j + 1].y, -.125, -.051);
        for (let k = j + 1; k < j + 3; k++) {
          const c = thighs[k];
          const d2 = (edge.nx * .19 - c.x) ** 2 + (edge.nz * .145 - c.z) ** 2;
          const contact = 1 - THREE.MathUtils.smoothstep(d2, .004, .049);
          const lift = (c.y + .12 - 4 * d2) / this.scale.y - this.hemY;
          edge.lift = Math.max(edge.lift, Math.min(.16, lift * contact * raised));
        }
      }
    }
  }

  blow(air: THREE.Vector3, load: number, phase: number, tuck: number, thighs?: THREE.Vector3[]) {
    if (!this.rest) return;
    // Both upper arms and the torso are articulated in rider space.
    const joint = this.side ? this.parent! : this;
    const flow = this.flow.copy(air).applyQuaternion(this.inverse.copy(joint.quaternion).invert());
    const position = this.geometry.getAttribute('position');
    const { x: qx, z: qz } = joint.quaternion;
    const fold = this.side ? 0 : THREE.MathUtils.smoothstep(2 * (qx * qx + qz * qz), .15, .79);
    if (thighs) this.fitHem(thighs);
    for (let i = 0; i < position.count; i++) {
      const x = this.rest[i * 3], y = this.rest[i * 3 + 1], z = this.rest[i * 3 + 2];
      const free = this.side ? THREE.MathUtils.smoothstep(y, .02, .19) : THREE.MathUtils.smoothstep(.35 - y, 0, .41);
      if (!free) continue;
      const column = i % this.stride;
      const a = column * Math.PI * 2 / (this.stride - 1);
      const ripple = Math.sin(phase - 6 * free + 3 * a + this.side)
        + .45 * Math.sin(1.63 * phase - 8 * free - 5 * a);
      const pressure = free * load;
      const size = this.side ? .018 : .047;
      const billow = pressure * size * (1 + .32 * ripple);
      const flutter = pressure * size * ripple;
      // In the tuck the palms rest on the lower back. Keep the fabric under them.
      const pocket = this.side ? 0 : tuck * THREE.MathUtils.smoothstep(z, .025, .12)
        * (1 - THREE.MathUtils.smoothstep(Math.abs(y - .085), .015, .105));
      // Gather the front against the waist as the thighs meet the abdomen.
      const gather = fold * free * THREE.MathUtils.smoothstep(-z, -.04, .11);
      const radius = 1 + flutter * (this.side ? 5 : 2.25) - .15 * pocket - .23 * gather;
      let px = x * radius + flow.x * billow;
      let pz = z * radius + (flow.z * billow + (this.side ? 0 : .029 * pressure)) * (1 - pocket);
      // Move the piping and neighbouring rows together. Don't add the
      // tuck and knee displacements twice on the same patch of cloth.
      const edge = thighs && this.hem[column];
      const lift = edge ? edge.lift * Math.max(0, (.28 - y) / (.28 - this.hemY)) : 0;
      // The front hem presses against the thighs. Keep the stronger vertical
      // flutter on the free back panel and cuffs, clear of the gathered folds.
      const flutterY = (flow.y * billow + flutter * .44) * (edge?.exposure ?? 1) * (1 - THREE.MathUtils.smoothstep(lift, 0, .11));
      const py = y + Math.max(lift, .124 * gather) + flutterY;
      if (edge && thighs && y < .15) {
        // Drape outwards around the shorts at this height. Approximate
        // the rounded thigh section with a parabola in the radial plane.
        const { nx, nz } = edge;
        const sx = px * this.scale.x, sz = pz * this.scale.z;
        let reach = .134;
        for (const centre of thighs) {
          const dy = py * this.scale.y - centre.y;
          const across = (sx - centre.x) * nz - (sz - centre.z) * nx;
          const offset = Math.min(.122, centre.x * nx + centre.z * nz);
          reach = Math.max(reach, offset + .11 - 4.2 * (dy * dy + across * across));
        }
        const ease = Math.max(0, Math.min(.052, reach - sx * nx - sz * nz))
          * (1 - THREE.MathUtils.smoothstep(y, .01, .15));
        px += nx * ease / this.scale.x;
        pz += nz * ease / this.scale.z;
      }
      position.setXYZ(i, px, py, pz);
    }
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

export class RiderShirt {
  readonly body: Fabric;
  readonly sleeves: Fabric[];
  private readonly air = new THREE.Vector3();
  private readonly thighCentres = Array.from({ length: 6 }, () => new THREE.Vector3());
  private readonly torsoInverse = new THREE.Quaternion();
  private phase = 0;
  private cross = 0;

  constructor(private readonly cut: ShirtId, private readonly compact = false) {
    const { loose, sleeve, trim: piping, body } = riderKits[cut];
    const hem = loose ? -.074 : -.047;
    const waist = loose ? .208 : .192;
    const base = cut === 'alpine' || typeof document === 'undefined' ? body : '#ffffff';
    const collar = cut === 'alpine' || cut === 'varsity' ? navy : piping;
    this.body = new Fabric('rider-torso', [
      [.414, .057, .054, collar], [.402, .078, .068, collar], [.391, .121, .084],
      [.36, .193, .108], [.317, .206, .125], [.272, .201, .136], [.22, .189, .139],
      [.17, .18, .135], [.12, .176, .129], [.07, .177, .13], [.02, waist, .138],
      [hem + .019, waist + .008, .143], [hem + .014, waist + .01, .144, piping],
      [hem, waist + .01, .144, piping], [hem - .002, waist + .008, .142, piping],
      [hem + .002, waist + .004, .138, piping],
    ], base, 0, cut, compact);
    const cuff = loose ? .182 : .157;
    this.sleeves = [-1, 1].map(side => new Fabric(side < 0 ? 'left-sleeve' : 'right-sleeve', [
      [-.062, .005, .005], [-.049, .045, .048], [-.026, .065, .067], [0, .075, .077],
      [.05, .078, .08], [cuff - .058, .079, .081], [cuff - .052, .079, .081, piping],
      [cuff - .038, .078, .08, piping], [cuff - .033, .078, .08],
      [cuff - .018, .079, .081], [cuff - .014, .08, .082, piping], [cuff, .08, .082, piping], [cuff + .002, .078, .08, piping], [cuff - .001, .075, .077, piping],
    ], sleeve, side, cut, compact));
  }

  update(speed: number, dt: number, yaw: number, steering: number, tuck: number, reduced: boolean, legs: THREE.Mesh[]) {
    // Rival fabric follows the joints without running the per-vertex wind simulation.
    if (this.compact) return;
    const load = windLoad(speed);
    const step = Math.min(.1, Math.max(0, dt));
    if (!reduced) this.phase += step * (5 + 32 * load) * (riderKits[this.cut].loose ? .84 : 1);
    this.cross += (steering * .45 - this.cross) * (1 - Math.exp(-step * 6));
    // Rotate the slipstream back through the deck during a slide or a 180.
    this.air.set(-this.cross, .15, 1).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
    const pressure = reduced ? 0 : 1.2 * load;
    this.torsoInverse.copy(this.body.quaternion).invert();
    for (let i = 0; i < this.thighCentres.length; i++) {
      const thigh = legs[i < 3 ? 0 : 2];
      this.thighCentres[i].set(0, (i % 3) * .085, 0).applyQuaternion(thigh.quaternion)
        .add(thigh.position).sub(this.body.position).applyQuaternion(this.torsoInverse);
    }
    this.body.blow(this.air, pressure, this.phase, tuck, this.thighCentres);
    for (const sleeve of this.sleeves) sleeve.blow(this.air, pressure, this.phase * 1.17, tuck);
  }
}
