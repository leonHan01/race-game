import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import compact from './generated/rider.json';
import player from './generated/rider-player.json';
import { riderKits, pantsColors, type PantsColor, type PantsLength, type RiderGear } from '../content/rider-kits';
import { RiderClothing } from './rider-clothing';
import { bakeLegFolds, fitLegFolds } from './rider-folds';
import { calfTattoo, tattooMaterial, tattooUV, type Tattoo } from './rider-tattoos';
import { HelmetRibbons, mirrorVisor } from './helmet-ribbons';
import { ribbonPrint } from './ribbon-print';
import { helmets, type HelmetChoice } from '../content/helmets';
import { LIVERIES, type RiderOutfit } from '../settings';

type Pigment = keyof typeof palette;
type Dye = 'paint' | 'accent' | 'pants' | 'shell' | 'shellTrim' | keyof RiderGear;
type DyeRange = { start: number; count: number; pigment: Dye };
type GearRoles = Partial<Record<Pigment, Dye>>;
const helmetRoles: GearRoles = { paint: 'shell', accent: 'shellTrim' };
const shoeRoles: GearRoles = { suit: 'shoe', panel: 'helmet', accent: 'shoeStripe' };
type Ring = readonly [height: number, width: number, depth: number, offset?: number];
const palette = {
  suit: '#213340', paint: LIVERIES[0].color, accent: LIVERIES[0].accent, rubber: '#101a24',
  trim: '#788e9c', chalk: '#f2f3e9', panel: '#354e60',
  skin: '#cd8966', pants: '#213340', stripe: '#207275', binding: '#fff3d8', navy: '#123344', cream: '#fff3d8',
};

// Blender exports each finish separately so livery changes can use the same
// per-vertex roles as the articulated limbs. Positions are in 10 µm units.
function pattern({ p, n, i }: typeof compact.visor[number]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.scale(.00001, .00001, .00001);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  geometry.normalizeNormals();
  geometry.setIndex(i);
  return geometry;
}

function equipment(patches: typeof compact.shell, mirror = false): [THREE.BufferGeometry, Pigment][] {
  return patches.map(patch => {
    if (!Object.hasOwn(palette, patch.role)) throw new Error(`Unknown rider finish: ${patch.role}`);
    const geometry = pattern(patch);
    if (mirror) {
      // Geometry owns its index copy. Reverse winding after reflecting across X.
      geometry.scale(-1, 1, 1);
      const indices = geometry.index!.array;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i]; indices[i] = indices[i + 1]; indices[i + 1] = a;
      }
    }
    return [geometry, patch.role as Pigment];
  });
}

/** Share the seam on closed rings so normals stay smooth when the fabric moves. */
function contour(rings: readonly Ring[], segments = 16, from = -Math.PI, arc = Math.PI * 2,
  finish: 'open' | 'split' | 'capped' = 'open') {
  const positions: number[] = [], indices: number[] = [];
  const stride = finish !== 'split' && arc === Math.PI * 2 ? segments : segments + 1;
  rings.forEach(([y, x, z, offset = 0]) => {
    for (let j = 0; j < stride; j++) {
      const angle = from + j / segments * arc;
      positions.push(Math.sin(angle) * x, y, offset - Math.cos(angle) * z);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < segments; j++) {
    const a = i * stride + j, next = i * stride + (j + 1) % stride;
    indices.push(a, a + stride, next, next, a + stride, next + stride);
  }
  if (finish === 'capped') {
    const last = rings.length - 1, top = last * stride, centre = positions.length / 3;
    positions.push(0, rings[0][0], rings[0][3] ?? 0, 0, rings[last][0], rings[last][3] ?? 0);
    for (let j = 0; j < segments; j++) {
      const next = (j + 1) % stride;
      indices.push(centre, j, next, centre + 1, top + next, top + j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type Pieces = [THREE.BufferGeometry, Pigment][];

function riderHips(detailed: boolean, leathers: boolean): Pieces {
  // One continuous seat on compact riders too, without separate hip pads.
  const pieces: Pieces = detailed ? equipment(player.pelvis) : [
    [contour([
      [-.114, .049, .055, .006], [-.1, .112, .085, .01], [-.081, .15, .105, .014],
      [-.055, .17, .115, .016], [-.028, .172, .116, .015], [.004, .158, .111, .01],
      [.03, .141, .105, .008], [.058, .123, .096, .003], [.082, .078, .065],
    ], 24, -Math.PI, 2 * Math.PI, 'capped'), 'suit'],
    [contour([[.038, .139, .105, .007], [.06, .126, .098, .003]], 24), 'rubber'],
  ];
  const smooth = THREE.MathUtils.smoothstep;
  for (const patch of pieces) {
    if (patch[1] !== 'suit') continue;
    if (!leathers) patch[1] = 'pants';
    const geometry = patch[0];
    const p = geometry.attributes.position;
    // +Z faces the chase camera. Round the fabric over each thigh root and
    // draw the centre seam inward, fading out before the waistband and cap.
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i);
      const rear = smooth(z, .028, .095) * smooth(y, -.108, -.068) * (1 - smooth(y, -.035, .044));
      if (!rear) continue;
      const fullness = 1 - smooth(Math.abs(x - .074), 0, .078);
      const seam = 1 - smooth(x, 0, .046);
      p.setZ(i, z + rear * (.021 * fullness - .016 * seam));
      p.setY(i, y - rear * .009 * fullness * (1 - smooth(y, -.08, -.032)));
    }
    // Keep the exported normals where the fabric meets the separate belt and underside.
    const original = geometry.attributes.normal;
    geometry.deleteAttribute('normal');
    geometry.computeVertexNormals();
    if (detailed) {
      const n = geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        if (p.getZ(i) < 0 || p.getY(i) <= -.108 || p.getY(i) >= .048) {
          n.setXYZ(i, original.getX(i), original.getY(i), original.getZ(i));
        }
      }
    }
  }
  return pieces;
}

// Bake a soft fold shadow into the current dye, including after a kit change.
function shadeSeat(geometry: THREE.BufferGeometry) {
  const { position: p, color } = geometry.attributes;
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < .075 || Math.abs(p.getX(i)) > .001) continue;
    const y = p.getY(i);
    const light = 1 - .36 * smooth(y, -.105, -.074) * (1 - smooth(y, -.026, .034));
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
  }
}

// Sample the cloth and its side stripe at the same heights through a crease.
function foldRows(rows: Ring[], detailed: boolean, end: number): Ring[] {
  if (!detailed) return rows;
  const result: Ring[] = [];
  for (const row of rows) {
    const prev = result.at(-1);
    if (prev && prev[0] < end) {
      const steps = Math.ceil((row[0] - prev[0]) / .018);
      for (let j = 1; j < steps; j++) {
        const mix = (i: number) => THREE.MathUtils.lerp(prev[i] ?? 0, row[i] ?? 0, j / steps);
        result.push([mix(0), mix(1), mix(2), mix(3)]);
      }
    }
    result.push(row);
  }
  return result;
}

// Keep all cloth patches together at the start of the merged thigh buffer.
// The last ring turns back into the leg to close the hem in a deep tuck.
function shorts(hem: number, right: boolean, detailed: boolean): Pieces {
  const fabric = detailed ? 28 : 14;
  const stripe = right ? -1.78 : 1.36;
  const flare = foldRows([
    [.075, .094, .103], [.13, .098, .106, -.004], [.18, .103, .109, -.005],
    [hem - .045, .108, .114, -.005], [hem - .017, .114, .119, -.005],
  ], detailed, hem);
  return [
    [contour([[-.076, .009, .01], [-.056, .055, .063], [-.023, .08, .088],
      [.022, .087, .097], ...flare, [hem, .113, .118, -.005], [hem - .004, .05, .054, -.005]], fabric), 'pants'],
    [contour(flare.map(([y, w, d, z]) => [y, w + .002, d + .002, z]), 5, stripe, .42), 'stripe'],
    [contour([[hem - .018, .116, .121, -.005], [hem - .01, .116, .121, -.005]], fabric), 'binding'],
  ];
}

// Round the fabric over the hinge within the thigh mesh. Both tubes overlap
// this fold so a deep knee bend never exposes an open end.
const trouserHem = .354;
function trousers(right: boolean, detailed: boolean): [Pieces, Pieces] {
  const segments = detailed ? 24 : 12;
  const side = right ? -1.78 : 1.36;
  const stripe = (rows: Ring[]) => contour(rows.map(([y, w, d, z]) => [y, w + .002, d + .002, z]), 5, side, .42);
  const thigh = foldRows([
    [.066, .095, .105], [.111, .102, .109], [.154, .107, .113, -.003],
    [.202, .11, .115, -.004], [.244, .109, .113, -.004], [.278, .103, .106],
    [.301, .095, .099], [.315, .097, .099], [.341, .09, .094], [.37, .084, .088],
  ], detailed, .34);
  const shin = foldRows([
    [.043, .082, .085], [.066, .086, .091], [.088, .083, .09], [.107, .081, .088], [.14, .088, .096],
    [.177, .093, .101], [.215, .092, .097], [.25, .09, .094],
    [.283, .095, .099], [.305, .09, .095], [.33, .098, .103], [trouserHem, .096, .1],
  ], detailed, .14);
  return [[
    [contour([[-.076, .009, .01], [-.056, .055, .063], [-.023, .08, .088], [.022, .088, .097],
      ...thigh, [.394, .081, .084], [.41, .075, .079]], segments), 'pants'],
    [stripe(thigh), 'stripe'],
  ], [
    [contour([[0, .074, .077], [.024, .08, .083], ...shin,
      [trouserHem - .003, .037, .04], [.395, .037, .04], [.414, .027, .029]], segments), 'pants'],
    [stripe(shin), 'stripe'],
    [contour([[.336, .1, .105], [.346, .099, .104]], segments), 'binding'],
  ]];
}

function bareThigh(hem: number, skin: number): Pieces {
  return [
    [contour([[hem - .032, .073, .081, -.005], [hem, .067, .072, -.005],
      [.316, .059, .063], [.361, .054, .057], [.41, .052, .055]], skin), 'skin'],
  ];
}

function tattooed(rings: readonly Ring[], segments: number, id: Tattoo, right: boolean) {
  const geometry = contour(rings, segments, -Math.PI, 2 * Math.PI, 'split');
  tattooUV(geometry, segments, id, right);
  return geometry;
}

function calf(skin: number, outfit: RiderOutfit, right: boolean): Pieces {
  return [
    [tattooed([[0, .055, .057], [.064, .058, .061, .003], [.099, .061, .066, .008],
      [.132, .062, .068, .012], [.16, .06, .065, .012], [.197, .054, .059, .01],
      [.236, .048, .052, .007], [.28, .042, .046, .004], [.316, .039, .043]], skin, calfTattoo(outfit, right), right), 'skin'],
    [contour([[.26, .045, .049, .005], [.263, .048, .052, .005], [.276, .047, .051, .005],
      [.314, .042, .045, .003], [.359, .04, .043], [.394, .041, .043], [.418, .028, .03]], skin), 'cream'],
    [contour([[.28, .048, .052, .005], [.293, .046, .05, .005]], skin), 'stripe'],
    [contour([[.297, .046, .049, .004], [.303, .045, .048, .004]], skin), 'navy'],
  ];
}

function bareForearm(detailed: boolean, right: boolean): Pieces {
  const skin = detailed ? 24 : 12;
  const cuff = detailed ? 20 : 10;
  return [
    [tattooed([[0, .037, .039], [.044, .043, .045], [.074, .046, .048],
      [.103, .044, .046, -.002], [.148, .038, .041, -.004], [.187, .033, .036, -.003],
      [.224, .029, .033], [.254, .028, .03], [.28, .027, .03]], skin, right ? 'dagger' : 'tide', right), 'skin'],
    [contour([[.228, .031, .035], [.236, .033, .036], [.272, .032, .034], [.282, .029, .032]], cuff), 'rubber'],
  ];
}

function oval(x: number, y: number, z: number, at: readonly [number, number, number] = [0, 0, 0]) {
  return new THREE.SphereGeometry(1, 12, 8).scale(x, y, z).translate(...at);
}

/** One vertex-colored draw per articulated part, instead of a draw for every seam. */
export class RiderModel {
  readonly root = new THREE.Group();
  readonly pelvis: THREE.Mesh;
  readonly torso: THREE.Mesh;
  readonly clothing?: RiderClothing;
  readonly neck: THREE.Mesh;
  readonly helmet = new THREE.Group();
  readonly legs: THREE.Mesh[] = [];
  readonly arms: THREE.Mesh[] = [];
  readonly knees: THREE.Mesh[] = [];
  readonly elbows: THREE.Mesh[] = [];
  readonly shoes: THREE.Mesh[] = [];
  readonly gloves: THREE.Mesh[] = [];
  private readonly dyes = new Map<THREE.BufferGeometry, DyeRange[]>();
  private liveryIndex = -1;

  private readonly helmetFollowsPaint: boolean;
  private readonly ribbons?: HelmetRibbons;
  private pantsColor: PantsColor = 'auto';

  constructor(color?: string, private readonly outfit: RiderOutfit = 'leathers', private readonly detailed = true, shared?: RiderModel,
    pantsLength: PantsLength = 'short', choice?: HelmetChoice, private readonly tattoos = true) {
    // Shared arms carry their own skin material and texture coordinates.
    if (shared && (detailed || shared.detailed || shared.tattoos !== tattoos
      || (shared.outfit === 'leathers') !== (outfit === 'leathers'))) shared = undefined;
    const kit = detailed ? player : compact;
    const kitColors = outfit === 'leathers' ? undefined : riderKits[outfit];
    const helmet = choice?.style ?? 'match';
    this.helmetFollowsPaint = !kitColors && helmet === 'match';
    const colors = { ...palette, ...kitColors?.gear, paint: color ?? palette.paint,
      shell: helmets[helmet].shell || (kitColors?.gear.helmet ?? color ?? palette.paint),
      shellTrim: helmets[helmet].trim || (kitColors?.gear.helmetStripe ?? palette.accent) };
    if (kitColors) {
      colors.pants = kitColors.shorts;
      colors.stripe = kitColors.stripe;
      colors.binding = outfit === 'alpine' ? palette.cream : kitColors.trim;
    }
    this.root.name = 'downhill-athlete';
    this.helmet.name = 'full-face-helmet';
    if (choice?.ribbons) {
      this.ribbons = new HelmetRibbons(detailed, undefined, choice);
      this.ribbons.setColors(colors.shell, colors.shellTrim);
      // Keep the moving cloth outside the rigid helmet meshes copied by AI templates.
      const mount = new THREE.Group();
      const streamers = new THREE.Mesh(this.ribbons.geometry, new THREE.MeshStandardMaterial({
        map: ribbonPrint(), vertexColors: true, roughness: .55, metalness: .06, side: THREE.DoubleSide,
      }));
      streamers.name = 'helmet-ribbons';
      mount.add(streamers);
      this.helmet.add(mount);
    }
    const suit = shared?.pelvis.material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .06 });
    const skin = kitColors && tattoos ? shared?.arms[0].material ?? tattooMaterial() : undefined;
    const part = (name: string, pieces: [THREE.BufferGeometry, Pigment][], parent: THREE.Object3D = this.root,
      material = suit, gear?: GearRoles) => {
      const inked = skin && pieces.some(([patch, pigment]) => pigment === 'skin' && patch.hasAttribute('uv'));
      const ranges: DyeRange[] = [];
      let start = 0;
      // Keep indexed patches so posing and recoloring do not require a vertex per triangle corner.
      const geometries = pieces.map(([geometry, pigment]) => {
        // Wrist cuffs and socks in the same draw sample white, keeping their vertex colours.
        if (!inked) geometry.deleteAttribute('uv');
        else if (pigment !== 'skin') {
          geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
        }
        // Record the kit role so a shared AI mesh gets its own colors on copy.
        const dye = gear?.[pigment] ?? (pigment === 'paint' || pigment === 'accent' || pigment === 'pants' ? pigment : undefined);
        const color = new THREE.Color(colors[dye ?? pigment]);
        const count = geometry.getAttribute('position').count;
        if (dye) ranges.push({ start, count, pigment: dye });
        start += count;
        const values = new Float32Array(count * 3);
        for (let i = 0; i < values.length; i += 3) color.toArray(values, i);
        geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
        return geometry;
      });
      const geometry = mergeGeometries(geometries)!; geometries.forEach(item => item.dispose());
      const mesh = new THREE.Mesh(geometry, inked ? skin : material); mesh.name = name; parent.add(mesh);
      if (ranges.length) this.dyes.set(geometry, ranges);
      return mesh;
    };
    this.pelvis = part('rider-pelvis', riderHips(detailed, outfit === 'leathers'));
    shadeSeat(this.pelvis.geometry);
    if (outfit === 'leathers') {
      this.torso = part('rider-torso', equipment(kit.jacket));
    } else {
      this.clothing = new RiderClothing(outfit, !detailed);
      this.torso = this.clothing.body;
      this.root.add(this.torso);
    }
    // The collar and shoulder anchors use this same pattern scale in RiderRig.
    this.torso.scale.set(.91, 1.12, .96);
    const addPants = (side: string, right: boolean) => {
      const segments = detailed ? 24 : 12;
      const long = pantsLength === 'long';
      const hem = kitColors!.loose ? .284 : .266;
      const [upper, lower] = long ? trousers(right, detailed) : [shorts(hem, right, detailed), calf(segments, outfit, right)];
      const knee: Pieces = long ? [[oval(.083, .082, .086, [0, .41, 0]), 'pants']] : bareThigh(hem, segments);
      const thigh = part(side + '-thigh', [...upper, ...knee]);
      const shin = part(side + '-shin', lower);
      this.legs.push(thigh, shin);
      const count = (patches: Pieces) => patches.reduce((n, [patch]) => n + patch.getAttribute('position').count, 0);
      this.clothing!.attachLeg(thigh, count(upper), right, long ? 'thigh' : 'shorts', hem);
      if (long) this.clothing!.attachLeg(shin, count(lower), right, 'shin', trouserHem);
    };
    // Overlap the open limb ends through the full bend. Long trousers
    // already have a rounded knee sewn into the thigh mesh.
    const joint = (name: string, x: number, y: number, z: number) => {
      const surface = new THREE.SphereGeometry(1, detailed ? 24 : 12, detailed ? 16 : 8);
      return part(name, [[surface.scale(x, y, z), kitColors ? 'skin' : 'suit']]);
    };
    const separateKnee = !kitColors || pantsLength === 'short';
    const knee = (side: string) => !detailed && !kitColors
      ? joint(side + '-knee', .063, .071, .066)
      : joint(side + '-knee', .057, .066, .060);
    // Compact riders share rigid equipment, keeping outfit, pose and driver colors independent.
    if (shared) {
      const copy = (part: THREE.Mesh, parent = this.root) => {
        let geometry = part.geometry;
        const ranges = shared.dyes.get(geometry);
        if (ranges) {
          geometry = new THREE.BufferGeometry();
          geometry.setIndex(part.geometry.index);
          for (const [key, attribute] of Object.entries(part.geometry.attributes)) {
            geometry.setAttribute(key, key === 'color' ? attribute.clone() : attribute);
          }
          this.dyes.set(geometry, ranges);
        }
        const mesh = new THREE.Mesh(geometry, part.material);
        mesh.name = part.name;
        parent.add(mesh);
        return mesh;
      };
      this.neck = copy(shared.neck);
      this.root.add(this.helmet);
      for (const part of shared.helmet.children) if (part instanceof THREE.Mesh) copy(part, this.helmet);
      for (let i = 0; i < 2; i++) {
        const thigh = shared.legs[2*i], shin = shared.legs[2*i+1];
        const side = i ? 'right' : 'left';
        if (kitColors) addPants(side, i === 1);
        else this.legs.push(copy(thigh), copy(shin));
        // The first rival may wear the other trouser length.
        if (separateKnee) this.knees.push(shared.knees[i] ? copy(shared.knees[i]) : knee(side));
        const arm = copy(shared.arms[2*i]);
        if (this.clothing) arm.add(this.clothing.sleeves[i]);
        this.arms.push(arm, copy(shared.arms[2*i+1]));
        this.elbows.push(copy(shared.elbows[i]));
        this.shoes.push(copy(shared.shoes[i]));
        this.gloves.push(copy(shared.gloves[i]));
      }
      this.recolor(colors);
      return;
    }
    this.neck = part('rider-neck', [
      [contour([[0, .055, .05], [.035, .049, .045], [.09, .047, .043], [.12, .051, .047]], 12), 'suit'],
    ]);
    this.root.add(this.helmet);
    part('helmet-shell', equipment(kit.shell), this.helmet,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .14 }), helmetRoles);
    const lens = pattern(kit.visor[0]);
    mirrorVisor(lens);
    const visor = new THREE.Mesh(lens, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .48, roughness: .16 }));
    visor.name = 'smoked-wraparound-visor'; this.helmet.add(visor);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 'left' : 'right';
      if (kitColors) addPants(side, i === 1);
      else {
        this.legs.push(part(`${side}-thigh`, detailed ? equipment(player.thigh, i === 1) : [
          [contour([[0, .079, .083], [.07, .089, .094], [.20, .082, .084], [.34, .062, .067], [.41, .057, .06]]), 'suit'],
          [contour([[.045, .091, .096], [.09, .092, .097], [.25, .078, .08], [.33, .067, .072]], 5, i ? -2.0 : 1.1, .9), 'paint'],
          [contour([[.21, .085, .087], [.235, .081, .083]], 7, i ? -2.28 : .84, 1.44), 'accent'],
          [oval(.081, .085, .085, [0, .025, 0]), 'suit'],
        ]));
        this.legs.push(part(`${side}-shin`, detailed ? equipment(player.shin) : [
          [contour([[0, .061, .064], [.08, .07, .074], [.20, .063, .066], [.32, .045, .049], [.39, .04, .043]]), 'suit'],
          [contour([[.08, .073, .077], [.22, .063, .066], [.30, .048, .054]], 5, -1.15, 2.3), 'paint'],
          [contour([[.27, .055, .061], [.292, .052, .057]]), 'accent'],
          [contour([[.301, .051, .056], [.311, .049, .054]]), 'paint'],
        ]));
        if (detailed) {
          bakeLegFolds(this.legs[2*i], 'thigh', i === 1, { leather: true });
          bakeLegFolds(this.legs[2*i+1], 'shin', i === 1, { leather: true });
        }
      }
      if (separateKnee) this.knees.push(knee(side));
      if (this.clothing) {
        const arm = part(`${side}-upper-arm`, [
          [tattooed([[0, .054, .059], [.14, .055, .057], [.18, .052, .054],
            [.22, .047, .05], [.26, .041, .044], [.29, .039, .042]], detailed ? 24 : 12, 'band', i === 1), 'skin'],
        ]);
        arm.add(this.clothing.sleeves[i]);
        this.arms.push(arm);
      } else this.arms.push(part(`${side}-upper-arm`, detailed ? equipment(player.upper) : [
        [contour([[0, .055, .059], [.055, .065, .068], [.14, .055, .057], [.24, .042, .044], [.29, .039, .042]]), 'paint'],
        [oval(.071, .075, .073, [0, .023, 0]), 'paint'],
        [contour([[.107, .062, .065], [.121, .061, .064]]), 'suit'],
        [oval(.048, .059, .017, [0, .032, -.061]), 'rubber'],
        [oval(.037, .047, .014, [0, .032, -.067]), 'panel'],
        [contour([[.078, .065, .068], [.107, .062, .065]]), 'accent'],
        [contour([[.15, .056, .059], [.24, .044, .046], [.29, .041, .044]], 6, 1.4, 2.9), 'suit'],
      ]));
      this.arms.push(part(`${side}-forearm`, this.clothing ? bareForearm(detailed, i === 1) : detailed ? equipment(player.forearm) : [
        [contour([[0, .042, .044], [.075, .052, .054], [.16, .043, .045], [.25, .029, .033], [.28, .028, .031]]), 'suit'],
        [contour([[.035, .05, .052], [.085, .054, .057], [.19, .041, .044]], 7, -1.25, 2.5), 'paint'],
        [contour([[.216, .034, .038], [.246, .031, .035]]), 'accent'],
      ]));
      this.elbows.push(joint(side + '-elbow', .042, .048, .045));
      this.shoes.push(part(`${side}-foot`, equipment(kit.shoe), this.root, suit, kitColors ? shoeRoles : undefined));
      this.gloves.push(part(`${side}-slide-glove`, detailed ? equipment(player.glove, i === 1) : [
        [oval(.043, .031, .058), 'suit'],
        [oval(.041, .026, .029, [0, -.001, -.046]), 'suit'],
        [oval(.015, .019, .038, [i ? -.039 : .039, -.002, .005]), 'suit'],
        [oval(.04, .012, .03, [0, .028, -.011]), 'accent'],
        ...[-.02, 0, .02].map(x => [oval(.006, .003, .017, [x, .024, -.047]), 'rubber'] as [THREE.BufferGeometry, Pigment]),
        [new THREE.CylinderGeometry(.041, .042, .014, 12).translate(0, -.038, -.012), 'paint'],
        [new THREE.CylinderGeometry(.026, .026, .008, 12).rotateX(Math.PI / 2).translate(0, 0, .057), 'rubber'],
      ]));
    }
  }

  updateWind(speed: number, steering: number, yaw: number, dt: number, tuck: number, reduced: boolean, detail = 1) {
    this.clothing?.update(speed, dt, yaw, steering, tuck, reduced, this.legs, this.shoes, detail);
    if (this.detailed || this.clothing) {
      const strength = this.detailed ? 1 : reduced ? 0 : detail * THREE.MathUtils.smoothstep(speed, 1, 4);
      fitLegFolds(this.torso, this.legs, strength);
    }
    this.ribbons?.update(speed, steering, yaw + this.helmet.rotation.y, dt, reduced);
  }

  helmetSmokePoint(target: THREE.Vector3, outward?: THREE.Vector3, side: -1 | 1 = 1) {
    // Just outside the chin bar, below the visor. The head turns independently of the torso.
    const helmet = this.helmet;
    helmet.localToWorld(target.set(side * .07, -.086, this.detailed ? -.112 : -.132));
    outward?.set(side, 0, 0).transformDirection(helmet.matrixWorld);
    return target;
  }

  setPantsColor(id: PantsColor) {
    if (this.outfit === 'leathers' || this.pantsColor === id) return;
    this.pantsColor = id;
    this.recolor({ pants: pantsColors[id].color || riderKits[this.outfit].shorts });
  }

  setLivery(index: number) {
    if (this.liveryIndex === index) return;
    this.liveryIndex = index;
    const { color, accent } = LIVERIES[index];
    if (this.outfit === 'leathers') this.ribbons?.setColors(color, accent);
    this.recolor({ paint: color, accent, ...(this.helmetFollowsPaint ? { shell: color, shellTrim: accent } : {}) });
  }

  private recolor(colors: Partial<Record<Dye, string>>) {
    const c = new THREE.Color();
    for (const [geometry, ranges] of this.dyes) {
      const attribute = geometry.getAttribute('color') as THREE.BufferAttribute;
      let changed = false;
      for (const { start, count, pigment } of ranges) {
        const color = colors[pigment];
        if (!color) continue;
        if (!changed) attribute.clearUpdateRanges();
        changed = true;
        c.set(color);
        for (let i = start; i < start + count; i++) attribute.setXYZ(i, c.r, c.g, c.b);
        attribute.addUpdateRange(start * 3, count * 3);
      }
      if (changed) {
        if (geometry === this.pelvis.geometry) shadeSeat(geometry);
        attribute.needsUpdate = true;
      }
    }
  }
}
