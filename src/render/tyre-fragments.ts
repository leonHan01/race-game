import * as THREE from 'three';
import { FragmentMotion } from '../simulation/fragment-motion';
import type { Track } from '../simulation/track';
import { MudStains } from './mud-stains';

const PRIMARY = 72, CRUMBS = 40;
export const FRAGMENT_COUNT = PRIMARY + CRUMBS;
const LIFE = 1.5, CRUMB_LIFE = .82;
const stone = new THREE.Color('#b99360'), clay = new THREE.Color('#a66332'), mud = new THREE.Color('#65391f');

export type ImpactEffect = (piece: Piece, normalSpeed: number, lag: number) => void;

class Piece {
  readonly motion = new FragmentMotion();
  readonly axis = new THREE.Vector3();
  readonly start = new THREE.Quaternion();
  readonly tint = new THREE.Color();
  readonly size = new THREE.Vector3();
  birth = -Infinity;
  sampled = 0;
  clod = false;
  landed = false;
  wet = false;
  low = false;
  nearby = false;
  inFront = false;

  constructor(readonly crumb: boolean, private readonly impact: ImpactEffect) {}

  // Bind once per pool slot. Multiple contacts can occur in one slow frame.
  readonly contact = (speed: number, lag: number) => {
    this.impact(this, speed, lag);
    this.landed = true;
    if (this.clod) {
      // The surviving core rolls on a smaller radius after shedding material.
      const fraction = Math.max(.46, .82 - .17*speed);
      this.clod = false;
      this.size.multiplyScalar(fraction);
      this.motion.radius *= fraction;
    }
  };
}

/** Solid fragments share one faceted stone mesh and one opaque draw.
 * The transparent atlas only needs to carry the fine airborne spray. */
export class TyreFragments {
  readonly stains = new MudStains();
  readonly mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial(), FRAGMENT_COUNT);
  private readonly pieces: Piece[];
  private readonly point = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();
  private cursor = 0;
  private crumbs = 0;
  private time = 0;
  private track!: Track;
  private offsetX = 0;
  private offsetZ = 0;

  constructor(private readonly effect?: ImpactEffect) {
    this.pieces = Array.from({ length: FRAGMENT_COUNT }, (_, i) => new Piece(i >= PRIMARY, this.hit));
    this.mesh.name = 'tyre-fragments';
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, stone);
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.reset();
  }

  reset() {
    this.mesh.count = this.cursor = this.crumbs = 0;
    this.stains.reset();
    this.mesh.visible = false;
    for (const p of this.pieces) p.birth = -Infinity;
  }

  setGround(track: Track, offsetX: number, offsetZ: number) {
    this.track = track;
    this.offsetX = offsetX;
    this.offsetZ = offsetZ;
  }

  private readonly ground = (x: number, z: number) => {
    const track = this.track;
    if (track.definition.freeRoam) return track.surfaceHeight(x + this.offsetX, z + this.offsetZ);
    // Follow the raised road ribbon, sloping apron and terrain beyond it.
    const road = track.project?.(x, z);
    if (!road) return 0;
    const half = track.roadWidth * .5;
    const shoulder = THREE.MathUtils.clamp((Math.abs(road.lane) - half) / (track.shoulderEdge - half), 0, 1);
    return track.surfaceHeight(x, z, road) + .04 - .11 * shoulder;
  };

  emit(birth: number, x: number, z: number, vx: number, vz: number, lift: number,
    scale: number, clod: boolean, wet: boolean) {
    const p = this.pieces[this.cursor++ % PRIMARY];
    const radius = scale * (clod ? .03 + .035*Math.random() : .016 + .025*Math.random());
    p.birth = p.sampled = birth;
    p.clod = clod;
    p.landed = false;
    p.wet = wet;
    p.size.set(radius * (.85 + .38*Math.random()), radius * (.72 + .25*Math.random()), radius);
    p.tint.copy(wet ? mud : clod ? clay : stone).multiplyScalar(.58 + .72*Math.random());
    p.axis.set(vz, 0, -vx).normalize();
    if (!vx && !vz) p.axis.set(0, 0, -1);
    p.start.random();
    p.motion.launch(x, z, vx, vz, lift, radius, wet ? .94 : clod ? .63 : .12, this.ground);
  }

  private readonly hit: ImpactEffect = (p, speed, lag) => {
    if (!p.nearby) return;
    const birth = this.time - lag;
    if ((p.clod || p.crumb) && !p.landed) {
      this.stains.stamp(p.motion, p.axis, p.wet, birth, this.ground);
    }
    if (p.crumb) return; // Crumbs never split or spawn more particle effects.
    if (p.inFront && lag < .45 && (p.clod || speed > (p.low ? .62 : .25))) this.effect?.(p, speed, lag);
    if (!p.clod || lag >= CRUMB_LIFE) return;
    const m = p.motion, strength = Math.min(1, speed * .56);
    const side = Math.random() < .5 ? -1 : 1;
    for (let i = 0; i < (p.low ? 1 : 2); i++) {
      const child = this.pieces[PRIMARY + this.crumbs % CRUMBS];
      // Keep the first throw from each clod through its bounce and roll.
      if (i && birth - child.birth < .65) break;
      this.crumbs++;
      const across = (i ? -side : side) * (.65 + strength*.84 + Math.random()*.35);
      const along = .24 + m.speed*.51 + .28*Math.random();
      const vx = -p.axis.z*along + p.axis.x*across, vz = p.axis.x*along + p.axis.z*across;
      const radius = m.radius * (i ? .34 : .47);
      child.sampled = child.birth = birth;
      child.wet = p.wet;
      child.landed = false;
      child.size.set(radius*1.15, radius*.76, radius);
      child.tint.copy(p.tint).multiplyScalar(.84 + Math.random()*.43);
      child.axis.set(vz, 0, -vx).normalize();
      child.start.random();
      const lift = .74 + strength*.59 + Math.random()*.18;
      child.motion.launch(m.x, m.z, vx, vz, lift, radius, p.wet ? .59 : .34, this.ground);
    }
  };

  draw(time: number, camera: THREE.Camera, low: boolean) {
    if (!this.cursor) { this.stains.update(time); return; }
    this.time = time;
    this.forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    let count = 0, alive = false;
    // Resolve parents first, so newborn crumbs catch up within the same frame.
    const parents = Math.min(this.cursor, PRIMARY);
    for (let n = 0; n < parents + Math.min(this.crumbs, CRUMBS); n++) {
      const i = n < parents ? n : PRIMARY + n - parents;
      const p = this.pieces[i], age = time - p.birth;
      const life = p.crumb ? CRUMB_LIFE : LIFE;
      if (age >= life) continue;
      alive = true;
      const m = p.motion;
      // A throw travels only a few metres. Defer simulation of distant
      // fragments and catch up from their timestamps if the camera turns.
      this.point.set(m.x, m.y, m.z).sub(camera.position);
      const distanceSq = this.point.lengthSq(), depthBefore = this.point.dot(this.forward);
      // Mud still needs to land behind a fast chase camera to leave a mark.
      const depositing = !p.landed && (p.clod || p.crumb);
      if (distanceSq > (low ? 24*24 : 45*45) || (!depositing && depthBefore < -9)) continue;
      p.low = low;
      p.inFront = depthBefore > -1;
      p.nearby = distanceSq < (low ? 17*17 : 30*30);
      m.advance(time - p.sampled, this.ground, p.contact);
      p.sampled = time;
      this.point.set(m.x, m.y, m.z).sub(camera.position);
      const depth = this.point.dot(this.forward);
      const fade = (1 - THREE.MathUtils.smoothstep(age, life - (p.crumb ? .15 : .28), life))
        * (1 - THREE.MathUtils.smoothstep(depth, low ? 11 : 23, low ? 18 : 36));
      if (depth < .45 || fade < .04) continue;
      this.scale.copy(p.size).multiplyScalar(fade);
      this.rotation.setFromAxisAngle(p.axis, m.spin).multiply(p.start);
      // Support the rotated ellipsoid on the ground, including while tumbling.
      this.point.set(0, 1, 0).applyQuaternion(this.rotation.conjugate()).multiply(this.scale);
      const support = this.point.length();
      this.point.set(m.x, m.y + support, m.z);
      this.mesh.setMatrixAt(count, this.matrix.compose(this.point, this.rotation.conjugate(), this.scale));
      this.mesh.setColorAt(count++, p.tint);
    }
    this.stains.update(time);
    if (!alive) this.cursor = this.crumbs = 0;
    this.mesh.visible = count > 0;
    this.mesh.count = count;
    if (!count) return;
    const matrices = this.mesh.instanceMatrix, colors = this.mesh.instanceColor!;
    matrices.clearUpdateRanges(); colors.clearUpdateRanges();
    matrices.addUpdateRange(0, count*16); colors.addUpdateRange(0, count*3);
    matrices.needsUpdate = colors.needsUpdate = true;
  }
}
