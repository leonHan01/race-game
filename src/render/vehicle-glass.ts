import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';

/** Bake the header shade and rear privacy tint into the existing glass batch.
 * Body coordinates run from the front (-Z) to the tail (+Z). Use pane bounds
 * because authored models and procedural cars have different height datums. */
export function shadeCarGlass(geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial,
  vehicle: VehicleDefinition) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const height = Math.max(.001, max.y - min.y);
  const length = Math.max(.001, max.z - min.z);
  const id = vehicle.edition ?? vehicle.id;
  const open = vehicle.body === 'roadster' || id === 'kite';
  const utility = vehicle.body === 'suv' || vehicle.body === 'van' || vehicle.body === 'wagon';
  // The MPV's dark sliding doors begin just behind the first row. On
  // short three-door bodies keep the driver window clear to the B-pillar.
  const longCab = id === 'mega' || id === 'relay';
  const shortCab = id === 'jimny' || id === 'bronco' || id === 'quartz' || id === 'falcon';
  const rearStart = longCab ? .325 : id === 'su7' ? .46 : shortCab ? .536 : .44;
  const base = open ? .49 : id === 'm4' ? .83 : id === 'm4clubsport' ? .29 : vehicle.racer ? .71 : vehicle.sports ? .65 : longCab ? .54 : .595;
  const privacy = open ? 0 : longCab ? .316 : id === 'su7' ? .285 : utility ? .205 : vehicle.sports ? .105 : .075;
  const sideScale = 2 / Math.max(.001, max.x - min.x);
  const mid = (min.x + max.x) * .5;
  const position = geometry.getAttribute('position');
  const tint = new THREE.Uint8BufferAttribute(new Uint8Array(position.count * 4), 4, true);
  for (let i = 0; i < position.count; i++) {
    const y = (position.getY(i) - min.y) / height;
    const z = (position.getZ(i) - min.z) / length;
    const rear = privacy * THREE.MathUtils.smoothstep(z, rearStart, rearStart+.16);
    const header = THREE.MathUtils.smoothstep(y, .77, 1);
    // The bottom frit is confined to the windscreen. Preserve the clear
    // viewing area and let the dark seal recede towards both A-pillars.
    const edge = THREE.MathUtils.smoothstep(Math.abs(position.getX(i)-mid)*sideScale,.65,.98);
    const frit = (1-THREE.MathUtils.smoothstep(z,0,.095))*(1-THREE.MathUtils.smoothstep(y,.018,.09))*(1-edge);
    const shade = (1-.23*y)*(1-.48*header-rear)*(1-.51*frit);
    tint.setXYZW(i, .89*shade, shade, Math.min(1, 1.07*shade),
      Math.min(.92, base+rear+.139*header+.174*frit));
  }
  geometry.setAttribute('color', tint);
  material.vertexColors = material.transparent = true;
  material.opacity = 1;
  material.depthWrite = false;
  material.side = THREE.FrontSide;
}
