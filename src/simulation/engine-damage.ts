import { rearPowerUnit } from '../content/engine-layout';
import type { VehicleDefinition } from '../content/vehicles';
import type { BodyStrike } from './body-damage';
import { railBounds } from './track-collision';
import { vehicleBody } from './vehicle-collision';

export interface EngineSite {
  hit: BodyStrike;
  side: number;
  level: 1 | 2 | 3;
  // Outlet in the same unscaled, road-relative space as the collision.
  x: number;
  y: number;
  z: number;
}

export interface EngineDamage {
  sites: readonly EngineSite[];
  electric: boolean;
  output: number;
  speedScale: number;
  burning: boolean;
  critical?: { origin: EngineSite; at: number };
  blast?: BodyStrike;
}

export const BURNOUT_SECONDS = 9;
export const SPREAD_SECONDS = 6;
export const ENGINE_DAMAGE_THRESHOLD = 26;
const LEAK_THRESHOLD = 36;
const IGNITION_THRESHOLD = 51;
const CRITICAL_THRESHOLD = 62;

/** A side intrusion must reach the power unit. A direct end hit can transmit
 * force through the bumper. Keep separate left, central and right breaches. */
export function strikeEngine(vehicle: VehicleDefinition, hit: BodyStrike, severity: number, old?: EngineDamage) {
  if (severity < ENGINE_DAMAGE_THRESHOLD || vehicle.mode !== 'car' || old?.blast) return old;
  const { nose, tail, halfWidth } = railBounds(vehicle);
  const end = rearPowerUnit(vehicle) ? 1 : -1;
  const length = end < 0 ? nose : tail;
  const depth = hit.z * end / length;
  const height = vehicle.suspension ? vehicle.suspension.radius + .85 : vehicleBody(vehicle).height*.59;
  if (depth < .5 || depth > 1.05 || hit.y < .06 || hit.y > height+.23) return old;
  const headOn = hit.nz*end > .32 && depth >= .62;
  const sideOn = Math.abs(hit.nx) > .45 && depth < .91 && hit.x*hit.nx > halfWidth*.32;
  if (!headOn && !sideOn) return old;
  const offset = Math.max(-1,Math.min(1,hit.x/halfWidth));
  const force = severity * (headOn ? 1-.09*Math.abs(offset) : .72);
  if (force < ENGINE_DAMAGE_THRESHOLD) return old;
  const level = force >= IGNITION_THRESHOLD ? 3 : force >= LEAK_THRESHOLD ? 2 : 1;
  const side = Math.abs(offset) < .22 ? 0 : Math.sign(offset);
  const sites = old?.sites.slice() ?? [];
  const i = sites.findIndex(s => s.side === side);
  // Multiple contacts in one collision should not count as independent fires.
  const critical = force >= CRITICAL_THRESHOLD || (level === 3 &&
    sites.some(s => s.level === 3 && s.side !== side && hit.time-s.hit.time >= .4));
  if (old && i >= 0 && sites[i].level >= level) {
    // A harder follow-up can escalate a fire, but never restart its clock.
    return critical && !old.critical
      ? {...old,critical:{origin:sites[i],at:hit.time+SPREAD_SECONDS}} : old;
  }
  const site: EngineSite = {
    hit, side, level, x: offset*halfWidth*.49, y:height,
    z: end*length*Math.min(end < 0 ? .77 : .7,depth),
  };
  sites[i < 0 ? sites.length : i] = site;
  const worst = Math.max(...sites.map(s => s.level));
  const output = worst === 3 ? .18 : worst === 2 ? .5 : .78;
  return { sites, electric:vehicle.engineSound?.name === '电机', output,
    speedScale:Math.sqrt(output), burning:worst === 3,
    critical:old?.critical ?? (critical ? {origin:site,at:hit.time+SPREAD_SECONDS} : undefined) };
}
