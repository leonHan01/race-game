import type { Race } from '../simulation/race';
import { EVENTS, EVENT_IDS, eventStageAllowed } from '../content/events';
import { STAGES, DOWNHILL_STAGES } from '../content/stages';
import { FLIGHT_STAGES } from '../content/flight-stages';
import { VEHICLES } from '../content/vehicles';
import { STUNT_GOALS } from '../simulation/competition';
import { bestEventRecord } from '../event-records';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element && element.textContent !== value) element.textContent = value;
};
export const competitionCourses = (race: Race) => (race.isFlying ? FLIGHT_STAGES : race.isLongboard ? DOWNHILL_STAGES : STAGES)
  .filter(stage => eventStageAllowed(race.eventId, stage));
export function configureCompetitionUI(race: Race) {
  const active = race.eventId !== 'race'; const definition = EVENTS[race.eventId];
  document.body.dataset.event = race.eventId;
  set('#selected-event', `${definition.name} ↗`);
  const spectate = document.querySelector<HTMLButtonElement>('[data-action="spectate"]');
  if (spectate) { spectate.disabled = active; spectate.title = active ? '切换标准竞速可观看 AI 与历史回放' : ''; }
  if (!active) return;
  set('#mode-description', definition.brief);
  set('#start-label', race.eventId === 'pursuit' ? race.challenge.role === 'escape' ? '开始逃脱' : '开始追击' : `开始${definition.name}`);
  set('#start-button small', 'CHALLENGE YOUR LIMITS');
  set('#menu-nav .nav-active', definition.name);
  set('#hud-stage', `${definition.name} / ${race.track.definition.name}`);
  set('#countdown > p', definition.brief);
}
export function updateCompetitionHUD(race: Race) {
  const c = race.challenge; const active = c.id !== 'race';
  document.querySelector('#event-hud')?.classList.toggle('hidden', !active);
  if (!active) return;
  const time = `${Math.max(0, c.remaining).toFixed(1)}s`;
  let title = `${EVENTS[c.id].name} · 剩余 ${time}`; let detail = '';
  if (c.id === 'elimination') {
    title = `淘汰倒计时 ${Math.max(0, c.nextElimination - race.elapsed).toFixed(1)}s · ${6 - c.eliminated.length} 辆在场`;
    detail = `第 ${c.laps + 1} 圈 · 当前第 ${race.rank} 名 · 每 30 秒淘汰末位`;
  } else if (c.id === 'survival') detail = `通过 ${race.splits.filter(split => !split.missed).length} / ${race.checkpointCount} 个检查点${race.isFlying ? ` · 漏门 ${race.missedFlightGates} 次` : ''} · 正确通过续时`;
  else if (c.id === 'drift') detail = `${Math.floor(c.score)} 分已保存 · 连击 ${Math.floor(c.combo)} ×${c.multiplier} · 松开漂移 1.2 秒保存`;
  else if (c.id === 'stunt') detail = `${c.stage} / 3 关 · ${STUNT_GOALS[Math.min(c.stage, 2)]} · ${c.score} 分`;
  else if (c.id === 'air-obstacles') detail = `${c.score} 分 · 漏门 ${race.missedFlightGates} 次 · 障碍碰撞 ${c.hits} 次 · 中心 +300，外环 +100`;
  else if (c.id === 'pursuit') {
    const target = Math.max(0, race.opponents.cars[0].distance - race.distance);
    detail = `${c.role === 'escape' ? '逃脱：保持距离冲向终点' : `追击：目标前方 ${Math.round(target)}m`} · 锁定 ${c.lock.toFixed(1)} / ${c.role === 'escape' ? 4 : 3}s`;
  }
  set('#event-title', title); set('#event-detail', detail);
  set('#event-notice', race.elapsed < c.noticeUntil ? c.notice : '');
}
function rules(race: Race) {
  switch (race.eventId) {
    case 'elimination': return '每 30 秒淘汰最后一名，直至只剩冠军。只使用闭环地图，冲线后继续下一圈。排名比较完整圈数与检查点进度。' + (race.isFlying ? '漏门自动罚时 5 秒并推进航线，无需返回。' : '地面检查点必须按顺序通过。') + '被淘汰即结束本次挑战。';
    case 'survival': return (race.isFlying ? '飞行模式漏门罚时 5 秒并扣除剩余时间，不获得续时奖励，无需返回。' : '') + '单人挑战。通过一个检查点即可获得续时，后段奖励逐渐减少。倒计时为零时失败；限时内完成航线或赛道并冲线即可成功。地面、长板和飞行地图均可选择。R 救援同时扣除剩余时间 5 秒。';
    case 'drift': return '单人 90 秒积分挑战，可连续绕圈。速度超过 29 km/h、持续向前移动并产生足够漂移角度时得分；每连续漂移 2 秒倍率增加一级，最多 ×5。停止漂移 1.2 秒后保存本次连击。碰撞、驶离路面或救援会丢失未保存的连击；原地打转、倒车和漏检查点不计分。时间结束时保存安全连击。';
    case 'stunt': return `单人闯关，按顺序完成：${STUNT_GOALS.join('；')}。每次安全落地后解锁下一关，三个目标必须在不同跳台完成。地图至少有三个跳台。碰撞、逆向或路肩落地无效，救援取消当前跳跃。三关完成立即成功；超时或先到终点则失败。起步有满槽氮气，可在起跳前加速。`;
    case 'air-obstacles': return '单人战斗机挑战。正确穿过移动门环得分，漏门自动罚时 5 秒并扣除剩余时间，不得分、无需返回。小金环中心半径 12 米以内 +300 分，外环有效区域 +100 分。红色线框箱为实体禁入区，可从两侧或上下绕开。撞击 −200 分、−3 秒、状态 −20，并减速；耗尽时间或状态即失败。限时冲线后以得分排名，同分比较用时。SPACE 上升、Q 下降、SHIFT 加速。';
    case 'pursuit': return `当前角色：${race.challenge.role === 'escape' ? '逃脱者' : '追击者'}。逃脱时有五辆 AI 从后方追击，按顺序过门并冲线即可胜利；被任意追击车保持在 14 米内累计锁定 4 秒则失败。追击时只有一辆目标车，保持在其 14 米内累计锁定 3 秒获胜，目标冲线则失败。拉开距离后锁定进度每秒减少 0.8 秒。双方遵守道路与碰撞规则。R 救援不清空锁定，且扣除 5 秒。`;
    default: return EVENTS.race.brief;
  }
}

export function competitionDialog(type: string, race: Race, formatTime: (n: number | null) => string, newRecord = false): string | null {
  const disabled = race.phase === 'menu' ? '' : 'disabled';
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回</button>';
  if (type === 'events') return `<span class="eyebrow">CHOOSE YOUR CHALLENGE</span><h2>换一种方式，挑战赛道。</h2><p class="dialog-intro">${disabled ? '返回主菜单后可切换玩法。' : '选择玩法会自动匹配兼容地图与车辆，再通过地图选择更换路线。'}</p><div class="event-catalog">${EVENT_IDS.map(id => `<button class="event-card" data-action="event-${id}" aria-pressed="${race.eventId === id}" ${disabled}><strong>${EVENTS[id].name}</strong><span>${EVENTS[id].brief}</span></button>`).join('')}</div><p class="driver-tip">追逐角色：选择后直接进入追逐模式。</p><div class="event-roles"><button class="secondary-button" data-action="pursuit-escape" aria-pressed="${race.eventId === 'pursuit' && race.challenge.role === 'escape'}" ${disabled}>我来逃脱 · 五车追击</button><button class="secondary-button" data-action="pursuit-chase" aria-pressed="${race.eventId === 'pursuit' && race.challenge.role === 'chase'}" ${disabled}>我来追击 · 锁定目标</button></div>${back}`;
  if (race.eventId === 'race') return null;
  if (type === 'controls') return `<span class="eyebrow">${EVENTS[race.eventId].name}</span><h2>本场挑战规则</h2><p class="dialog-intro">${rules(race)}</p><div class="controls-list">${[
    ['W / S', race.isLongboard ? '蹬地 / 脚刹' : '加速 / 减速'], ['A / D', '左转 / 右转'],
    ['SPACE', race.isFlying ? '上升' : race.isLongboard ? '扶地刹滑' : '手刹漂移'], ['SHIFT', race.isLongboard ? '收身滑行' : '加速'],
    ['Q', race.isFlying ? '下降' : '切换站姿'], ['X', '站立刹滑'], ['R', '救援 · +5 秒罚时'], ['ESC / P', '暂停 / 继续'], ['C', '切换镜头'],
  ].filter(([key]) => key === 'X' ? race.isLongboard : key !== 'Q' || race.isFlying || race.isLongboard).map(([key, value]) => `<div><kbd>${key}</kbd><strong>${value}</strong></div>`).join('')}</div><p class="driver-tip">挑战成绩按玩法、地图、车辆、难度、油门和追逐角色分别保存。标准竞速保留原有计时与影子回放。</p>${back}`;
  if (type === 'stage') return `<span class="eyebrow">${EVENTS[race.eventId].name} / COURSES</span><h2>选择挑战地图</h2><p class="dialog-intro">${EVENTS[race.eventId].brief} 此处仅列出适用地图。</p><div class="catalog-grid">${competitionCourses(race).map(stage => {
    const preview = stagePreview(stage);
    return `<button class="catalog-card ${stage.id === race.stageId ? 'selected' : ''}" data-stage="${stage.id}" aria-pressed="${stage.id === race.stageId}" ${disabled} style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top">${stage.english}</span>${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM${stage.jumps ? ` · ${stage.jumps.length} 座跳台` : ''}</span><span class="catalog-choice">${stage.id === race.stageId ? '已选择 ✓' : '选择路线 →'}</span></button>`;
  }).join('')}</div>${back}`;
  if (type === 'garage' && ['drift', 'stunt', 'pursuit'].includes(race.eventId)) return `<span class="eyebrow">CHALLENGE GARAGE</span><h2>选择挑战用车</h2><p class="dialog-intro">${EVENTS[race.eventId].name}使用汽车。加速、转向与抓地差异仍然生效。</p><div class="catalog-grid">${VEHICLES.filter(vehicle => vehicle.mode === 'car').map(vehicle => `<button class="catalog-card vehicle-card ${vehicle.id === race.vehicleId ? 'selected' : ''}" data-vehicle="${vehicle.id}" aria-pressed="${vehicle.id === race.vehicleId}" ${disabled}>${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong><span>${vehicle.topSpeed} KM/H · ${vehicle.type}</span></button>`).join('')}</div>${back}`;
  if (type !== 'results') return null;
  const c = race.challenge; const best = bestEventRecord(race); const lost = c.outcome === 'lost';
  return `<span class="eyebrow">${EVENTS[c.id].name} / ${newRecord ? 'NEW PERSONAL BEST' : lost ? 'TRY AGAIN' : 'CHALLENGE COMPLETE'}</span><h2>${lost ? '挑战未完成' : c.id === 'elimination' ? '淘汰赛冠军！' : c.id === 'pursuit' ? c.role === 'escape' ? '成功逃脱！' : '追击成功！' : '挑战完成！'}</h2><p class="dialog-intro">${c.reason}</p><div class="result-time">${c.scored ? Math.floor(c.score).toLocaleString() + ' 分' : formatTime(race.totalTime)}</div><p class="result-note">${race.track.definition.name} · ${race.vehicle.name} · ${newRecord ? '新的个人最佳' : best ? `个人最佳 ${c.scored ? best.score + ' 分' : formatTime(best.time)}` : '完成挑战后记录个人最佳'}</p><div class="result-stats"><div><span>本次用时</span><strong>${formatTime(race.totalTime)}</strong></div><div><span>${c.id === 'stunt' ? '完成关卡' : c.id === 'elimination' ? '最终名次' : '通过检查点'}</span><strong>${c.id === 'stunt' ? c.stage + ' / 3' : c.id === 'elimination' ? 'P' + race.rank : race.splits.filter(split => !split.missed).length + ' / ' + race.checkpointCount}</strong></div><div><span>${race.isFlying ? '机体状态' : '车辆状态'}</span><strong>${Math.round(race.integrity)}%</strong></div></div>${c.id === 'elimination' ? `<div class="finish-order">${race.standings.map((row, i) => `<div class="${row.player ? 'is-player' : ''}"><b>${i + 1}</b><span>${row.name}</span><strong>${c.eliminated.includes(row.id) ? '已淘汰' : '仍在场'}</strong></div>`).join('')}</div>` : ''}<p class="driver-tip">${race.isFlying ? `漏门 ${race.missedFlightGates} 次 · 累计罚时 +${race.penalty} 秒。` : ''}${rules(race)}</p><div class="result-actions"><button class="primary-button" data-action="restart">再次挑战</button><button class="secondary-button" data-action="home">返回主菜单</button></div>`;
}
