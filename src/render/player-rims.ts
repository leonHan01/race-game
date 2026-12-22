import * as THREE from 'three';
import { colorRims } from './rim-color';
import type { RimColor, RimStyle } from '../content/rims';
import { bikeGeometry, type VehicleDefinition } from '../content/vehicles';
import { disposeObject } from './dispose';
import { motorcycleRim } from './motorcycle';
import { rimSpokes } from './rim-spokes';
import { rimMaterial } from './tyre-surface';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';
import { customCarRim } from './vehicle-model';
import { tyreBead } from './wheel-finish';
import { coatPart, wheelMaterial } from './wheel-material';

type Player = { vehicle: VehicleDefinition; group: THREE.Group; wheels?: THREE.Object3D[] };
type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
interface Installed {
  style?: RimStyle;
  color?: RimColor;
  restoreShape?: () => void;
  restoreColor?: () => void;
}
const installed = new WeakMap<THREE.Group, Installed>();

// Some GLBs batch tyre lettering or grooves with metalwork. Keep only the
// outer triangles. Bicycle wheels also contain the cassette and disc brakes.
function retainWheelParts(geometry: THREE.BufferGeometry, threshold: number, bicycle: boolean) {
  const index = geometry.index!;
  const p = geometry.attributes.position;
  const radii = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) radii[i] = Math.hypot(p.getY(i), p.getZ(i));
  const kept: number[] = [];
  let inner = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
    const r = Math.min(radii[a], radii[b], radii[c]);
    if (r > threshold) inner = Math.min(inner, r);
    else {
      if (!bicycle || Math.max(radii[a], radii[b], radii[c]) > threshold) continue;
      // The three-blade carbon wheel has intermediate stations inside the
      // rotor radius. Its webs lie between the disc and cassette planes.
      if (Math.max(radii[a], radii[b], radii[c]) > .04 &&
        Math.max(Math.abs(p.getX(a)), Math.abs(p.getX(b)), Math.abs(p.getX(c))) < .03) continue;
    }
    kept.push(a, b, c);
  }
  if (kept.length && kept.length !== index.count) {
    // Release the uploaded index before swapping it. Each player owns its
    // geometry, but multiple hubs can share it, so process it only once.
    geometry.dispose();
    geometry.setIndex(kept);
  }
  return { inner, visible: !!kept.length, index };
}

/** Only the active player's model and the showroom call this. Leave factory
 * meshes attached for livery updates, disposal and lossless restoration. */
export function applyPlayerRims({ vehicle, group, wheels }: Player, style?: RimStyle, color?: RimColor) {
  const current = installed.get(group);
  if (current?.style === style && current?.color === color) return;
  const bicycle = vehicle.mode === 'bicycle';
  // The showroom and race scene can receive the choice before a GLB arrives.
  const hubs = bicycle ? ['FrontWheel', 'RearWheel'].map(name => group.getObjectByName(name)) : wheels;
  if (!hubs?.length || !hubs.every((h): h is THREE.Object3D => !!h && (bicycle || !!h.children.length))) return;
  current?.restoreColor?.();
  let restoreShape = current?.restoreShape;
  if (current?.style !== style) {
    restoreShape?.();
    restoreShape = style && installShape(hubs, vehicle, style);
  }
  const restoreColor = color && colorRims(hubs, vehicle, !!style, color);
  if (style || color) installed.set(group, { style, color, restoreShape, restoreColor });
  else installed.delete(group);
}

function installShape(hubs: THREE.Object3D[], vehicle: VehicleDefinition, style: RimStyle) {
  const bicycle = vehicle.mode === 'bicycle';
  const motorcycle = vehicle.mode === 'motorcycle';
  const hidden: THREE.Mesh[] = [];
  const added: THREE.Mesh[] = [];
  const retained = new Map<THREE.BufferGeometry, ReturnType<typeof retainWheelParts>>();
  const castings = new Map<number | THREE.BufferGeometry, THREE.BufferGeometry>();
  const material = bicycle || motorcycle ? wheelMaterial() : rimMaterial();
  function retain(part: Part, threshold: number) {
    const geometry = part.geometry;
    let result = retained.get(geometry);
    if (!result) {
      result = retainWheelParts(geometry, threshold, bicycle);
      retained.set(geometry, result);
    }
    if (!result.visible && part.visible) {
      hidden.push(part);
      part.visible = false;
    }
    return result.inner;
  }
  function mount(parent: THREE.Object3D, key: number | THREE.BufferGeometry, build: () => THREE.BufferGeometry) {
    let geometry = castings.get(key);
    if (!geometry) {
      geometry = build();
      castings.set(key, geometry);
    }
    const rim = new THREE.Mesh(geometry, material);
    rim.name = 'Custom rim';
    parent.add(rim);
    added.push(rim);
  }

  for (const wheel of hubs) {
    if (bicycle) {
      const mesh = wheel as Part;
      const inner = retain(mesh, bikeGeometry(vehicle).wheelRadius * .69);
      mount(mesh, inner, () => {
        const boss = new THREE.CylinderGeometry(inner * .19, inner * .19, .036, 24).rotateZ(Math.PI / 2);
        return mergeVehicleGeometry([coatPart(tintGeometry(boss, '#56616e'), .32, .72),
          ...rimSpokes(style, inner * 1.06, .009)], 'solid');
      });
      continue;
    }
    const original = wheel.getObjectByName('Rim');
    if (original instanceof THREE.Mesh) {
      hidden.push(original);
      original.visible = false;
      mount(wheel, original.geometry, () => motorcycle ? motorcycleRim(vehicle.id, true, style) : customCarRim(vehicle.body, style));
      continue;
    }
    const hub = wheel.children.find(n => /_hub\d+$/.test(n.name))!;
    const parts = hub.children as Part[];
    const tyre = parts.find(p => p.material.name === 'Sidewall')!.geometry;
    const bead = tyreBead(tyre);
    for (const part of parts) {
      if (!['Sidewall', 'Mud', 'Moulded type', 'Race tyre print'].includes(part.material.name)) retain(part, bead + .033);
    }
    mount(hub, tyre, () => customCarRim(vehicle.body, style, bead, tyre.boundingBox!.max.x));
  }
  return () => {
    for (const mesh of hidden) mesh.visible = true;
    for (const [geometry, { index }] of retained) {
      if (geometry.index === index) continue;
      geometry.dispose();
      geometry.setIndex(index);
    }
    disposeObject(new THREE.Group().add(...added));
  };
}
