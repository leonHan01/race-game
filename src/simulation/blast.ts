import type { VehicleDefinition } from '../content/vehicles';
import type { BodyDamage, BodyStrike, Dent } from './body-damage';
import { FragmentMotion } from './fragment-motion';
import type { Race } from './race';
import { clamp, type TrackPoint } from './track';
import { railBounds } from './track-collision';
import { vehicleBody } from './vehicle-collision';

type Car = Pick<Race,'position'|'heading'|'driftAngle'|'speed'|'vehicle'|'pitch'>;
export type BlastWorld = Car & Pick<Race,'track'|'spectating'|'isAircraft'|'opponents'>;
type Part = 'door-left'|'door-right'|'hood'|'bumper'|'lamp-left'|'lamp-right'|'shard';
export interface BlastFragment {
  part: Part;
  motion: FragmentMotion;
  life: number;
  power: number;
  spent: boolean;
}
interface Target {
  id: string;
  vehicle: VehicleDefinition;
  before: TrackPoint;
  after: TrackPoint;
  cos: number;
  sin: number;
  pitchCos: number;
  pitchSin: number;
  axle: number;
  width: number;
  nose: number;
  tail: number;
  height: number;
}
const lifetime = 3.5;
export const BLAST_SHARDS = 12;
export const PRESSURE_RANGE = 10;
export const pressureRadius = (age: number) => Math.min(PRESSURE_RANGE,2+age*30);

function participant(world: BlastWorld, id: string): Car | undefined {
  const car = id === 'player' ? (!world.spectating && !world.isAircraft ? world : undefined)
    : world.opponents.cars.find(c => c.id === id && c.active && c.finishTime === null && !c.cruiseHeight);
  return car?.vehicle.mode === 'car' ? car : undefined;
}

// Track coordinates are independent of the camera's floating origin. Rotate
// about the same heading (including drift) as the traffic contact solver.
function local(t: Target, p: TrackPoint, f: number, scale: number) {
  const a = t.before, b = t.after;
  const x = (p.x-a.x-(b.x-a.x)*f)/scale, z = (p.z-a.z-(b.z-a.z)*f)/scale;
  const y = (p.y-a.y-(b.y-a.y)*f)/scale, depth = x*t.sin+z*t.cos;
  return {x:x*t.cos-z*t.sin,y:y*t.pitchCos+depth*t.pitchSin+t.axle,z:depth*t.pitchCos-y*t.pitchSin};
}

function surface(t: Target, p: TrackPoint) {
  let x = clamp(p.x,-t.width,t.width), z = clamp(p.z,-t.nose,t.tail);
  const y = clamp(p.y,0,t.height);
  let nx = p.x-x, nz = p.z-z;
  const d = Math.hypot(nx,p.y-y,nz), horizontal = Math.hypot(nx,nz);
  if (horizontal > 1e-7) { nx /= horizontal; nz /= horizontal; }
  else {
    // Overlapping projections or a strike from above: use the closest edge
    // for the crease direction and keep roof/underbody hits at their height.
    if (t.width-Math.abs(x) < Math.min(z+t.nose,t.tail-z)) nx = Math.sign(x) || 1;
    else nz = z+t.nose < t.tail-z ? -1 : 1;
    if (d < 1e-7) {
      if (nx) x = nx*t.width;
      else z = nz < 0 ? -t.nose : t.tail;
    }
  }
  return {x,y,z,nx,nz,d};
}

// Sweep in the moving target's frame. The first intersected car absorbs
// the projectile, even if another car appears earlier in the starting grid.
function entry(t: Target, a: TrackPoint, b: TrackPoint, r: number) {
  let near = 0, far = 1;
  function slab(start: number, end: number, min: number, max: number) {
    const v = end-start;
    if (Math.abs(v) < 1e-8) return start >= min-r && start <= max+r;
    const i = (min-r-start)/v, j = (max+r-start)/v;
    near = Math.max(near,Math.min(i,j));
    far = Math.min(far,Math.max(i,j));
    return near <= far;
  }
  return slab(a.x,b.x,-t.width,t.width) && slab(a.y,b.y,0,t.height) && slab(a.z,b.z,-t.nose,t.tail)
    ? near : Infinity;
}

export class Blast {
  readonly start: number;
  readonly center: TrackPoint;
  readonly fragments: BlastFragment[] = [];
  private readonly reached = new Set<string>();
  private readonly previous = new Map<string,TrackPoint>();
  private last: number;
  private readonly scale: number;
  private started = false;

  static create(world: BlastWorld, id: string, hit: BodyStrike, dents: readonly Dent[]) {
    const source = participant(world,id);
    if (source) return new Blast(world,id,source,hit,dents);
  }

  private constructor(world: BlastWorld, readonly sourceId: string, source: Car,
    hit: BodyStrike, dents: readonly Dent[]) {
    this.last = this.start = hit.time;
    const track = world.track, scale = this.scale = track.vehicleScale;
    const floor = (x: number,z: number) => track.surfaceHeight(x,z);
    const {vehicle,position,speed} = source;
    const yaw = source.heading+source.driftAngle, c = Math.cos(yaw), s = Math.sin(yaw);
    const cp = Math.cos(source.pitch), sp = Math.sin(source.pitch);
    const place = (x: number,y: number,z: number) => {
      y -= vehicle.suspension?.radius ?? 0;
      const depth = y*sp+z*cp;
      return {x:position.x+scale*(x*c+depth*s),y:position.y+scale*(y*cp-z*sp),z:position.z+scale*(depth*c-x*s)};
    };
    this.center = place(hit.x,hit.y,hit.z);
    const launch = (part: Part, point: TrackPoint, angle: number, speedOut: number,
      lift: number, radius: number, power: number) => {
      const vx = Math.cos(angle)*speedOut*scale, vz = Math.sin(angle)*speedOut*scale-speed*.63;
      const motion = new FragmentMotion();
      motion.launch(point.x,point.z,vx*c+vz*s,vz*c-vx*s,lift*scale,radius*scale,.43,floor);
      motion.y = Math.max(motion.y,point.y-motion.radius);
      this.fragments.push({part,motion,power,life:part === 'shard' ? 1.25 : lifetime,spent:false});
    };
    // The same twelve low-flying metal fragments exist at every graphics
    // quality. Higher settings add only cosmetic sparks above this spray.
    const end = Math.sign(hit.z);
    for (let i=0;i<BLAST_SHARDS;i++) {
      const angle = i*2*Math.PI/BLAST_SHARDS + hit.x*.23;
      launch('shard',this.center,angle,15+i%4*2,1.2+i%3*1.25,.045,33+i%4*5);
    }
    const {halfWidth:w,nose,tail} = railBounds(vehicle);
    const length = end < 0 ? nose : tail;
    const model = vehicle.edition ?? vehicle.id;
    const height = vehicleBody(vehicle).height;
    const broken = dents.flatMap(d => d.fracture && d.fracture.z*end > length-.62 ? [d.fracture] : []);
    for (const side of [-1,1]) {
      const left = side < 0;
      if (model !== 'kite' && side*hit.x >= -.1 && !dents.some(d => d.tear && d.tear.nx*side > .4
          && d.tear.x*side > w*.6 && Math.abs(d.tear.z) < length*.51)) {
        const x = side*w*.94, z = -.14;
        launch(left ? 'door-left' : 'door-right',place(x,height*.52,z),
          Math.atan2(z-hit.z,2*(x-hit.x)),12,4,.23,67);
      }
      if (!broken.some(d => d.x*side >= -.1)) {
        const x = side*w*.77, z = end*(length-.27);
        launch(left ? 'lamp-left' : 'lamp-right',place(x,height*.43,z),
          Math.atan2(z-hit.z,x-hit.x),14,2.3,.11,53);
      }
    }
    if (model !== 'kite' && model !== 'mammoth' && !dents.some(d => d.tear &&
        d.tear.nz*end > .35 && d.tear.z*end >= length*.66)) {
      launch('hood',place(0,hit.y,end*length*.71),Math.atan2(end*.45,-hit.x),10,7,.28,72);
    }
    const remaining = broken.length ? -Math.sign(broken[0].x) : 0;
    if (!broken.length || (remaining && !broken.some(d => d.x*remaining >= -.22))) {
      const x = remaining*w*.5;
      launch('bumper',place(x,.35,end*(length-.15)),Math.atan2(end*.68,x-hit.x),14,2,.19,72);
    }
  }

  relocate(id: string) { this.previous.delete(id); }

  private targets(world: BlastWorld, damage: BodyDamage) {
    const targets: Target[] = [];
    const append = (id: string) => {
      if (id === this.sourceId || damage.engine(id)?.blast) return;
      const car = participant(world,id);
      if (!car) { this.previous.delete(id); return; }
      const {vehicle,position} = car, {halfWidth:width,nose,tail} = railBounds(vehicle);
      const heading = car.heading+car.driftAngle;
      const after = {...position};
      const before = this.previous.get(id) ?? after;
      this.previous.set(id,after);
      targets.push({id,vehicle,before,after,width,nose,tail,cos:Math.cos(heading),sin:Math.sin(heading),
        pitchCos:Math.cos(car.pitch),pitchSin:Math.sin(car.pitch),axle:vehicle.suspension?.radius ?? 0,
        height:vehicleBody(vehicle).height});
    };
    append('player');
    for (const rival of world.opponents.cars) append(rival.id);
    return targets;
  }

  get expired() { return this.last >= this.start+lifetime; }

  update(world: BlastWorld, damage: BodyDamage, time: number) {
    const end = Math.min(time,this.start+lifetime);
    if (end < this.last || (end === this.last && this.started)) return 0;
    this.started = true;
    const floor = (x: number,z: number) => world.track.surfaceHeight(x,z);
    const targets = this.targets(world,damage);
    const duration = end-this.last, scale = this.scale;
    let playerImpact = 0;
    const strike = (target: Target, p: ReturnType<typeof surface>, at: number, power: number, cause: 'pressure'|'fragment') => {
      if (power <= 2.5) return;
      damage.hit(target.id,target.vehicle,at,power,p.x,p.y,p.z,p.nx,p.nz,0,cause);
      if (target.id === 'player') playerImpact = Math.max(playerImpact,power);
    };
    let now = this.last;
    do {
      const next = Math.min(end,now+1/60), dt = next-now;
      const f0 = duration ? (now-this.last)/duration : 0, f1 = duration ? (next-this.last)/duration : 1;
      const age = next-this.start;
      if (pressureRadius(now-this.start) < PRESSURE_RANGE) for (const target of targets) {
        if (this.reached.has(target.id)) continue;
        const p = surface(target,local(target,this.center,f1,scale));
        if (p.d > pressureRadius(age)) continue;
        this.reached.add(target.id);
        strike(target,p,next,112*(1-p.d/PRESSURE_RANGE)**2,'pressure');
      }
      if (dt > 0) for (const fragment of this.fragments) {
        if (now-this.start >= fragment.life) continue;
        const m = fragment.motion;
        const a = {x:m.x,y:m.y+m.radius,z:m.z};
        m.advance(dt,floor);
        if (fragment.spent || m.rolling) continue;
        const b = {x:m.x,y:m.y+m.radius,z:m.z};
        let best = Infinity, victim: Target | undefined;
        for (const target of targets) {
          const from = local(target,a,f0,scale), to = local(target,b,f1,scale);
          const fraction = entry(target,from,to,m.radius/scale);
          if (fraction < best) { best = fraction; victim = target; }
        }
        if (!victim) continue;
        const point = {x:a.x+(b.x-a.x)*best,y:a.y+(b.y-a.y)*best,z:a.z+(b.z-a.z)*best};
        const d = Math.hypot(point.x-this.center.x,point.y-this.center.y,point.z-this.center.z)/scale;
        const contact = surface(victim,local(victim,point,f0+(f1-f0)*best,scale));
        strike(victim,contact,now+best*dt,fragment.power*Math.max(0,1-d/21)**2,'fragment');
        fragment.spent = true;
        // Drop the deflected part at the first contact. Rendering reads this
        // very same motion and cannot send it through a second car.
        const spin = m.spin;
        m.launch(point.x,point.z,(a.x-b.x)*.18/dt,(a.z-b.z)*.18/dt,1.5,m.radius,.43,floor);
        m.y = Math.max(m.y,point.y-m.radius);
        m.spin = spin;
      }
      now = next;
    } while (now < end);
    this.last = end;
    return playerImpact;
  }
}
