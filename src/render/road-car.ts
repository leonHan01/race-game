import { Driver } from './driver';
import { contactShadow } from './ground-shadow';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fuelRoadSpec, roadAssetPath, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { LIVERIES } from '../settings';
import { disposeObject } from './dispose';
import { ExhaustFlames } from './exhaust-flames';

export function roadExhaustPorts(spec: NonNullable<ReturnType<typeof fuelRoadSpec>>) {
  return [-1, 1].map(side => [side * spec.exhaustX, spec.exhaustY, spec.tail - spec.exhaustInset] as const);
}

/** The hubs are ordered front left, front right, rear left, rear right.
 * Work in the common, isotropically scaled axle frame. Each tyre follows a
 * different rolling radius about the turn centre, also when reversing. */
export function turnRoadWheels(hubs: THREE.Group[], wheels: THREE.Group[], radius: number,
  travel: number, steering: number, driftAngle: number, handbrake: boolean) {
  const base = hubs[2].position.z - hubs[0].position.z;
  const inner = hubs[1].position.x / base;
  const lock = Math.atan(1 / (1 / Math.tan(.52) + inner));
  const tangent = Math.tan(THREE.MathUtils.clamp(-steering * .3 - driftAngle * .95, -lock, lock));
  for (let i = 0; i < 4; i++) {
    const hub = hubs[i];
    const path = 1 + hub.position.x * tangent / base;
    hub.rotation.y = i < 2 ? Math.atan(tangent / path) : 0;
    if (i < 2 || !handbrake) wheels[i].rotation.x -= travel * path / (radius * Math.cos(hub.rotation.y));
  }
}

/** The asset is authored in metres. Both player and replay have their origin at road level. */
export class RoadCar {
  readonly group = new THREE.Group();
  readonly driver?: Driver;
  readonly exhaust?: ExhaustFlames;
  readonly spec: NonNullable<ReturnType<typeof roadSpec>>;
  readonly hubs = Array.from({ length: 4 }, () => new THREE.Group());
  readonly wheels = this.hubs.map(() => new THREE.Group());
  private paint?: THREE.MeshStandardMaterial;
  private brake?: THREE.MeshStandardMaterial;
  private livery = 0;
  needsPaint = false;
  loadError = false;

  constructor(readonly vehicle: VehicleDefinition, ghost?: THREE.MeshBasicMaterial) {
    const spec = roadSpec(vehicle);
    if (!spec) throw new Error('Missing road car dimensions for ' + vehicle.id);
    this.spec = spec;
    const fuel = fuelRoadSpec(vehicle);
    if (fuel && !ghost) {
      this.exhaust = new ExhaustFlames(roadExhaustPorts(fuel));
      this.group.add(this.exhaust.group);
    }
    for (const [i, hub] of this.hubs.entries()) {
      hub.position.set((i % 2 ? 1 : -1) * spec.halfTrack, spec.radius, (i < 2 ? -1 : 1) * spec.halfBase);
      hub.add(this.wheels[i]);
      this.group.add(hub);
    }
    if (!ghost) {
      this.driver = new Driver(vehicle);
      this.group.add(this.driver.mesh);
      this.group.add(contactShadow(spec.bodyWidth / 2, (spec.nose + spec.tail) / 2,
        spec.halfTrack, spec.halfBase, spec.width));
    }
    const id = vehicle.id;
    void new GLTFLoader().loadAsync(roadAssetPath(vehicle) + '.glb').then(({ scene }) => {
      // A late response must not attach to a car the player already replaced.
      if (!this.group.parent) { disposeObject(scene); return; }
      const wheels = this.hubs.map((_, i) => scene.getObjectByName(id + '_hub' + i));
      if (!scene.getObjectByName(id + '_body') || wheels.some(wheel => !wheel)) {
        disposeObject(scene);
        throw new Error('Missing car body or wheel hub');
      }
      const replaced = new Set<THREE.Material>();
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (ghost) {
          replaced.add(node.material);
          node.material = ghost;
        } else if (node.material.name === 'Paint_' + id) this.paint = node.material;
        else if (node.material.name === 'Brake') this.brake = node.material;
        else if (node.material.name === 'Tinted glass') {
          // Keep the deeper tint on the enclosed race cockpits while leaving the roadster screen clear.
          node.material.opacity = vehicle.racer && id !== 'laurel' ? .71 : .57;
          node.material.depthWrite = false;
          node.material.side = THREE.FrontSide;
        }
      });
      replaced.forEach(material => material.dispose());
      wheels.forEach((mesh, i) => {
        mesh!.position.set(0, 0, 0);
        this.wheels[i].add(mesh!);
        const caliper = scene.getObjectByName(id + '_caliper' + i);
        if (caliper) {
          // The caliper steers with the hub, independently of rim rotation.
          // Loading may finish mid-compression. Use the authored rest height.
          caliper.position.sub(this.hubs[i].position);
          caliper.position.y += this.hubs[i].position.y - spec.radius;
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
    this.paint?.color.set(index === 0 ? '#' + this.spec.color : LIVERIES[index].color);
  }

  setTravel(travel: readonly number[]) {
    for (let i = 0; i < 4; i++) this.hubs[i].position.y = this.spec.radius + travel[i];
  }

  update(speed: number, steering: number, driftAngle: number, brake: boolean, handbrake: boolean, dt: number, throttle = false) {
    this.needsPaint = false;
    turnRoadWheels(this.hubs, this.wheels, this.spec.radius, speed * dt, steering, driftAngle, handbrake);
    this.driver?.update((this.hubs[0].rotation.y + this.hubs[1].rotation.y) / 2, driftAngle, speed, brake, throttle, dt);
    if (this.brake) this.brake.emissiveIntensity = brake || handbrake ? 3.2 : .42;
  }
}
