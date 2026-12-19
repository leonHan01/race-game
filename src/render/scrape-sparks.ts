import * as THREE from 'three';
import { scrapeStrength } from '../simulation/scrapes';
import type { Race } from '../simulation/race';

const FORWARD = new THREE.Vector3(0, 0, 1);
type SparkOrigin = { yaw: number; wheelbase: number; width: number } | { side: number; frame: THREE.Object3D };

class SparkBatch extends THREE.InstancedMesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial> {
  private readonly streak = new THREE.Object3D();
  private readonly velocity = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(name: string, sources: number) {
    super(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }), 24 * sources);
    this.name = name;
    this.frustumCulled = false;
    this.count = 0;
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  protected emit(time: number, strength: number, forward: number, low: boolean, origin: SparkOrigin) {
    const intensity = Math.sqrt(strength);
    const count = Math.ceil((low ? 12 : 24) * intensity);
    const contact = 'side' in origin ? origin : undefined;
    const board = 'yaw' in origin ? origin : undefined;
    const brightness = contact ? Math.min(1, 2 * intensity) : 1;
    const liftRange = !contact ? .17 : contact.side ? .32 : .74;
    const trail = .32 + (!contact ? 1.16 : contact.side ? 3.3 : 4.8) * strength;
    const yaw = board?.yaw ?? 0;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const x = board ? -Math.sign(s) * forward * board.width * .45 : 0;
    const axle = board ? board.wheelbase * .5 : 0;
    for (let i = 0; i < count; i++) {
      // Deterministic phases keep a paused frame still and avoid a particle pool.
      const seed = (i * .618034 + .21) % 1;
      const phase = time * (6 + 4 * seed) + i * .381966;
      const age = phase % 1;
      const spread = Math.sin(41 * i + 19 * Math.floor(phase));
      const z = i % 2 ? axle : -axle;
      // Door-to-door sparks fan up and back through the narrow gap. Rail
      // sparks have room to spread toward the road on just one side.
      const lateral = contact?.side ? -contact.side * (.64 + spread * .52) : spread * (contact ? .21 : .48);
      const lift = .08 + liftRange * seed;
      const length = trail * (.38 + seed * .62);
      const streak = this.streak;
      streak.position.set(c * x + s * z + lateral * age,
        .025 + 4 * lift * age * (1 - age), c * z - s * x + forward * length * age);
      this.velocity.set(lateral, 4 * lift * (1 - 2 * age), forward * length);
      streak.quaternion.setFromUnitVectors(FORWARD, this.velocity.normalize());
      const radius = (.009 + .012 * seed) * (1 - .76 * age);
      streak.scale.set(radius, radius, (.045 + .11 * strength) * (1 - .72 * age));
      streak.updateMatrix();
      if (contact) streak.matrix.premultiply(contact.frame.matrix);
      this.setMatrixAt(this.count, streak.matrix);
      this.color.setRGB(1, .15 + .64 * (1 - age), .025 + .25 * (1 - age) ** 4);
      this.setColorAt(this.count++, this.color.multiplyScalar((1 - age * age) * brightness));
    }
  }

  protected upload() {
    this.visible = this.count > 0;
    if (!this.visible) return;
    this.instanceMatrix.needsUpdate = true;
    this.instanceColor!.needsUpdate = true;
  }
}

export class BoardSparks extends SparkBatch {
  constructor() { super('board-scrape-sparks', 1); }

  update(time: number, strength: number, yaw: number, forward: number, wheelbase: number, width: number, low: boolean) {
    this.count = 0;
    this.material.opacity = Math.min(1, 3 * strength);
    this.emit(time, strength, forward, low, { yaw, wheelbase, width });
    this.upload();
  }
}

/** One draw call for all rail contacts and every distinct pair of vehicles. */
export class ContactSparks extends SparkBatch {
  private readonly origin = { side: 0, frame: new THREE.Object3D() };
  constructor(vehicles: number) { super('contact-sparks', vehicles + vehicles * (vehicles - 1) / 2); }

  update(race: Race, elapsed: number, eye: THREE.Vector3, low: boolean) {
    this.count = 0;
    for (const hit of race.scrapes.values()) {
      const strength = scrapeStrength(hit, elapsed);
      if (!strength) continue;
      const { frame } = this.origin;
      frame.position.set(hit.x, hit.y, hit.z);
      if (!hit.player && frame.position.distanceToSquared(eye) > 120 ** 2) continue;
      frame.rotation.set(hit.pitch, hit.heading, 0, 'YXZ');
      // The rendered pose interpolates slightly behind the fixed-step contact.
      frame.translateZ(Math.max(0, hit.lastContact - elapsed) * hit.speed);
      frame.updateMatrix();
      this.origin.side = Math.sign(hit.lane ?? 0);
      this.emit(elapsed, strength, Math.sign(hit.speed), low, this.origin);
    }
    this.upload();
  }
}
