import * as THREE from 'three';
import type { RiderModel } from './longboard-rider-model';
import type { FinishGesture } from './longboard-celebration';

const v = () => new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;

/** The rider meshes share one skeleton. Each discipline supplies its own contact targets. */
export abstract class RiderPose {
  celebration?: FinishGesture;
  protected readonly joint = v();
  protected readonly end = v();
  protected readonly axis = v();
  protected readonly bend = v();
  protected readonly x = v(); protected readonly y = v(); protected readonly z = v();
  protected readonly matrix = new THREE.Matrix4();
  private readonly lift = v(); private readonly hinge = v();
  private readonly collar = v(); private readonly chin = v(); private readonly gaze = v();

  constructor(readonly model: RiderModel) {}

  protected placeHead(pitch: number, lookYaw: number, roll: number) {
    const { model } = this;
    model.helmet.position.set(0, .405, 0).multiply(model.torso.scale).applyQuaternion(model.torso.quaternion).add(model.torso.position);
    model.helmet.position.y += .118;
    model.helmet.position.x -= Math.sin(lookYaw) * .025;
    model.helmet.position.z -= Math.cos(lookYaw) * .025;
    model.helmet.rotation.set(pitch, lookYaw, roll, 'YXZ');
    // Bridge collar and helmet with a continuous undersuit, even in a deep tuck.
    this.collar.set(0, .386, 0).multiply(model.torso.scale).applyQuaternion(model.torso.quaternion).add(model.torso.position);
    this.chin.set(0, -.085, .008).applyQuaternion(model.helmet.quaternion).add(model.helmet.position);
    this.gaze.set(-Math.sin(lookYaw), 0, -Math.cos(lookYaw));
    this.segment(model.neck, this.collar, this.chin, this.gaze);
    model.neck.scale.y = this.collar.distanceTo(this.chin) / .12;
  }

  protected placeLeg(i: number, hip: THREE.Vector3, ankle: THREE.Vector3, pole: THREE.Vector3, kneeFloor?: number) {
    this.solve(hip, ankle, pole, .41, .39, kneeFloor);
    this.placeLimb(hip, this.model.legs[2*i], this.model.legs[2*i+1], this.model.knees[i]);
  }

  protected placeArm(i: number, shoulder: THREE.Vector3, wrist: THREE.Vector3, pole: THREE.Vector3) {
    this.solve(shoulder, wrist, pole, .29, .28);
    this.placeLimb(shoulder, this.model.arms[2*i], this.model.arms[2*i+1], this.model.elbows[i]);
  }

  /** Blend from the sport's hand contact into the same shoulder arc and elbow guide. */
  protected celebrateArm(i: number, shoulder: THREE.Vector3, wrist: THREE.Vector3, guide: THREE.Vector3) {
    if (!this.celebration?.cheer) return;
    const { time, trick, pump, cheer } = this.celebration;
    const sign = i ? 1 : -1;
    const lift = THREE.MathUtils.smoothstep(time, .48, i ? 1.18 : 1.29);
    let raised = i ? 1.11 : .98;
    let reach = .54 - (i ? .225 * pump : 0);
    if (trick === 'carve') raised = .1 + sign * .16;
    if (trick === 'switch') raised = i ? 1.32 : -.4;
    if (trick === 'slide') {
      raised = .91;
      reach -= .22 * THREE.MathUtils.smoothstep(time, .85, 1.32);
    }
    const angle = THREE.MathUtils.lerp(-.98, raised, lift);
    const torso = this.model.torso.quaternion;
    this.x.set(sign * Math.cos(angle) * reach, Math.sin(angle) * reach, -.075).applyQuaternion(torso).add(shoulder);
    wrist.lerp(this.x, cheer);
    guide.lerp(this.x.set(sign * .65, -.9, .55).applyQuaternion(torso), cheer);
  }

  protected orientGlove(i: number, spread: number) {
    const torso = this.model.torso.quaternion;
    this.z.subVectors(this.joint, this.end).normalize();
    // Hanging palms face the thighs. Raised balancing hands turn toward the road.
    this.y.set(i ? 1 : -1, 0, 0).applyQuaternion(torso);
    this.y.lerp(this.x.set(0, 1, 0), spread);
    if (this.celebration?.cheer) this.y.lerp(this.x.set(0, 0, 1).applyQuaternion(torso), this.celebration.cheer);
    this.x.crossVectors(this.y, this.z);
    if (this.x.lengthSq() < 1e-8) this.x.crossVectors(this.axis, this.bend);
    this.x.normalize(); this.y.crossVectors(this.z, this.x);
    this.model.gloves[i].quaternion.setFromRotationMatrix(this.matrix.makeBasis(this.x, this.y, this.z));
  }

  protected positionGlove(i: number) {
    const glove = this.model.gloves[i];
    glove.position.copy(this.end).sub(this.x.set(0, .004, .049).applyQuaternion(glove.quaternion));
  }

  private placeLimb(root: THREE.Vector3, upper: THREE.Mesh, lower: THREE.Mesh, joint?: THREE.Mesh) {
    this.segment(upper, root, this.joint, this.bend);
    this.segment(lower, this.joint, this.end, this.bend);
    if (joint) this.bendJoint(joint, upper, lower);
  }

  private solve(root: THREE.Vector3, target: THREE.Vector3, pole: THREE.Vector3, upper: number, lower: number, jointFloor = -Infinity) {
    this.axis.subVectors(target, root);
    const distance = clamp(this.axis.length(), Math.abs(upper - lower) + .001, upper + lower - .001);
    this.axis.normalize();
    this.end.copy(root).addScaledVector(this.axis, distance);
    const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upper * upper - along * along));
    this.bend.subVectors(pole, root).addScaledVector(this.axis, -this.bend.dot(this.axis)).normalize();
    this.joint.copy(root).addScaledVector(this.axis, along).addScaledVector(this.bend, height);
    if (this.joint.y < jointFloor) {
      // Rotate the bend around its bone axis instead of lifting the foot or stretching a leg.
      this.lift.set(0, 1, 0).addScaledVector(this.axis, -this.axis.y);
      const verticalReach = this.lift.length();
      if (verticalReach > 1e-6 && height > 1e-6) {
        this.lift.divideScalar(verticalReach);
        const amount = clamp((jointFloor - root.y - this.axis.y * along) / (height * verticalReach), -1, 1);
        this.hinge.copy(this.bend).addScaledVector(this.lift, -this.bend.dot(this.lift));
        if (this.hinge.lengthSq() < 1e-8) this.hinge.crossVectors(this.axis, this.lift);
        this.hinge.normalize();
        this.bend.copy(this.lift).multiplyScalar(amount).addScaledVector(this.hinge, Math.sqrt(1 - amount * amount));
        this.joint.copy(root).addScaledVector(this.axis, along).addScaledVector(this.bend, height);
      }
    }
  }

  private segment(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, front: THREE.Vector3) {
    this.y.subVectors(to, from).normalize();
    this.z.copy(front).negate().addScaledVector(this.y, front.dot(this.y)).normalize();
    this.x.crossVectors(this.y, this.z).normalize(); this.z.crossVectors(this.x, this.y);
    this.matrix.makeBasis(this.x, this.y, this.z);
    mesh.position.copy(from); mesh.quaternion.setFromRotationMatrix(this.matrix);
  }

  /** Center the rounded joint between the two segments as the limb bends. */
  private bendJoint(joint: THREE.Mesh, upper: THREE.Mesh, lower: THREE.Mesh) {
    joint.position.copy(lower.position);
    joint.quaternion.slerpQuaternions(upper.quaternion, lower.quaternion, .5);
    const halfCos = upper.quaternion.dot(lower.quaternion);
    const compression = 1 - halfCos * halfCos;
    joint.scale.set(1 + .02 * compression, 1 - .06 * compression, 1 + .025 * compression);
  }
}
