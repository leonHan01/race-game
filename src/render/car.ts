import { watchRim } from './rim-blur';
import { fitLampAssemblies } from './lamp-fit';
import { addLampCovers } from './lamp-covers';
import { rimMaterial } from './tyre-surface';
import type { WheelTravel } from './wheel-travel';
import { Driver } from './driver';
import { contactShadow } from './ground-shadow';
import { RoadCar, turnRoadWheels } from './road-car';
import { Offroader } from './offroader';
import { LongboardRider } from './longboard';
import * as THREE from 'three';
import { LIVERIES, settings } from '../settings';
import { applyVehiclePaint } from './vehicle-paint';
import { DEFAULT_CAR, getVehicle, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { buildVehicleBody, buildWheelGeometry, buildDoorDecalGeometry, createVehicleMaterials, wheelLayout, rimRadius, playerWheelYaw, WHEEL_RADIUS, carExhaustPorts, REAR_PLATE } from './vehicle-model';
import { MountainBike } from './mountain-bike';
import { Motorcycle } from './motorcycle';
import { ExhaustFlames } from './exhaust-flames';
import { FighterJet } from './fighter-jet';

export function createPlayerVehicle(vehicle: VehicleDefinition, flying = false) {
  if (flying) return new FighterJet(vehicle);
  if (roadSpec(vehicle)) return new RoadCar(vehicle);
  if (vehicle.suspension) return new Offroader(vehicle);
  if (vehicle.mode === 'bicycle') return new MountainBike(vehicle);
  if (vehicle.mode === 'longboard') return LongboardRider.player(vehicle);
  if (vehicle.mode === 'motorcycle') return new Motorcycle(vehicle, 'player', undefined, undefined, settings.helmets.motorcycle);
  return new RallyCar(vehicle);
}

/** A sculpted rally car. Local forward is -Z; origin is the road contact point. */
export class RallyCar {
  readonly group = new THREE.Group();
  readonly driver: Driver;
  readonly suspension = new THREE.Group();
  readonly exhaust: ExhaustFlames;
  readonly wheels: THREE.Group[] = [];
  private readonly hubs: THREE.Group[] = [];
  private materials = createVehicleMaterials(LIVERIES[0].color, LIVERIES[0].accent);

  constructor(readonly vehicle: VehicleDefinition = getVehicle(DEFAULT_CAR)) {
    this.group.scale.set(...vehicle.scale);
    this.group.add(this.suspension);
    const g = this.suspension;
    this.exhaust = new ExhaustFlames(carExhaustPorts(vehicle));
    g.add(this.exhaust.group);
    // Four wheels share geometry and materials, but keep independent spin and steering.
    const geometry = buildWheelGeometry('player', vehicle.body);
    const rim = rimMaterial();
    const layout = wheelLayout(vehicle), axles = new THREE.Group();
    axles.scale.copy(layout.scale); this.group.add(axles);
    for (const center of layout.centers) {
      const axle = new THREE.Group(); axle.position.copy(center);
      const wheel = new THREE.Group(); axle.add(wheel);
      wheel.rotation.y = playerWheelYaw(center);
      const tyre = new THREE.Mesh(geometry.tyre, this.materials.rubber);
      tyre.name = 'Tyre';
      const casting = new THREE.Mesh(geometry.rim, rim);
      casting.name = 'Rim';
      wheel.add(tyre, casting);
      watchRim(wheel, rimRadius(vehicle.body), .173);
      this.wheels.push(wheel); axles.add(axle);
      this.hubs.push(axle);
    }
    this.driver = new Driver(vehicle);
    const body = buildVehicleBody(vehicle, this.materials, 'player', this.hubs, true);
    fitLampAssemblies(body,vehicle);
    addLampCovers(body,vehicle);
    // Only rubber uses a normal map. Decals, plates and wheels are separate meshes.
    for (const part of body.children) {
      if (part instanceof THREE.Mesh && part.material !== this.materials.rubber) part.geometry.deleteAttribute('uv');
    }
    g.add(body, this.driver.mesh);
    // Racing number and sponsorship are native canvas textures, not downloaded assets.
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#eeeade'; ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#252923'; ctx.font = '900 86px Arial'; ctx.textAlign = 'center'; ctx.fillText('07', 128, 88);
    ctx.font = 'bold 15px Arial'; ctx.fillText('DUSTLINE RACING', 128, 116);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const decal = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1 });
    for (const side of [-1, 1]) {
      const number = new THREE.Mesh(buildDoorDecalGeometry(vehicle, side), decal);
      number.name = 'vehicle-number';
      body.add(number);
    }
    const plateCanvas = document.createElement('canvas'); plateCanvas.width = 256; plateCanvas.height = 64;
    const pc = plateCanvas.getContext('2d')!;
    pc.fillStyle = '#e4e8e5'; pc.fillRect(0, 0, 256, 64);
    pc.fillStyle = '#243e63'; pc.fillRect(0, 0, 25, 64);
    pc.fillStyle = '#18212a'; pc.font = 'bold 43px Arial'; pc.textAlign = 'center'; pc.fillText('DL 007', 143, 48);
    const plateTexture = new THREE.CanvasTexture(plateCanvas); plateTexture.colorSpace = THREE.SRGBColorSpace;
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.135), new THREE.MeshStandardMaterial({ map: plateTexture, roughness: 0.46 }));
    rearPlate.position.set(...REAR_PLATE); body.add(rearPlate);
    this.group.add(contactShadow(1.12, 2.16, Math.abs(layout.centers[0].x * layout.scale.x),
      1.295, .342 * layout.scale.x, { nose: 2.16 }));
  }

  setLivery(index: number) {
    applyVehiclePaint(this.materials.paint, index);
    this.materials.accent.color.set(LIVERIES[index].accent);
  }
  setTravel(travel: readonly number[]) {
    for (let i = 0; i < 4; i++) this.hubs[i].position.y = WHEEL_RADIUS + travel[i] / this.vehicle.scale[1];
  }

  update(speed: number, steering: number, driftAngle: number, brake: boolean, handbrake: boolean, dt: number, throttle = false, motion?: WheelTravel) {
    const scale = this.vehicle.scale[1], radius = WHEEL_RADIUS * scale;
    turnRoadWheels(this.hubs, this.wheels, radius, motion ?? speed * dt, steering, driftAngle, handbrake, radius, scale, speed);
    this.driver.update((this.hubs[0].rotation.y + this.hubs[1].rotation.y) / 2, driftAngle, speed, brake, throttle, dt);
    this.materials.brake.emissiveIntensity = brake || handbrake ? 2.8 : 0.3;
  }
}
