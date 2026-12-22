import * as THREE from 'three';
import { rimColors, type RimColor } from '../content/rims';
import { bikeGeometry, type VehicleDefinition } from '../content/vehicles';
import { tyreBead } from './wheel-finish';

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
type Mask = (index: number, x: number, radius: number) => boolean;

// Baked colours include occlusion, dark returns and polished chamfers. Retain
// that contrast even when going from black carbon to a light painted finish.
function tint(geometry: THREE.BufferGeometry, paint: THREE.Color, mask: Mask) {
  const { position, normal, color } = geometry.attributes;
  const original = color.array.slice();
  for (let i = 0; i < position.count; i++) {
    if (!mask(i, position.getX(i), Math.hypot(position.getY(i), position.getZ(i)))) continue;
    const brightness = Math.sqrt(Math.max(color.getX(i), color.getY(i), color.getZ(i)));
    const face = Math.abs(normal.getX(i));
    const shade = (.42 + .58 * brightness) * (.56 + .44 * face);
    const glint = .045 * THREE.MathUtils.smoothstep(brightness, .9, 1);
    color.setXYZ(i, paint.r * shade + glint * (1 - paint.r),
      paint.g * shade + glint * (1 - paint.g), paint.b * shade + glint * (1 - paint.b));
  }
  color.needsUpdate = true;
  return () => {
    color.array.set(original);
    color.needsUpdate = true;
  };
}

// Laced spokes run from the axle to the rim in a single strip. Mark the
// long triangles instead of tinting nearby cassette teeth and rotor arms.
function bicycleMask(geometry: THREE.BufferGeometry, radius: number, custom: boolean): Mask {
  const { position, wheelSurface } = geometry.attributes;
  const spokes = new Uint8Array(position.count);
  const index = geometry.index!;
  if (!custom) {
    const radii = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) radii[i] = Math.hypot(position.getY(i), position.getZ(i));
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      if (Math.min(radii[a], radii[b], radii[c]) < radius * .2 &&
          Math.max(radii[a], radii[b], radii[c]) > radius * .61) spokes[a] = spokes[b] = spokes[c] = 1;
    }
  }
  return (i, x, r) => {
    if (spokes[i]) return true;
    const metal = wheelSurface.getY(i);
    // The machined rim is between the rubber and bare brake-track finishes.
    if (r > .61 * radius) return metal > .2 && metal < .77;
    // Swept carbon blades sit on the centreline between the two brake planes.
    return !custom && Math.abs(x) < .03 && r > .035;
  };
}

/** Colour the selected player's private buffers once per axle. Revert before
 * swapping shapes so hidden factory wheels always keep their original paint. */
export function colorRims(hubs: THREE.Object3D[], vehicle: VehicleDefinition, custom: boolean, choice: RimColor) {
  const paint = new THREE.Color(rimColors[choice].hex);
  const seen = new Set<THREE.BufferGeometry>();
  const undo: (() => void)[] = [];
  const finishes = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  function coat(geometry: THREE.BufferGeometry, mask: Mask) {
    if (seen.has(geometry)) return;
    seen.add(geometry);
    undo.push(tint(geometry, paint, mask));
  }

  for (const wheel of hubs) {
    const casting = wheel.getObjectByName(custom ? 'Custom rim' : 'Rim');
    if (vehicle.mode === 'bicycle') {
      // Rims, laced spokes, rubber, cassette and brake hardware share a mesh.
      const geometry = (wheel as Part).geometry;
      coat(geometry, bicycleMask(geometry, bikeGeometry(vehicle).wheelRadius, custom));
      if (casting instanceof THREE.Mesh) coat(casting.geometry, () => true);
    } else if (casting instanceof THREE.Mesh) {
      const { uv, wheelSurface } = casting.geometry.attributes;
      // Motorcycle discs flank the spokes. Car discs alone sample the rotor
      // map, while tyre lettering uses the non-metallic finish.
      coat(casting.geometry, vehicle.mode === 'motorcycle'
        ? (_, x, r) => r > .18 || Math.abs(x) < .05
        : i => wheelSurface.getY(i) > 0 && uv.getX(i) === 0 && uv.getY(i) === 0);
    } else {
      const hub = wheel.children.find(n => /_hub\d+$/.test(n.name))!;
      const parts = hub.children as Part[];
      const tyre = parts.find(p => p.material.name === 'Sidewall')!.geometry;
      const bead = tyreBead(tyre), halfWidth = tyre.boundingBox!.max.x;
      for (const part of parts) {
        const { material, geometry } = part;
        if (material.name === 'Wheel hardware' || material.name === 'Forged') {
          // The rotor ends before half the outward depth. Some castings share
          // their batch with the lettering farther out on the tyre.
          coat(geometry, (_, x, r) => x > .5 * halfWidth && r > .27 * bead && r < bead + .026);
        } else if (material.name.startsWith('Paint_') ||
          ['Champagne', 'Oxide red', 'Beadlock red'].includes(material.name)) {
          // The body or livery can still own the original finish. Isolate the
          // separate spokes and painted beadlocks until the user resets them.
          let finish = finishes.get(material);
          if (!finish) {
            finish = material.clone();
            finish.color.copy(paint);
            // Disposal of a still-coloured car must also release the detached
            // factory material. A colour reset puts it back before disposal.
            finish.addEventListener('dispose', () => {
              if (part.material === finish) material.dispose();
            });
            finishes.set(material, finish);
          }
          part.material = finish;
          undo.push(() => { part.material = material; });
        }
      }
    }
  }
  return () => {
    undo.forEach(restore => restore());
    finishes.forEach(material => material.dispose());
  };
}
