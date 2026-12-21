import * as THREE from 'three';
import { riderKits, type ShirtId } from '../content/rider-kits';
import { windLoad } from '../longboard-wind';
import { bakeLegFolds, type LegPanel } from './rider-folds';

type Ring = [y: number, width: number, depth: number, color?: string];
const navy = '#123344', cream = '#fff3d8', orange = '#fa682f';

// UV print on the cloth itself, so it folds with the back panel in a tuck.
function backPrint(cut: ShirtId, compact: boolean) {
  if (typeof document === 'undefined' || (!riderKits[cut].art.length && cut !== 'varsity')) return null;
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
    const map = side ? null : backPrint(cut, compact);
    const base = map && cut !== 'alpine' ? '#ffffff' : color;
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
      const dye = new THREE.Color(trim ?? base);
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
      vertexColors: true, roughness: .95, side: THREE.DoubleSide, map,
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
    const hold = this.side ? 0 : THREE.MathUtils.smoothstep(tuck, .55, .98);
    if (thighs) this.fitHem(thighs);
    for (let i = 0; i < position.count; i++) {
      const x = this.rest[i * 3], y = this.rest[i * 3 + 1], z = this.rest[i * 3 + 2];
      const free = this.side ? THREE.MathUtils.smoothstep(y, .02, .19) : THREE.MathUtils.smoothstep(.35 - y, 0, .41);
      if (!free) continue;
      const column = i % this.stride;
      const a = column * Math.PI * 2 / (this.stride - 1);
      const ripple = Math.sin(phase - 6 * free + 3 * a + this.side)
        + .45 * Math.sin(1.63 * phase - 8 * free - 5 * a);
      // The palms hold the whole back panel down to the hem. Fade toward
      // the sides and shoulder blades before applying wind in any axis.
      const pinned = hold === 0 ? 0 : hold * THREE.MathUtils.smoothstep(z, -.04, .08)
        * (1 - THREE.MathUtils.smoothstep(y, .125, .275));
      const pressure = free * load * (1 - pinned);
      const size = this.side ? .018 : .047;
      const billow = pressure * size * (1 + .32 * ripple);
      const flutter = pressure * size * ripple;
      // Only indent the fabric directly under the gloves.
      const pocket = pinned === 0 ? 0 : pinned * THREE.MathUtils.smoothstep(z, .025, .12)
        * (1 - THREE.MathUtils.smoothstep(Math.abs(y - .085), .015, .105));
      // Gather the front against the waist as the thighs meet the abdomen.
      const gather = fold * free * THREE.MathUtils.smoothstep(-z, -.04, .11);
      const radius = 1 + flutter * (this.side ? 5 : 2.25) - .15 * pocket - .23 * gather;
      let px = x * radius + flow.x * billow;
      let pz = z * radius + flow.z * billow + (this.side ? 0 : .029 * pressure);
      // Move the piping and neighbouring rows together. Don't add the
      // tuck and knee displacements twice on the same patch of cloth.
      const edge = thighs && this.hem[column];
      const lift = edge ? edge.lift * Math.max(0, (.28 - y) / (.28 - this.hemY)) : 0;
      // The front hem presses against the thighs. Keep the stronger vertical
      // flutter on the free back panel and cuffs, clear of the gathered folds.
      const flutterY = (flow.y * billow + flutter * .44) * (edge?.exposure ?? 1) * (1 - THREE.MathUtils.smoothstep(lift, 0, .11));
      const py = y + Math.max(lift, .124 * gather) + flutterY;
      if (edge && thighs && y < .15) {
        // Drape outwards around the thighs at this height. Approximate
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

// Keep the same waist, knee and inner cuff anchors at both detail levels.
function legFreedom(panel: LegPanel, y: number, radius: number, hem: number) {
  const smooth = THREE.MathUtils.smoothstep;
  if (panel === 'thigh') return smooth(y, .065, .205) * (1 - smooth(y, .23, .337));
  if (panel === 'shin') return smooth(y, .07, .18) * (.56 + .44 * smooth(y, .19, hem)) * smooth(radius, .045, .078);
  return smooth(y, .065, hem) * smooth(radius, .057, .092);
}

/** Bake a travelling fold and two wind directions into the compact mesh.
 * The GPU combines them without rebuilding normals or uploading vertices. */
class RivalLegFabric {
  private readonly flow = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private readonly delay: number;

  constructor(private readonly leg: THREE.Mesh, count: number, right: boolean, panel: LegPanel, hem: number) {
    const geometry = leg.geometry;
    const p = geometry.getAttribute('position');
    const targets = Array.from({ length: 4 }, () => new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    const [sine, cosine, windX, windZ] = targets;
    this.delay = (right ? 1.8 : 0) - (panel === 'shin' ? 2.6 : 0);
    const amplitude = panel === 'shorts' ? 1 : panel === 'shin' ? .78 : .61;
    for (let i = 0; i < count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i) + (panel === 'shin' ? 0 : .005);
      const radius = Math.hypot(x, z);
      const free = amplitude * legFreedom(panel, y, radius, hem);
      if (!free) continue;
      const nx = x / radius, nz = z / radius;
      const phase = 2.1 * nx + .8 * nz - 21 * y;
      const s = free * Math.sin(phase), c = free * Math.cos(phase);
      sine.setXYZ(i, .011 * nx * c, .025 * s, .011 * nz * c);
      cosine.setXYZ(i, -.011 * nx * s, .025 * c, -.011 * nz * s);
      windX.setX(i, .017 * free);
      windZ.setZ(i, .017 * free);
    }
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += .06;
    // The pose folds are appended after these four wind targets in attachLeg.
    geometry.morphAttributes.position = targets;
  }

  blow(air: THREE.Vector3, pressure: number, phase: number) {
    const weights = this.leg.morphTargetInfluences!;
    if (!pressure) {
      weights.fill(0, 0, 4);
      return;
    }
    const flow = this.flow.copy(air).applyQuaternion(this.inverse.copy(this.leg.quaternion).invert());
    const t = phase + this.delay;
    const gust = pressure * (.82 + .18 * Math.sin(.53 * t));
    weights[0] = pressure * Math.cos(t);
    weights[1] = pressure * Math.sin(t);
    weights[2] = gust * flow.x;
    weights[3] = gust * flow.z;
  }
}

/** The cloth shares each leg's draw call. Keep the skin and inner cuffs fixed. */
class LegFabric {
  private readonly rest: Float32Array;
  private readonly freedom: Float32Array;
  private readonly nx: Float32Array;
  private readonly nz: Float32Array;
  private readonly flow = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private readonly shoeUp = new THREE.Vector3();
  private moving = false;

  constructor(private readonly leg: THREE.Mesh, count: number, private readonly right: boolean,
    private readonly panel: LegPanel, hem: number) {
    const geometry = leg.geometry;
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    position.setUsage(THREE.DynamicDrawUsage);
    (geometry.getAttribute('normal') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += .09;
    this.rest = new Float32Array(position.array.subarray(0, count * 3));
    this.freedom = new Float32Array(count);
    this.nx = new Float32Array(count);
    this.nz = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i) + (panel === 'shin' ? 0 : .005);
      const radius = Math.hypot(x, z);
      this.nx[i] = x / radius;
      this.nz[i] = z / radius;
      this.freedom[i] = legFreedom(panel, y, radius, hem);
    }
  }

  blow(air: THREE.Vector3, pressure: number, phase: number, shoes: THREE.Mesh[]) {
    const shin = this.panel === 'shin';
    if (!pressure && !this.moving && !shin) return;
    this.moving = pressure > 0;
    const flow = this.flow.copy(air).applyQuaternion(this.inverse.copy(this.leg.quaternion).invert());
    if (shin) {
      const shoe = shoes[this.right ? 1 : 0];
      this.inverse.multiply(shoe.quaternion);
      this.shoeUp.set(0, 1, 0).applyQuaternion(this.inverse);
    }
    const position = this.leg.geometry.getAttribute('position') as THREE.BufferAttribute;
    // A slow gust moves the whole opening. Smaller folds travel down each leg
    // with a different delay, strongest on the side sheltered from the wind.
    const time = (this.right ? phase * .94 + 1.8 : phase) - (this.panel === 'shin' ? 2.6 : 0);
    const gust = .7 * Math.sin(.52 * time) + .3 * Math.sin(.83 * time + .6);
    const cross = .012 * Math.sin(.69 * time + .9) + .006 * Math.sin(1.21 * time);
    const short = this.panel === 'shorts';
    const strength = pressure * (short ? 1 : this.panel === 'shin' ? .78 : .61);
    for (let i = 0; i < this.freedom.length; i++) {
      const free = this.freedom[i];
      if (!free) continue;
      const x = this.rest[3*i], y = this.rest[3*i+1], z = this.rest[3*i+2];
      const nx = this.nx[i], nz = this.nz[i];
      const lee = nx * flow.x + nz * flow.z;
      const across = nx * flow.z - nz * flow.x;
      const wave = time - y * 21 + 2.4 * across;
      const ripple = .72 * Math.sin(wave) + .28 * Math.sin(1.73 * wave + 3 * lee + nx);
      const load = strength * free;
      const flutter = load * (.83 + .31 * lee) * ripple;
      const radius = 1 + .12 * flutter + .04 * load * (1 + gust);
      const trail = load * (.024 + .009 * gust);
      const sway = load * cross;
      const lift = (short ? .026 : .02) * flutter + .012 * load * gust + .48 * flow.y * trail;
      let px = x * radius + flow.x * trail + flow.z * sway;
      let pz = z * radius + flow.z * trail - flow.x * sway;
      // Limit the windward compression so the fabric cannot fold through the leg.
      const clearance = x * nx + z * nz - (shin ? .025 : .029);
      const push = Math.max(0, clearance - px * nx - pz * nz);
      px += push * nx;
      pz += push * nz;
      let py = y + lift;
      if (shin && y > .2) {
        // Let the shoe emerge from the wide opening, but keep the rim above
        // the sole as the ankle flexes. The rig places it .39 m down the shin.
        const up = this.shoeUp;
        const height = px * up.x + (py - .39) * up.y + pz * up.z;
        const gather = Math.max(0, -.049 - height) * THREE.MathUtils.smoothstep(y, .2, .32);
        px += gather * up.x;
        py += gather * up.y;
        pz += gather * up.z;
      }
      position.setXYZ(i, px, py, pz);
    }
    position.clearUpdateRanges();
    position.addUpdateRange(0, this.rest.length);
    position.needsUpdate = true;
    this.leg.geometry.computeVertexNormals();
  }
}

export class RiderClothing {
  readonly body: Fabric;
  readonly sleeves: Fabric[];
  private readonly panels: (LegFabric | RivalLegFabric)[] = [];
  private blowing = false;
  private readonly air = new THREE.Vector3();
  private readonly thighCentres = Array.from({ length: 6 }, () => new THREE.Vector3());
  private readonly torsoInverse = new THREE.Quaternion();
  private phase = 0;
  private cross = 0;

  constructor(private readonly cut: ShirtId, private readonly compact = false) {
    const { loose, sleeve, trim: piping, body } = riderKits[cut];
    // Unique shirts keep a tightly grouped pack from fluttering in unison.
    if (compact) this.phase = Object.keys(riderKits).indexOf(cut) * 2.4;
    const hem = loose ? -.074 : -.047;
    const waist = loose ? .208 : .192;
    const collar = cut === 'alpine' || cut === 'varsity' ? navy : piping;
    this.body = new Fabric('rider-torso', [
      [.414, .057, .054, collar], [.402, .078, .068, collar], [.391, .121, .084],
      [.36, .193, .108], [.317, .206, .125], [.272, .201, .136], [.22, .189, .139],
      [.17, .18, .135], [.12, .176, .129], [.07, .177, .13], [.02, waist, .138],
      [hem + .019, waist + .008, .143], [hem + .014, waist + .01, .144, piping],
      [hem, waist + .01, .144, piping], [hem - .002, waist + .008, .142, piping],
      [hem + .002, waist + .004, .138, piping],
    ], body, 0, cut, compact);
    const cuff = loose ? .182 : .157;
    this.sleeves = [-1, 1].map(side => new Fabric(side < 0 ? 'left-sleeve' : 'right-sleeve', [
      [-.062, .005, .005], [-.049, .045, .048], [-.026, .065, .067], [0, .075, .077],
      [.05, .078, .08], [cuff - .058, .079, .081], [cuff - .052, .079, .081, piping],
      [cuff - .038, .078, .08, piping], [cuff - .033, .078, .08],
      [cuff - .018, .079, .081], [cuff - .014, .08, .082, piping], [cuff, .08, .082, piping], [cuff + .002, .078, .08, piping], [cuff - .001, .075, .077, piping],
    ], sleeve, side, cut, compact));
  }

  attachLeg(leg: THREE.Mesh, count: number, right: boolean, panel: LegPanel, hem: number) {
    const Panel = this.compact ? RivalLegFabric : LegFabric;
    this.panels.push(new Panel(leg, count, right, panel, hem));
    bakeLegFolds(leg, panel, right, { count, hem, compact: this.compact });
  }

  update(speed: number, dt: number, yaw: number, steering: number, tuck: number, reduced: boolean,
    legs: THREE.Mesh[], shoes: THREE.Mesh[], windDetail: number) {
    const enabled = !reduced && speed > 1 && windDetail > 0;
    if (this.compact && !enabled && !this.blowing) return;
    this.blowing = enabled;
    const load = windLoad(speed);
    const step = Math.min(.1, Math.max(0, dt));
    if (!reduced) this.phase += step * (5 + 32 * load) * (riderKits[this.cut].loose ? .84 : 1);
    this.cross += (steering * .45 - this.cross) * (1 - Math.exp(-step * 6));
    // Rotate the slipstream back through the deck during a slide or a 180.
    this.air.set(-this.cross, .15, 1).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
    const pressure = reduced ? 0 : 1.2 * load * windDetail;
    for (const panel of this.panels) panel.blow(this.air, pressure, this.phase * .84, shoes);
    if (this.compact) return;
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
