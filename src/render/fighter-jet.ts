import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { getAircraft } from '../content/aircraft';
import { LIVERIES } from '../settings';
import { mergeVehicleGeometry as merge } from './vehicle-geometry';
import { ExhaustFlames } from './exhaust-flames';

export const FIGHTER_EXHAUST_PORTS = [[-0.46, 0.36, 3.28], [0.46, 0.36, 3.28]] as const;

/** A closed, thin wing in the X/Z plane. Local forward is -Z. */
function wing(outline: number[][], thickness: number, height: number) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 })
    .rotateX(-Math.PI / 2).translate(0, height - thickness / 2, 0);
}

/** Independent aircraft geometry; no car chassis, wheels, decals or hover pods. */
export function buildFighterJet(color: THREE.ColorRepresentation, accent: THREE.ColorRepresentation, ghostMaterial?: THREE.Material) {
  const group = new THREE.Group(); group.name = 'fighter-airframe';
  const paint = ghostMaterial ?? new THREE.MeshStandardMaterial({ color, metalness: 0.48, roughness: 0.4 });
  const trim = ghostMaterial ?? new THREE.MeshStandardMaterial({ color: '#26343e', metalness: 0.72, roughness: 0.48 });
  const canopy = ghostMaterial ?? new THREE.MeshPhysicalMaterial({ color: '#183b50', metalness: 0.35, roughness: 0.12, clearcoat: 1 });
  const marking = ghostMaterial ?? new THREE.MeshStandardMaterial({ color: accent, metalness: 0.3, roughness: 0.4 });
  const parts: THREE.BufferGeometry[] = [];
  // Elliptical fuselage loft: a pointed radome, broad shoulders and a narrow engine bay.
  const profile = [[0, -4.6], [0.2, -3.7], [0.47, -2.5], [0.63, -1.2], [0.72, 0.5], [0.63, 2.4], [0.44, 3.2], [0, 3.2]];
  parts.push(new THREE.LatheGeometry(profile.map(([radius, z]) => new THREE.Vector2(radius, z)), 16)
    .rotateX(Math.PI / 2).scale(1, 0.72, 1).translate(0, 0.48, 0));
  for (const side of [-1, 1]) {
    parts.push(wing([[side * 0.52, -1.7], [side * 3.05, 1.1], [side * 3.05, 1.65], [side * 0.55, 1.15]], 0.13, 0.42));
    parts.push(wing([[side * 0.42, 1.7], [side * 1.85, 2.65], [side * 1.7, 3.3], [side * 0.42, 2.85]], 0.1, 0.58));
    const fin = new THREE.Shape([new THREE.Vector2(1.2, 0), new THREE.Vector2(2.2, 1.7), new THREE.Vector2(2.8, 1.7), new THREE.Vector2(3.1, 0)]);
    parts.push(new THREE.ExtrudeGeometry(fin, { depth: 0.09, bevelEnabled: false }).rotateY(-Math.PI / 2)
      .rotateZ(-side * 0.19).translate(side * 0.52, 0.6, 0));
  }
  const body = new THREE.Mesh(merge(parts), paint); body.name = 'fighter-fuselage-wings-tail'; group.add(body);
  const fittings: THREE.BufferGeometry[] = []; const stripes: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    fittings.push(new THREE.BoxGeometry(0.42, 0.32, 1.45).translate(side * 0.64, 0.24, -0.25));
    fittings.push(new THREE.CylinderGeometry(0.29, 0.34, 0.55, 12, 1, true).rotateX(Math.PI / 2).translate(side * 0.46, 0.36, 3));
    fittings.push(new THREE.CircleGeometry(0.255, 12).translate(side * 0.46, 0.36, 3.18));
    stripes.push(wing([[side * 2.4, 0.66], [side * 2.84, 0.96], [side * 2.84, 1.56], [side * 2.4, 1.47]], 0.015, 0.5));
    stripes.push(new THREE.BoxGeometry(0.11, 0.015, 1.7).translate(side * 0.3, 0.94, 0.6));
  }
  const engines = new THREE.Mesh(merge(fittings), trim); engines.name = 'fighter-intakes-exhausts'; group.add(engines);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10).scale(0.38, 0.43, 1.08).translate(0, 0.94, -1.62), canopy);
  glass.name = 'fighter-canopy'; group.add(glass);
  const insignia = new THREE.Mesh(merge(stripes), marking); insignia.name = 'fighter-markings'; group.add(insignia);
  return { group, paint, marking };
}

export class FighterJet {
  readonly group = new THREE.Group();
  readonly vehicle: VehicleDefinition;
  readonly exhaust = new ExhaustFlames(FIGHTER_EXHAUST_PORTS);
  private readonly airframe;
  constructor(vehicle: VehicleDefinition, color?: THREE.ColorRepresentation, accent?: THREE.ColorRepresentation) {
    this.vehicle = getAircraft(vehicle.id); this.group.name = 'fighter-jet';
    this.airframe = buildFighterJet(color ?? LIVERIES[0].color, accent ?? LIVERIES[0].accent);
    this.group.add(this.airframe.group, this.exhaust.group);
  }
  setLivery(index: number) {
    (this.airframe.paint as THREE.MeshStandardMaterial).color.set(LIVERIES[index].color);
    (this.airframe.marking as THREE.MeshStandardMaterial).color.set(LIVERIES[index].accent);
  }
  update(_speed: number, _steering: number, _driftAngle: number, _brake: boolean, _handbrake: boolean, _dt: number) {}
}
