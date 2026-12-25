import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { keepOriginalCockpit } from '../ui/showroom-flags';
import type { DriverHelmetId } from '../content/driver-helmet-choice';
import { driverHelmet, applyDriverHelmet } from './driver-helmet';
import { coatPart, wheelMaterial } from './wheel-material';
import { cabin, seatBackZ } from './vehicle-model';
import { mergeVehicleGeometry, tintGeometry, tube } from './vehicle-geometry';

const V = THREE.Vector3;
const up = new V(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const gripRadius = .158;
const suit = '#23394b', stripe = '#f7ab38', ivory = '#f5f2df', rubber = '#121c27';

// Corrections in metres from the authored seat, shared across liveries.
// Narrow canopies need room for head turns. Raked windscreens also
// need clearance for the upper glove at full lock.
type Shell = NonNullable<VehicleDefinition['edition']> | VehicleDefinition['id'];
const seatOffsets: Partial<Record<Shell, [number, number, number]>> = {
  gtr: [0, -.026, 0], r35zero: [0, -.026, 0], mustanggt3: [0, -.025, 0],
  senna: [.015, 0, 0], huayra: [.084, 0, 0],
};

// Keep the chin bar clear of the raked screen through braking and full lock.
const helmetScale: Partial<Record<Shell, number>> = {
  amggt3: .97, jesko: .91,
};

// Measured at the hub, relative to the helmet. Move the whole column with
// both grips where the upper rim would otherwise meet the windscreen.
const steeringColumns: Partial<Record<Shell, { y: number; z: number; tilt: number }>> = {
  amggt3: { y: -.237, z: -.372, tilt: -.29 },
  amggtcc: { y: -.268, z: -.355, tilt: -.25 },
  ae86: { y: -.242, z: -.397, tilt: -.39 },
  grgt3: { y: -.246, z: -.395, tilt: -.29 },
  p911: { y: -.217, z: -.374, tilt: -.39 },
  gt3rs: { y: -.207, z: -.34, tilt: -.39 },
  z4gt3: { y: -.212, z: -.37, tilt: -.29 },
  p7: { y: -.212, z: -.36, tilt: -.39 },
  anvil: { y: -.212, z: -.39, tilt: -.39 },
  relay: { y: -.217, z: -.37, tilt: -.39 },
  rx7fd: { y: -.222, z: -.315, tilt: -.19 },
  huracan: { y: -.212, z: -.37, tilt: -.29 },
  a3sport: { y: -.212, z: -.365, tilt: -.29 },
  jesko: { y: -.212, z: -.355, tilt: -.29 },
  // Extra knuckle clearance through both steering locks.
  p918: { y: -.222, z: -.407, tilt: -.39 },
  turbo930: { y: -.222, z: -.417, tilt: -.39 },
  gt3r: { y: -.237, z: -.417, tilt: -.39 },
  slsgt3: { y: -.227, z: -.417, tilt: -.39 },
  gtr: { y: -.207, z: -.427, tilt: -.49 },
  r35zero: { y: -.207, z: -.427, tilt: -.49 },
  nismogt3: { y: -.217, z: -.417, tilt: -.39 },
  r8lms: { y: -.222, z: -.422, tilt: -.39 },
  p1: { y: -.222, z: -.417, tilt: -.29 },
  su7: { y: -.222, z: -.402, tilt: -.39 },
  model3: { y: -.222, z: -.412, tilt: -.39 },
};

export function steeringColumn(vehicle: VehicleDefinition) {
  const shell = vehicle.edition ?? vehicle.id;
  const fit = steeringColumns[vehicle.velocity && shell !== 'gt3rs' ? vehicle.id : shell];
  if (fit && !keepOriginalCockpit(vehicle.id)) return fit;
  return { y: -.222, z: shell === 'mustanggt3' ? -.366 : -.427, tilt: -.39 };
}

// These wheel tubs intrude into the left footrest, independently of
// the pedal travel on the right. Use the body ID for all paint variants.
const shortFootrests = new Set<Shell>([
  'p911', 'f40', 'gt3rs', 'gt3r', 'ae86',
  'bronco', 'jimny', 'ibex', 'lynx',
]);

export function driverSeat(vehicle: VehicleDefinition) {
  const seat = authoredSeat(vehicle);
  const offset = seatOffsets[vehicle.edition ?? vehicle.id];
  if (offset) seat.add(new V(...offset));
  return seat;
}

// Head centres relative to the seat backs in the Blender coachwork.
// Road cars use ground level. The off-road root follows the axle datum.
function authoredSeat(vehicle: VehicleDefinition) {
  const road = roadSpec(vehicle);
  if (road) {
    const driver = vehicle.racer?.driver ?? vehicle.sports?.driver ?? vehicle.electric?.driver;
    if (driver) return new V(driver.x, driver.y, driver.z);
    if ((vehicle.edition ?? vehicle.id) === 'kite') return new V(0, .938, .052);
    const roof = vehicle.racer?.roofHeight ?? vehicle.sports?.roofHeight ?? vehicle.electric?.roofHeight ?? road.height;
    return new V(-.372, roof - .244, -.065);
  }
  if (vehicle.suspension) {
    const bucket: [number, number, number] = [-.326, 1.083, .092];
    const seats: Record<string, [number, number, number]> = {
      g63: [-.382, 1.185, .07], defender: [-.382, 1.207, .07], landcruiser: [-.382, 1.175, .07],
      wrangler: [-.382, 1.182, .01], bronco: [-.382, 1.16, .07], jimny: [-.35, 1.087, .07],
      wpld14: [-.31, 1.128, -.798],
      traxxasudr: [-.455, 1.1, -.15], fmsfj45: [-.37, 1.228, -.103],
      mjxh12y: [-.326, 1.082, .092],
      broncor: [-.382, 1.284, .025],
      wrangler318: [-.368, 1.159, 1.382 - vehicle.suspension.halfBase],
      oryx: [-.39, .89, .044], aero: [-.39, 1.085, -.078], ridge: [-.39, 1.216, -.078],
      ibex: [-.382, 1.17, .07], bison: [-.382, 1.19, .07], titan: [-.382, 1.18, .07],
      atlas: [-.382, 1.15, .01], strata: [-.382, 1.064, .01],
      lynx: bucket, fennec: bucket, mantis: bucket, viper: bucket,
      scorpion: [-.326, .987, -.27], raptor: bucket, gecko: [0, .853, .092], behemoth: bucket, cobra: [-.326, 1.007, .092], wildcat: bucket,
    };
    const pos = new V(...seats[vehicle.id]);
    pos.y += vehicle.suspension.lift;
    return pos;
  }
  if (vehicle.body === 'roadster') return new V(-.348, 1.424, .12);
  const frame = cabin(vehicle);
  return new V(vehicle.body === 'prototype' ? 0 : -.379, Math.min(1.73, frame.roofHeight - .207),
    seatBackZ(vehicle, frame) - .177);
}

function oval(x: number, y: number, z: number) {
  return new THREE.SphereGeometry(1, 9, 6).scale(x, y, z);
}

// A fixed-length two-link chain. Project the bend direction perpendicular to
// shoulder-to-grip so the elbow stays outside the rib cage at both locks.
class Limb {
  readonly joint = new V();
  private readonly axis = new V();
  private readonly bend = new V();
  constructor(readonly upper: THREE.Bone, readonly lower: THREE.Bone, readonly length: number,
    private readonly pole: THREE.Vector3) {}

  solve(start: THREE.Vector3, end: THREE.Vector3) {
    const axis = this.axis.subVectors(end, start);
    const height = Math.sqrt(Math.max(0, this.length ** 2 - axis.lengthSq() / 4));
    axis.normalize();
    this.bend.copy(this.pole).addScaledVector(axis, -this.pole.dot(axis)).normalize();
    this.joint.lerpVectors(start, end, .5).addScaledVector(this.bend, height);
    this.upper.position.copy(start);
    this.lower.position.copy(this.joint);
    this.upper.quaternion.setFromUnitVectors(up, axis.subVectors(this.joint, start).normalize());
    this.lower.quaternion.setFromUnitVectors(up, axis.subVectors(end, this.joint).normalize());
  }
}

const poseBounds = new THREE.Sphere(new V(0, -.42, -.38), .91);

function driverMaterial() {
  const material = wheelMaterial({ roughness: .5 });
  const applyFinish = material.onBeforeCompile;
  // Each vertex is rigidly bound to exactly one bone. Keep Three's bind-space
  // transforms and avoid fetching three extra matrices with zero weight.
  material.onBeforeCompile = (shader, renderer) => {
    applyFinish.call(material, shader, renderer);
    const source = shader.vertexShader;
    if (!source.includes('#include <skinbase_vertex>') || !source.includes('#include <skinnormal_vertex>') ||
        !source.includes('#include <skinning_vertex>')) return;
    shader.vertexShader = source
      .replace('#include <skinbase_vertex>', 'mat4 driverBone = getBoneMatrix( skinIndex.x );')
      .replace('#include <skinnormal_vertex>', `
        mat4 driverNormalMatrix = bindMatrixInverse * driverBone * bindMatrix;
        objectNormal = ( driverNormalMatrix * vec4( objectNormal, 0.0 ) ).xyz;
        #ifdef USE_TANGENT
          objectTangent = ( driverNormalMatrix * vec4( objectTangent, 0.0 ) ).xyz;
        #endif`)
      .replace('#include <skinning_vertex>', `
        vec4 driverVertex = bindMatrix * vec4( transformed, 1.0 );
        transformed = ( bindMatrixInverse * ( driverBone * driverVertex ) ).xyz;`);
  };
  return material;
}

/** Same bounds as the skinned mesh, in vehicle space before the rig is built. */
export function driverBounds(vehicle: VehicleDefinition) {
  const scale = vehicle.racer?.driver?.scale ?? 1;
  return new THREE.Sphere(poseBounds.center.clone().multiplyScalar(scale).add(driverSeat(vehicle)), poseBounds.radius * scale);
}

/** Keep pedal and braking motion continuous even while the cabin is offscreen. */
export class DriverMotion {
  brake = 0;
  gas = 0;
  load = 0;

  update(speed: number, braking: boolean, throttle: boolean, dt: number) {
    const blend = dt > 0 ? 1 - Math.exp(-13 * dt) : 1;
    const reverse = speed < -.35;
    const slow = reverse ? throttle && !braking : braking;
    this.brake += (Number(slow) - this.brake) * blend;
    this.gas += (Number(!slow && (reverse ? braking : throttle)) - this.gas) * blend;
    const force = slow ? Math.min(1, Math.abs(speed) / 6) : 0;
    this.load += ((reverse ? -force : force) - this.load) * blend;
  }
}

/** The suit, visor, wheel and both gloves share one skinned draw. Geometry is
 * authored in each bone's local coordinates, with identity inverse bind poses. */
export class Driver {
  readonly mesh: THREE.SkinnedMesh;
  readonly head = new THREE.Bone();
  readonly wheel = new THREE.Bone();
  readonly torso = new THREE.Bone();
  readonly limbs;
  private helmet: DriverHelmetId = 'heritage';
  private readonly ankleY: number;
  private readonly footrestZ: number;
  private readonly pedalZ: number;
  private readonly column = new THREE.Bone();
  private readonly wheelTilt = new THREE.Quaternion();
  private readonly axis = new V(0, 0, 1);

  // Only share within a fleet disposed as one unit. Pose and skeleton stay local.
  constructor(vehicle: VehicleDefinition, shared?: Driver, private readonly motion = new DriverMotion()) {
    this.head.name = 'driver-helmet';
    this.wheel.name = 'steering-wheel';
    this.torso.name = 'driver-torso';
    const shell = vehicle.edition ?? vehicle.id;
    this.head.scale.setScalar(helmetScale[shell] ?? 1);
    const column = steeringColumn(vehicle);
    this.wheelTilt.setFromAxisAngle(new V(1, 0, 0), column.tilt);
    this.wheel.position.set(0, column.y, column.z);
    this.column.position.copy(this.wheel.position);
    this.column.quaternion.copy(this.wheelTilt);
    const seat = driverSeat(vehicle);
    const scale = vehicle.racer?.driver?.scale ?? 1;
    // Road shells use ground level. Allow 24 cm for the floor and 8 cm
    // for the rotating heel. Bend the knees outward around the wheel.
    const restingY = -.798;
    const raisedFloor = shell === 'relay' || shell === 'lynx';
    this.ankleY = roadSpec(vehicle) ? Math.max(restingY, (.32 - seat.y) / scale) : raisedFloor ? -.688 : restingY;
    const shortBay = shell === 'broncor';
    this.pedalZ = shortBay ? -.622 : -.702;
    this.footrestZ = shortFootrests.has(shell) ? -.596 : this.pedalZ;
    const kneeSpread = .11 + 4 * (this.ankleY - restingY);
    this.limbs = [-1, 1].map(side => ({
      side, foot: new THREE.Bone(), shoulder: new V(), grip: new V(), hip: new V(side * .097, -.55, -.07),
      arm: new Limb(new THREE.Bone(), new THREE.Bone(), .296, new V(side * .55, -1, .18)),
      leg: new Limb(new THREE.Bone(), new THREE.Bone(), .404, new V(side * kneeSpread, 1, -.2)),
    }));
    const bones = [this.head, this.torso, this.column, this.wheel];
    for (const { foot, arm, leg } of this.limbs) bones.push(foot, arm.upper, arm.lower, leg.upper, leg.lower);
    const geometry = shared?.mesh.geometry ?? this.buildGeometry(bones);
    const material = shared?.mesh.material ?? driverMaterial();
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.name = 'driver';
    this.mesh.add(...bones);
    this.mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    this.mesh.boundingSphere = poseBounds.clone();
    this.mesh.position.copy(seat);
    this.mesh.scale.setScalar(scale);
    this.pose(0, 0);
  }

  // Only player and showroom drivers have a private, customisable mesh.
  setHelmet(style: DriverHelmetId) {
    if (this.helmet === style) return;
    applyDriverHelmet(this.mesh.geometry, style);
    this.helmet = style;
  }

  private buildGeometry(bones: THREE.Bone[]) {
    const parts: THREE.BufferGeometry[] = [];
    const add = (bone: THREE.Bone, geometry: THREE.BufferGeometry, color?: string) => {
      const index = bones.indexOf(bone);
      const n = geometry.getAttribute('position').count;
      // All vertices have exactly one influence. Both the index and 0/1
      // weights are represented exactly in a byte per component.
      const indices = new Uint8Array(n * 4), weights = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        indices[i * 4] = index;
        weights[i * 4] = 255;
      }
      geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
      parts.push(color ? coatPart(tintGeometry(geometry, color), .5, 0) : geometry);
    };
    add(this.head, driverHelmet());
    add(this.torso, oval(.199, .258, .129).translate(0, .193, 0), suit);
    add(this.torso, oval(.084, .124, .087).translate(0, .433, 0), rubber);
    add(this.torso, oval(.218, .092, .123).translate(0, .345, 0), ivory);
    add(this.torso, new THREE.BoxGeometry(.09, .06, .026).translate(0, .091, -.12), rubber);
    add(this.column, new THREE.CylinderGeometry(.035, .048, .39, 8).rotateX(Math.PI / 2).translate(0, 0, -.195), rubber);
    add(this.wheel, new THREE.TorusGeometry(gripRadius, .017, 6, 28), rubber);
    add(this.wheel, new THREE.TorusGeometry(gripRadius, .018, 6, 3, .16).rotateZ(Math.PI / 2 - .08), stripe);
    add(this.wheel, oval(.056, .049, .032), rubber);
    for (const angle of [0, Math.PI, -Math.PI / 2]) {
      add(this.wheel, new THREE.BoxGeometry(.133, .032, .014).translate(.088, 0, 0).rotateZ(angle), '#53606b');
    }

    const limb = (chain: Limb, radius: number, arm: boolean) => {
      for (const bone of [chain.upper, chain.lower]) {
        const r = bone === chain.upper ? radius : radius * .82;
        add(bone, new THREE.CylinderGeometry(r * .79, r, chain.length, 8).translate(0, chain.length / 2, 0), suit);
        add(bone, oval(r, r, r), suit);
        if (arm) add(bone, new THREE.CylinderGeometry(r, r * 1.02, .032, 8).translate(0, .061, 0), stripe);
      }
    };
    for (const { side, foot, arm, leg } of this.limbs) {
      // The shoulder belts wrap over the collar and converge on the lap buckle.
      const strap = tube([[side * .04,.082,-.122], [side * .091,.242,-.121],
        [side * .105,.36,-.115], [side * .111,.426,-.048], [side * .114,.424,.044],
        [side * .112,.317,.112]], .016, 14);
      strap.scale(1.28, 1, 1).translate(-side * .023, 0, 0);
      add(this.torso, strap, stripe);
      add(this.torso, new THREE.BoxGeometry(.052, .035, .02).translate(side * .099, .295, -.127), rubber);
      add(this.wheel, oval(.049, .062, .051).translate(side * gripRadius, 0, 0), ivory);
      add(this.wheel, oval(.027, .046, .026).translate(side * .127, .018, .03), rubber);
      add(this.wheel, oval(.035, .038, .021).translate(side * .168, 0, .039), stripe);
      add(foot, oval(.055, .057, .124).translate(0, -.022, -.048), rubber);
      add(foot, oval(.052, .047, .076).translate(0, 0, -.073), ivory);
      limb(arm, .066, true);
      limb(leg, .088, false);
    }
    return mergeVehicleGeometry(parts, 'solid');
  }

  update(frontYaw: number, drift: number, speed: number, braking: boolean, throttle: boolean, dt: number) {
    this.motion.update(speed, braking, throttle, dt);
    this.pose(frontYaw, drift);
  }

  private pose(frontYaw: number, drift: number) {
    const { brake, gas, load } = this.motion;
    const turn = clamp(frontYaw * 3.35, -1.12, 1.12);
    this.wheel.quaternion.setFromAxisAngle(this.axis, turn).premultiply(this.wheelTilt);
    const gaze = clamp(frontYaw * .72 - drift * .6, -.48, .48);
    this.torso.position.set(0, -.55, -.064);
    this.torso.rotation.set(.159 - .075 * load, gaze * .13, -.043 * turn);
    this.head.position.set(0, .55, -.031).applyQuaternion(this.torso.quaternion).add(this.torso.position);
    // Anchor smaller helmets at the lower rim so the collar stays covered.
    this.head.position.y -= .134 * (1 - this.head.scale.y);
    this.head.rotation.set(-.077 * load, gaze, -.052 * turn, 'YXZ');
    for (const { side, foot, hip, leg, shoulder, grip, arm } of this.limbs) {
      shoulder.set(side * .172, .337, 0).applyQuaternion(this.torso.quaternion).add(this.torso.position);
      grip.set(side * gripRadius, 0, 0).applyQuaternion(this.wheel.quaternion).add(this.wheel.position);
      arm.solve(shoulder, grip);
      const press = side > 0 ? brake + gas : 0;
      const x = side < 0 ? -.133 : .144 - .115 * brake;
      const z = side < 0 ? this.footrestZ : this.pedalZ - .048 * press;
      const tilt = .51 - .26 * press;
      // Hips are fixed. A stationary pedal leaves the entire leg unchanged.
      if (foot.position.x === x && foot.position.z === z && foot.rotation.x === tilt) continue;
      foot.position.set(x, this.ankleY, z);
      foot.rotation.x = tilt;
      leg.solve(hip, foot.position);
    }
  }
}
