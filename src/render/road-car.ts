import { fitLampAssemblies } from './lamp-fit';
import { addLampCovers } from './lamp-covers';
import { finishCoachwork } from './finish-panels';
import { finishDoors } from './door-finish';
import { shapeSideProfile } from './side-profile';
import { separateCoachNumbers } from './coach-numbers';
import { fitVelocityBody } from './velocity-body';
import type { WheelTravel } from './wheel-travel';
import { prepareCarWheels, watchCarRim } from './wheel-finish';
import { shadeCarGlass } from './vehicle-glass';
import { pressUndertray } from './undertray';
import { finishLamp, stopIntensity, tailIntensity } from './vehicle-lamps';
import { Driver } from './driver';
import { contactShadow } from './ground-shadow';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fuelRoadSpec, roadAssetPath, roadRearAxle, roadSpec, type RoadAxle, type VehicleDefinition } from '../content/vehicles';
import wrapAccents from '../content/wrap-accents.json';
import { applyVehiclePaint } from './vehicle-paint';
import { disposeObject } from './dispose';
import { ExhaustFlames } from './exhaust-flames';

type FuelSpec = NonNullable<ReturnType<typeof fuelRoadSpec>>
  & Pick<NonNullable<VehicleDefinition['sports']>, 'sideExhaust' | 'exhaustLayout'>;

export function roadExhaustPorts(spec: FuelSpec) {
  const outlet = spec.sideExhaust;
  if (outlet) {
    const x = spec.exhaustX - spec.exhaustInset;
    return (outlet.rightOnly ? [1] : [-1, 1]).map(side => [side * x, spec.exhaustY, outlet.z] as const);
  }
  const { exhaustX: x, exhaustY: y, exhaustLayout } = spec;
  const z = spec.tail - spec.exhaustInset;
  if (exhaustLayout === 'quad') {
    return [-x, x].flatMap(dx => [-x, x].map(dy => [dx, y + dy, z] as const));
  }
  const outlets = exhaustLayout === 'left' ? [-x] : exhaustLayout === 'triple' ? [-.105, 0, .105]
    : x === 0 ? [0] : [-x, x];
  return outlets.map(dx => [dx, y, z] as const);
}

export function roadExhaust(spec: FuelSpec, color?: THREE.ColorRepresentation) {
  const lateral = spec.sideExhaust;
  const flames = new ExhaustFlames(roadExhaustPorts(spec), color, 0, false, lateral ? .42 : 1);
  if (spec.exhaustLayout === 'up') {
    for (const jet of flames.group.children) jet.rotation.x = -Math.atan2(2, 1);
  } else if (lateral) {
    for (const jet of flames.group.children) jet.rotation.y = Math.sign(jet.position.x) * Math.PI / 2;
  }
  return flames;
}

/** Narrow the steering angle as the turn radius grows at speed. Keep the
 * countersteer component independent so the tyres still point into a slide. */
function roadRack(steering: number, driftAngle: number, speed: number, base: number, halfTrack: number) {
  const limit = Math.atan(1 / (1 / Math.tan(.52) + halfTrack / base));
  const rack = .3 / Math.hypot(1, speed / 12);
  return Math.tan(THREE.MathUtils.clamp(-steering * rack - driftAngle * .95, -limit, limit));
}

/** The hubs are ordered front left, front right, rear left, rear right.
 * Work in the common, isotropically scaled axle frame. Each tyre follows a
 * different rolling radius about the turn centre, also when reversing. */
export function turnRoadWheels(hubs: THREE.Group[], wheels: THREE.Group[], radius: number,
  travel: number | WheelTravel, steering: number, driftAngle: number, handbrake: boolean, rearRadius = radius, scale = 1, speed = 0) {
  const base = hubs[2].position.z - hubs[0].position.z;
  const tangent = roadRack(steering, driftAngle, speed, base, hubs[1].position.x);
  for (let i = 0; i < 4; i++) {
    const hub = hubs[i];
    const path = 1 + hub.position.x * tangent / base;
    hub.rotation.y = i < 2 ? Math.atan(tangent / path) : 0;
    const held = i >= 2 && handbrake;
    const distance = typeof travel === 'number' ? (held ? 0 : travel * path / Math.cos(hub.rotation.y))
      : travel.roll(i, hub.position.x * scale, hub.position.z * scale, hub.rotation.y, held);
    wheels[i].rotation.x -= distance / (i < 2 ? radius : rearRadius);
  }
}

// KITE's stock paint has no UVs. Split only its painted triangles at the
// island seams so side lettering reads forward on both sides of the car.
function unwrapFormulaPaint(mesh: THREE.Mesh, spec: NonNullable<ReturnType<typeof roadSpec>>) {
  if (mesh.geometry.index) {
    const source = mesh.geometry;
    mesh.geometry = source.toNonIndexed();
    source.dispose();
  }
  const pos = mesh.geometry.getAttribute('position');
  const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    // The rear flap has its own horizontal print below the three body panels.
    if (Math.max(Math.abs(a.z-2.3475),Math.abs(b.z-2.3475),Math.abs(c.z-2.3475)) < .0005) {
      for (let j = i; j < i + 3; j++) {
        const rise = .029 * (pos.getX(j) / .579) ** 2;
        const v = (1.085 + rise - (pos.getY(j) + spec.radius)) / .109;
        uv.setXY(j, .5 + pos.getX(j) / 1.12, (1540 + 120*v) / 1664);
      }
      continue;
    }
    const right = a.x + b.x + c.x > 0;
    const top = Math.abs(b.sub(a).cross(c.sub(a)).normalize().y) > .65;
    const row = top ? 2 : right ? 1 : 0;
    for (let j = i; j < i + 3; j++) {
      const u = (pos.getZ(j) + spec.nose) / (spec.nose + spec.tail);
      const v = top ? .5 + pos.getX(j) / spec.bodyWidth : 1 - (pos.getY(j) + spec.radius) / spec.height;
      uv.setXY(j, row === 1 ? 1 - u : u, (row + THREE.MathUtils.clamp(v, .007, .993)) * 512 / 1664);
    }
  }
  mesh.geometry.setAttribute('uv', uv);
}

/** The asset is authored in metres. Both player and replay have their origin at road level. */
export class RoadCar {
  readonly group = new THREE.Group();
  readonly driver?: Driver;
  readonly exhaust?: ExhaustFlames;
  readonly spec: NonNullable<ReturnType<typeof roadSpec>>;
  readonly rearAxle: RoadAxle;
  readonly hubs = Array.from({ length: 4 }, () => new THREE.Group());
  readonly wheels = this.hubs.map(() => new THREE.Group());
  private paint?: THREE.MeshStandardMaterial;
  private wrap?: THREE.Texture;
  private brake?: THREE.MeshStandardMaterial;
  private livery = 0;
  needsPaint = false;
  loadError = false;

  constructor(readonly vehicle: VehicleDefinition, ghost?: THREE.MeshBasicMaterial, sharedDriver?: Driver, detailed = true) {
    const spec = roadSpec(vehicle);
    if (!spec) throw new Error('Missing road car dimensions for ' + vehicle.id);
    this.spec = spec;
    const rearAxle = roadRearAxle(vehicle);
    this.rearAxle = rearAxle ?? spec;
    const fuel = fuelRoadSpec(vehicle);
    if (fuel && !ghost) {
      this.exhaust = roadExhaust(fuel);
      this.group.add(this.exhaust.group);
    }
    for (const [i, hub] of this.hubs.entries()) {
      const axle = i < 2 ? spec : this.rearAxle;
      hub.position.set((i % 2 ? 1 : -1) * axle.halfTrack, axle.radius, (i < 2 ? -1 : 1) * spec.halfBase);
      hub.add(this.wheels[i]);
      this.group.add(hub);
    }
    if (!ghost) {
      this.driver = new Driver(vehicle, sharedDriver);
      this.group.add(this.driver.mesh);
      this.group.add(contactShadow(spec.bodyWidth / 2, (spec.nose + spec.tail) / 2,
        spec.halfTrack, spec.halfBase, spec.width, { nose: spec.nose, rearAxle }));
    }
    const id = vehicle.edition ?? vehicle.id;
    const accents: {rim: string; rimEdge?: string; caliper?: string; lights?: string} | undefined =
      wrapAccents[vehicle.id as keyof typeof wrapAccents];
    void new GLTFLoader().loadAsync(roadAssetPath(vehicle) + '.glb').then(async ({ scene }) => {
      // A late response must not attach to a car the player already replaced.
      if (!this.group.parent) { disposeObject(scene); return; }
      const wheels = this.hubs.map((_, i) => scene.getObjectByName(id + '_hub' + i));
      if (!scene.getObjectByName(id + '_body') || !wheels.every(wheel => wheel !== undefined)) {
        disposeObject(scene);
        throw new Error('Missing car body or wheel hub');
      }
      if (vehicle.velocity) fitVelocityBody(scene, vehicle);
      // Identify the tyre before a replay replaces every material with its silhouette.
      wheels.forEach((mesh, i) => watchCarRim(this.wheels[i], mesh, i));
      const replaced = new Set<THREE.Material>();
      finishCoachwork(scene.getObjectByName(id + '_body')!, id, vehicle.bodyAsset);
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (!ghost && !node.parent?.userData.sartheGT3 && !node.parent?.userData.ccRoad && node.material.name === 'Graphite' && node.parent?.name === id+'_body') pressUndertray(node.geometry,vehicle);
        if (!ghost) finishLamp(node.material, node.geometry);
        if (node.material.name === 'Pinky teeth') node.visible = vehicle.id === 'gt3rpinky' && !ghost;
        if (ghost) {
          replaced.add(node.material);
          node.material = ghost;
        } else if (vehicle.edition === 'kite' && node.material.name === 'Stock 09') {
          node.visible = false;
        } else if (accents && (node.material.name === 'Carbon rim' || node.material.name === 'RS blue')) {
          node.material.color.set(accents.rim);
        } else if (accents?.rimEdge && node.material.name === 'RS blue edge') {
          node.material.color.set(accents.rimEdge);
        } else if (accents?.caliper && node.material.name.startsWith('Ceramic caliper')) {
          node.material.color.set(accents.caliper);
        } else if (accents?.lights && node.material.name === 'Daylight') {
          node.material.color.set(accents.lights);
          node.material.emissive.set(accents.lights);
        } else if (node.material.name === 'Paint_' + id) {
          this.paint = node.material;
          if (vehicle.edition === 'kite' && !vehicle.velocity) unwrapFormulaPaint(node, spec);
        } else if (node.material.name === 'Brake') this.brake = node.material;
        else if (node.material.name === 'Tinted glass') shadeCarGlass(node.geometry, node.material, vehicle);
      });
      const body = scene.getObjectByName(id + '_body')!;
      // Profile coupés already carry lamps shaped to the fender and its wheel clearance.
      const fittedLamps = body.userData.sartheGT3 || body.userData.ccRoad || body.userData.profileCoupe;
      if (!ghost && !fittedLamps) fitLampAssemblies(body,vehicle);
      shapeSideProfile(body,vehicle);
      if (!ghost && detailed && !fittedLamps) addLampCovers(body,vehicle);
      if (!ghost) finishDoors(body, vehicle);
      if (!ghost) separateCoachNumbers(scene.getObjectByName(id + '_body')!, vehicle);
      replaced.forEach(material => material.dispose());
      if (vehicle.edition && !vehicle.velocity && this.paint) {
        // Load the chosen wrap before attaching any meshes. The idle showroom
        // only needs one redraw, and discarded selections never acquire hubs.
        let wrap: THREE.Texture;
        try {
          wrap = await new THREE.TextureLoader().loadAsync(`/editions/${vehicle.id}.webp`);
        } catch (error) {
          disposeObject(scene);
          throw error;
        }
        if (!this.group.parent) { wrap.dispose(); disposeObject(scene); return; }
        wrap.colorSpace = THREE.SRGBColorSpace;
        wrap.flipY = false; // glTF UVs already start at the top left.
        wrap.anisotropy = 4;
        this.wrap = wrap;
      }
      if (!ghost) prepareCarWheels(wheels, vehicle);
      wheels.forEach((mesh, i) => {
        mesh.position.set(0, 0, 0);
        this.wheels[i].add(mesh);
        const caliper = scene.getObjectByName(id + '_caliper' + i);
        if (caliper) {
          // The caliper steers with the hub, independently of rim rotation.
          // Loading may finish mid-compression. Use the authored rest height.
          caliper.position.sub(this.hubs[i].position);
          caliper.position.y += this.hubs[i].position.y - (i < 2 ? spec : this.rearAxle).radius;
          this.hubs[i].add(caliper);
        }
      });
      this.group.add(scene);
      this.setLivery(this.livery);
      this.needsPaint = true;
    }).catch(error => {
      console.error('Road car failed to load', id, error);
      this.loadError = this.needsPaint = true;
    });
  }

  setLivery(index: number) {
    this.livery = index;
    if (this.paint) applyVehiclePaint(this.paint, index, this.spec.color, this.wrap);
  }

  setTravel(travel: readonly number[]) {
    for (let i = 0; i < 4; i++) this.hubs[i].position.y = (i < 2 ? this.spec : this.rearAxle).radius + travel[i];
  }

  update(speed: number, steering: number, driftAngle: number, brake: boolean, handbrake: boolean, dt: number, throttle = false, motion?: WheelTravel) {
    this.needsPaint = false;
    turnRoadWheels(this.hubs, this.wheels, this.spec.radius, motion ?? speed * dt, steering, driftAngle, handbrake, this.rearAxle.radius, 1, speed);
    this.driver?.update((this.hubs[0].rotation.y + this.hubs[1].rotation.y) / 2, driftAngle, speed, brake, throttle, dt);
    if (this.brake) this.brake.emissiveIntensity = brake || handbrake ? stopIntensity : tailIntensity;
  }
}
