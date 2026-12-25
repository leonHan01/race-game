import { GRAVITY } from './vertical-motion';

// Cache a short strip of ground along the throw. Only crossing a strip
// boundary requires another height query, even during repeated bounces.
const STRIP = .4;
export type FragmentFloor = (x: number, z: number) => number;
// The motion is at the contact point. Lag is the time left in this frame.
export type FragmentContact = (normalSpeed: number, lag: number) => void;

/** A pebble or clod in a vertical plane through the throw direction.
 * y tracks the bottom of the fragment. All distances are in metres. */
export class FragmentMotion {
  x = 0;
  y = 0;
  z = 0;
  speed = 0;
  spin = 0;
  rolling = false;
  private dx = 0;
  private dz = 0;
  private vy = 0;
  private floor = 0;
  get groundHeight() { return this.floor; }
  private slope = 0;
  private remaining = 0;
  radius = 0;
  private restitution = 0;
  private drag = 0;
  private angularSpeed = 0;

  launch(x: number, z: number, vx: number, vz: number, lift: number, radius: number,
    softness: number, ground: FragmentFloor) {
    this.x = x; this.z = z;
    this.speed = Math.hypot(vx, vz);
    this.dx = vx / (this.speed || 1);
    this.dz = vz / (this.speed || 1);
    this.radius = radius;
    this.floor = ground(x, z);
    this.sample(ground);
    this.y = this.floor + .025;
    this.vy = lift + this.slope * this.speed;
    this.restitution = .54 - .38 * softness;
    this.drag = 3.6 + 6 * softness;
    this.spin = 0;
    this.angularSpeed = Math.min(34, this.speed * .33 / radius);
    this.rolling = false;
  }

  private sample(ground: FragmentFloor) {
    const next = ground(this.x + this.dx * STRIP, this.z + this.dz * STRIP);
    this.slope = (next - this.floor) / STRIP;
    this.remaining = STRIP;
  }

  advance(dt: number, ground: FragmentFloor, onContact?: FragmentContact) {
    // Split exactly at contacts and changes in grade, not at display frames.
    // This catches even the small second hop during a long frame.
    while (dt > 1e-8 && !(this.rolling && this.speed === 0)) {
      if (this.remaining < 1e-7) this.sample(ground);
      const slope = this.slope;
      let impact = 0;
      let duration: number, distance: number;
      if (this.rolling) {
        const brake = Math.max(.65, this.drag + GRAVITY * slope / (1 + slope*slope));
        const endSpeed = Math.sqrt(Math.max(0, this.speed*this.speed - 2*brake*this.remaining));
        duration = Math.min(dt, (this.speed - endSpeed) / brake);
        distance = duration * (this.speed - .5*brake*duration);
        this.speed = Math.max(0, this.speed - brake*duration);
        if (this.speed < .001) this.speed = 0;
        this.spin += distance * Math.sqrt(1 + slope*slope) / this.radius;
      } else {
        const relative = this.vy - slope*this.speed;
        const gap = Math.max(0, this.y - this.floor);
        const hit = (relative + Math.sqrt(relative*relative + 2*GRAVITY*gap)) / GRAVITY;
        duration = Math.min(dt, hit, this.speed ? this.remaining/this.speed : Infinity);
        distance = duration * this.speed;
        this.y += duration * (this.vy - .5*GRAVITY*duration);
        this.vy -= GRAVITY * duration;
        this.spin += duration * this.angularSpeed;
        if (duration === hit) {
          const tangent = (this.speed + slope*this.vy) / (1 + slope*slope);
          impact = slope*this.speed - this.vy;
          const rebound = impact * this.restitution;
          this.rolling = rebound < .36;
          const retained = .44 + .7*this.restitution;
          this.speed = Math.max(0, tangent*retained - (this.rolling ? 0 : slope*rebound/(1+slope*slope)));
          this.vy = this.speed*slope + rebound;
          this.angularSpeed *= retained;
          this.y = this.floor + distance*slope;
        }
      }
      this.x += distance*this.dx; this.z += distance*this.dz;
      this.floor += distance*slope;
      if (this.rolling) this.y = this.floor;
      this.remaining -= distance;
      dt -= duration;
      if (impact > 0 && onContact) onContact(impact / Math.sqrt(1 + slope*slope), dt);
    }
  }
}
