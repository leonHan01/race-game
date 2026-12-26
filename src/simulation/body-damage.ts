import type { VehicleDefinition } from '../content/vehicles';
import { Blast, type BlastWorld } from './blast';
import { BURNOUT_SECONDS, ENGINE_DAMAGE_THRESHOLD, strikeEngine, type EngineDamage } from './engine-damage';
import { BURST_THRESHOLD, strikeWheel, type WheelDamage } from './wheel-damage';
import { railBounds } from './track-collision';
import { vehicleBody, type VehicleContact } from './vehicle-collision';

// Metres above the road, in the unscaled car frame (+X right, -Z nose).
// The normal points out of the impacted panel, towards the other body.
export interface BodyStrike {
  x: number; y: number; z: number;
  nx: number; nz: number;
  time: number;
  blast?: boolean;
  burst?: Blast;
  cause?: 'pressure' | 'fragment';
}

export interface Dent extends BodyStrike {
  strength: number;
  /** Tangential abrasion can strip paint without crushing a panel. */
  scuff?: number;
  /** A single violent blow can tear off panels. Preserve its actual contact
   * when a nearby older dent is deepened or the same spot is scraped later. */
  fracture?: BodyStrike;
  /** A stronger impact can rip the hinges out of an already opened panel. */
  tear?: BodyStrike;
}

const threshold = 2.5;
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

// Keep the relative ratings of each model. Integrity loss scales with
// energy, while panel and component thresholds use impact speed.
export function effectiveDurability(vehicle: VehicleDefinition) {
  return vehicle.mode === 'car' ? vehicle.durability * 1.21 : vehicle.durability;
}

export function impactLoss(vehicle: VehicleDefinition, speed: number) {
  return Math.min(30, Math.max(0, speed - threshold) * .7 / effectiveDurability(vehicle));
}

/** Entries belong to race participants, even when two drivers use the same model.
 * Replace the list only for a visible change so renderers can skip unchanged cars. */
export class BodyDamage {
  private active = true;
  get enabled() { return this.active; }
  setEnabled(enabled: boolean) {
    this.active = enabled;
    if (!enabled) this.clear();
  }

  private readonly cars = new Map<string, readonly Dent[]>();

  private readonly runningGear = new Map<string,WheelDamage>();

  private readonly engines = new Map<string,EngineDamage>();
  private readonly blasts: Blast[] = [];

  get hasEngineDamage() { return this.engines.size > 0; }
  engine(id: string) { return this.engines.get(id); }
  wheels(id: string) { return this.runningGear.get(id); }
  get(id: string) { return this.cars.get(id); }
  clear() { this.cars.clear(); this.runningGear.clear(); this.engines.clear(); this.blasts.length = 0; }
  relocate(id: string) {
    for (const blast of this.blasts) blast.relocate(id);
  }

  /** Advance even off camera. The blast stays in the fracture history so a
   * late model loses the same parts without a second spray of debris. */
  advance(time: number, world?: BlastWorld) {
    for (const [id,engine] of this.engines) {
      const fire = engine.critical;
      if (!fire || time < fire.at || !engine.burning) continue;
      const burning = time < fire.at + BURNOUT_SECONDS;
      if (engine.blast) {
        if (!burning) this.engines.set(id,{...engine,burning});
        continue;
      }
      const {x,y,z} = fire.origin;
      const blast: BodyStrike = {x,y,z,nx:0,nz:Math.sign(z),time:fire.at,blast:true};
      const dents = this.cars.get(id) ?? [];
      if (world) {
        blast.burst = Blast.create(world,id,blast,dents);
        if (blast.burst) this.blasts.push(blast.burst);
      }
      this.engines.set(id,{...engine,output:0,burning,blast});
      this.cars.set(id,[...dents,{
        ...blast,strength:.85,fracture:blast,tear:blast,
      }]);
    }
    // Finish scheduling simultaneous detonations before applying secondary
    // damage. A newly ignited car always runs its own spread clock.
    let impact = 0;
    if (world) for (let i=this.blasts.length-1;i>=0;i--) {
      const blast = this.blasts[i];
      impact = Math.max(impact,blast.update(world,this,time));
      if (blast.expired) this.blasts.splice(i,1);
    }
    return impact;
  }

  carryPlayer(previous: BodyDamage) {
    if (!this.enabled) return;
    const engine = previous.engine('player');
    if (engine) this.engines.set('player',engine);
    const wheels = previous.wheels('player');
    if (wheels) this.runningGear.set('player',wheels);
    const dents = previous.get('player');
    if (dents) this.cars.set('player', dents);
  }

  wall(id: string, vehicle: VehicleDefinition, time: number, speed: number, nx: number, nz: number, slide = 0) {
    if ((speed <= threshold && slide < 4) || vehicle.mode !== 'car') return;
    const { halfWidth, nose, tail } = railBounds(vehicle);
    // A nearly flush face shares the load. Steeper approaches hit a corner.
    const x = halfWidth * clamp(nx / .12, -1, 1);
    const z = (nz < 0 ? nose : tail) * clamp(nz / .12, -1, 1);
    const y = vehicle.suspension ? vehicle.suspension.radius + .36 : vehicleBody(vehicle).height * .43;
    this.hit(id, vehicle, time, speed, x, y, z, nx, nz, slide);
  }

  contact(body: VehicleContact['a'], time: number, ahead: number, speed: number,
    x: number, y: number, z: number, nx: number, nz: number, slide = 0) {
    const { vehicle, vehicleScale = 1 } = body.source;
    if ((speed <= threshold && slide < 4) || vehicle.mode !== 'car') return;
    const dx = x - body.position.x - body.vx * ahead, dz = z - body.position.z - body.vz * ahead;
    const { halfWidth, nose, tail } = railBounds(vehicle);
    // Map the solver's padded, symmetric rectangle back onto the actual shell.
    const side = clamp((dx * body.rx + dz * body.rz) / body.halfWidth, -1, 1);
    const rear = clamp(-(dx * body.fx + dz * body.fz) / body.halfLength, -1, 1);
    this.hit(body.id, vehicle, time, speed, side * halfWidth, (y - body.position.y - body.vy * ahead) / vehicleScale,
      rear * (rear < 0 ? nose : tail), nx * body.rx + nz * body.rz, -(nx * body.fx + nz * body.fz), slide);
  }

  hit(id: string, vehicle: VehicleDefinition, time: number, speed: number,
    x: number, y: number, z: number, nx: number, nz: number, slide = 0, cause?: BodyStrike['cause']) {
    if (!this.enabled || vehicle.mode !== 'car' || (speed <= threshold && slide < 4)) return;
    const resistance = Math.sqrt(effectiveDurability(vehicle));
    // Evaluate the actual contact even if a neighbouring dent is saturated.
    const severity = speed / resistance;
    if (severity >= Math.min(BURST_THRESHOLD, ENGINE_DAMAGE_THRESHOLD)) {
      const hit = {x,y,z,nx,nz,time,cause};
      const engine = strikeEngine(vehicle,hit,severity,this.engine(id));
      if (engine) this.engines.set(id,engine);
      const damage = strikeWheel(vehicle,hit,severity,this.wheels(id));
      if (damage) this.runningGear.set(id,damage);
    }
    const strength = speed <= threshold ? 0 : Math.min(1, .12 + (speed - threshold) / (22 * resistance));
    const scuff = slide < 4 ? 0 : Math.min(1, Math.ceil(slide / 12) / 4);
    const dents = this.cars.get(id) ?? [];
    // A fragment following a pressure wave is a separate hit, even when the
    // solver would normally merge the two as repeated visits to one contact.
    const index = dents.findIndex(d => !d.blast && d.cause === cause &&
      (d.x-x)**2 + (d.z-z)**2 + (d.y-y)**2 < .48**2 && d.nx*nx + d.nz*nz > .45);
    const old = dents[index];
    const blow = speed >= 23 * resistance ? { x, y, z, nx, nz, time, cause } : undefined;
    const fracture = old?.fracture ?? blow;
    const tear = old?.tear ?? (speed >= 38 * resistance ? blow : undefined);
    if (old) {
      // A solver can visit one contact repeatedly. Only a new blow deepens it.
      const sameImpact = time - old.time < .4;
      const level = sameImpact ? Math.max(strength, old.strength)
        : Math.min(1, Math.max(strength, old.strength) + .6 * Math.min(strength, old.strength));
      if (fracture === old.fracture && tear === old.tear && scuff <= (old.scuff ?? 0) &&
          (level <= old.strength || (sameImpact && level < 1 && level - old.strength < .05))) return;
      const next = dents.slice();
      // A later hard hit takes precedence over a nearby paint-only swipe.
      const point = !old.strength && strength ? { x, y, z, nx, nz, cause } : old;
      next[index] = { ...point, time: strength ? time : old.time, strength: level, fracture, tear, scuff: Math.max(old.scuff ?? 0, scuff) };
      this.cars.set(id, next);
    } else if (dents.length < 24 && (strength || dents.filter(d => !d.strength).length < 8)) {
      this.cars.set(id, [...dents, { x, y, z, nx, nz, time, strength, scuff, fracture, tear, cause }]);
    }
  }
}
