import fragments from '../render/generated/rock-fragments.json';
import { marshSurface, terrainSurface } from './free-roam';
import type { PassObstacle } from './pass-obstacles';

export const STONE_SHAPES = fragments.length;

// Columns are the scaled local axes of the Blender mesh. The same pose
// determines the ground clearance, tyre envelope and visible instance.
export class LooseStone implements PassObstacle {
  readonly kind = 'rock' as const;
  readonly axes: number[];
  readonly slope = {x:0, y:0};
  readonly radius: number;
  readonly mobility: number;
  readonly reach: number;
  readonly c: number;
  readonly s: number;
  half = 0;
  width = 0;
  height = 0;
  base = 0;
  grade = 0;
  centreY = 0;
  vx = 0;
  vz = 0;
  revision = 0;
  private tipping = false;
  cellX = NaN;
  cellZ = NaN;

  constructor(public x: number, public z: number, readonly shape: number, readonly tone: number,
    yaw: number, length: number, thickness: number, depth: number, private readonly marsh: boolean) {
    const c = this.c = Math.cos(yaw), s = this.s = Math.sin(yaw);
    this.axes = [c*length,0,s*length, 0,thickness,0, -s*depth,0,c*depth];
    this.radius = Math.cbrt(length*thickness*depth);
    // Heavy embedded slabs creep, loose chips roll through multiple faces.
    this.mobility = 1/(1 + (this.radius/.256)**3);
    this.reach = Math.hypot(length,thickness,depth) + 2;
    this.fit();
  }

  private fit() {
    const {x,z,slope,c,s,axes:m} = this;
    this.base = this.marsh ? marshSurface(x,z,slope) : terrainSurface(x,z,false,true,slope);
    this.grade = slope.x*c + slope.y*s;
    const p = fragments[this.shape].p;
    let bottom = Infinity, top = -Infinity, half = 0, width = 0;
    for (let i = 0; i < p.length; i+=3) {
      const u = p[i]*.001, v = p[i+1]*.001, w = p[i+2]*.001;
      const dx = m[0]*u + m[3]*v + m[6]*w;
      const dz = m[2]*u + m[5]*v + m[8]*w;
      const h = m[1]*u + m[4]*v + m[7]*w - dx*slope.x - dz*slope.y;
      bottom = Math.min(bottom,h);
      top = Math.max(top,h);
      half = Math.max(half,Math.abs(c*dx+s*dz));
      width = Math.max(width,Math.abs(c*dz-s*dx));
    }
    const burial = (top-bottom) * ((this.marsh ? .18 : .1) + .14*(1-this.mobility));
    this.centreY = this.base - bottom - burial;
    this.height = top - bottom - burial;
    this.half = .94*half;
    this.width = .94*width;
  }

  // A loose slab balanced on a narrow edge tips onto a broad face once
  // the tyre unloads. Its centre travels with the pivot rather than spinning
  // in place. Hysteresis keeps rough faces from rocking indefinitely.
  settle(dt: number) {
    if (this.mobility < .4) return false;
    const m = this.axes;
    const lean = Math.hypot(m[3],m[5]);
    const angle = Math.atan2(lean,Math.abs(m[4]));
    if (angle < (this.tipping ? .19 : .82)) {
      this.tipping = false;
      return false;
    }
    this.tipping = true;
    const step = Math.min(angle-.17, dt*(this.marsh ? 3.7 : 5.6)*Math.sin(angle));
    const shift = -Math.sign(m[4] || 1)*step*this.radius/lean;
    this.move(m[3]*shift,m[5]*shift,step);
    return true;
  }

  move(dx: number, dz: number, tip?: number) {
    const distance = Math.hypot(dx,dz);
    if (!distance) return;
    this.x += dx;
    this.z += dz;
    // Roll about up cross travel. Flat, heavy stones mostly slide, and
    // mud lets the underside sink rather than pivot freely on an edge.
    const angle = tip ?? distance * (.12 + .85*this.mobility) * (this.marsh ? .72 : 1) / this.radius;
    const ax = dz/distance, az = -dx/distance;
    const cos = Math.cos(angle), sin = Math.sin(angle), m = this.axes;
    for (let k = 0; k < 9; k += 3) {
      const x = m[k], y = m[k+1], z = m[k+2];
      const dot = (ax*x + az*z)*(1-cos);
      m[k] = x*cos - az*y*sin + ax*dot;
      m[k+1] = y*cos + (az*x-ax*z)*sin;
      m[k+2] = z*cos + ax*y*sin + az*dot;
    }
    this.fit();
    this.revision++;
  }
}
