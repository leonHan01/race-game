import * as THREE from 'three';
import { LONGBOARD, type VehicleDefinition } from '../content/vehicles';
import { riderKits, pantsColors, type PantsColor, type PantsLength } from '../content/rider-kits';
import { boardOutline } from '../content/board-outline';
import { LIVERIES, settings, type RiderOutfit } from '../settings';
import type { LongboardPose } from '../simulation/longboard-motion';
import type { RiderFall } from '../simulation/downhill-traffic';
import type { Track } from '../simulation/track';
import { fallMotion } from '../longboard-fall';
import { BoardSparks } from './scrape-sparks';
import { RiderModel } from './longboard-rider-model';
import { RiderRig } from './longboard-rider-pose';
import { contactShadow } from './ground-shadow';
import { ExhaustFlames } from './exhaust-flames';
import { HelmetRibbons } from './helmet-ribbons';
import { ribbonPrint } from './ribbon-print';
import { defaultHelmet, type HelmetChoice } from '../content/helmets';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

const DECK_BOTTOM = .13;
const DECK_THICKNESS = .022;
const LEVEL_TRAVEL = [0, 0, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);

/** Articulated downhill athlete and drop-through deck. Forward is -Z. */
export class LongboardRider {
  readonly group = new THREE.Group();
  private readonly board = new THREE.Group();
  readonly suspension = new THREE.Group();
  readonly wheels: THREE.Mesh[] = [];
  exhaust?: ExhaustFlames;
  private readonly trucks: THREE.Mesh[] = [];
  private rider: RiderModel;
  private rig: RiderRig;
  private readonly ribbons?: HelmetRibbons;
  private accent = new THREE.MeshStandardMaterial({ color: LIVERIES[0].accent, roughness: 0.5 });
  private roadShadow?: ReturnType<typeof contactShadow>;
  private fallShadow?: ReturnType<typeof contactShadow>;
  private sparks?: BoardSparks;
  private readonly landingNormal = new THREE.Vector3();
  private readonly landingTilt = new THREE.Quaternion();
  private wheelPhase = 0;
  readonly fallCenter = new THREE.Vector3();
  constructor(color?: string, readonly vehicle: VehicleDefinition = LONGBOARD, readonly outfit: RiderOutfit = 'leathers',
    readonly detail: 'player' | 'compact' = 'player', shared?: LongboardRider, readonly pantsLength: PantsLength = 'short',
    readonly helmet: HelmetChoice = defaultHelmet, readonly tattoos = true) {
    this.group.name = 'longboard-rider'; this.group.rotation.order = 'YXZ';
    const board = vehicle.board ?? LONGBOARD.board!;
    const template = detail === 'compact' && shared?.detail === 'compact'
      && (shared.outfit === 'leathers') === (outfit === 'leathers') ? shared.rider : undefined;
    this.rider = new RiderModel(color, outfit, detail === 'player', template, pantsLength, helmet.style, tattoos);
    if (helmet.ribbons) {
      this.ribbons = new HelmetRibbons(detail === 'player', undefined, helmet);
      const gear = outfit === 'leathers' ? undefined : riderKits[outfit].gear;
      this.ribbons.setColors(gear?.helmet ?? color ?? LIVERIES[0].color, gear?.helmetStripe ?? LIVERIES[0].accent);
      // Keep the moving cloth outside the rigid helmet meshes copied by AI templates.
      const mount = new THREE.Group();
      const streamers = new THREE.Mesh(this.ribbons.geometry, new THREE.MeshStandardMaterial({
        map: ribbonPrint(), vertexColors: true, roughness: .55, metalness: .06, side: THREE.DoubleSide,
      }));
      streamers.name = 'helmet-ribbons';
      mount.add(streamers);
      this.rider.helmet.add(mount);
    }
    this.rig = new RiderRig(this.rider, board);
    this.board.name = 'rolling-longboard';
    this.group.add(this.board);
    this.board.add(this.suspension); this.suspension.add(this.rider.root);
    const dark = new THREE.MeshStandardMaterial({ color: '#202b34', roughness: 0.88 });
    const metal = new THREE.MeshStandardMaterial({ color: '#9ba7ad', metalness: 0.65, roughness: 0.4 });
    const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: board.shape === 'race' ? 0.42 : 0.8 });
    const shape = new THREE.Shape();
    boardOutline(board).forEach(([x, z], i) => { if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z); });
    shape.closePath();
    const deckGeometry = new THREE.ExtrudeGeometry(shape, { depth: DECK_THICKNESS, bevelEnabled: false, curveSegments: 5 });
    deckGeometry.rotateX(-Math.PI / 2);
    const grip = new THREE.ShapeGeometry(shape, 5).rotateX(-Math.PI / 2).scale(.94, 1, .94).translate(0, .154 - DECK_BOTTOM, 0);
    const deck = new THREE.Mesh(mergeVehicleGeometry([
      tintGeometry(deckGeometry, board.deckColor), tintGeometry(grip, dark.color),
    ], 'solid'), wood);
    deck.position.y = DECK_BOTTOM; deck.name = `${board.shape}-deck`;
    this.suspension.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(board.width * 0.2, 0.006, board.length * 0.65), this.accent);
    stripe.position.y = 0.158; this.suspension.add(stripe);
    const wheelGeometry = new THREE.CylinderGeometry(board.wheelRadius, board.wheelRadius, 0.065, 10); wheelGeometry.rotateZ(Math.PI / 2);
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: board.wheelColor, roughness: 0.8 });
    const truckGeometry = new THREE.BoxGeometry(board.width * 0.825, 0.035, 0.055);
    for (const z of [-board.wheelbase / 2, board.wheelbase / 2]) {
      const truck = new THREE.Mesh(truckGeometry, metal); truck.position.set(0, board.wheelRadius + 0.02, z); this.board.add(truck); this.trucks.push(truck);
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial); wheel.position.set(side * board.width * 0.45, board.wheelRadius, z);
        wheel.name = 'urethane-wheel'; this.wheels.push(wheel); this.board.add(wheel);
      }
    }
    this.update(0, 0, 0, false, false, 0);
  }

  private pantsColor: PantsColor = 'auto';

  setPantsColor(id: PantsColor) {
    if (this.outfit === 'leathers' || this.pantsColor === id) return;
    this.pantsColor = id;
    this.rider.setPantsColor(pantsColors[id].color || riderKits[this.outfit].shorts);
  }

  setLivery(index: number) {
    if (this.outfit === 'leathers') this.ribbons?.setColors(LIVERIES[index].color, LIVERIES[index].accent);
    this.accent.color.set(LIVERIES[index].accent); this.rider.setLivery(index);
  }

  waistPoint(target: THREE.Vector3, outward?: THREE.Vector3, side: -1 | 1 = 1) {
    const torso = this.rider.torso;
    torso.localToWorld(target.set(side * .18, .085, 0));
    outward?.set(side, 0, 0).transformDirection(torso.matrixWorld);
    return target;
  }

  brakeContact(target: THREE.Vector3, stanceYaw: number) {
    const shoe = this.rider.shoes[Math.cos(stanceYaw) < 0 ? 0 : 1];
    return shoe.localToWorld(target.set(0, -.054, .015));
  }

  /** Keep the race position at impact and animate both bodies relative to it. */
  setFall(fall: RiderFall | undefined, elapsed: number, stanceYaw: number, reduced: boolean, track?: Track) {
    const root = this.rider.root;
    if (!fall) {
      if (this.fallShadow?.visible) {
        this.fallShadow.visible = false;
        if (this.sparks) this.sparks.visible = false;
        this.board.position.set(0, 0, 0);
        this.board.quaternion.identity();
        this.suspension.add(root);
        if (this.roadShadow) {
          this.roadShadow.position.set(0, .014, 0);
          this.roadShadow.quaternion.identity();
          this.roadShadow.material.opacity = 1;
        }
        this.rig.fallExtension = this.rig.fallBrace = 0;
        root.position.set(0, 0, 0);
        root.quaternion.identity();
      }
      return;
    }
    if (root.parent !== this.group) {
      this.group.add(root);
      this.setTravel(LEVEL_TRAVEL);
      this.wheelPhase = this.wheels[0].rotation.x;
      this.exhaust?.reset();
    }
    const { severity } = fall;
    const { t, skid, reach, side, arc, height } = fallMotion(fall, elapsed, 'rider', reduced);
    const forward = Math.cos(stanceYaw);
    const rail = fall.cause === 'rail';
    const point = this.fallCenter.set(side * forward, 0, -reach * forward);
    if (track) this.followGround(track, point, 1.3 * t);
    const ground = point.y;
    // The two lead gloves meet the road at slightly different offsets.
    const padHeight = forward < 0 ? .277 : .245;
    point.y += .96 + (padHeight - .96) * t + height;
    this.rig.fallExtension = Math.sin(Math.PI * t);
    this.rig.fallBrace = THREE.MathUtils.smoothstep(t, .72, .99);
    // Whole turns let every launch end in the same hands-first landing.
    const flips = reduced || severity < .2 ? 0 : severity < .7 ? 1 : 2;
    const spin = (.5 + 2 * flips) * Math.PI * (t + (.06 + .12 * severity) * this.rig.fallExtension);
    const roll = reduced ? 0 : fall.side * this.rig.fallExtension * (.22 + .72 * severity);
    root.rotation.set(-forward * spin, -fall.side * ((rail ? .6 : .38) * t + .24 * skid), roll, 'YXZ');
    root.position.set(0, -.96, 0).applyQuaternion(root.quaternion).add(this.fallCenter);
    if (!this.fallShadow) {
      this.fallShadow = contactShadow(.48, .92, 0, 0, .1);
      this.fallShadow.name = 'fallen-rider-shadow';
      this.group.add(this.fallShadow);
    }
    this.fallShadow.visible = true;
    this.fallShadow.position.set(this.fallCenter.x, ground + .016, this.fallCenter.z);
    this.fallShadow.rotation.y = root.rotation.y;
    this.fallShadow.material.opacity = .85 / (1 + arc);
    this.throwBoard(fall, elapsed, forward, reduced, track);
  }

  /** Sample each trajectory separately so a long throw stays inside a bend. */
  private followGround(track: Track, point: THREE.Vector3, inset: number, tilt?: THREE.Quaternion) {
    point.applyQuaternion(this.group.quaternion).add(this.group.position);
    const road = track.project(point.x, point.z);
    const edge = track.boundaryEdge - inset;
    const excess = road.lane - THREE.MathUtils.clamp(road.lane, -edge, edge);
    point.x -= road.rx * excess;
    point.z -= road.rz * excess;
    point.y = track.surfaceHeight(point.x, point.z, excess ? undefined : road) + .045;
    this.group.worldToLocal(point);
    if (tilt) {
      const slope = track.grade(road.distance, .8);
      const normal = this.landingNormal.set(-road.tx * slope, 1, -road.tz * slope).normalize();
      normal.applyQuaternion(tilt.copy(this.group.quaternion).invert());
      tilt.setFromUnitVectors(UP, normal);
    }
  }

  private throwBoard(fall: RiderFall, elapsed: number, forward: number, reduced: boolean, track?: Track) {
    const { severity, side } = fall;
    const { t, landed, skid, reach, side: lateral, height, friction } = fallMotion(fall, elapsed, 'board', reduced);
    const board = this.board;
    const point = board.position.set(forward * lateral, 0, -forward * reach);
    const tilt = this.landingTilt.identity();
    if (track) this.followGround(track, point, .85 * t, tilt);
    const turn = THREE.MathUtils.smoothstep(t, .05, 1);
    const pitch = reduced ? 0 : forward * (severity > .4 ? 2 * Math.PI * turn : .65 * Math.sin(Math.PI * t));
    const roll = reduced ? 0 : side * (severity > .7 ? 4 : 2) * Math.PI * turn;
    const yaw = side * ((.42 + severity) * t + .48 * skid);
    board.rotation.set(pitch, yaw, roll, 'YXZ');
    board.quaternion.premultiply(tilt);
    if (friction > .015 && !reduced) {
      if (!this.sparks) {
        this.sparks = new BoardSparks();
        this.group.add(this.sparks);
      }
      const { wheelbase, width } = this.vehicle.board!;
      this.sparks.visible = true;
      this.sparks.position.copy(point);
      this.sparks.quaternion.copy(tilt);
      this.sparks.update(landed, friction, yaw, forward, wheelbase, width, settings.quality === 'low');
    } else if (this.sparks) this.sparks.visible = false;
    if (this.roadShadow) {
      this.roadShadow.position.copy(point);
      this.roadShadow.position.y += .014;
      this.roadShadow.rotation.set(0, yaw, 0);
      this.roadShadow.quaternion.premultiply(tilt);
      this.roadShadow.material.opacity = 1 / (1 + 2 * height);
    }
    // Spin around the trucks, with the wheels down again on landing.
    const pivot = .09;
    point.y += height + pivot;
    point.add(this.landingNormal.set(0, -pivot, 0).applyQuaternion(board.quaternion));
    const angle = this.wheelPhase - forward * reach / this.vehicle.board!.wheelRadius;
    for (const wheel of this.wheels) wheel.rotation.x = angle;
  }

  /** The deck turns through 180° in Switch, so either end can be the tail. */
  tailExhaust(stanceYaw: number, color?: string) {
    if (!this.exhaust) {
      const board = this.vehicle.board ?? LONGBOARD.board!;
      const mount = new THREE.Group();
      mount.position.y = DECK_BOTTOM + DECK_THICKNESS / 2;
      mount.scale.set(board.width * 1.6, .48, 1);
      this.exhaust = new ExhaustFlames([[0, 0, board.length / 2]], color, 0, false, .8);
      mount.add(this.exhaust.group);
      this.suspension.add(mount);
    }
    this.exhaust.group.rotation.y = Math.cos(stanceYaw) < 0 ? Math.PI : 0;
    return this.exhaust;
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

  update(speed: number, steering: number, driftAngle: number, brake: boolean, sliding: boolean, dt: number, tucking = false, pushing = false, pose?: LongboardPose, reduced = false, windDetail = 1) {
    const state = this.rig.animate(this.suspension, speed, steering, driftAngle, brake, sliding, dt, tucking, pushing, pose, reduced, windDetail);
    this.ribbons?.update(speed, steering, state.stanceYaw + driftAngle + this.rider.helmet.rotation.y, dt, reduced);
    if (this.fallShadow?.visible) {
      this.suspension.rotation.z = 0;
      return;
    }
    this.wheels.forEach(wheel => { wheel.rotation.x -= speed * dt * (1 - state.slide * 0.85) / (this.vehicle.board?.wheelRadius ?? 0.055); });
  }
}
