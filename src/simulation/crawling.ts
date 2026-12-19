import type { RockBreaks } from './rock-breaks';
import { marshPosts } from './mud-flats';
import type { Track, TrackPoint } from './track';
import type { SteeringMode } from './suspension';
import { climbGates, climbPosts, climbTrails, gateHalfWidth } from './climb-trails';
import { mountainRock, ROCK_CELL, SUMMIT_Z, trailX } from './mountain';

export const steeringNames = { front: '前轮', counter: '四轮反向', crab: '蟹行' };
export class CrawlDrive {
  frontLock = false;
  rearLock = false;
  steering: SteeringMode = 'counter';
  anchor?: TrackPoint;
  lane = -1;
  gates = 0;
  completed = 0;

  reset() {
    this.anchor = undefined;
    this.steering = 'counter';
    this.frontLock = this.rearLock = false;
    this.lane = -1;
    this.gates = this.completed = 0;
  }

  cycleSteering() {
    this.steering = this.steering === 'counter' ? 'crab' : this.steering === 'crab' ? 'front' : 'counter';
    return steeringNames[this.steering];
  }

  // Only forward crossings inside both pennants count. No credit for
  // entering halfway up a lane, resetting the car, or circling its summit.
  cross(x: number, from: number, to: number) {
    if (from <= to || to > climbGates[0] || from < climbGates[climbGates.length-1]) return;
    const lane = climbTrails.findIndex(t => Math.abs(t.x-x) <= gateHalfWidth);
    if (from > climbGates[0] && lane >= 0) {
      this.lane = lane;
      this.gates = 0;
    }
    if (this.lane < 0 || this.gates === climbGates.length) return;
    const next = climbGates[this.gates];
    if (from > next && to <= next && lane === this.lane) {
      this.gates++;
      if (this.gates === climbGates.length) this.completed |= 1 << lane;
    }
  }

  // Recovery points use the same surveyed posts and rock locations as the scene.
  toggleWinch(p: TrackPoint, yaw: number, track: Track, nose: number, speed: number, breaks?: RockBreaks) {
    if (this.anchor) {
      this.anchor = undefined;
      return '绞盘已脱钩';
    }
    if (Math.abs(speed) > 10 / 3.6) return '降至 10 km/h 以下再挂钩';
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    let best = Infinity;
    const consider = (x: number, z: number, height: number, radius = 0) => {
      const dx = x-p.x, dz = z-p.z;
      const forward = -dx*sin-dz*cos, lateral = Math.abs(dx*cos-dz*sin);
      const range = Math.hypot(dx,dz);
      if (range > 26 || forward < nose+1+radius || lateral > forward*1.35) return;
      const y = track.surfaceHeight(x,z)+height;
      if (Math.hypot(range,y-p.y)>30) return;
      const score = Math.abs(15-forward)+2*lateral;
      if (score < best) {
        best = score;
        // Hook the near face so a large boulder cannot block the vehicle
        // before it reaches the winch's automatic release distance.
        const reach = .78 * radius / range;
        this.anchor = { x: x - dx * reach, y, z: z - dz * reach };
      }
    };
    if (track.definition.offroad === 'mud') {
      for (const post of marshPosts) consider(post.x, post.z, 1.12);
      return this.anchor ? '绞盘收绳 · H 脱钩' : '前方没有锚点，靠近旗杆';
    }
    for (const post of climbPosts) consider(post.x,post.z,1.12);
    const near = Math.round(p.z/27)*27;
    for (let z=near-27; z<=near+27; z+=27) {
      if (z>=SUMMIT_Z && z<=0) for (const side of [-1,1]) consider(trailX(z)+side*5.8,z,1.12);
    }
    const ix = Math.floor(p.x/ROCK_CELL), iz = Math.floor(p.z/ROCK_CELL);
    for (let i=ix-3; i<=ix+3; i++) for (let j=iz-3; j<=iz+3; j++) {
      const rock = mountainRock(i,j);
      if (rock && !breaks?.broken(rock)) consider(rock.x,rock.z,rock.height*.54,rock.radius);
    }
    return this.anchor ? '绞盘收绳 · H 脱钩' : '前方没有锚点，靠近旗杆或岩石';
  }

  ropeLength(p: TrackPoint) {
    const a = this.anchor;
    return a ? Math.hypot(a.x-p.x,a.z-p.z,a.y-p.y) : 0;
  }

  // Pulling uses the ordinary vehicle integrator. Release at the fairlead
  // limit or when the cable would start pulling through the vehicle.
  pullHeading(p: TrackPoint, yaw: number, nose: number) {
    const a = this.anchor;
    if (!a) return;
    const dx = a.x-p.x, dz = a.z-p.z;
    if (this.ropeLength(p) > 32 || Math.hypot(dx,dz) < nose+.92 || -dx*Math.sin(yaw)-dz*Math.cos(yaw) < nose) {
      this.anchor = undefined;
      return;
    }
    return Math.atan2(-dx,-dz);
  }
}
