import { roadRearAxle, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { AXLES, halfTrack, WHEEL_RADIUS } from '../content/wheel-layout';
import type { BodyStrike } from './body-damage';
import { axleZ, side, wheelIndices, corners } from './suspension';
import { railBounds } from './track-collision';

export interface WheelFault {
  hit: BodyStrike;
  burst: BodyStrike;
  radius: number;
  drop: number;
  bent: boolean;
  collapsed: boolean;
  lost: boolean;
}

export interface WheelDamage {
  readonly wheels: readonly (WheelFault | undefined)[];
  steering: number;
  grip: number;
  drive: number;
  brake: number;
  drag: number;
  pull: number;
}

export const BURST_THRESHOLD = 24;

// The narrow impact cone at a bumper corner can reach the nearest axle.
// A square bumper hit, a roof strike or a hit between arches cannot.
export function strikeWheel(vehicle: VehicleDefinition, hit: BodyStrike, severity: number, previous?: WheelDamage) {
  if (severity < BURST_THRESHOLD) return previous;
  const road = roadSpec(vehicle), trail = vehicle.suspension;
  const { nose, tail, halfWidth } = railBounds(vehicle);
  if (Math.abs(hit.x) < halfWidth*.58 || hit.y < -.1) return previous;
  const indices = trail ? wheelIndices(trail) : corners;
  let slot = -1, best = Infinity, radius = 0, force = 0;
  for (const i of indices) {
    if (side(i)*hit.x <= 0) continue;
    const axle = i >= 2 && road ? roadRearAxle(vehicle) ?? road : road ?? trail;
    const x = axle?.halfTrack ?? halfTrack(vehicle)*vehicle.scale[0];
    const z = trail ? axleZ(trail,i) : road ? (i < 2 ? -1 : 1)*road.halfBase : AXLES[i < 2 ? 0 : 1]*vehicle.scale[2];
    const r = axle?.radius ?? WHEEL_RADIUS*vehicle.scale[1];
    const dz = Math.abs(hit.z-z), dy = Math.abs(hit.y-r);
    const end = i < 2 ? -1 : 1;
    const corner = i < 4 && end*hit.nz > .35 && end*hit.z > Math.abs(z) &&
      end*hit.z >= (i < 2 ? nose : tail) - .52;
    const direct = dz <= r+.19 && dy <= r+.21;
    if (!direct && (!corner || dy > r+.36)) continue;
    const distance = Math.hypot(dz,dy,Math.abs(hit.x)-x);
    if (distance >= best) continue;
    best = distance;
    slot = i;
    radius = r;
    force = severity * (direct ? 1 : .78);
  }
  if (slot < 0 || force < BURST_THRESHOLD) return previous;
  const bent = force >= 29, collapsed = force >= 35, lost = force >= 46;
  const old = previous?.wheels[slot];
  // Repeated solver passes and lighter hits cannot repair or relaunch a wheel.
  if (old && (lost ? old.lost : collapsed ? old.collapsed : bent ? old.bent : true)) return previous;
  const wheels = previous ? previous.wheels.slice() : new Array<WheelFault | undefined>(indices.length);
  wheels[slot] = { hit, burst: old?.burst ?? hit, radius, bent, collapsed, lost,
    drop: lost ? Math.min(.19,radius*.48) : radius*.15 };

  // Front damage weakens the rack. The rear takes longer to regain its line.
  // Equal losses on opposite sides cancel yaw, but not rolling resistance.
  let steering = 1, grip = 1, drive = 1, brake = 1, drag = 0, pull = 0;
  wheels.forEach((fault,i) => {
    if (!fault) return;
    const loss = (fault.lost ? 1 : fault.collapsed ? .72 : fault.bent ? .5 : .32) * 4/indices.length;
    steering *= 1 - loss*(i < 2 ? .49 : .09);
    grip *= 1 - loss*(i < 2 ? .22 : .54);
    drive *= 1 - loss*.46;
    brake *= 1 - loss*.29;
    drag += loss*.21;
    pull += side(i)*loss*(i < 2 ? .31 : .17);
  });
  if (indices.every(i => wheels[i]?.lost)) drive = 0;
  return { wheels, steering, grip, drive, brake, drag, pull: Math.max(-.42,Math.min(.42,pull)) };
}
