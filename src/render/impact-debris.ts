import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import type { BodyStrike } from '../simulation/body-damage';
import { BLAST_SHARDS, type BlastFragment } from '../simulation/blast';
import { FragmentMotion } from '../simulation/fragment-motion';
import type { Track } from '../simulation/track';
import type { LooseParts } from './breakaway';

const MAX_CHIPS = 72, MAX_PARTS = 8;

interface Piece {
  motion: FragmentMotion;
  spin: THREE.Vector3;
  start: THREE.Quaternion;
  size: THREE.Vector3;
  color: THREE.Color;
  age: number;
  life: number;
  mesh?: THREE.Mesh;
  simulatedAt?: number;
}

/** Loose hardware lives in track coordinates, independent of the car once
 * released. Small shards share one draw and the existing ground bounce solver. */
export class ImpactDebris {
  readonly group = new THREE.Group();
  private readonly loose: Piece[] = [];
  private readonly metal = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, metalness: .32, roughness: .43,
  });
  private readonly chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1),
    new THREE.MeshStandardMaterial({ roughness: .28, metalness: .44 }), MAX_CHIPS);
  private readonly pose = new THREE.Object3D();
  private readonly vertical = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private track!: Track;
  private now = 0;
  private low = false;
  private readonly ground = (x: number, z: number) => this.track.surfaceHeight(x,z);

  constructor() {
    this.group.name = 'impact-debris';
    this.chips.name = 'impact-shards';
    this.chips.frustumCulled = false;
    this.chips.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chips.setColorAt(0,new THREE.Color());
    this.chips.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.chips);
    this.reset();
  }

  reset() {
    for (const p of this.loose) this.release(p);
    this.loose.length = this.chips.count = 0;
    this.group.visible = false;
  }

  private release(piece: Piece) {
    piece.mesh?.removeFromParent();
    piece.mesh?.geometry.dispose();
  }

  // Retire the oldest pieces first, reserving separate budgets for the
  // larger recognizable parts and the instanced chips during pile-ups.
  private reserve(parts: boolean, incoming: number) {
    let excess = incoming - (parts ? MAX_PARTS : MAX_CHIPS);
    for (const piece of this.loose) if (!!piece.mesh === parts) excess++;
    for (let i = 0; i < this.loose.length && excess > 0;) {
      if (!!this.loose[i].mesh !== parts) { i++; continue; }
      this.release(this.loose.splice(i,1)[0]);
      excess--;
    }
  }

  dispose() {
    this.reset();
    this.group.removeFromParent();
    this.chips.geometry.dispose();
    this.chips.material.dispose();
    this.chips.dispose();
    this.metal.dispose();
  }

  beginFrame(track: Track, time: number, low: boolean, offsetX = 0, offsetZ = 0) {
    if (this.track !== track || time < this.now) this.reset();
    this.track = track;
    this.now = time;
    this.low = low;
    this.group.position.set(offsetX,0,offsetZ);
  }

  get time() { return this.now; }

  // A late GLB or a distant rival still loses its panels, without replaying
  // an old explosion at the vehicle's new position.
  recent(hit: BodyStrike, delay = 0) { return this.now - hit.time - delay <= .3; }

  launch(root: THREE.Object3D, vehicle: VehicleDefinition, hit: BodyStrike, parts: LooseParts, speed: number, rubber = false) {
    // Hinges let go after the initial spray. Launch the panel alone.
    const panel = parts.has('hood') || parts.has('trunk') || parts.has('door');
    const wheel = parts.has('wheel');
    const chipCount = panel || wheel ? 0 : hit.blast ? (this.low ? BLAST_SHARDS : 32)
      : rubber ? (this.low ? 4 : 9) : this.low ? 7 : 16;
    this.reserve(true, parts.size);
    this.reserve(false, chipCount);
    const scale = this.track.vehicleScale;
    const rotation = root.getWorldQuaternion(new THREE.Quaternion());
    const origin = root.getWorldPosition(new THREE.Vector3()).sub(this.group.position);
    const axle = vehicle.suspension?.radius ?? 0;
    let seed = Math.floor((hit.time + hit.z + 7*hit.x)*10000);
    const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
    const tint = new THREE.Color(0x232833);
    const paint = root.getObjectByName('vehicle-paint') ??
      root.getObjectByName((vehicle.edition ?? vehicle.id)+'_body')?.children.find(
        m => m instanceof THREE.Mesh && m.material.name?.startsWith('Paint_'));
    if (paint instanceof THREE.Mesh && paint.material.color) tint.copy(paint.material.color);

    const toss = (p: THREE.Vector3, radius: number, size: THREE.Vector3, color: THREE.Color,
      mesh?: THREE.Mesh, fragment?: BlastFragment) => {
      if (fragment) {
        // These track-space trajectories belong to the fixed-step simulation,
        // including the deflection when a panel strikes a moving car.
        const spin = new THREE.Vector3(random()-.5,random()-.5,random()-.5).normalize();
        this.loose.push({motion:fragment.motion,spin,start:rotation,size:size.multiplyScalar(scale),color,mesh,
          age:0,life:fragment.life,simulatedAt:hit.time});
        if (mesh) this.group.add(mesh);
        return;
      }
      const along = (random()-.5)*(mesh ? 7 : 15);
      const out = (mesh ? 2 : 3) + random()*(mesh ? 3 : 8);
      const velocity = new THREE.Vector3(wheel ? Math.sign(hit.x)*out : hit.nx*out - hit.nz*along, 0,
        (wheel ? along : hit.nz*out + hit.nx*along) - speed*(wheel ? .93 : mesh ? .72 : .5));
      if (hit.blast) {
        const angle = mesh ? Math.atan2(p.z-hit.z,p.x-hit.x) + along*.055 : random()*2*Math.PI;
        velocity.set(Math.cos(angle)*(out+6),0,Math.sin(angle)*(out+6)-speed*.63);
      }
      velocity.applyQuaternion(rotation);
      p.y -= axle;
      p.multiplyScalar(scale).applyQuaternion(rotation).add(origin);
      const motion = new FragmentMotion();
      const lift = hit.blast ? 6+random()*6 : (panel ? 3.8 : 1.7)+random()*(mesh ? 2.3 : 5.1);
      motion.launch(p.x,p.z,velocity.x,velocity.z,lift,radius*scale,.43,this.ground);
      motion.y = Math.max(motion.y,p.y-motion.radius);
      const spin = wheel ? new THREE.Vector3(speed < 0 ? 1 : -1,.1,.16).normalize().applyQuaternion(rotation)
        : new THREE.Vector3(random()-.5,random()-.5,random()-.5).normalize();
      this.loose.push({ motion, spin, start: rotation, size: size.multiplyScalar(scale), color, mesh,
        age: 0, life: mesh ? 3.5 : 1.1 + random()*.8 });
      if (mesh) this.group.add(mesh);
    };
    for (const [name,geometry] of parts) {
      geometry.computeBoundingBox();
      const center = geometry.boundingBox!.getCenter(new THREE.Vector3());
      geometry.translate(-center.x,-center.y,-center.z);
      const mesh = new THREE.Mesh(geometry,this.metal);
      mesh.name = 'detached-' + name;
      const part = name === 'door' ? (center.x < 0 ? 'door-left' : 'door-right') : name;
      const flight = hit.burst?.fragments.find(f => f.part === part);
      toss(center, wheel ? geometry.boundingBox!.max.y : name === 'bumper' ? .16 : .072, new THREE.Vector3(1,1,1),tint,mesh,flight);
    }
    const lens = parts.has('lamp-left') || parts.has('lamp-right') || parts.has('mirror');
    for (let i = 0; i < chipCount; i++) {
      const point = new THREE.Vector3(hit.x,hit.y,hit.z);
      const r = .027 + random()*.057;
      if (rubber) {
        toss(point,r*.28,new THREE.Vector3(r*.58,r*.17,r*1.9),new THREE.Color(i%3 ? 0x181819 : 0x393636));
        continue;
      }
      const color = i%3 === 0 ? tint : new THREE.Color(i%3 === 1 ? 0x29272b :
        lens ? (hit.z > 1 ? 0xe9402c : 0xb5ddea) : 0x9099a3);
      const flight = hit.burst?.fragments[i];
      toss(point,r*.36,new THREE.Vector3(r,r*.2,r*(.5+random())),color,undefined,
        flight?.part === 'shard' ? flight : undefined);
    }
  }

  draw(dt: number) {
    if (!this.loose.length) return;
    let count = 0;
    for (let i = this.loose.length-1; i >= 0; i--) {
      const piece = this.loose[i];
      piece.age = piece.simulatedAt === undefined ? piece.age+dt : this.now-piece.simulatedAt;
      if (piece.age >= piece.life) {
        this.release(piece);
        this.loose.splice(i,1);
        continue;
      }
      const m = piece.motion, object = piece.mesh ?? this.pose;
      if (piece.simulatedAt === undefined) m.advance(dt,this.ground);
      object.position.set(m.x,m.y+m.radius,m.z);
      object.quaternion.setFromAxisAngle(piece.spin,m.spin * (piece.mesh && piece.mesh.name !== 'detached-wheel' ? .39 : 1)).multiply(piece.start);
      object.scale.copy(piece.size).multiplyScalar(Math.min(1,(piece.life-piece.age)*4));
      if (piece.mesh) {
        // The support height of a long bumper changes as it tumbles. Project
        // its oriented box onto vertical using the ground sample already taken.
        const half = piece.mesh.geometry.boundingBox!.max;
        const up = this.vertical.set(0,1,0).applyQuaternion(this.inverse.copy(object.quaternion).invert());
        const support = Math.abs(up.x)*half.x + Math.abs(up.y)*half.y + Math.abs(up.z)*half.z;
        object.position.y = Math.max(object.position.y, m.groundHeight + support*object.scale.y);
      } else {
        object.updateMatrix();
        this.chips.setColorAt(count,piece.color);
        this.chips.setMatrixAt(count++,object.matrix);
      }
    }
    this.chips.count = count;
    this.chips.visible = !!count;
    this.chips.instanceMatrix.needsUpdate = this.chips.instanceColor!.needsUpdate = true;
    this.group.visible = this.loose.length > 0;
  }
}
