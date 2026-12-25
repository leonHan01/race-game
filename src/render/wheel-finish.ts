import { watchRim } from './rim-blur';
import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wheelMaterial, wheelSurface } from './wheel-material';
import { rimMaterial } from './tyre-surface';
import { prepareCarTyres } from './tyre-casing';

const silver = new THREE.Color('#ccd5dd');
const { smoothstep } = THREE.MathUtils;
const metals = new Set(['Forged', 'Bright rim', 'Polished chrome', 'Graphite', 'Bronze', 'Ivory', 'Scorpion lime',
  'SV turquoise', 'Satin champagne', 'Vermilion stripe', 'CX.R edge', 'Skidplate', 'Carbon rim', 'Magnesium', 'Black lacquer', 'Satin aluminium', 'Gunmetal', 'RS blue', 'RS blue edge']);

/** Work in the exported wheel frame (+X faces out on both sides). The bead
 * seat follows the innermost tyre loop, even on staggered and scaled axles. */
export function tyreBead(tyre: THREE.BufferGeometry, inset = 0) {
  const p = tyre.getAttribute('position');
  let min = Infinity;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i);
    min = Math.min(min, y*y + z*z);
  }
  return Math.sqrt(min) + inset;
}

// Use the actual tyre opening and exported scale, including staggered rears.
// Cache by geometry because matching hubs share their sidewall buffers.
const beadRadii = new WeakMap<THREE.BufferGeometry, number>();
export function watchCarRim(wheel: THREE.Group, mesh: THREE.Object3D, index: number) {
  const tyre = mesh.children.find(p => p instanceof THREE.Mesh && p.material.name === 'Sidewall');
  if (!(tyre instanceof THREE.Mesh)) return;
  const geometry = tyre.geometry as THREE.BufferGeometry;
  let radius = beadRadii.get(geometry);
  if (radius === undefined) {
    radius = tyreBead(geometry);
    beadRadii.set(geometry, radius);
  }
  // Beadlocks and raised spokes can sit proud of the sidewall. Place the
  // depth-tested disc just outside the casting, still behind the body panels.
  let outer = 0;
  for (const part of mesh.children) {
    if (part instanceof THREE.Mesh && part.geometry.boundingBox) {
      outer = Math.max(outer, part.geometry.boundingBox.max.x);
    }
  }
  const face = outer * mesh.scale.x + .001;
  watchRim(wheel, radius * mesh.scale.y, index % 2 ? face : -face);
}

// The disc lies between .25 and .34 of the tyre half-width (blender_editions.py).
const onDisc = (x: number) => x > .24 && x < .35;

// The plain competition rotor shares its Forged batch with the casting on
// some models. The casting samples the neutral corner of the rotor map.
function mapRotor(geometry: THREE.BufferGeometry, halfWidth: number, radius: number,
  original: THREE.Color, steel: THREE.Color) {
  const { position, color } = geometry.attributes;
  const uv = new THREE.Uint16BufferAttribute(new Uint16Array(position.count * 2), 2, true);
  const surface = wheelSurface(geometry);
  const scale = .5 / (.76 * radius);
  const tint = new THREE.Color(original.r / steel.r, original.g / steel.g, original.b / steel.b);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / halfWidth;
    if (onDisc(x)) {
      surface.setXY(i, .37, .72);
      uv.setXY(i, THREE.MathUtils.clamp(.5 + position.getY(i) * scale, 0, 1),
        THREE.MathUtils.clamp(.5 + position.getZ(i) * scale, 0, 1));
    } else {
      surface.setXY(i, .31 - .11 * smoothstep(x, .77, .97), .78);
      color.setXYZ(i, color.getX(i) * tint.r, color.getY(i) * tint.g, color.getZ(i) * tint.b);
    }
  }
  geometry.setAttribute('uv', uv);
}

/** Keep the baked cavity shading and the livery colour. A rolled lip has a
 * bright outer shoulder, a dark return and a much deeper inboard barrel. */
function finishCasting(geometry: THREE.BufferGeometry, halfWidth: number, radius: number, dish: boolean, disc: boolean) {
  const { position, normal, color } = geometry.attributes;
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / halfWidth;
    if (disc && onDisc(x)) continue;
    const y = position.getY(i), z = position.getZ(i);
    const r = Math.sqrt(y*y + z*z), u = r / radius;
    if (u > 1.07 || u < .13) continue;
    n.fromBufferAttribute(normal, i);
    // The competition blades have two flat depth stations. Bow only the
    // crown, leaving the backs, hub, barrel and brake clearance untouched.
    let slope = 0;
    if (dish && Math.abs(x - .929) < .001 && u < .98) {
      const t = u - .78;
      position.setX(i, halfWidth * (x + .045 - .36 * t*t));
      slope = -.72 * t * halfWidth / radius;
    } else if (u > .91 && x > .87 && n.x > .6) {
      // Roll the highlight across the outer flange without moving the bead.
      slope = (.16 - .32 * smoothstep(u, .935, 1.025)) * smoothstep(n.x, .6, 1);
    }
    if (slope) {
      n.y -= n.x * slope * y/r;
      n.z -= n.x * slope * z/r;
      n.normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    const front = smoothstep(n.x, .12, .89);
    const depth = smoothstep(x, .58, .96);
    const crown = smoothstep(u, .24, .59) * (1 - smoothstep(u, .83, .95));
    const lip = smoothstep(u, .92, .99);
    const shade = (.65 + .35 * depth) * (.68 + .32 * front)
      * (.84 + .26 * crown + .35 * lip + .16 * (1 - smoothstep(u, .24, .33)));
    color.setXYZ(i, Math.min(1, color.getX(i) * shade), Math.min(1, color.getY(i) * shade),
      Math.min(1, color.getZ(i) * shade));
  }
}

/** Finish each shared primitive once before its first upload. The body and
 * calipers can reference the same materials, so never edit those in place. */
export function finishCarWheels(wheels: THREE.Object3D[], vehicle: VehicleDefinition) {
  const seen = new Set<THREE.BufferGeometry>();
  const stock = vehicle.velocity && vehicle.velocity.folder !== 'editions';
  const edition = stock || vehicle.edition === 'kite' ? undefined : vehicle.edition;
  const competition = !!edition && edition !== 'gt3rs';
  const inset = edition ? .016 : vehicle.audi || vehicle.electric ? .009 : .012;
  // The broad blades on the concept cars have fitted trim.
  const dish = competition && !['jaguarsv', 'fvision', 'fvision75', 'su7ultra',
    'missionx'].includes(edition);
  let rotor: THREE.MeshStandardMaterial | undefined;
  for (const wheel of wheels) {
    const parts = wheel.children.filter((part): part is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
      part instanceof THREE.Mesh && part.material instanceof THREE.MeshStandardMaterial);
    const tyre = parts.find(part => part.material.name === 'Sidewall')?.geometry;
    if (!tyre) continue;
    if (!tyre.boundingBox) tyre.computeBoundingBox();
    const halfWidth = tyre.boundingBox!.max.x;
    let radius = 0;
    for (const part of parts) {
      const { geometry, material } = part;
      if (!metals.has(material.name) && !material.name.startsWith('Paint_')) continue;
      const disc = competition && material.name === 'Forged';
      if (disc) {
        rotor ??= rimMaterial();
        rotor.name = material.name;
        rotor.side = material.side;
        part.material = rotor;
      }
      if (seen.has(geometry)) continue;
      seen.add(geometry);
      radius ||= tyreBead(tyre, inset);
      finishCasting(geometry, halfWidth, radius, dish, disc);
      if (disc) mapRotor(geometry, halfWidth, radius, material.color, rotor!.color);
    }
  }
}

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

// The exporter puts each finish in a separate indexed primitive in hub space.
// Keep tyre mud, animated lights, mapped rotors and repaintable beadlocks independent.
function fixedFinish(part: THREE.Object3D): part is Part {
  if (!(part instanceof THREE.Mesh) || !(part.material instanceof THREE.MeshStandardMaterial)) return false;
  const { material, geometry } = part;
  return (metals.has(material.name) || material.name.startsWith('Ground steel'))
    && !material.map && material.side === THREE.DoubleSide && geometry.index && geometry.hasAttribute('color');
}

function mergeCastings(parts: Part[]) {
  const geometry = mergeGeometries(parts.map(part => part.geometry));
  const { color, normal } = geometry.attributes;
  // Linear byte colours lose most of the dark lacquer's cavity shading.
  const rgb = new THREE.Uint16BufferAttribute(color.count * 3, 3, true);
  const surface = wheelSurface(geometry);
  let i = 0;
  for (const { geometry: source, material } of parts) {
    const { r, g, b } = material.color;
    const steel = material.name.startsWith('Ground steel');
    const end = i + source.attributes.position.count;
    for (; i < end; i++) {
      rgb.setXYZ(i, r * color.getX(i), g * color.getY(i), b * color.getZ(i));
      const face = smoothstep(normal.getX(i), .35, .94);
      // Machined faces catch a narrower reflection than the cast sides.
      const polish = steel ? .04 : material.metalness * .075;
      const roughness = material.roughness + (1 - face) * .105 - face * polish;
      surface.setXY(i, Math.max(.16, roughness), material.metalness);
    }
  }
  geometry.setAttribute('color', rgb);
  return geometry;
}

/** Only the selected car owns these buffers. Reuse them across matching
 * hubs, keeping distinct front and rear meshes for staggered wheel sets. */
export function prepareCarWheels(wheels: THREE.Object3D[], vehicle: VehicleDefinition) {
  finishCarWheels(wheels, vehicle);
  prepareCarTyres(wheels, vehicle);
  const batches = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  const sources = new Set<THREE.BufferGeometry>();
  let material: THREE.MeshStandardMaterial | undefined;
  for (const wheel of wheels) {
    const parts = wheel.children.filter(fixedFinish);
    if (parts.length < 2) continue;
    const key = parts[0].geometry;
    let batch = batches.get(key);
    if (!batch) {
      batch = mergeCastings(parts);
      batches.set(key, batch);
      for (const part of parts) sources.add(part.geometry);
    }
    material ??= wheelMaterial({ name: 'Wheel hardware', side: THREE.DoubleSide });
    wheel.remove(...parts);
    wheel.add(new THREE.Mesh(batch, material));
  }
  // GLTF materials can still be in use on the body. Only the hub geometry is private.
  for (const geometry of sources) geometry.dispose();
}

/** Trail kit packs the rubber, rim, spokes and hub into one colour stream.
 * Keep the two rubber pigments from blender-mtb.py and the rim decals intact. */
export function finishBicycleWheel(wheel: THREE.Object3D, radius: number, shared?: THREE.MeshStandardMaterial) {
  if (!(wheel instanceof THREE.Mesh)) return;
  // The original material is shared with the frame, clothing and fork.
  const material = shared ?? wheelMaterial({ name: 'Bicycle wheel', side: wheel.material.side, roughness: .52 });
  wheel.material = material;
  const { position, normal, color } = wheel.geometry.attributes;
  const surface = wheelSurface(wheel.geometry);
  const pigment = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i), z = position.getZ(i);
    const r = Math.sqrt(y*y + z*z);
    pigment.fromBufferAttribute(color, i);
    const hex = pigment.getHex();
    if (hex === 0x171923 || hex === 0x111218) {
      // The rolling face of the knobs wears smoother than their flanks.
      const contact = smoothstep(r / radius, .945, .998) * (1 - Math.abs(normal.getX(i)));
      surface.setXY(i, .84 - .25 * contact, 0);
      continue;
    }
    const face = Math.abs(normal.getX(i));
    // Separate the satin spokes and brake tracks from carbon blades and rim graphics.
    const alloy = hex === 0xbdc9cc || hex === 0x5e6571 || hex === 0x798492;
    if (alloy) surface.setXY(i, .34 - .13 * face, .78);
    else surface.setXY(i, .39, .17);
    if (r > .89 * radius) continue;
    if (r > .61 * radius) {
      // Only the neutral slate or ink extrusion gets a machined outer edge.
      if (hex !== 0x343a47 && hex !== 0x333945 && hex !== 0x122339 && hex !== 0x10141e) continue;
      const polished = smoothstep(Math.abs(position.getX(i)), .008, .021) * face;
      pigment.multiplyScalar(.57 + .43 * face).lerp(silver, .24 * polished);
      surface.setXY(i, .43 - .24 * polished, .27 + .48 * polished);
    } else if (r < .032) {
      // The painted hub shell darkens between the two spoke flanges.
      const end = smoothstep(Math.abs(position.getX(i)), .021, .063);
      pigment.multiplyScalar(.48 + .52 * end).lerp(silver, .25 * face * end);
      surface.setXY(i, .35 - .12 * end, alloy ? .79 : .32 + .28 * end);
    } else {
      // Maintain the gap between the stacked cassette sprockets.
      pigment.multiplyScalar(.59 + .41 * face);
    }
    color.setXYZ(i, pigment.r, pigment.g, pigment.b);
  }
  return material;
}
