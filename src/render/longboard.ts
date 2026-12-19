import * as THREE from 'three';
import { LONGBOARD, type VehicleDefinition } from '../content/vehicles';
import { boardOutline } from '../content/board-outline';
import { LIVERIES, type RiderOutfit } from '../settings';
import { idleLongboardPose, longboardCarve, updateLowSlide, updateStance, type LongboardPose } from '../simulation/longboard-motion';
import { RiderModel } from './longboard-rider-model';
import { RiderRig } from './longboard-rider-pose';
import { contactShadow } from './ground-shadow';

/** Articulated downhill athlete and drop-through deck. Forward is -Z. */
export class LongboardRider {
  readonly group = new THREE.Group();
  readonly suspension = new THREE.Group();
  readonly wheels: THREE.Mesh[] = [];
  private readonly trucks: THREE.Mesh[] = [];
  private rider: RiderModel;
  private rig: RiderRig;
  private fallbackPose = idleLongboardPose();
  private accent = new THREE.MeshStandardMaterial({ color: LIVERIES[0].accent, roughness: 0.5 });
  private lean = 0;
  private glideTime = 0;
  private roadShadow?: THREE.Mesh;
  constructor(color?: string, readonly vehicle: VehicleDefinition = LONGBOARD, readonly outfit: RiderOutfit = 'leathers',
    readonly detail: 'player' | 'compact' = 'player', shared?: LongboardRider) {
    this.group.name = 'longboard-rider'; this.group.rotation.order = 'YXZ';
    const board = vehicle.board ?? LONGBOARD.board!;
    const template = shared?.detail === 'compact' && shared.outfit === 'leathers' ? shared.rider : undefined;
    this.rider = new RiderModel(color, outfit, detail === 'player', template);
    this.rig = new RiderRig(this.rider, board);
    this.group.add(this.suspension); this.suspension.add(this.rider.root);
    const dark = new THREE.MeshStandardMaterial({ color: '#202b34', roughness: 0.88 });
    const metal = new THREE.MeshStandardMaterial({ color: '#9ba7ad', metalness: 0.65, roughness: 0.4 });
    const wood = new THREE.MeshStandardMaterial({ color: board.deckColor, roughness: board.shape === 'race' ? 0.42 : 0.8 });
    const shape = new THREE.Shape();
    boardOutline(board).forEach(([x, z], i) => { if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z); });
    shape.closePath();
    const deckGeometry = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false, curveSegments: 5 });
    deckGeometry.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(deckGeometry, wood); deck.position.y = 0.13; deck.name = `${board.shape}-deck`;
    const grip = new THREE.Mesh(new THREE.ShapeGeometry(shape, 5), dark);
    grip.rotation.x = -Math.PI / 2; grip.position.y = 0.154; grip.scale.setScalar(0.94);
    this.suspension.add(deck, grip);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(board.width * 0.2, 0.006, board.length * 0.65), this.accent);
    stripe.position.y = 0.158; this.suspension.add(stripe);
    const wheelGeometry = new THREE.CylinderGeometry(board.wheelRadius, board.wheelRadius, 0.065, 10); wheelGeometry.rotateZ(Math.PI / 2);
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: board.wheelColor, roughness: 0.8 });
    const truckGeometry = new THREE.BoxGeometry(board.width * 0.825, 0.035, 0.055);
    for (const z of [-board.wheelbase / 2, board.wheelbase / 2]) {
      const truck = new THREE.Mesh(truckGeometry, metal); truck.position.set(0, board.wheelRadius + 0.02, z); this.group.add(truck); this.trucks.push(truck);
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial); wheel.position.set(side * board.width * 0.45, board.wheelRadius, z);
        wheel.name = 'urethane-wheel'; this.wheels.push(wheel); this.group.add(wheel);
      }
    }
    this.update(0, 0, 0, false, false, 0);
  }

  setLivery(index: number) {
    this.accent.color.set(LIVERIES[index].accent); this.rider.setLivery(index);
  }

  /** Project the road normal into the board's yaw frame, including slides
   * and Switch. Keep deck lean on the suspension, above the four wheels. */
  alignToRoad(surfaceY: number, grade: number, roadHeading: number, shadow = true) {
    const delta = this.group.rotation.y - roadHeading;
    const pitch = Math.atan(grade * Math.cos(delta));
    this.group.rotation.x = pitch;
    this.group.rotation.z = Math.atan(grade * Math.sin(delta) * Math.cos(pitch));
    // The asphalt ribbon sits 4 cm above the sampled track.
    this.group.position.y = surfaceY + .045;
    if (shadow && !this.roadShadow) {
      const board = this.vehicle.board ?? LONGBOARD.board!;
      this.roadShadow = contactShadow(board.width * .65, board.length * .52,
        board.width * .45, board.wheelbase / 2, .065);
      this.roadShadow.name = 'longboard-contact-shadow';
      this.roadShadow.position.y = .014;
      this.group.add(this.roadShadow);
    }
  }

  setTravel(travel: readonly number[]) {
    const radius = this.vehicle.board!.wheelRadius;
    for (let i = 0; i < 4; i++) this.wheels[i].position.y = radius + travel[i];
    for (let i = 0; i < 2; i++) {
      const left = travel[2*i], right = travel[2*i+1];
      this.trucks[i].position.y = radius + .02 + (left + right) * .5;
      this.trucks[i].rotation.z = Math.atan2(right - left, this.vehicle.board!.width * .9);
    }
  }

  update(speed: number, steering: number, driftAngle: number, brake: boolean, sliding: boolean, dt: number, tucking = false, pushing = false, pose?: LongboardPose, reduced = false) {
    const damping = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;
    const state = pose ?? this.fallbackPose;
    if (!pose) {
      const carve = brake || sliding || pushing ? 0 : longboardCarve(speed, steering);
      const support = sliding ? Math.sign(driftAngle || -steering || -1) : state.supportSide;
      updateLowSlide(state, dt, Number(sliding), support);
      state.slide += (Number(sliding) - state.slide) * damping;
      updateStance(state, dt, speed, carve, tucking && !sliding && !brake, brake, pushing);
    }
    const leanTarget = -steering * Math.cos(state.stanceYaw) * Math.min(1, speed / 7) * (0.28 - state.handsDown * 0.22);
    this.lean = pose ? leanTarget : this.lean + (leanTarget - this.lean) * damping;
    this.suspension.rotation.z = this.lean * 0.16;
    this.wheels.forEach(wheel => { wheel.rotation.x -= speed * dt * (1 - state.slide * 0.85) / (this.vehicle.board?.wheelRadius ?? 0.055); });
    if (!reduced && dt > 0) this.glideTime += dt;
    this.rig.update(state, this.lean, driftAngle, speed, reduced ? 0 : this.glideTime);
    this.rider.shirt?.update(speed, dt, state.stanceYaw + driftAngle, steering, state.tuck, reduced, this.rider.legs);
  }
}
