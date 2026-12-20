import { type EventId, type PursuitRole } from '../content/events';
import type { Race, Controls } from './race';
import { AirCombat, TOTAL_DRONES } from './air-combat';
import { clamp, type TrackPoint } from './track';
import { airObstacles, hitsAirObstacle } from './air-obstacles';
import { FLIGHT_MISSED_GATE_PENALTY } from './flight';

export interface CompetitionStep { distance: number; integrity: number; airborne: boolean; position: TrackPoint; gates: number }
export const STUNT_GOALS = ['飞跃至少 35 米并安全落地', '腾空至少 1 秒并安全落地', '飞跃 25 米后在中心线 ±4 米落地'] as const;
export class Competition {
  outcome: 'playing' | 'won' | 'lost' | 'complete' = 'playing';
  reason = '';
  remaining = Infinity;
  nextElimination = 30;
  eliminated: string[] = [];
  laps = 0;
  score = 0;
  combo = 0;
  multiplier = 1;
  comboSeconds = 0;
  private quiet = 0;
  stage = 0;
  private jump?: { start: TrackPoint; seconds: number; integrity: number; ramp: number };
  private usedRamps = new Set<number>();
  combat?: AirCombat;
  hits = 0;
  private obstacleCooldown = new Map<number, number>();
  lock = 0;
  notice = '';
  noticeUntil = 0;
  constructor(readonly id: EventId = 'race', readonly role: PursuitRole = 'escape') {}
  get solo() { return ['free', 'survival', 'drift', 'stunt', 'air-obstacles', 'air-combat'].includes(this.id); }
  get looping() { return this.id === 'elimination' || this.id === 'drift'; }
  get scored() { return this.id === 'drift' || this.id === 'stunt' || this.id === 'air-obstacles' || this.id === 'air-combat'; }
  reset(race: Race) {
    this.outcome = 'playing'; this.reason = ''; this.nextElimination = 30; this.eliminated = []; this.laps = 0;
    this.score = this.combo = this.comboSeconds = this.quiet = this.stage = this.hits = this.lock = 0; this.multiplier = 1;
    this.jump = undefined; this.usedRamps.clear(); this.obstacleCooldown.clear(); this.notice = ''; this.noticeUntil = 0;
    const factor = race.difficulty === 'easy' ? 1.2 : race.difficulty === 'hard' ? 0.88 : 1;
    this.combat = this.id === 'air-combat' ? new AirCombat(race) : undefined;
    this.remaining = this.combat ? 90 * factor : this.id === 'survival' ? (race.targetTime / race.checkpointCount * 1.8 + 10) * factor
      : this.id === 'drift' ? 90 : this.id === 'stunt' ? race.targetTime * 2 + 60
      : this.id === 'pursuit' || this.id === 'air-obstacles' ? (race.targetTime * 1.65 + 30) * factor : Infinity;
    race.opponents.cars.forEach((car, i) => {
      car.active = !this.solo && !(this.id === 'pursuit' && this.role === 'chase' && i > 0);
      if (this.id !== 'pursuit') return;
      car.distance = this.role === 'escape' ? -45 - i * 18 : 80;
      car.lane = this.role === 'escape' ? (i % 3 - 1) * 4 : 0; car.targetLane = car.lane;
      car.heading = race.track.positionInto(car.position, car.distance, car.lane);
      car.vertical.reset(car.position.y);
    });
    if (this.id === 'stunt' || this.id === 'pursuit') race.nitro = 100;
  }
  limitStep(dt: number, elapsed: number) {
    return Math.max(0, Math.min(dt, this.remaining, this.id === 'elimination' ? this.nextElimination - elapsed : Infinity));
  }
  private message(race: Race, message: string) { this.notice = message; this.noticeUntil = race.elapsed + 3; }
  private finish(race: Race, outcome: 'won' | 'lost' | 'complete', reason: string) {
    this.outcome = outcome; this.reason = reason;
    race.phase = 'finished';
    if (!race.celebrating) race.finishCoastRemaining = 0;
    race.boosting = race.drifting = race.handbrake = race.tucking = race.pushing = false;
  }
  private bank() { this.score += Math.floor(this.combo); this.combo = this.comboSeconds = this.quiet = 0; this.multiplier = 1; }
  recover(race: Race) {
    if (this.id === 'race' || this.id === 'mixed') return;
    this.combo = this.comboSeconds = 0; this.multiplier = 1; this.jump = undefined;
    if (Number.isFinite(this.remaining)) this.remaining = Math.max(0, this.remaining - 5);
    // Lock is deliberately retained: rescue cannot clear a pursuit in progress.
    this.message(race, '救援：连击中断，限时挑战扣除 5 秒');
  }
  update(race: Race, dt: number, before: CompetitionStep, controls?: Controls) {
    if (this.id === 'race' || this.outcome !== 'playing') return;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.combat) {
      if (dt > 0 && controls) this.combat.update(race, dt, controls);
      const { kills, score, damage } = this.combat;
      this.score = score; this.hits = damage;
      if (race.integrity <= 0) this.finish(race, 'lost', '机体状态耗尽');
      else if (kills === TOTAL_DRONES) {
        this.score += Math.floor(this.remaining) * 10 + Math.round(race.integrity) * 5;
        this.finish(race, 'won', '三波编队全部清除，剩余时间和机体状态已折算为奖励分。');
      } else if (this.remaining <= 1e-7) this.finish(race, 'lost', '空战倒计时耗尽');
      return;
    }
    let missed = 0;
    for (let i = before.gates; i < race.splits.length; i++) if (race.splits[i].missed) missed++;
    const crossed = race.splits.length - before.gates - missed;
    if (missed) {
      this.remaining = Math.max(0, this.remaining - missed * FLIGHT_MISSED_GATE_PENALTY);
      this.message(race, `漏过 ${missed} 座空门 · 罚时 +${missed * FLIGHT_MISSED_GATE_PENALTY} 秒 · 继续飞行`);
    }
    const damaged = race.integrity < before.integrity - 1e-8;
    if (this.id === 'survival' && crossed > 0) {
      let bonus = 0;
      const factor = race.difficulty === 'easy' ? 1.2 : race.difficulty === 'hard' ? 0.88 : 1;
      for (let i = before.gates; i < race.splits.length; i++) if (!race.splits[i].missed) bonus += race.targetTime / race.checkpointCount * Math.max(0.7, 1.35 - i * 0.06) * factor;
      this.remaining += bonus; this.message(race, `检查点续时 +${bonus.toFixed(1)} 秒`);
    }
    if (this.id === 'drift') {
      if (damaged) { this.combo = this.comboSeconds = this.quiet = 0; this.multiplier = 1; this.message(race, '发生碰撞或驶离赛道：本次连击丢失'); }
      else if (race.drifting && !race.airborne && race.speed > 8 && Math.abs(race.driftAngle) > 0.12
        && race.distance > before.distance + dt && !race.missedCheckpoint && !race.wrongWay) {
        this.quiet = 0; this.comboSeconds += dt; this.multiplier = Math.min(5, 1 + Math.floor(this.comboSeconds / 2));
        this.combo += dt * race.speed * Math.min(1, Math.abs(race.driftAngle)) * 20 * this.multiplier;
      } else { this.quiet += dt; if (this.quiet >= 1.2) this.bank(); }
    }
    if (this.id === 'stunt') this.updateStunt(race, dt, before, damaged);
    if (this.id === 'air-obstacles') {
      if (crossed > 0 && !missed) this.message(race, `空门通过 · ${Math.round(this.score)} 分`);
      airObstacles(race.track).forEach((obstacle, i) => {
        if ((this.obstacleCooldown.get(i) ?? -Infinity) > race.elapsed || !hitsAirObstacle(before.position, race.position, obstacle)) return;
        this.obstacleCooldown.set(i, race.elapsed + 2); this.hits++; this.score = Math.max(0, this.score - 200);
        race.integrity = Math.max(0, race.integrity - 20); race.speed *= 0.55;
        this.remaining = Math.max(0, this.remaining - 3); race.penalty += 3;
        this.message(race, '撞到红色障碍：−200 分 / −3 秒 / 状态 −20');
      });
      if (race.integrity <= 0) this.finish(race, 'lost', '机体状态耗尽');
    }
    if (this.id === 'pursuit') this.updatePursuit(race, dt);
    if (this.outcome !== 'playing') return;
    if (this.looping) this.wrapLaps(race);
    if (this.id === 'elimination' && race.elapsed + 1e-7 >= this.nextElimination) {
      const order = race.standings.filter(row => row.player || race.opponents.cars.find(car => car.id === row.id)?.active);
      const last = order.at(-1)!; this.eliminated.push(last.id); this.nextElimination += 30;
      if (last.player) this.finish(race, 'lost', `你在第 ${this.eliminated.length} 轮被淘汰`);
      else {
        const car = race.opponents.cars.find(car => car.id === last.id)!;
        car.active = false; car.speed = 0; car.boosting = false;
        this.message(race, `${car.name} 被淘汰 · 剩余 ${6 - this.eliminated.length} 辆`);
        if (this.eliminated.length === 5) this.finish(race, 'won', '最后一辆在场赛车，淘汰赛冠军！');
      }
    }
    if (this.outcome !== 'playing') return;
    if (this.remaining <= 1e-7) {
      if (this.id === 'drift') { this.bank(); this.finish(race, 'complete', '90 秒漂移挑战结束'); }
      else this.finish(race, 'lost', '倒计时耗尽');
    } else if (race.phase === 'finished') {
      if (this.id === 'mixed') this.finish(race, race.rank === 1 ? 'won' : 'complete', `混合竞速第 ${race.rank} 名`);
      else if (this.id === 'stunt') this.finish(race, 'lost', `到达终点，只完成 ${this.stage} / 3 关`);
      else this.finish(race, 'won', this.id === 'pursuit' ? '成功抵达终点，摆脱追击'
        : race.isFlying ? `完成飞行航线 · 漏门 ${race.missedFlightGates} 次，罚时 ${race.missedFlightGates * FLIGHT_MISSED_GATE_PENALTY} 秒` : '全部检查点完成！');
    }
  }
  private updateStunt(race: Race, dt: number, before: CompetitionStep, damaged: boolean) {
    if (!before.airborne && race.airborne) {
      const ramps = race.track.definition.jumps ?? [];
      const ramp = ramps.findIndex(crest => Math.abs(crest.distance - race.distance) < 110);
      if (ramp >= 0 && !this.usedRamps.has(ramp)) this.jump = { start: { ...before.position }, seconds: 0, integrity: before.integrity, ramp };
    }
    if (!this.jump) return;
    this.jump.seconds += dt;
    if (damaged) this.jump.integrity = Infinity;
    if (!before.airborne || race.airborne) return;
    const jump = this.jump; this.jump = undefined;
    const length = Math.hypot(race.position.x - jump.start.x, race.position.z - jump.start.z);
    const clean = race.integrity >= jump.integrity && Math.abs(race.lane) < race.track.roadWidth / 2 && !race.wrongWay;
    const goal = this.stage === 0 ? length >= 35 : this.stage === 1 ? jump.seconds >= 1 : length >= 25 && Math.abs(race.lane) <= 4;
    if (!clean || !goal) { this.message(race, `落地 ${Math.round(length)}m / ${jump.seconds.toFixed(1)}s · 继续挑战本关`); return; }
    this.usedRamps.add(jump.ramp); this.stage++;
    const points = Math.round(length * 10 + jump.seconds * 200 + (Math.abs(race.lane) <= 4 ? 300 : 0)); this.score += points;
    this.message(race, `第 ${this.stage} 关完成 +${points} 分${this.stage < 3 ? ' · 下一跳台解锁新目标' : ''}`);
    if (this.stage === 3) this.finish(race, 'won', '远跳、滞空与精准落地，三关全部完成！');
  }
  private updatePursuit(race: Race, dt: number) {
    const targets = race.opponents.cars.filter(car => car.active);
    const close = targets.some(car => Math.hypot(car.position.x - race.position.x, car.position.y - race.position.y, car.position.z - race.position.z) <= 14);
    this.lock = clamp(this.lock + (close ? dt : -dt * 0.8), 0, this.role === 'escape' ? 4 : 3);
    if (this.lock >= (this.role === 'escape' ? 4 : 3)) this.finish(race, this.role === 'escape' ? 'lost' : 'won', this.role === 'escape' ? '被追击车持续锁定，逃脱失败' : '持续贴近目标 3 秒，追击成功！');
    else if (this.role === 'chase' && (targets[0]?.finishTime != null || race.phase === 'finished')) this.finish(race, 'lost', '未能在终点前锁定目标，追击失败');
  }
  private wrapLaps(race: Race) {
    if (race.phase === 'finished' && race.splits.length === race.checkpointCount) {
      this.laps++; race.phase = 'racing'; race.finishCoastRemaining = 0; race.splits = [];
      // Closed courses share their start and finish. Keep heading, momentum and altitude continuous.
      race.distance = 0;
    }
    for (const car of race.opponents.cars) if (car.active && car.finishTime !== null) {
      car.laps++; car.finishTime = null; car.distance = 0; car.gatesPassed = 0;
      car.speed = car.lapSpeed; car.braking = false;
    }
  }
}
