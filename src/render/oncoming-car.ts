import { trafficRim } from './wheel-material';
import * as THREE from 'three';
import { drawHelmets } from '../content/helmets';
import type { VehicleDefinition, VehicleId } from '../content/vehicles';
import { settings } from '../settings';
import type { OncomingCar } from '../simulation/downhill-traffic';
import type { Track } from '../simulation/track';
import { disposeObject } from './dispose';
import { contactShadow } from './ground-shadow';
import { Motorcycle } from './motorcycle';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, WHEEL_RADIUS } from './vehicle-model';

const paint: Partial<Record<VehicleId, string>> = {
  swift: '#f45521', falcon: '#3062be', comet: '#f9c543', nomad: '#cc4638', thunder: '#903461',
  vortex: '#e63135', summit: '#7d984e', neon: '#12b5b9', coast: '#70a6ce', dune: '#ec981d',
  solar: '#50b794', relay: '#e8e4db', pulse: '#734ed1',
  apex: '#ed3526', trail: '#ff981f', ember: '#2975c9', iron: '#9c2a39', north: '#43a392',
};

/** Keep a single scene node and only the current vehicle's meshes resident. */
export class OncomingCarView {
  readonly group = new THREE.Group();
  private readonly wheels: THREE.Group[] = [];
  private vehicle?: VehicleDefinition;
  private bike?: Motorcycle;
  private lastTime = 0;

  private setVehicle(vehicle: VehicleDefinition) {
    if (this.vehicle) {
      disposeObject(this.group);
      this.group.clear();
      this.wheels.length = 0;
    }
    this.vehicle = vehicle;
    this.bike = undefined;
    this.group.name = 'uphill-traffic';
    const color = paint[vehicle.id] ?? '#f45521';
    if (vehicle.mode === 'motorcycle') {
      // Motorcycle already scales the entire bike, including its leaning rider.
      this.group.scale.setScalar(1);
      this.bike = new Motorcycle(vehicle, 'rival', color, '#fff4cf', {
        style: drawHelmets(1, settings.helmets.motorcycle.style)[0],
        ribbons: settings.helmets.motorcycle.ribbons,
      });
      this.group.add(this.bike.group);
      return;
    }
    const materials = createVehicleMaterials(color, '#fff4cf', 'rival');
    materials.light.emissiveIntensity = 3;
    this.group.scale.set(...vehicle.scale);
    const body = buildVehicleBody(vehicle, materials, 'rival');
    body.name = 'uphill-' + vehicle.id;
    this.group.add(body);
    const layout = wheelLayout(vehicle);
    const axles = new THREE.Group();
    axles.scale.copy(layout.scale);
    const geometry = buildWheelGeometry('rival', vehicle.body);
    const rim = trafficRim(geometry.rim, materials.alloy);
    for (const center of layout.centers) {
      const wheel = new THREE.Group();
      wheel.position.copy(center);
      wheel.add(new THREE.Mesh(geometry.tyre, materials.rubber), new THREE.Mesh(geometry.rim, rim));
      axles.add(wheel);
      this.wheels.push(wheel);
    }
    const shadow = contactShadow(1.12, 2.16, Math.abs(layout.centers[0].x * layout.scale.x), 1.295, .342 * layout.scale.x, { nose: 2.16 });
    shadow.position.y = .02;
    this.group.add(axles, shadow);
  }

  update(track: Track, car: OncomingCar, elapsed: number, reduced = false) {
    if (this.vehicle !== car.vehicle) {
      this.setVehicle(car.vehicle);
      this.lastTime = car.startedAt;
    }
    const distance = car.distanceAt(elapsed);
    track.positionInto(this.group.position, distance, car.lane);
    this.group.position.y += .045;
    this.group.rotation.set(-Math.atan(track.grade(distance)), car.headingAt(track, distance), 0, 'YXZ');
    if (this.bike) {
      // Travel is toward decreasing track distance, reversing the signed bend.
      const steer = THREE.MathUtils.clamp(track.curvature(distance - car.speed * .15) * 35, -1, 1);
      const time = Math.max(car.startedAt, elapsed);
      this.bike.update(car.speed, steer, 0, false, false, Math.max(0, time - this.lastTime), reduced);
      this.lastTime = time;
      return;
    }
    const angle = (distance - car.start) / (WHEEL_RADIUS * car.vehicle.scale[1]);
    for (const wheel of this.wheels) wheel.rotation.x = angle;
  }
}
