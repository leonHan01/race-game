import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import compact from './generated/rider.json';
import player from './generated/rider-player.json';
import { riderKits, type RiderGear } from '../content/rider-kits';
import { RiderShirt } from './rider-shirt';
import { LIVERIES, type RiderOutfit } from '../settings';

type Pigment = keyof typeof palette;
type Dye = 'paint' | 'accent' | keyof RiderGear;
type DyeRange = { start: number; count: number; pigment: Dye };
type GearRoles = Partial<Record<Pigment, keyof RiderGear>>;
const helmetRoles: GearRoles = { paint: 'helmet', accent: 'helmetStripe' };
const shoeRoles: GearRoles = { suit: 'shoe', panel: 'helmet', accent: 'shoeStripe' };
type Ring = readonly [height: number, width: number, depth: number, offset?: number];
const palette = {
  suit: '#213340', paint: LIVERIES[0].color, accent: LIVERIES[0].accent, rubber: '#101a24',
  trim: '#788e9c', chalk: '#f2f3e9', panel: '#354e60',
  skin: '#cd8966', shorts: '#213340', stripe: '#207275', binding: '#fff3d8', navy: '#123344', cream: '#fff3d8',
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

/** Rounded cross sections give the leather a fitted silhouette, with sewn color panels. */
function contour(rings: readonly Ring[], segments = 16, from = -Math.PI, arc = Math.PI * 2) {
  const positions: number[] = [], indices: number[] = [];
  rings.forEach(([y, x, z, offset = 0]) => {
    for (let j = 0; j <= segments; j++) {
      const angle = from + j / segments * arc;
      positions.push(Math.sin(angle) * x, y, offset - Math.cos(angle) * z);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < segments; j++) {
    const a = i * (segments + 1) + j, b = a + segments + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Smooth the duplicated seam of a closed ring, leaving partial panels open.
  if (arc === Math.PI * 2) {
    const normals = geometry.getAttribute('normal');
    const normal = new THREE.Vector3(), other = new THREE.Vector3();
    for (let a = 0; a < normals.count; a += segments + 1) {
      normal.fromBufferAttribute(normals, a).add(other.fromBufferAttribute(normals, a + segments)).normalize();
      normals.setXYZ(a, normal.x, normal.y, normal.z);
      normals.setXYZ(a + segments, normal.x, normal.y, normal.z);
    }
  }
  return geometry;
}

type Pieces = [THREE.BufferGeometry, Pigment][];

// Keep the cuffs and the skin underneath on the same rigid thigh. The hem
// turns inward so there is no hollow gap when the knee folds towards camera.
function shorts(loose: boolean, right: boolean, detailed: boolean): Pieces {
  const fabric = detailed ? 28 : 14;
  const skin = detailed ? 24 : 12;
  const hem = loose ? .253 : .224;
  const stripe = right ? -1.78 : 1.36;
  return [
    [contour([[-.076, .009, .01], [-.056, .055, .063], [-.023, .08, .088],
      [.022, .087, .097], [.075, .09, .101], [.133, .087, .099, -.004],
      [hem - .05, .086, .094, -.005], [hem - .017, .09, .095, -.005],
      [hem, .089, .094, -.005], [hem - .002, .066, .069, -.005]], fabric), 'shorts'],
    [contour([[.04, .089, .102], [.075, .092, .103], [.133, .089, .101, -.004],
      [hem - .05, .088, .096, -.005], [hem - .017, .092, .097, -.005]], 5, stripe, .42), 'stripe'],
    [contour([[hem - .018, .091, .096, -.005], [hem - .012, .091, .096, -.005]], fabric), 'binding'],
    [contour([[hem - .025, .073, .081, -.005], [hem, .071, .078, -.005],
      [.282, .065, .069, -.004], [.316, .059, .063], [.361, .054, .057], [.41, .052, .055]], skin), 'skin'],
    [contour([[.339, .059, .063], [.347, .06, .064], [.38, .057, .061], [.412, .054, .058]], skin), 'rubber'],
  ];
}

function calf(skin: number): Pieces {
  return [
    [contour([[0, .055, .057], [.064, .058, .061, .003], [.099, .061, .066, .008],
      [.132, .062, .068, .012], [.16, .06, .065, .012], [.197, .054, .059, .01],
      [.236, .048, .052, .007], [.28, .042, .046, .004], [.316, .039, .043]], skin), 'skin'],
    [contour([[0, .059, .062], [.05, .06, .063, .003], [.071, .061, .065, .004]], skin), 'rubber'],
    [contour([[.26, .045, .049, .005], [.263, .048, .052, .005], [.276, .047, .051, .005],
      [.314, .042, .045, .003], [.359, .04, .043], [.394, .041, .043], [.418, .028, .03]], skin), 'cream'],
    [contour([[.28, .048, .052, .005], [.293, .046, .05, .005]], skin), 'stripe'],
    [contour([[.297, .046, .049, .004], [.303, .045, .048, .004]], skin), 'navy'],
  ];
}

function bareForearm(detailed: boolean): Pieces {
  const skin = detailed ? 24 : 12;
  const cuff = detailed ? 20 : 10;
  return [
    [contour([[0, .037, .039], [.044, .043, .045], [.074, .046, .048],
      [.103, .044, .046, -.002], [.148, .038, .041, -.004], [.187, .033, .036, -.003],
      [.224, .029, .033], [.254, .028, .03], [.28, .027, .03]], skin), 'skin'],
    [contour([[0, .041, .043], [.034, .044, .046], [.05, .047, .048]], cuff), 'rubber'],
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
  readonly shirt?: RiderShirt;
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

  constructor(color?: string, outfit: RiderOutfit = 'leathers', detailed = true, shared?: RiderModel) {
    const kit = detailed ? player : compact;
    const kitColors = outfit === 'leathers' ? undefined : riderKits[outfit];
    const colors = { ...palette, ...kitColors?.gear, paint: color ?? palette.paint };
    if (kitColors) {
      colors.shorts = kitColors.shorts;
      colors.stripe = kitColors.stripe;
      colors.binding = outfit === 'alpine' ? palette.cream : kitColors.trim;
    }
    this.root.name = 'downhill-athlete';
    this.helmet.name = 'full-face-helmet';
    const suit = shared?.pelvis.material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .06 });
    const part = (name: string, pieces: [THREE.BufferGeometry, Pigment][], parent: THREE.Object3D = this.root,
      material = suit, gear?: GearRoles) => {
      const ranges: DyeRange[] = [];
      let start = 0;
      // Keep indexed patches so posing and recoloring do not require a vertex per triangle corner.
      const geometries = pieces.map(([geometry, pigment]) => {
        geometry.deleteAttribute('uv');
        // Record the kit role so a shared AI mesh gets its own colors on copy.
        const dye = (kitColors && gear?.[pigment]) ?? (pigment === 'paint' || pigment === 'accent' ? pigment : undefined);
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
      const mesh = new THREE.Mesh(geometry, material); mesh.name = name; parent.add(mesh);
      if (ranges.length) this.dyes.set(geometry, ranges);
      return mesh;
    };
    const hips: Pieces = detailed ? equipment(player.pelvis) : [
      [contour([[-.12, .09, .075], [-.075, .15, .1], [.02, .145, .104], [.065, .125, .092]]), 'suit'],
      [contour([[.038, .143, .104], [.06, .127, .096]], 16), 'rubber'],
      [oval(.13, .085, .102, [0, .012, 0]), 'rubber'],
      [oval(.024, .065, .075, [-.139, -.024, .008]), 'suit'],
      [oval(.024, .065, .075, [.139, -.024, .008]), 'suit'],
    ];
    if (kitColors) {
      for (const patch of hips) if (patch[1] === 'suit') patch[1] = 'shorts';
    }
    this.pelvis = part('rider-pelvis', hips);
    if (outfit === 'leathers') {
      this.torso = part('rider-torso', equipment(kit.jacket));
    } else {
      this.shirt = new RiderShirt(outfit, !detailed);
      this.torso = this.shirt.body;
      this.root.add(this.torso);
    }
    // The collar and shoulder anchors use this same pattern scale in RiderRig.
    this.torso.scale.set(.91, 1.12, .96);
    // Compact riders share rigid equipment, keeping outfit, pose and driver colors independent.
    if (shared && !detailed) {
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
        if (kitColors) this.legs.push(part(thigh.name, shorts(kitColors.loose, i === 1, false)), part(shin.name, calf(12)));
        else this.legs.push(copy(thigh), copy(shin));
        this.knees.push(copy(shared.knees[i]));
        const arm = copy(shared.arms[2*i]);
        if (this.shirt) arm.add(this.shirt.sleeves[i]);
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
    // A cool horizon reflection keeps the visor readable under flat lighting.
    const lens = pattern(kit.visor[0]);
    const positions = lens.getAttribute('position');
    const tint = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
    const dark = new THREE.Color('#0c2136'), sky = new THREE.Color('#58acbf'), lensColor = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const t = THREE.MathUtils.smoothstep(positions.getY(i), -.018, .06);
      lensColor.lerpColors(dark, sky, t);
      tint.setXYZ(i, lensColor.r, lensColor.g, lensColor.b);
    }
    lens.setAttribute('color', tint);
    const visor = new THREE.Mesh(lens, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .48, roughness: .16 }));
    visor.name = 'smoked-wraparound-visor'; this.helmet.add(visor);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 'left' : 'right';
      this.legs.push(part(`${side}-thigh`, kitColors ? shorts(kitColors.loose, i === 1, detailed) : detailed ? equipment(player.thigh, i === 1) : [
        [contour([[0, .079, .083], [.07, .089, .094], [.20, .082, .084], [.34, .062, .067], [.41, .057, .06]]), 'suit'],
        [contour([[.045, .091, .096], [.09, .092, .097], [.25, .078, .08], [.33, .067, .072]], 5, i ? -2.0 : 1.1, .9), 'paint'],
        [contour([[.21, .085, .087], [.235, .081, .083]], 7, i ? -2.28 : .84, 1.44), 'accent'],
        [oval(.081, .085, .085, [0, .025, 0]), 'suit'],
      ]));
      this.legs.push(part(`${side}-shin`, this.shirt ? calf(detailed ? 24 : 12) : detailed ? equipment(player.shin) : [
        [contour([[0, .061, .064], [.08, .07, .074], [.20, .063, .066], [.32, .045, .049], [.39, .04, .043]]), 'suit'],
        [contour([[.08, .073, .077], [.22, .063, .066], [.30, .048, .054]], 5, -1.15, 2.3), 'paint'],
        [contour([[.27, .055, .061], [.292, .052, .057]]), 'accent'],
        [contour([[.301, .051, .056], [.311, .049, .054]]), 'paint'],
      ]));
      this.knees.push(part(`${side}-knee`, detailed ? equipment(player.knee) : [
        [oval(.068, .069, .069), 'rubber'],
        [oval(.065, .076, .027, [0, 0, -.056]), 'paint'],
        [oval(.055, .064, .025, [0, 0, -.063]), 'panel'],
        [oval(.032, .007, .008, [0, .005, -.087]), 'accent'],
      ]));
      if (this.shirt) {
        const arm = part(`${side}-upper-arm`, [
          [contour([[0, .054, .059], [.14, .055, .057], [.18, .052, .054],
            [.22, .047, .05], [.26, .041, .044], [.29, .039, .042]], detailed ? 24 : 12), 'skin'],
          [contour([[.244, .045, .048], [.254, .045, .047], [.29, .042, .045]], detailed ? 20 : 10), 'rubber'],
        ]);
        arm.add(this.shirt.sleeves[i]);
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
      this.arms.push(part(`${side}-forearm`, this.shirt ? bareForearm(detailed) : detailed ? equipment(player.forearm) : [
        [contour([[0, .042, .044], [.075, .052, .054], [.16, .043, .045], [.25, .029, .033], [.28, .028, .031]]), 'suit'],
        [contour([[.035, .05, .052], [.085, .054, .057], [.19, .041, .044]], 7, -1.25, 2.5), 'paint'],
        [contour([[.216, .034, .038], [.246, .031, .035]]), 'accent'],
      ]));
      this.elbows.push(part(`${side}-elbow`, detailed ? equipment(player.elbow) : [[oval(.046, .047, .047), 'rubber'], [oval(.038, .03, .047, [0, -.012, .008]), 'suit']]));
      this.shoes.push(part(`${side}-foot`, equipment(kit.shoe), this.root, suit, shoeRoles));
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

  setLivery(index: number) {
    if (this.liveryIndex === index) return;
    this.liveryIndex = index;
    this.recolor({ paint: LIVERIES[index].color, accent: LIVERIES[index].accent });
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
      if (changed) attribute.needsUpdate = true;
    }
  }
}
