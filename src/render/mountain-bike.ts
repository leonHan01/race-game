import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { VehicleDefinition } from '../content/vehicles';
import { LIVERIES, longboardAppearance } from '../settings';
import { MountainBikeRider } from './mountain-bike-rider';
import { contactShadow } from './ground-shadow';
import { disposeObject } from './dispose';

const axle = new THREE.Vector3(1, 0, 0);
const headAxis = new THREE.Vector3(0, .157, .073).normalize();

function bicycleRig(scene: THREE.Group) {
  function part(name: string) {
    const node = scene.getObjectByName(name);
    if (!node) throw new Error('Missing MTB part ' + name);
    return node;
  }
  const fork = part('Fork'), front = part('FrontWheel');
  const rear = part('RearWheel'), swing = part('Swingarm');
  const frontOffset = front.position.clone().sub(fork.position);
  const rearOffset = rear.position.clone().sub(swing.position);
  const paint = part('Paint');
  if (!(paint instanceof THREE.Mesh) || !(paint.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error('Missing MTB frame finish');
  }
  return {
    scene, fork, front, frontOffset, paint, rear, rearOffset, swing,
    sliders: part('Sliders'), crank: part('Crank'),
  };
}

// Leave the drivetrain and wheels shared across the pack. Each rider gets
// independent frame paint and glove highlights on the handlebar grips.
function tintBike({ paint, fork }: ReturnType<typeof bicycleRig>, color: string) {
  const tint = new THREE.Color(color);
  paint.material = paint.material.clone();
  paint.material.color.copy(tint);
  if (!(fork instanceof THREE.Mesh)) return;
  fork.geometry = fork.geometry.clone();
  const colors = fork.geometry.getAttribute('color');
  for (let i = 0; i < colors.count; i++) {
    if (colors.getX(i) > .9 && colors.getY(i) < .25 && colors.getZ(i) < .06) {
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }
}

export class MountainBike {
  readonly group = new THREE.Group();
  readonly exhaust = undefined;
  needsPaint = false;
  loadError = false;
  private rig?: ReturnType<typeof bicycleRig>;
  private rider?: MountainBikeRider;
  private spin = 0;
  private tuck = 0;
  private frontTravel = 0;
  private rearTravel = 0;

  static load() {
    return new GLTFLoader().loadAsync('/vehicles/mtb.glb').then(({ scene }) => {
      // Blender keeps a posed athlete for the thumbnail. Only the bike and grips
      // are needed here. The frame shares the same material as the removed meshes.
      for (const node of [...scene.children]) {
        if (/^(Rider|(Sleeve|Arm|Thigh|Shin|Shoe)[LR])$/.test(node.name)) {
          node.removeFromParent();
          if (node instanceof THREE.Mesh) node.geometry.dispose();
        }
      }
      return scene;
    });
  }

  constructor(readonly vehicle: VehicleDefinition, ghost?: THREE.MeshBasicMaterial,
    rival?: { source: Promise<THREE.Group>; color: string }, private look = longboardAppearance()) {
    if (!ghost) this.group.add(contactShadow(.28, .99, 0, .62, .074));
    void (rival?.source ?? MountainBike.load()).then(source => {
      if (!this.group.parent) {
        if (!rival) disposeObject(source);
        return;
      }
      const scene = rival ? source.clone(true) : source;
      this.rig = bicycleRig(scene);
      this.rider = new MountainBikeRider(this.look, !!ghost || !!rival);
      scene.add(this.rider.model.root);
      if (ghost) {
        const originals = new Set<THREE.Material>();
        scene.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          originals.add(node.material);
          node.material = ghost;
        });
        for (const material of originals) {
          if (material instanceof THREE.MeshStandardMaterial) material.map?.dispose();
          material.dispose();
        }
      } else if (rival) tintBike(this.rig, rival.color);
      else this.setLivery(this.look.livery);
      this.group.add(scene);
      this.needsPaint = true;
    }).catch(error => {
      console.error('Mountain bike failed to load', error);
      this.loadError = this.needsPaint = true;
    });
  }

  setLivery(index: number) {
    this.look.livery = index;
    this.rig?.paint.material.color.set(LIVERIES[index].color);
    this.rider?.model.setLivery(index);
  }

  setAppearance(look = longboardAppearance()) {
    const { outfit, pantsLength, tattoos, helmet } = this.look;
    this.look = look;
    if (!this.rig || !this.rider) return;
    if (outfit !== look.outfit || pantsLength !== look.pantsLength || tattoos !== look.tattoos || helmet !== look.helmet) {
      const old = this.rider.model.root;
      old.removeFromParent();
      disposeObject(old);
      this.rider = new MountainBikeRider(look);
      this.rig.scene.add(this.rider.model.root);
    } else this.rider.model.setPantsColor(look.pantsColor);
  }

  get riderModel() { return this.rider?.model; }

  reset() {
    this.spin = this.tuck = this.frontTravel = this.rearTravel = 0;
    if (this.rig) this.rig.crank.rotation.x = this.rig.front.rotation.x = this.rig.rear.rotation.x = 0;
  }

  setTravel(travel: readonly number[]) {
    this.frontTravel = travel[0];
    this.rearTravel = travel[1];
  }

  update(speed: number, steering: number, drift: number, _brake: boolean, rearBrake: boolean, dt: number,
    pedalling = false, tucked = false, airborne = false, reduced = false, windDetail = 1) {
    this.needsPaint = false;
    if (!this.rig || !this.rider) return;
    const { scene, fork, front, frontOffset, rear, crank } = this.rig;
    const roll = -steering * Math.min(.51, speed * .035);
    scene.rotation.z = roll;
    fork.quaternion.setFromAxisAngle(headAxis, -steering * (.09 + .23 / (1 + speed * .4)));
    // The fork telescopes along its steering axis. The rear axle follows the
    // swingarm arc about the bottom bracket, including full droop in flight.
    const { sliders, swing, rearOffset } = this.rig;
    front.position.copy(frontOffset).addScaledVector(headAxis, this.frontTravel / headAxis.y)
      .applyQuaternion(fork.quaternion).add(fork.position);
    sliders.position.copy(front.position);
    sliders.quaternion.copy(fork.quaternion);
    swing.rotation.x = -Math.asin(this.rearTravel / rearOffset.z);
    rear.position.copy(rearOffset).applyQuaternion(swing.quaternion).add(swing.position);
    this.spin -= speed * dt / .37;
    front.quaternion.setFromAxisAngle(axle, this.spin).premultiply(fork.quaternion);
    if (!rearBrake) rear.rotation.x -= speed * dt / .37;

    // Coasting disengages the cranks. Ease back to level pedals for the descent.
    const ease = 1 - Math.exp(-10 * dt);
    if (pedalling && !airborne) crank.rotation.x -= Math.min(10.5, 3 + speed * .62) * dt;
    else crank.rotation.x += (Math.round(crank.rotation.x / Math.PI) * Math.PI - crank.rotation.x) * ease;
    this.tuck += (Number(tucked) - this.tuck) * ease;
    this.rider.pose(fork, crank, roll, this.tuck, Math.max(0, this.frontTravel, this.rearTravel));
    // Unlike a board tuck the hands stay on the bars, leaving the back hem free.
    this.rider.model.updateWind(speed, steering, drift, dt, 0, reduced, windDetail);
  }
}
