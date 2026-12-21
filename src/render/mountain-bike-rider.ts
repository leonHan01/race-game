import * as THREE from 'three';
import type { LongboardAppearance } from '../settings';
import type { RailBalance } from '../simulation/longboard-motion';
import { RiderModel } from './longboard-rider-model';
import { RiderPose } from './rider-pose';

/** Bike-local targets. The fork mesh already includes the closed hands around the grips. */
export class MountainBikeRider extends RiderPose {
  private readonly start = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();

  constructor(look: LongboardAppearance, compact = false, shared?: RiderModel) {
    super(new RiderModel(undefined, look.outfit, !compact, shared, look.pantsLength, look.helmet, look.tattoos));
    this.model.setPantsColor(look.pantsColor);
    this.model.setLivery(look.livery);
    for (const glove of this.model.gloves) glove.visible = false;
  }

  pose(fork: THREE.Object3D, crank: THREE.Object3D, roll: number, tuck: number, compression: number, standing = 0, reduced = false,
    balance?: RailBalance, whip = 0, table = 0, feet = 0, spinLead = 0) {
    const { model, start, target, pole } = this;
    const { pelvis, torso } = model;
    // Keep the shoulders within reach of the bars until the hands let go.
    const rise = this.celebration ? Math.min(this.celebration.cheer, this.celebration.riseUp) : 0;
    const pump = this.celebration?.pump ?? 0;
    // Rise over the bottom bracket, transferring weight to the descending pedal.
    const sway = reduced ? 0 : standing * Math.sin(crank.rotation.x + .65) * (1 - Math.max(whip, table, feet));
    // The hips move off the rail first. Catch the weight through the bars
    // slightly later, then counter-lean while the elbows are still bent.
    const freedom = (reduced ? .35 : 1) * (1 - .25 * tuck) * (1 - rise);
    const jolt = (balance?.railSway ?? 0) * freedom;
    const brace = (balance?.railBrace ?? 0) * freedom;
    const load = Math.abs(jolt);
    const seated = Math.max(1.049, 1.09 - .034 * tuck - compression * .55 - .036 * pump);
    pelvis.position.set(roll * .07 + .034 * sway - .033 * jolt,
      Math.max(1.049, seated + .145 * standing - (.021 + .026 * standing) * load),
      .235 + .055 * tuck - .14 * standing - .017 * load);
    pelvis.rotation.x = -.14 - .12 * tuck;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const shoe = model.shoes[i];
      shoe.position.set(side * .127, 0, -side * .166).applyQuaternion(crank.quaternion).add(crank.position);
      shoe.position.y += .065;
      shoe.position.z += .042;
      // Push off both pedals, then draw the feet back to the moving cranks.
      if (feet) shoe.position.lerp(target.set(side * .72, .68, .12), feet);
      shoe.rotation.z = side * .42 * feet;
      if (standing > .001) {
        // Leave the extended knee slightly bent even at bottom dead centre.
        start.set(side * .111, -.04, 0).applyQuaternion(pelvis.quaternion);
        target.set(0, .069, .035).applyQuaternion(shoe.quaternion).add(shoe.position);
        const dx = pelvis.position.x + start.x - target.x;
        const dz = pelvis.position.z + start.z - target.z;
        const reach = Math.sqrt(Math.max(0, .791 ** 2 - dx * dx - dz * dz));
        pelvis.position.y = Math.min(pelvis.position.y, target.y + reach - start.y);
      }
    }
    torso.position.copy(pelvis.position);
    torso.rotation.set(THREE.MathUtils.lerp(-.82 - .32 * tuck - .17 * standing, .035 - .12 * pump, rise)
      - .085 * load + .07 * tuck * Math.abs(brace),
      .055 * brace - .26 * whip + .16 * spinLead, .055 * sway - .09 * pump + .19 * jolt - .045 * brace - .29 * table);
    this.placeHead(-.07 - .06 * tuck + .12 * rise - .16 * pump - .075 * load,
      fork.rotation.y * .65 + .045 * brace - .5 * whip + .5 * spinLead, -roll * .4 + .08 * jolt - .035 * brace - .25 * table);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      start.set(side * .19, .31, -.014).multiply(torso.scale).applyQuaternion(torso.quaternion).add(torso.position);
      target.set(side * .338, .12, -.006).applyQuaternion(fork.quaternion).add(fork.position);
      pole.set(side * .79 + .28 * brace, -.24 * Math.abs(brace), 1);
      this.celebrateArm(i, start, target, pole);
      this.placeArm(i, start, target, pole.add(start));
      if (this.celebration?.cheer) {
        this.orientGlove(i, 1);
        this.positionGlove(i);
      }

      const shoe = model.shoes[i];
      start.set(side * .111, -.04, 0).applyQuaternion(pelvis.quaternion).add(pelvis.position);
      target.set(0, .069, .035).applyQuaternion(shoe.quaternion).add(shoe.position);
      pole.set(side * .12, 0, -1).add(start);
      this.placeLeg(i, start, target, pole);
    }
  }
}
