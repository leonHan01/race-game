import * as THREE from 'three';
import { scrapeStrength } from '../simulation/scrapes';
import type { Race } from '../simulation/race';

const FORWARD = new THREE.Vector3(0, 0, 1);
type SparkOrigin = { yaw: number; wheelbase: number; width: number } | { side: number; frame: THREE.Object3D };

class SparkBatch extends THREE.InstancedMesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial> {
  protected readonly streak = new THREE.Object3D();
  protected readonly velocity = new THREE.Vector3();
  protected readonly color = new THREE.Color();

  constructor(name: string, capacity: number) {
    super(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }), capacity);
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
      const radius = (.009 + .012 * seed) * (1 - .76 * age);
      this.color.setRGB(1, .15 + .64 * (1 - age), .025 + .25 * (1 - age) ** 4);
      this.color.multiplyScalar((1 - age * age) * brightness);
      this.writeStreak(radius, (.045 + .11 * strength) * (1 - .72 * age), contact?.frame);
    }
  }

  protected writeStreak(radius: number, halfLength: number, frame?: THREE.Object3D) {
    const streak = this.streak;
    streak.quaternion.setFromUnitVectors(FORWARD, this.velocity.normalize());
    streak.scale.set(radius, radius, halfLength);
    streak.updateMatrix();
    if (frame) streak.matrix.premultiply(frame.matrix);
    this.setMatrixAt(this.count, streak.matrix);
    this.setColorAt(this.count++, this.color);
  }

  protected upload() {
    this.visible = this.count > 0;
    if (!this.visible) return;
    this.instanceMatrix.needsUpdate = true;
    this.instanceColor!.needsUpdate = true;
  }
}

export class BoardSparks extends SparkBatch {
  constructor() { super('board-scrape-sparks', 24); }

  update(time: number, strength: number, yaw: number, forward: number, wheelbase: number, width: number, low: boolean) {
    this.count = 0;
    this.material.opacity = Math.min(1, 3 * strength);
    this.emit(time, strength, forward, low, { yaw, wheelbase, width });
    this.upload();
  }
}

/** A dense low spray at the slide puck, with hotter fragments skipping outwards. */
export class GloveSparks extends SparkBatch {
  constructor() { super('glove-scrape-sparks', 72); }

  update(time: number, strength: number, side: number, low: boolean) {
    this.count = 0;
    const count = Math.ceil((low ? 32 : 72) * Math.sqrt(strength));
    this.material.opacity = Math.min(1, 2 * strength);
    for (let i = 0; i < count; i++) {
      const seed = (i * .618034 + .21) % 1;
      const phase = time * (5 + seed * 5) + i * .381966;
      const age = phase % 1;
      const spread = Math.sin(41 * i + 19 * Math.floor(phase));
      const ember = i % 4 === 0;
      const lift = (.035 + (ember ? .53 : .12) * seed) * strength;
      const lateral = side * (.38 + .72 * spread) * strength;
      const length = (.7 + 3.4 * strength) * (.35 + .65 * seed);
      // Crowd the white-hot ends around the puck, then fan out along the road.
      const t = ember ? age : age * age;
      this.streak.position.set(lateral * t, .018 + 4 * lift * t * (1 - t), length * t);
      this.velocity.set(lateral, 4 * lift * (1 - 2 * t), length);
      this.color.setRGB(1, .08 + .92 * (1 - age) ** 2, .015 + .72 * (1 - age) ** 6);
      this.color.multiplyScalar(1.5 * (1 - age * age));
      const radius = (.011 + .012 * seed) * (1 - .68 * age);
      const halfLength = (ember ? .09 : .08 + .24 * strength) * (1 - .6 * age);
      this.writeStreak(radius, Math.min(halfLength, .025 + length * t));
    }
    this.upload();
  }
}

/** One draw call for all rail contacts and every distinct pair of vehicles. */
export class ContactSparks extends SparkBatch {
  private readonly origin = { side: 0, frame: new THREE.Object3D() };
  constructor(vehicles: number) { super('contact-sparks', 96 * vehicles + 24 * vehicles * (vehicles - 1) / 2); }

  private railShower(time: number, strength: number, forward: number, low: boolean) {
    const { side, frame } = this.origin;
    // Keep a visible stream as the board slows along the rail.
    const power = strength ** .4;
    const count = Math.ceil((low ? 48 : 96) * power);
    for (let i = 0; i < count; i++) {
      const seed = (i * .618034 + .21) % 1;
      const phase = time * (3.6 + 3 * seed) + i * .381966;
      const age = phase % 1;
      const spread = .5 + .5 * Math.sin(41 * i + 19 * Math.floor(phase));
      // Dense white core, long gold streaks along the rail and high orange embers.
      const ember = i % 3 === 0;
      const t = ember ? age : age * age;
      const inward = -side * (.18 + (ember ? 2.85 : 1.32) * spread) * power;
      const lift = (.1 + (ember ? 1.65 : .56) * seed) * power;
      const trail = forward * (.6 + (ember ? 3.6 : 6.8) * strength) * (.22 + .78 * spread);
      // Start just inside the folded steel face so it cannot hide the initial flash.
      this.streak.position.set(inward * t - side * .035, .025 + 4 * lift * t * (1 - t) - .43 * t * t, trail * t + forward * .035);
      this.velocity.set(inward, 4 * lift * (1 - 2 * t) - .86 * t, trail);
      this.color.setRGB(1, .12 + .88 * (1 - age) ** 2, .012 + .86 * (1 - age) ** 5);
      this.color.multiplyScalar(1.8 * (1 - age * age) * Math.min(1, 2 * power));
      const radius = (.012 + .017 * seed) * (1 - .68 * age);
      const length = (ember ? .13 : .12 + .31 * strength) * (1 - .65 * age);
      this.writeStreak(radius, Math.min(length, .035 + Math.abs(trail) * t), frame);
    }
  }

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
      if (hit.railImpact !== undefined) this.railShower(elapsed, strength, hit.speed < -.5 ? -1 : 1, low);
      else this.emit(elapsed, strength, Math.sign(hit.speed), low, this.origin);
    }
    this.upload();
  }
}
