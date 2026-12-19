import type { Controls, Race } from './race';
import { clamp, type TrackPoint } from './track';

export const WAVES = 3;
export const SQUAD = 3;
export const TOTAL_DRONES = WAVES * SQUAD;
export const MISSILE_DELAY = 4;
export const LOCK_TIME = 0.35;
const WARNING = 1.8;
const lanes = [0, -1, 1];
const turn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export interface Drone extends TrackPoint {
  hp: number; bank: number; flash: number; burst: number;
}
export interface Bolt {
  target: number; age: number; duration: number; missile: boolean;
  start: TrackPoint; end: TrackPoint;
}

/** Arcade formations in the pilot's moving frame. No course gates or race traffic. */
export class AirCombat {
  readonly drones: Drone[] = Array.from({ length: SQUAD }, () =>
    ({ x: 0, y: 0, z: 0, hp: 0, bank: 0, flash: 0, burst: 0 }));
  readonly bolts: Bolt[] = [];
  wave = 1;
  kills = 0;
  score = 0;
  target = -1;
  aligned = false;
  lock = 0;
  gunDelay = 0;
  missileDelay = 0;
  shots = 0;
  launches = 0;
  damage = 0;
  heading = 0;
  intermission = 0;
  warning: { drone: number; heading: number; altitude: number; left: number } | null = null;
  notice = '';
  noticeUntil = 0;
  private altitude = 0;
  private waveTime = 0;
  private nextAttack = 0;
  get progress() { return this.kills / TOTAL_DRONES; }
  get locked() { return this.target >= 0 && this.lock >= LOCK_TIME; }
  get incoming() { return this.warning ? 1 - this.warning.left / WARNING : 0; }

  constructor(race: Race) { this.spawn(race); }

  private spawn(race: Race) {
    this.heading = race.heading;
    this.altitude = race.position.y;
    this.waveTime = 0;
    this.nextAttack = 4 - this.wave * 0.5;
    for (const d of this.drones) { d.hp = 100; d.flash = d.burst = 0; }
    this.formation(race, 0);
  }

  private formation(race: Race, dt: number) {
    const t = this.waveTime;
    this.heading += clamp(turn(race.heading - this.heading), -dt * 0.22, dt * 0.22);
    this.altitude += clamp(race.position.y - this.altitude, -dt * 8, dt * 8);
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    let best = 0.31, target = -1;
    this.drones.forEach((d, i) => {
      if (d.hp <= 0) return;
      const phase = t * (0.43 + 0.11 * this.wave) + i * 2.2;
      const lane = lanes[i];
      const side = lane * 37 + Math.sin(phase) * (12 + this.wave * 5);
      const forward = 100 + 29 * i + 18 * Math.sin(phase * 0.75);
      d.x = race.position.x + cos * side - sin * forward;
      d.z = race.position.z - sin * side - cos * forward;
      d.y = clamp(this.altitude + lane * 9 + Math.sin(phase * 1.4) * (6 + this.wave * 2),
        race.track.surfaceHeight(d.x, d.z) + 14, race.track.definition.flight!.ceiling - 3);
      d.bank = -Math.cos(phase) * 0.42;
      const bearing = turn(this.heading - race.heading - Math.atan2(side, forward));
      const rise = Math.atan2(d.y - race.position.y, forward) - race.pitch * 0.36;
      const error = Math.hypot(bearing, rise);
      if (error < best) { best = error; target = i; }
    });
    this.aligned = target >= 0 && best < 0.092;
    this.lock = target === this.target && target >= 0 ? Math.min(LOCK_TIME, this.lock + dt) : 0;
    this.target = target;
  }

  private message(race: Race, text: string) {
    this.notice = text; this.noticeUntil = race.elapsed + 1.25;
  }

  private fire(race: Race, missile: boolean) {
    const target = missile || this.aligned ? this.target : -1;
    const start = { x: 0, y: 0.55, z: 0 };
    const wing = (this.shots + this.launches) % 2 ? -1.45 : 1.45;
    start.x += Math.cos(race.heading) * wing; start.z -= Math.sin(race.heading) * wing;
    const end = { x: race.position.x - Math.sin(race.heading) * 200, y: race.position.y + race.pitch * 72, z: race.position.z - Math.cos(race.heading) * 200 };
    if (target >= 0) {
      const d = this.drones[target];
      end.x = d.x; end.y = d.y; end.z = d.z;
    }
    this.bolts.push({ target, age: 0, duration: missile ? 0.72 : 0.14, missile, start, end });
    if (missile) { this.missileDelay = MISSILE_DELAY; this.launches++; }
    else { this.gunDelay = 0.1; this.shots++; }
  }

  private hits(race: Race, dt: number) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const shot = this.bolts[i];
      shot.age += dt;
      const d = this.drones[shot.target];
      if (d) { shot.end.x = d.x; shot.end.y = d.y; shot.end.z = d.z; }
      if (shot.age < shot.duration) continue;
      this.bolts.splice(i, 1);
      if (!d || !d.hp) continue;
      d.hp = Math.max(0, d.hp - (shot.missile ? 100 : 20));
      d.flash = 0.09;
      if (d.hp) continue;
      d.burst = 0.6;
      this.kills++;
      this.score += 1000;
      if (this.warning?.drone === shot.target) this.warning = null;
      this.message(race, '击落无人机  +1,000');
    }
  }

  private counterattack(race: Race, dt: number) {
    this.nextAttack -= dt;
    if (!this.warning && this.nextAttack <= 0) {
      const drone = this.drones.findIndex(d => d.hp > 0);
      this.warning = { drone, heading: race.heading, altitude: race.position.y, left: WARNING };
      this.nextAttack = (race.difficulty === 'hard' ? 4.5 : race.difficulty === 'easy' ? 7.5 : 6) - (this.wave - 1) * 0.45;
    }
    const w = this.warning;
    if (!w) return;
    w.left -= dt;
    if (Math.abs(race.position.y - w.altitude) > 9 || Math.abs(turn(race.heading - w.heading)) > 0.4 || race.flight.rolling) {
      this.warning = null; this.score += 100; this.message(race, '闪避  +100');
    } else if (w.left <= 0) {
      this.warning = null; this.damage++;
      race.integrity = Math.max(0, race.integrity - 20);
      this.message(race, '受到攻击  ·  机体 −20');
    }
  }

  update(race: Race, dt: number, controls: Controls) {
    this.gunDelay = Math.max(0, this.gunDelay - dt);
    this.missileDelay = Math.max(0, this.missileDelay - dt);
    for (const d of this.drones) {
      d.flash = Math.max(0, d.flash - dt);
      d.burst = Math.max(0, d.burst - dt);
    }
    this.hits(race, dt);
    if (this.intermission > 0) {
      this.intermission = Math.max(0, this.intermission - dt);
      if (!this.intermission) { this.wave++; this.spawn(race); }
      return;
    }
    this.waveTime += dt;
    this.formation(race, dt);
    if (!this.drones.some(d => d.hp > 0)) {
      this.intermission = 1.6; this.bolts.length = 0;
      this.message(race, '编队清除 · 下一波接近');
      return;
    }
    this.counterattack(race, dt);
    if (!race.integrity) return;
    if (controls.missile && this.locked && !this.missileDelay) this.fire(race, true);
    if (controls.fire && !this.gunDelay) this.fire(race, false);
  }
}
