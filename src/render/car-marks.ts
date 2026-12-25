import * as THREE from 'three';
import { roadRearAxle, roadSpec } from '../content/vehicles';
import type { VehiclePose } from '../presentation';
import { creekDepth } from '../simulation/free-roam';
import type { Controls, Race } from '../simulation/race';
import { scuffTexture, SkidMarks } from './skid-marks';

export class CarMarks extends SkidMarks {
  private readonly contacts = Array.from({ length: 4 }, () => new THREE.Vector3());
  private readonly strengths = [0, 0, 0, 0];
  private frontWidth = 0;
  private rearWidth = 0;

  constructor() {
    super(512, 7, scuffTexture());
    this.mesh.name = 'car-tyre-marks';
  }

  protected override halfWidth(intensity: number, index: number) {
    return (index < 2 ? this.frontWidth : this.rearWidth) * (.49 + .1 * intensity);
  }

  updateCar(race: Race, pose: VehiclePose, wheels: readonly THREE.Object3D[], controls: Controls,
    rearLeft: THREE.Vector3, rearRight: THREE.Vector3, offsetX: number, offsetZ: number) {
    const speed = Math.abs(pose.speed);
    // Braking transfers load forward. In a drift the rear tyres slide more than the fronts.
    const braking = pose.speed > 0 ? controls.brake : controls.throttle;
    const brake = braking ? .42 + .53 * THREE.MathUtils.smoothstep(speed, 3, 27) : 0;
    const slide = Math.abs(Math.sin(pose.driftAngle));
    const front = Math.max(brake, race.drifting ? .35 + .48 * slide : .65 * slide);
    const rear = Math.max(race.rearWheelSlip, .64 * brake);
    if (Math.max(front, rear) < .16) {
      this.drawContacts(this.contacts, 0, 0, pose.elapsed);
      return;
    }
    this.frontWidth = race.vehicle.suspension?.width ?? roadSpec(race.vehicle)?.width ?? .342 * race.vehicle.scale[1];
    this.rearWidth = roadRearAxle(race.vehicle)?.width ?? this.frontWidth;
    const faults = race.damage?.wheels('player');
    this.contacts[2].copy(rearLeft);
    this.contacts[3].copy(rearRight);
    for (let i = 0; i < 4; i++) {
      const point = this.contacts[i], strength = i < 2 ? front : rear;
      this.strengths[i] = 0;
      if (faults?.wheels[i]?.lost || strength < .16 || (race.ride?.load[i] ?? 1) <= .01
        || (pose.suspension && pose.suspension.travel[i] <= -race.vehicle.suspension!.droop)) continue;
      if (i < 2) wheels[i].getWorldPosition(point);
      const x = point.x - offsetX, z = point.z - offsetZ;
      if (race.isPass && creekDepth(x, z) > .01) continue;
      if (i < 2) point.y = race.track.surfaceHeight(x, z, race.isMini ? pose.distance : undefined) + .065;
      this.strengths[i] = strength;
    }
    this.drawContacts(this.contacts, 4, this.strengths, pose.elapsed);
  }
}
