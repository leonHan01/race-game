import { watchRim } from './rim-blur';
import * as THREE from 'three';
import { LONGBOARD, type VehicleDefinition } from '../content/vehicles';
import type { WheelTravel } from './wheel-travel';
import type { PantsColor, PantsLength } from '../content/rider-kits';
import { boardOutline } from '../content/board-outline';
import { LIVERIES, longboardAppearance, settings, type RiderOutfit } from '../settings';
import type { LongboardPose } from '../simulation/longboard-motion';
import type { RiderFall } from '../simulation/downhill-traffic';
import type { Track } from '../simulation/track';
import { fallGround, fallMotion } from '../longboard-fall';
import { BoardSparks, GloveSparks } from './scrape-sparks';
import { RiderModel } from './longboard-rider-model';
import { RiderRig } from './longboard-rider-pose';
import { bakeFingerCurl } from './rider-fingers';
import type { FinishGesture } from './longboard-celebration';
import { contactShadow } from './ground-shadow';
import { ExhaustFlames } from './exhaust-flames';
import { IGNITION_SPEED, LongboardFire } from './longboard-fire';
import { defaultHelmet, type HelmetChoice } from '../content/helmets';
import { coatPart, wheelMaterial, wheelSurface } from './wheel-material';
import { mergeVehicleGeometry, tintGeometry, wheelProfile } from './vehicle-geometry';

const DECK_BOTTOM = .13;
const DECK_THICKNESS = .022;
const GRIP_HEIGHT = DECK_BOTTOM + DECK_THICKNESS + .002;
const LEVEL_TRAVEL = [0, 0, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);

/** Articulated downhill athlete and drop-through deck. Forward is -Z. */
export class LongboardRider {
  static player(vehicle: VehicleDefinition, look = longboardAppearance()) {
    const rider = new LongboardRider(undefined, vehicle, look.outfit, 'player', undefined, look.pantsLength, look.helmet, look.tattoos);
    rider.setPantsColor(look.pantsColor);
    rider.setLivery(look.livery);
    return rider;
  }

  readonly group = new THREE.Group();
  private readonly board = new THREE.Group();
  readonly suspension = new THREE.Group();
  readonly wheels: THREE.Mesh[] = [];
  exhaust?: ExhaustFlames;
  private speedFire?: LongboardFire;
  private readonly trucks: THREE.Mesh[] = [];
  private rider: RiderModel;
  private rig: RiderRig;
  private accent = new THREE.MeshStandardMaterial({ color: LIVERIES[0].accent, roughness: 0.5 });
  private roadShadow?: ReturnType<typeof contactShadow>;
  private fallShadow?: ReturnType<typeof contactShadow>;
  private sparks?: BoardSparks;
  private readonly gloveSparks: GloveSparks[] = [];
  readonly gloveScrape: [number, number] = [0, 0];
  private readonly puck = new THREE.Vector3();
  private readonly landingNormal = new THREE.Vector3();
  private readonly landingTilt = new THREE.Quaternion();
  private wheelPhase = 0;
  readonly fallCenter = new THREE.Vector3();
  constructor(color?: string, readonly vehicle: VehicleDefinition = LONGBOARD, readonly outfit: RiderOutfit = 'leathers',
    readonly detail: 'player' | 'compact' = 'player', shared?: LongboardRider, readonly pantsLength: PantsLength = 'short',
    readonly helmet: HelmetChoice = defaultHelmet, readonly tattoos = true) {
    this.group.name = 'longboard-rider'; this.group.rotation.order = 'YXZ';
    const board = vehicle.board ?? LONGBOARD.board!;
    this.rider = new RiderModel(color, outfit, detail === 'player', shared?.rider, pantsLength, helmet, tattoos);
    if (detail === 'player') this.rider.gloves.forEach((glove, i) => bakeFingerCurl(glove, i === 1));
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
    const grip = new THREE.ShapeGeometry(shape, 5).rotateX(-Math.PI / 2).scale(.94, 1, .94).translate(0, GRIP_HEIGHT - DECK_BOTTOM, 0);
    const deck = new THREE.Mesh(mergeVehicleGeometry([
      tintGeometry(deckGeometry, board.deckColor), tintGeometry(grip, dark.color),
    ], 'solid'), wood);
    deck.position.y = DECK_BOTTOM; deck.name = `${board.shape}-deck`;
    this.suspension.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(board.width * 0.2, 0.006, board.length * 0.65), this.accent);
    stripe.position.y = 0.158; this.suspension.add(stripe);
    // Both bearing seats and the radiused urethane shoulders share one draw.
    const { wheelRadius: r, wheelColor: rubber } = board;
    const segments = detail === 'player' ? 12 : 8;
    // A lightly scuffed contact band meets a glossier cast shoulder.
    const band = new THREE.Color(rubber).lerp(new THREE.Color('#d6d2c9'), .14);
    const profile: Parameters<typeof wheelProfile>[0] = [[-.026,.019,'#29313a'],[-.0325,r-.006,rubber]];
    if (detail === 'player') profile.push([-.031,r-.002,rubber]);
    profile.push([-.026,r,band]);
    for (let i = profile.length - 1; i >= 0; i--) {
      const [x, radius, tint] = profile[i];
      profile.push([-x, radius, tint]);
    }
    const shell = wheelProfile(profile, segments);
    const surface = wheelSurface(shell);
    const points = shell.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const radius = Math.hypot(points.getY(i), points.getZ(i));
      surface.setXY(i, radius > r-.001 ? .76 : .46, 0);
    }
    const inserts = [-1, 1].flatMap(side => {
      const seat = wheelProfile([[.026,.019,'#29313a'],[.027,.015,'#c0cbd0'],
        [.025,.01,'#727f89']], segments);
      if (side < 0) seat.rotateY(Math.PI);
      const seal = tintGeometry(new THREE.CircleGeometry(.01,segments)
        .rotateY(side * Math.PI / 2).translate(side * .025,0,0), '#202531');
      coatPart(seat, .21, .81);
      coatPart(seal, .54, .08);
      if (detail === 'compact') return [seat, seal];
      const nut = wheelProfile([[.025,.008,'#545f67'],[.03,.006,'#e5e9e9']], 6);
      if (side < 0) nut.rotateY(Math.PI);
      const bolt = tintGeometry(new THREE.CircleGeometry(.006,6)
        .rotateY(side * Math.PI / 2).translate(side * .03,0,0), '#818d93');
      return [seat, seal, coatPart(nut, .25, .78), coatPart(bolt, .32, .72)];
    });
    const wheelGeometry = mergeVehicleGeometry([shell, ...inserts], 'solid');
    const finish = wheelMaterial({ roughness: .72 });
    const truckGeometry = new THREE.BoxGeometry(board.width * 0.825, 0.035, 0.055);
    for (const z of [-board.wheelbase / 2, board.wheelbase / 2]) {
      const truck = new THREE.Mesh(truckGeometry, metal); truck.position.set(0, board.wheelRadius + 0.02, z); this.board.add(truck); this.trucks.push(truck);
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeometry, finish); wheel.position.set(side * board.width * 0.45, board.wheelRadius, z);
        watchRim(wheel, .019, side * .031);
        wheel.name = 'urethane-wheel'; this.wheels.push(wheel); this.board.add(wheel);
      }
    }
    this.update(0, 0, 0, false, false, 0);
  }

  set celebration(gesture: FinishGesture | undefined) { this.rig.celebration = gesture; }

  setPantsColor(id: PantsColor) {
    this.rider.setPantsColor(id);
  }

  setLivery(index: number) {
    this.accent.color.set(LIVERIES[index].accent); this.rider.setLivery(index);
  }

  helmetSmokePoint(target: THREE.Vector3, outward?: THREE.Vector3, side: -1 | 1 = 1) {
    return this.rider.helmetSmokePoint(target, outward, side);
  }

  brakeContact(target: THREE.Vector3, stanceYaw: number) {
    const shoe = this.rider.shoes[Math.cos(stanceYaw) < 0 ? 0 : 1];
    return shoe.localToWorld(target.set(0, -.054, .015));
  }

  updateHandSparks(pose: LongboardPose, driftAngle: number, speed: number, elapsed: number, reduced = false) {
    const load = THREE.MathUtils.smoothstep(speed, 0, 5) * (.48 + .52 * Math.min(1, speed / 32));
    for (let i = 0; i < 2; i++) {
      let sparks = this.gloveSparks[i];
      if (sparks) sparks.visible = false;
      this.gloveScrape[i] = 0;
      if (!load) continue;
      // A deep carve plants the puck about 9 mm above the nominal road plane.
      const glove = this.rider.gloves[i];
      const puck = this.group.worldToLocal(glove.localToWorld(this.puck.set(0, -.045, -.012)));
      const strength = load * (1 - THREE.MathUtils.smoothstep(puck.y, .010, .021));
      this.gloveScrape[i] = strength;
      if (!strength || reduced) continue;
      if (!sparks) {
        sparks = this.gloveSparks[i] = new GloveSparks();
        sparks.name = (i ? 'right-' : 'left-') + sparks.name;
        this.group.add(sparks);
      }
      sparks.position.set(puck.x, 0, puck.z);
      sparks.rotation.y = -pose.stanceYaw - driftAngle;
      sparks.update(elapsed, strength, i ? 1 : -1, settings.quality === 'low');
    }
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
        this.rig.fallExtension = this.rig.fallBrace = this.rig.fallTuck = 0;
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
    const point = this.fallCenter.set(side * forward, 0, -reach * forward);
    if (track) this.followGround(track, point, 1.3 * t);
    const ground = point.y;
    // The two lead gloves meet the road at slightly different offsets.
    const padHeight = forward < 0 ? .277 : .245;
    point.y += .96 + (padHeight - .96) * t + height;
    const tumble = !reduced;
    const spread = Math.sin(Math.PI * t);
    // Fling the limbs wide, pull the knees in through the fastest turn, then open for landing.
    this.rig.fallExtension = tumble ? Math.min(1, 2.2 * spread) : spread;
    this.rig.fallTuck = tumble ? THREE.MathUtils.smoothstep(t, .14, .37) * (1 - THREE.MathUtils.smoothstep(t, .5, .72)) : 0;
    this.rig.fallBrace = THREE.MathUtils.smoothstep(t, .72, .99);
    // Whole turns let every launch end in the same hands-first landing.
    const flips = reduced ? 0 : severity < .35 ? 2 : severity < .75 ? 3 : 4;
    const spin = (.5 + 2 * flips) * Math.PI * (t + (tumble ? .23 : .06 + .12 * severity) * spread);
    const twist = tumble ? 2 * Math.PI * THREE.MathUtils.smoothstep(t, .08, .87) : 0;
    const roll = reduced ? 0 : fall.side * spread * 1.55 * Math.sin(2 * Math.PI * t);
    root.rotation.set(-forward * spin, -fall.side * (twist + .38 * t + .24 * skid), roll, 'YXZ');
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
    const road = fallGround(track, point, inset);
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

  prepareSpeedFire() {
    if (!this.speedFire) {
      this.speedFire = new LongboardFire(this.vehicle.board!);
      this.speedFire.position.y = GRIP_HEIGHT;
      this.suspension.add(this.speedFire);
    }
    return this.speedFire;
  }

  updateSpeedFire(speed: number, yaw: number, dt: number) {
    if (!settings.speedFire) speed = 0;
    if (!this.speedFire && (speed < IGNITION_SPEED || dt <= 0)) return;
    this.prepareSpeedFire().update(speed, yaw, dt, settings.quality === 'low');
  }

  /** The deck turns through 180° in Switch, so either end can be the tail. */
  tailExhaust(stanceYaw: number, color?: string) {
    if (!this.exhaust) {
      const board = this.vehicle.board ?? LONGBOARD.board!;
      const mount = new THREE.Group();
      mount.position.y = (DECK_BOTTOM + GRIP_HEIGHT) / 2;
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
    if (shadow) this.contactPatch().visible = true;
  }

  // On the open range the board can cross slopes sideways or switch stance.
  // Keep the airborne pose supplied by the jump simulation.
  alignToTerrain(pitch: number, roll: number, airHeight: number) {
    if (!airHeight) {
      this.group.rotation.x = pitch;
      this.group.rotation.z = roll;
    }
    this.contactPatch().visible = airHeight < .01;
  }

  private contactPatch() {
    if (!this.roadShadow) {
      const board = this.vehicle.board ?? LONGBOARD.board!;
      this.roadShadow = contactShadow(board.width * .65, board.length * .52,
        board.width * .45, board.wheelbase / 2, .065);
      this.roadShadow.name = 'longboard-contact-shadow';
      this.roadShadow.position.y = .014;
      this.group.add(this.roadShadow);
    }
    return this.roadShadow;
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

  update(speed: number, steering: number, driftAngle: number, brake: boolean, sliding: boolean, dt: number, tucking = false, pushing = false, pose?: LongboardPose, reduced = false, windDetail = 1, motion?: WheelTravel) {
    const state = this.rig.animate(this.suspension, speed, steering, driftAngle, brake, sliding, dt, tucking, pushing, pose, reduced, windDetail);
    if (this.fallShadow?.visible) {
      this.suspension.rotation.z = 0;
      return;
    }
    const radius = this.vehicle.board?.wheelRadius ?? .055;
    this.wheels.forEach((wheel, i) => {
      const distance = motion?.roll(i, wheel.position.x, wheel.position.z, 0) ?? speed * dt * (1 - state.slide * .85);
      wheel.rotation.x -= distance / radius;
    });
  }
}
