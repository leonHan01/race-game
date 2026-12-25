import { watchRim } from './rim-blur';
import { finishBicycleWheel } from './wheel-finish';
import type { WheelTravel } from './wheel-travel';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bikeGeometry, type VehicleDefinition } from '../content/vehicles';
import { longboardAppearance } from '../settings';
import { applyVehiclePaint } from './vehicle-paint';
import { sampleRailBalance, type RailBrush } from '../simulation/longboard-motion';
import type { BikeTrickPose } from '../simulation/mountain-bike';
import { MountainBikeRider } from './mountain-bike-rider';
import type { FinishGesture } from './longboard-celebration';
import { ExhaustFlames } from './exhaust-flames';
import { contactShadow } from './ground-shadow';
import { disposeObject } from './dispose';

const axle = new THREE.Vector3(1, 0, 0);
const trailHeadAxis = new THREE.Vector3(0, .157, .073).normalize();

// The Blender rig places the eyes at local (0,0,0) and (0,1,0). Cache
// attachment points relative to their moving parts before the first ride.
function shockLink(shock: THREE.Object3D | undefined, lower: THREE.Object3D, upper: THREE.Object3D) {
  if (!shock) return;
  const up = new THREE.Vector3(0, 1, 0);
  const bottom = shock.position.clone().sub(lower.position);
  const top = up.clone().multiply(shock.scale).applyQuaternion(shock.quaternion)
    .add(shock.position).sub(upper.position);
  const span = new THREE.Vector3();
  return () => {
    shock.position.copy(bottom).applyQuaternion(lower.quaternion).add(lower.position);
    span.copy(top).applyQuaternion(upper.quaternion).add(upper.position).sub(shock.position);
    shock.scale.y = span.length();
    shock.quaternion.setFromUnitVectors(up, span.normalize());
  };
}

function bicycleRig(scene: THREE.Group, customGeometry: boolean) {
  function part(name: string) {
    const node = scene.getObjectByName(name);
    if (!node) throw new Error('Missing MTB part ' + name);
    return node;
  }
  const fork = part('Fork'), front = part('FrontWheel');
  const rear = part('RearWheel'), swing = part('Swingarm');
  const sliders = part('Sliders');
  const crank = part('Crank');
  const crankOffset = crank.position.equals(swing.position) ? null : crank.position.clone().sub(swing.position);
  const frontOffset = front.position.clone().sub(fork.position);
  const rearOffset = rear.position.clone().sub(swing.position);
  const paint = part('Paint');
  if (!(paint instanceof THREE.Mesh) || !(paint.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error('Missing MTB frame finish');
  }
  return {
    scene, fork, front, frontOffset, paint, rear, rearOffset, swing,
    headAxis: customGeometry ? frontOffset.clone().normalize().negate() : trailHeadAxis,
    sliders, crank, crankOffset,
    armLength: rearOffset.length(), armAngle: Math.atan2(rearOffset.y, rearOffset.z),
    frontShock: shockLink(scene.getObjectByName('FrontShock'), sliders, fork),
    rearShock: shockLink(scene.getObjectByName('RearShock'), swing, part('Frame')),
  };
}

// Tint only the frame enamel and glove highlights, preserving the frame's accent colours.
function tintBike({ paint, fork }: ReturnType<typeof bicycleRig>, color: string) {
  const tint = new THREE.Color(color);
  paint.material.color.copy(tint);
  if (!(fork instanceof THREE.Mesh)) return;
  const colors = fork.geometry.getAttribute('color');
  for (let i = 0; i < colors.count; i++) {
    if (colors.getX(i) > .9 && colors.getY(i) < .25 && colors.getZ(i) < .06) {
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }
}

// The GLB bakes the closed hands into the fork. Put their triangles last so
// releasing the grips only changes the draw range, leaving the brake levers intact.
function separateGripGloves(fork: THREE.Object3D) {
  if (!(fork instanceof THREE.Mesh)) return;
  const geometry: THREE.BufferGeometry = fork.geometry;
  const { index, attributes: { position, color } } = geometry;
  if (!index || !color) return;
  const tint = new THREE.Color(), bars: number[] = [], hands: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    // The two glove fabrics in blender-mtb.py are ink and orange.
    const pigment = Math.abs(position.getX(a)) > .28 ? tint.fromBufferAttribute(color, a).getHex() : 0;
    const part = pigment === 0x122339 || pigment === 0xff6828 ? hands : bars;
    part.push(a, index.getX(i + 1), index.getX(i + 2));
  }
  geometry.setIndex(bars.concat(hands));
  return { geometry, barCount: bars.length };
}

export class MountainBike {
  readonly group = new THREE.Group();
  exhaust?: ExhaustFlames;
  needsPaint = false;
  loadError = false;
  private rig?: ReturnType<typeof bicycleRig>;
  private rider?: MountainBikeRider;
  private grips?: ReturnType<typeof separateGripGloves>;
  private crankAngle = 0;
  private spin = 0;
  readonly windPose = { carve: 0, tuck: 0, slide: 0 };
  private readonly balance = { railSway: 0, railBrace: 0 };
  private readonly contacts = [new THREE.Vector3(), new THREE.Vector3()];
  private standing = 0;
  private frontTravel = 0;
  private rearTravel = 0;

  static load(id = 'mtb') {
    return new GLTFLoader().loadAsync(`/vehicles/${id}.glb`).then(({ scene }) => {
      // The original GLB includes a posed athlete. Only the bike and grips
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
    rival?: { color: string; sharedKit: { model?: MountainBikeRider['model'] } }, private look = longboardAppearance()) {
    const { halfBase, wheelRadius } = bikeGeometry(vehicle);
    if (!ghost) this.group.add(contactShadow(.28, halfBase + wheelRadius, 0, halfBase, wheelRadius * .2));
    void MountainBike.load(vehicle.id).then(scene => {
      if (!this.group.parent) { disposeObject(scene); return; }
      this.rig = bicycleRig(scene, !!vehicle.bike?.geometry);
      watchRim(this.rig.front, .85 * wheelRadius, .022, true, () => this.spin);
      watchRim(this.rig.rear, .85 * wheelRadius, .022, true);
      if (!ghost) {
        const finish = finishBicycleWheel(this.rig.front, wheelRadius);
        finishBicycleWheel(this.rig.rear, wheelRadius, finish);
      }
      // Frames load independently. Reuse rigid gear from whichever rider loads first.
      this.rider = new MountainBikeRider(this.look, !!ghost || !!rival, rival?.sharedKit.model);
      if (rival) rival.sharedKit.model ??= this.rider.model;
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
      else {
        this.grips = separateGripGloves(this.rig.fork);
        this.setLivery(this.look.livery);
      }
      this.group.add(scene);
      this.needsPaint = true;
    }).catch(error => {
      console.error('Mountain bike failed to load', error);
      this.loadError = this.needsPaint = true;
    });
  }

  setLivery(index: number) {
    if (index !== this.look.livery) this.look = { ...this.look, livery: index };
    if (this.rig) applyVehiclePaint(this.rig.paint.material, index);
    this.rider?.model.setLivery(index);
  }

  setAppearance(look = longboardAppearance()) {
    const { outfit, pantsLength, tattoos, helmet } = this.look;
    this.look = look;
    if (!this.rig || !this.rider) return;
    if (outfit !== look.outfit || pantsLength !== look.pantsLength || tattoos !== look.tattoos || helmet !== look.helmet) {
      this.celebration = undefined;
      const old = this.rider.model.root;
      old.removeFromParent();
      disposeObject(old);
      this.rider = new MountainBikeRider(look);
      this.rig.scene.add(this.rider.model.root);
    } else this.rider.model.setPantsColor(look.pantsColor);
    this.setLivery(look.livery);
  }

  get riderModel() { return this.rider?.model; }

  set celebration(gesture: FinishGesture | undefined) {
    if (!this.rider) return;
    const released = !!gesture?.cheer;
    const changed = released !== !!this.rider.celebration?.cheer;
    this.rider.celebration = gesture;
    if (!changed) return;
    if (this.grips) this.grips.geometry.setDrawRange(0, released ? this.grips.barCount : Infinity);
    for (const glove of this.rider.model.gloves) glove.visible = released;
  }

  // Read the hubs after steering, suspension and lean, without rotating the contact with the spokes.
  get slidingWheels() {
    if (!this.rig || !this.windPose.slide) return;
    const { scene, front, rear } = this.rig;
    const { wheelRadius } = bikeGeometry(this.vehicle);
    scene.updateWorldMatrix(true, false);
    this.contacts[0].copy(front.position);
    this.contacts[1].copy(rear.position);
    for (const point of this.contacts) {
      point.y -= wheelRadius;
      point.applyMatrix4(scene.matrixWorld);
    }
    return this.contacts;
  }

  // Attach a pair of small jets to the rear hub, independent of wheel spin.
  tailExhaust(color?: string) {
    if (!this.rig || this.exhaust) return this.exhaust;
    const mount = new THREE.Group();
    mount.scale.setScalar(.55);
    mount.position.copy(this.rig.rear.position);
    this.exhaust = new ExhaustFlames([[-.21, 0, 0], [.21, 0, 0]], color ?? '#45dbff');
    mount.add(this.exhaust.group);
    this.rig.scene.add(mount);
    return this.exhaust;
  }

  reset() {
    this.celebration = undefined;
    this.setRailContact(undefined, 0);
    this.exhaust?.reset();
    this.windPose.carve = this.windPose.tuck = this.windPose.slide = 0;
    this.spin = this.crankAngle = this.standing = this.frontTravel = this.rearTravel = 0;
    if (this.rig) {
      this.rig.crank.rotation.x = this.rig.front.rotation.x = this.rig.rear.rotation.x = 0;
      this.rig.scene.position.set(0, 0, 0);
      this.rig.scene.rotation.set(0, 0, 0);
    }
  }

  setTravel(travel: readonly number[]) {
    this.frontTravel = this.vehicle.bike?.rigidFork ? 0 : travel[0];
    this.rearTravel = this.vehicle.bike?.hardtail ? 0 : travel[1];
  }

  setRailContact(brush: RailBrush | undefined, elapsed: number) {
    sampleRailBalance(this.balance, brush, elapsed);
  }

  update(speed: number, steering: number, drift: number, _brake: boolean, rearBrake: boolean, dt: number,
    pedalling: boolean | 'standing' = false, tucked = false, airborne = false, reduced = false, windDetail = 1,
    trick?: BikeTrickPose, motion?: WheelTravel) {
    this.needsPaint = false;
    if (!this.rig || !this.rider) return;
    const { scene, fork, front, frontOffset, rear, crank, headAxis } = this.rig;
    const { wheelRadius } = bikeGeometry(this.vehicle);
    const finish = this.rider.celebration;
    const progress = airborne && !finish ? trick?.trickAmount ?? 0 : 0;
    // The bike faces -Z, so positive yaw turns the front wheel to the rider's left.
    const flip = trick?.bikeTrick === 'frontFlip' ? -1 : trick?.bikeTrick === 'backFlip' ? 1 : 0;
    const spin = trick?.bikeTrick === 'spinLeft' ? 1 : trick?.bikeTrick === 'spinRight' ? -1 : 0;
    const rotating = flip !== 0 || spin !== 0;
    const turn = rotating && progress < 1 ? 2 * Math.PI * progress ** 2 * (3 - 2 * progress) : 0;
    // Reduced motion softens the body movement while preserving the full revolution.
    const amount = (rotating ? Math.sin(Math.PI * progress) : progress) * (reduced ? .55 : 1);
    const lead = spin * amount;
    const tuck = flip ? amount : Math.abs(lead) * .55;
    const whip = trick?.bikeTrick === 'whip' ? amount : 0;
    const table = trick?.bikeTrick === 'tabletop' ? amount : 0;
    const feet = trick?.bikeTrick === 'noFooter' ? amount : 0;
    const lean = steering * (1 - amount);
    const roll = -lean * Math.min(.51, speed * .035) - .27 * whip + 1.04 * table + .14 * lead;
    // Rotate about the rider's mass in flight, leaving the shadow and camera on the original path.
    scene.rotation.set(flip * turn, spin * turn + .98 * whip - .22 * table, roll, 'YXZ');
    if (flip) {
      scene.position.set(0, .98 * (1 - Math.cos(turn)), -.98 * flip * Math.sin(turn));
    } else {
      scene.position.set(0, -amount, .16 * amount).applyQuaternion(scene.quaternion);
      scene.position.y += amount;
      scene.position.z -= .16 * amount;
    }
    fork.quaternion.setFromAxisAngle(headAxis, -lean * (.09 + .23 / (1 + speed * .4)) - .42 * whip + .28 * table + .12 * lead);
    // The Y33's crank travels with its rear triangle about a forward pivot.
    const { sliders, swing, rearOffset, crankOffset, armLength, armAngle } = this.rig;
    front.position.copy(frontOffset).addScaledVector(headAxis, this.frontTravel / headAxis.y)
      .applyQuaternion(fork.quaternion).add(fork.position);
    sliders.position.copy(front.position);
    sliders.quaternion.copy(fork.quaternion);
    swing.rotation.x = crankOffset ? armAngle - Math.asin((rearOffset.y + this.rearTravel) / armLength)
      : -Math.asin(this.rearTravel / rearOffset.z);
    if (crankOffset) crank.position.copy(crankOffset).applyQuaternion(swing.quaternion).add(swing.position);
    rear.position.copy(rearOffset).applyQuaternion(swing.quaternion).add(swing.position);
    this.rig.frontShock?.();
    this.rig.rearShock?.();
    this.exhaust?.group.parent?.position.copy(rear.position);
    this.spin -= (motion?.frontWheel(front.position.z, fork.quaternion) ?? speed * dt) / wheelRadius;
    front.quaternion.setFromAxisAngle(axle, this.spin).premultiply(fork.quaternion);
    const held = rearBrake || (!!finish?.crouch && Math.abs(drift) > .06);
    rear.rotation.x -= (motion?.roll(2, 0, rear.position.z, 0, held) ?? (held ? 0 : speed * dt)) / wheelRadius;

    // Coasting disengages the cranks. Ease back to level pedals for the descent.
    const ease = 1 - Math.exp(-10 * dt);
    if (pedalling && !airborne) this.crankAngle -= Math.min(10.5, 3 + speed * .62) * dt;
    else this.crankAngle += (Math.round(this.crankAngle / Math.PI) * Math.PI - this.crankAngle) * ease;
    crank.rotation.x = this.crankAngle - (finish?.pedalTurn ?? 0);
    this.windPose.carve = -roll / .51;
    this.windPose.slide = Number(rearBrake && !airborne);
    this.windPose.tuck += (Number(tucked) - this.windPose.tuck) * ease;
    const rise = airborne ? .6 : Number(pedalling === 'standing' && !tucked);
    this.standing += (rise - this.standing) * ease;
    this.rider.pose(fork, crank, roll, Math.max(this.windPose.tuck, finish?.crouch ?? 0, table * .58, tuck),
      Math.max(0, this.frontTravel, this.rearTravel), Math.max(this.standing, finish?.stand ?? 0), reduced,
      airborne ? undefined : this.balance, whip, table, feet, lead);
    // The rider never pins the back hem against the torso.
    this.rider.model.updateWind(speed, steering, drift, dt, 0, reduced, windDetail);
  }
}
