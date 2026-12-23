import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';

// Models in the showroom own their materials. Reapply only after a finish
// change, when setLivery restores the manufacturer's material parameters.
export function polishShowroomPaint(root: THREE.Group) {
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const paint = node.material;
    if (!(paint instanceof THREE.MeshPhysicalMaterial) || !paint.clearcoat) return;
    if (!paint.name.startsWith('Paint_') && node.name !== 'vehicle-paint' && node.name !== 'motorcycle-paint') return;
    // Keep the broad colour layer and narrow only the clear lacquer above it.
    paint.clearcoatRoughness = Math.min(paint.clearcoatRoughness, .078);
  });
}

// The same softbox fills much more of an upright side pane than a
// sloped screen. Limit its reflection separately from the cabin tint.
const finishes = {
  highland: { color: 0x43535c, density: .22, roughness: .105, reflection: .72 },
  aero: { color: 0x29292d, density: .35, roughness: .195, reflection: .48 },
  road: { color: 0x30424a, density: .18, roughness: .11, reflection: .72 },
  utility: { color: 0x26383b, density: .23, roughness: .14, reflection: .56 },
  coupe: { color: 0x233139, density: .24, roughness: .095, reflection: .69 },
  race: { color: 0x1d2b32, density: .21, roughness: .105, reflection: .6 },
  hevo2: { color: 0x35464b, density: .09, roughness: .144, reflection: .44, sideOpacity: .76 },
  rcfgt3: { color: 0x39434c, density: .085, roughness: .16, reflection: .33, sideOpacity: .72 },
  open: { color: 0x394b53, density: .09, roughness: .091, reflection: .75 },
  mustang: { color: 0x141f24, density: .31, roughness: .062, reflection: .71 },
};

function glassFinish(id: string, vehicle?: VehicleDefinition): typeof finishes.race & { sideOpacity?: number } {
  if (id === 'model3') return finishes.highland;
  if (id === 'morgangt3') return finishes.aero;
  if (id === 'mustanggt3') return finishes.mustang;
  if (id === 'hevo2' || id === 'rcfgt3') return finishes[id];
  if (vehicle?.body === 'roadster' || id === 'broncor' || id === 'wrangler318') return finishes.open;
  if (vehicle?.suspension || id === 'mega' || vehicle?.body === 'van' || vehicle?.body === 'suv') return finishes.utility;
  if (vehicle?.racer || vehicle?.type === 'GT3' || vehicle?.body === 'prototype') return finishes.race;
  if (vehicle?.sports) return finishes.coupe;
  return finishes.road;
}

export function prepareShowroomGlass(root: THREE.Group, vehicle?: VehicleDefinition, environment?: THREE.Texture | null) {
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
    const glass = node.material;
    if (node.name !== 'vehicle-glass' && glass.name !== 'Tinted glass') return;
    const id = vehicle?.bodyAsset ?? vehicle?.edition ?? vehicle?.id ?? node.parent?.name.replace(/_body$/, '') ?? '';
    const finish = glassFinish(id, vehicle);
    glass.name = 'Tinted glass';
    glass.color.setHex(finish.color);
    glass.metalness = 0;
    glass.roughness = finish.roughness;
    // With an implicit scene map Three uses scene.environmentIntensity
    // for every material, overriding the individual reflection strengths.
    if (environment) glass.envMap = environment;
    glass.envMapIntensity = finish.reflection;
    // A single dielectric reflection, including on the procedural cars.
    if (glass instanceof THREE.MeshPhysicalMaterial) glass.clearcoat = 0;
    const tint = node.geometry.getAttribute('color');
    if (!tint || tint.itemSize !== 4) return;
    // Keep the baked header and rear-seat gradients. The door cutter will
    // interpolate these same vertices when the doors are first opened.
    const { density } = finish;
    // These two race shells have clear side sheets under the same material
    // as the sloped screens. Preserve the darker windscreen sun strip.
    const normals = node.geometry.getAttribute('normal');
    const sideOpacity = finish.sideOpacity ?? 1;
    for (let i = 0; i < tint.count; i++) {
      const alpha = density + (1-density) * tint.getW(i);
      const side = sideOpacity !== 1 && normals && Math.abs(normals.getX(i)) > .65;
      tint.setW(i, side ? alpha * sideOpacity : alpha);
    }
    tint.needsUpdate = true;
  });
  return (closeUp: boolean) => {
    // Opening a door creates a double-sided copy of its window material.
    root.traverse(node => {
      if (node instanceof THREE.Mesh && node.material.name === 'Tinted glass') {
        node.material.opacity = closeUp ? .65 : 1;
      }
    });
  };
}
