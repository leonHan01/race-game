import * as THREE from 'three';
import { ONCOMING_VEHICLE, type OncomingCar } from '../simulation/downhill-traffic';
import type { Track } from '../simulation/track';
import { contactShadow } from './ground-shadow';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, WHEEL_RADIUS } from './vehicle-model';

/** Reuse one lightweight hatchback across all encounters, including its wheel geometry. */
export class OncomingCarView {
  readonly group = new THREE.Group();
  private readonly wheels: THREE.Group[] = [];

  constructor() {
    const vehicle = ONCOMING_VEHICLE;
    const materials = createVehicleMaterials('#f45521', '#fff4cf', 'rival');
    materials.light.emissiveIntensity = 3;
    this.group.name = 'uphill-traffic';
    this.group.scale.set(...vehicle.scale);
    this.group.add(buildVehicleBody(vehicle, materials, 'rival'));
    const layout = wheelLayout(vehicle);
    const axles = new THREE.Group();
    axles.scale.copy(layout.scale);
    const geometry = buildWheelGeometry('rival', vehicle.body);
    for (const center of layout.centers) {
      const wheel = new THREE.Group();
      wheel.position.copy(center);
      wheel.add(new THREE.Mesh(geometry.tyre, materials.rubber), new THREE.Mesh(geometry.rim, materials.alloy));
      axles.add(wheel);
      this.wheels.push(wheel);
    }
    const shadow = contactShadow(1.12, 2.16, Math.abs(layout.centers[0].x * layout.scale.x), 1.295, .342 * layout.scale.x);
    shadow.position.y = .02;
    this.group.add(axles, shadow);
  }

  update(track: Track, car: OncomingCar, elapsed: number) {
    const distance = car.distanceAt(elapsed);
    track.positionInto(this.group.position, distance, car.lane);
    this.group.position.y += .045;
    this.group.rotation.set(-Math.atan(track.grade(distance)), car.headingAt(track, distance), 0, 'YXZ');
    const angle = (distance - car.start) / (WHEEL_RADIUS * ONCOMING_VEHICLE.scale[1]);
    for (const wheel of this.wheels) wheel.rotation.x = angle;
  }
}
