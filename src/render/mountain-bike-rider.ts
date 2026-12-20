import * as THREE from 'three';
import type { LongboardAppearance } from '../settings';
import { RiderModel } from './longboard-rider-model';
import { RiderPose } from './rider-pose';

/** Bike-local targets. The fork mesh already includes the closed hands around the grips. */
export class MountainBikeRider extends RiderPose {
  private readonly start = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();

  constructor(look: LongboardAppearance, compact = false) {
    super(new RiderModel(undefined, look.outfit, !compact, undefined, look.pantsLength, look.helmet, look.tattoos));
    this.model.setPantsColor(look.pantsColor);
    this.model.setLivery(look.livery);
    for (const glove of this.model.gloves) glove.visible = false;
  }

  pose(fork: THREE.Object3D, crank: THREE.Object3D, roll: number, tuck: number, compression: number) {
    const { model, start, target, pole } = this;
    const { pelvis, torso } = model;
    // Shift back over the saddle and fold at the hips while keeping the visor up.
    pelvis.position.set(roll * .07, Math.max(1.049, 1.09 - .034 * tuck - compression * .55), .235 + .055 * tuck);
    pelvis.rotation.x = -.14 - .12 * tuck;
    torso.position.copy(pelvis.position);
    torso.rotation.x = -.82 - .32 * tuck;
    this.placeHead(-.07 - .06 * tuck, fork.rotation.y * .65, -roll * .4);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      start.set(side * .19, .31, -.014).multiply(torso.scale).applyQuaternion(torso.quaternion).add(torso.position);
      target.set(side * .338, .12, -.006).applyQuaternion(fork.quaternion).add(fork.position);
      pole.set(side * .79, 0, 1).add(start);
      this.placeArm(i, start, target, pole);

      // Rotate the pedal spindle with the crank, keeping the sole level on its upper edge.
      const shoe = model.shoes[i];
      shoe.position.set(side * .127, 0, -side * .166).applyQuaternion(crank.quaternion).add(crank.position);
      shoe.position.y += .065;
      shoe.position.z += .042;
      start.set(side * .111, -.04, 0).applyQuaternion(pelvis.quaternion).add(pelvis.position);
      target.set(0, .069, .035).add(shoe.position);
      pole.set(side * .12, 0, -1).add(start);
      this.placeLeg(i, start, target, pole);
    }
  }
}
