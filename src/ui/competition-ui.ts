import { CITIES } from '../content/city-maps';
import { motorSpecs } from './motor-specs';
import { MIXED_SPEED, mixedClass } from '../content/mixed';
import { flyingRiderControls } from './flight-ui';
import { updateCombatHUD } from './air-combat-ui';
import { TOTAL_DRONES, WAVES } from '../simulation/air-combat';
import type { FlightCue } from '../render/flight-view';
import type { RaceMode } from '../content/modes';
import { FREE_MAPS } from '../content/free-maps';
import { freeName } from '../content/free-roam';
import { freeDialog, vehicleGarage } from './free-ui';
import type { Race } from '../simulation/race';
import { EVENTS, EVENT_IDS, eventStageAllowed } from '../content/events';
import { STAGES, DOWNHILL_STAGES, MTB_STAGES } from '../content/stages';
import { FLIGHT_STAGES } from '../content/flight-stages';
import { OFFROAD_VEHICLES, VEHICLES } from '../content/vehicles';
import { STUNT_GOALS } from '../simulation/competition';
import { bestEventRecord } from '../event-records';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element && element.textContent !== value) element.textContent = value;
};
export function competitionCourses(race: Race) {
  if (race.isFree) return FREE_MAPS;
  if (race.track.definition.freeRoam) return [race.track.definition];
  const courses = race.isMixed ? STAGES : race.isMTB ? MTB_STAGES : race.isFlying ? FLIGHT_STAGES
    : race.isLongboard ? DOWNHILL_STAGES : STAGES;
  return courses.filter(stage => eventStageAllowed(race.eventId, stage));
}
export function configureCompetitionUI(race: Race) {
  const active = race.eventId !== 'race'; const definition = EVENTS[race.eventId];
  document.body.dataset.event = race.eventId;
  const name = race.isMountain ? '山地越野' : freeName(race.isFlying);
  const discipline = race.isMixed ? mixedClass(race.vehicle) : race.isLongboard ? '长板速降' : race.isFlying ? '低空飞行' : race.vehicleMode === 'motorcycle' ? '摩托车' : '汽车';
  set('#selected-event', race.isFree ? name : `${discipline} · ${definition.name}`);
  set('.stage-stats > span:first-child > span', race.isFree ? '地图范围' : '赛段距离');
  set('.stage-stats > span:last-child > span', race.isFree ? '探索方式' : '地图难度');
  if (race.isMTB) {
    if (!active) {
      set('#selected-event', '山地自行车 · 六人速降');
      set('#mode-description', race.track.definition.description);
      set('.hero h2', '沿着橙色赛道带，冲向谷底。');
      set('#start-label', '开始下山');
      set('#start-button small', 'DOWNHILL MTB');
      set('#stage-action-label', '选择山地赛道');
      set('#vehicle-selection-label', '山地车与装备');
      set('#countdown > span', 'DOWNHILL MTB');
      set('#countdown > p', '与 5 名 AI 骑手同时出发 · 率先通过谷底终点');
    }
    set('#car-spec', `${race.vehicle.type} · ${race.vehicle.weight} KG`);
    set('#driving-hint', 'W 坐姿　F 站蹬　G 左旋　H 右旋　J 跳跃　K 前空翻　L 后空翻　S 刹车　A / D 压弯　空格 后刹　Shift 收身喷氮');
    set('.gear > small', 'MTB');
    set('.condition > span', '车况');
    set('#nitro-button .nitro-heading strong', '无限氮气 · SHIFT');
    document.querySelector('#nitro-button')?.setAttribute('aria-label', '按住按钮或 Shift 收身加速，氮气无限');
    document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D 山地自行车速降`);
    for (const [key, label] of [['ArrowUp', '踩踏'], ['ArrowDown', '刹车'], ['Space', '后刹']]) {
      const selector = `.touch-controls [data-control="${key}"]`;
      set(selector, label);
      document.querySelector(selector)?.setAttribute('aria-label', label);
    }
  }
  if (!active) return;
  if (race.isFree) {
    set('#vehicle-selection-label', '选择载具');
    if (race.isDownhillRider) set('#selected-event', race.isMTB ? '山地自行车 · 自由探索' : '长板 · 自由探索');
    set('#mode-description', race.track.definition.description);
    set('#start-label', race.isMTB ? '开始骑行' : race.isLongboard ? '开始滑行' : `开始${name}`);
    set('#start-button small', race.isFlying ? 'FREE FLIGHT' : 'FREE ROAM');
    const city = race.track.definition.city;
    set('.hero h2', city ? (city === 'hikari' ? '从海港出发，驶上盘山路。' : '沿河岸夜行，穿过跨河大桥。') : race.track.definition.freeCourse ? '沿路线出发，随时转向探索。' : race.isMarsh ? '沿着青旗，穿越芦湾泥潭。' : race.isPass ? '穿过松林，登上苍岩山口。' : race.stageId === 'open-sky' ? '穿越群岛，探索无边海域。' : '进入旷野，随心探索。');
    if (city) {
      const starts = CITIES[city].starts;
      set('.stage-stats > span:first-child > span', '出发街区');
      set('#stage-length', (starts[race.track.cityStart] ?? starts[0]).name);
    } else if (race.track.definition.freeCourse) {
      set('.stage-stats > span:first-child > span', '原路线长度');
      set('#stage-length', (race.track.length / 1000).toFixed(2) + ' KM');
    } else set('#stage-length', '无限');
    set('#stage-level', '自由探索');
    set('#hud-stage', name);
    if (race.isMountain && race.isMarsh) set('#driving-hint', 'W 油门 · S 刹车 / 倒车 · A/D 转向 · L 低速挡 · G 试车道 · Z/X 差速锁 · H 绞盘');
    else if (race.isMountain) set('#driving-hint', 'W 油门 · S 刹车 / 倒车 · A/D 转向 · L 低速挡 · ' + (race.isPass ? 'G 攀爬场 · ' : '') + 'C 切换视角 · R 返回起点');
    if (race.isFlying && !race.isFlyingRider) set('#driving-hint', 'W / S 加减速 · A / D 转向 · SPACE 上升 · Q 下降 · SHIFT 加速 · R 返航');
    document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D ${name}场景`);
    return;
  }
  if (race.isMixed) {
    set('.hero h2', '沿同一条公路，抢先冲线。');
    set('#vehicle-selection-label', '选择参赛载具');
    set('#car-spec', `${race.vehicle.type} · ${race.isDownhillRider ? '动力辅助 · ' : ''}${MIXED_SPEED} KM/H`);
    if (race.isMixedJet && !race.isFlyingRider) set('#driving-hint', 'W / S 加减速 · A / D 转向 · 空格 / Q 升降 · 双击空格翻滚 · Shift 加速');
    if (race.isLongboard) set('#driving-hint', 'W 持续加速 · S 脚刹 · A / D 压弯 · 空格 刹滑 · Q 换脚 · F 俯冲 · Shift 收身喷氮 · G 仅喷氮');
    set('#countdown > span', 'MIXED GRID');
    document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D 混合竞速场景`);
  }
  if (race.challenge.combat) {
    set('.hero h2', '迎战三波无人机，守住群岛上空。');
    set('#driving-hint', race.isFlyingRider ? '空格 刹滑 · Q 换脚 · E / Z 升降 · F 翻滚 · J 连射 · K 导弹' : 'A / D 转向 · SPACE 上升 · Q 下降 · 双击 SPACE 翻滚 · J 连射 · K 导弹');
    set('#stage-action-label', '查看空域');
    set('.stage-stats > span:first-child > span', '空域范围');
    if (race.track.definition.freeCourse) {
      set('.stage-stats > span:first-child > span', '原路线长度');
      set('#stage-length', (race.track.length / 1000).toFixed(2) + ' KM');
    } else set('#stage-length', '无限');
    set('#stage-level', '自由探索');
    set('#stage-level', '空战');
    document.querySelector('#world')?.setAttribute('aria-label', '云岭群岛 3D 空战模式');
  }
  set('#mode-description', definition.brief);
  set('#start-label', race.eventId === 'pursuit' ? race.challenge.role === 'escape' ? '开始逃脱' : '开始追击' : `开始${definition.name}`);
  set('#start-button small', race.isMixed ? 'MIXED RACE' : race.challenge.combat ? 'AIR COMBAT' : 'CHALLENGE YOUR LIMITS');
  set('#hud-stage', `${definition.name} / ${race.track.definition.name}`);
  set('#countdown > p', definition.brief);
}
export function updateCompetitionHUD(race: Race, cue?: FlightCue) {
  const c = race.challenge; const active = c.id !== 'race' && !race.isFree;
  document.querySelector('#event-hud')?.classList.toggle('hidden', !active);
  if (!active) return;
  if (c.combat) return updateCombatHUD(race, cue);
  const time = `${Math.max(0, c.remaining).toFixed(1)}s`;
  let title = `${EVENTS[c.id].name} · 剩余 ${time}`; let detail = '';
  if (c.id === 'mixed') {
    title = `混合竞速 · 第 ${race.rank} / 6 名`;
    detail = `${mixedClass(race.vehicle)} · 检查点 ${race.splits.length} / ${race.checkpointCount}`;
  } else if (c.id === 'elimination') {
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
    case 'mixed': return '五名电脑对手每场随机选车，六人的载具各不相同。沿赛道依次通过检查点，按冲线先后排名。常规极速统一为 216 km/h，长板和山地自行车有动力辅助。飞行器在公路上方 9–18 米飞行，从检查点正上方通过。';
    case 'elimination': return '每 30 秒淘汰最后一名，直至只剩冠军。只使用闭环地图，冲线后继续下一圈。排名比较完整圈数与检查点进度。' + (race.isFlying ? '漏门自动罚时 5 秒并推进航线，无需返回。' : '地面检查点必须按顺序通过。') + '被淘汰即结束本次挑战。';
    case 'survival': return (race.isFlying ? '飞行模式漏门罚时 5 秒并扣除剩余时间，不获得续时奖励，无需返回。' : '') + '单人挑战。通过一个检查点即可获得续时，后段奖励逐渐减少。倒计时为零时失败；限时内完成航线或赛道并冲线即可成功。地面、长板和飞行地图均可选择。R 救援同时扣除剩余时间 5 秒。';
    case 'drift': return '单人 90 秒积分挑战，可连续绕圈。速度超过 29 km/h、持续向前移动并产生足够漂移角度时得分；每连续漂移 2 秒倍率增加一级，最多 ×5。停止漂移 1.2 秒后保存本次连击。碰撞、驶离路面或救援会丢失未保存的连击；原地打转、倒车和漏检查点不计分。时间结束时保存安全连击。';
    case 'stunt': return `单人闯关，按顺序完成：${STUNT_GOALS.join('；')}。每次安全落地后解锁下一关，三个目标必须在不同跳台完成。地图至少有三个跳台。碰撞、逆向或路肩落地无效，救援取消当前跳跃。三关完成立即成功；超时或先到终点则失败。起步有满槽氮气，可在起跳前加速。`;
    case 'air-combat': return '在云岭群岛迎战三波无人机，每波三架。准星变青时按住 J 连射。目标框变金后按 K 发射追踪导弹，冷却 4 秒。红色光球来袭时，改变高度、转向或翻滚即可闪避。击落 +1000 分，闪避 +100 分，被击中机体状态 −20%。限时内清除三波即胜利，剩余整秒 ×10、机体状态百分数 ×5 计入总分。机体状态或时间耗尽则失败。';
    case 'air-obstacles': return '单人飞行挑战。正确穿过移动门环得分，漏门自动罚时 5 秒并扣除剩余时间，不得分、无需返回。小金环中心半径 12 米以内 +300 分，外环有效区域 +100 分。红色线框箱为实体禁入区，可从两侧或上下绕开。撞击 −200 分、−3 秒、状态 −20，并减速；耗尽时间或状态即失败。限时冲线后以得分排名，同分比较用时。';
    case 'pursuit': return `当前角色：${race.challenge.role === 'escape' ? '逃脱者' : '追击者'}。逃脱时有五辆 AI 从后方追击，按顺序过门并冲线即可胜利；被任意追击车保持在 14 米内累计锁定 4 秒则失败。追击时只有一辆目标车，保持在其 14 米内累计锁定 3 秒获胜，目标冲线则失败。拉开距离后锁定进度每秒减少 0.8 秒。双方遵守道路与碰撞规则。R 救援不清空锁定，且扣除 5 秒。`;
    default: return EVENTS.race.brief;
  }
}

function eventMenu(race: Race) {
  const disabled = race.phase === 'menu' ? '' : 'disabled';
  const option = (action: string, label: string, brief: string, selected: boolean, mode?: RaceMode) =>
    `<button class="event-card" data-action="${action}" ${mode ? `data-mode="${mode}"` : ''} aria-pressed="${selected}" ${disabled}>
      <strong>${label}</strong><span>${brief}</span></button>`;
  const preset = (mode: RaceMode, event: 'race' | 'free', label: string, brief: string) =>
    option(`event-${event}`, label, brief, race.mode === mode && race.eventId === event, mode);
  const standard = race.eventId === 'race';
  return `<span class="eyebrow">CHOOSE YOUR MODE</span><h2>选择玩法</h2>
    <div class="event-heading"><h3>标准竞速</h3>
      ${standard ? `<button class="watch-race" data-action="spectate-ai" ${disabled}>观看 AI 比赛 ▶</button>
        <button class="watch-race" data-action="spectate" ${disabled}>空中观赛 · 含回放 ↗</button>` : ''}
    </div>
    <div class="event-catalog racing">
      ${preset('classic', 'race', '经典竞速', '汽车与摩托车同场竞速')}
      ${preset('downhill', 'race', '长板速降', '六人下坡，压弯抢线')}
      ${preset('flight', 'race', '飞行模式', '低空穿越门环')}
      ${option('event-mixed', EVENTS.mixed.name, '六类载具任选，与五名对手同场竞速', race.eventId === 'mixed')}
      ${preset('mtb', 'race', '山地自行车', `${MTB_STAGES.length} 条赛道 · 六人速降 · 林道、飞坡与雪地`)}
    </div>
    <h3>自由探索 · 所有载具均可任选地图</h3>
    <div class="event-catalog">
      ${preset('classic', 'free', freeName(false), '汽车与摩托车')}
      ${preset('mtb', 'free', '自由骑行', '山地自行车')}
      ${preset('downhill', 'free', '自由滑行', '长板')}
      ${preset('mountain', 'free', '山地越野', `${OFFROAD_VEHICLES.length} 款越野车`)}
      ${preset('flight', 'free', freeName(true), '飞行器 · 空中漫游')}
    </div>
    <h3>赛事挑战</h3>
    <div class="event-catalog challenges">
      ${EVENT_IDS.filter(id => id !== 'race' && id !== 'mixed' && id !== 'free' && id !== 'pursuit').map(id =>
        option(`event-${id}`, EVENTS[id].name, EVENTS[id].brief, race.eventId === id)).join('')}
      <div class="event-card"><strong>追逐逃脱</strong><div class="event-roles">
        ${(['escape', 'chase'] as const).map(role => `<button data-action="pursuit-${role}" aria-pressed="${race.eventId === 'pursuit' && race.challenge.role === role}" ${disabled}>${role === 'escape' ? '我来逃脱' : '我来追击'}</button>`).join('')}
      </div></div>
    </div>
    <p class="dialog-intro">${disabled ? '返回主菜单后可切换玩法。' : '选择挑战时会优先使用当前模式，自动匹配适用的地图与载具。'}</p>`;
}

export function competitionDialog(type: string, race: Race, formatTime: (n: number | null) => string, newRecord = false): string | null {
  if (type === 'results' && race.crashed) return null;
  const disabled = race.phase === 'menu' ? '' : 'disabled';
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回</button>';
  if (type === 'events') return eventMenu(race);
  if (type === 'pause' && race.spectating) {
    return `<span class="eyebrow">${race.track.definition.name} · ${formatTime(race.elapsed)}</span><h2>观赛已暂停</h2>
      <p class="dialog-intro">按 C 切换跟拍选手，按 F 切换自由镜头。滚轮调整距离，按回车恢复视角。</p>
      <div class="pause-actions"><button class="primary-button" data-action="resume">继续观赛</button>
      <button class="secondary-button" data-action="restart">重新观赛</button>
      <button class="text-button" data-action="home">退出观赛</button></div>`;
  }
  if (race.isFree) return freeDialog(type, race);
  if (race.eventId === 'race') return null;
  if (type === 'pause' && race.challenge.combat) {
    const { wave, kills } = race.challenge.combat;
    return `<span class="eyebrow">AIR COMBAT / 云岭群岛</span><h2>空战已暂停</h2>
      <p class="dialog-intro">第 ${wave} / ${WAVES} 波 · 击落 ${kills} / ${TOTAL_DRONES} · 剩余 ${race.challenge.remaining.toFixed(1)} 秒</p>
      <div class="pause-actions"><button class="primary-button" data-action="resume">继续空战</button>
      <button class="secondary-button" data-action="restart">重新挑战</button>
      <button class="secondary-button" data-action="controls">操作指南</button>
      <button class="text-button" data-action="home">返回主菜单</button></div>`;
  }
  if (type === 'controls') return `<span class="eyebrow">${EVENTS[race.eventId].name}</span><h2>本场挑战规则</h2><p class="dialog-intro">${rules(race)}</p><div class="controls-list">${[
    ...(race.isMTB ? [['W / F', '坐姿踩踏 / 站姿蹬车'], ['A / D', '转向压弯'], ['S / 空格', '双轮制动 / 后刹'], ['J', '跳跃'], ['SHIFT', '收身喷氮']]
      : race.isFlyingRider ? flyingRiderControls : [['W / S', race.isLongboard ? race.isMixed ? '持续加速 / 脚刹' : '蹬地 / 脚刹' : '加速 / 减速'], ['A / D', '左转 / 右转'],
    ['SPACE', race.isAircraft ? '上升' : race.isLongboard ? '低速站立横刹，高速手刹' : '手刹漂移'], ['SHIFT', race.isLongboard ? '收身并喷射氮气' : '加速'],
    ...(race.vehicleMode === 'car' && !race.isAircraft ? [['Q / E', '按住从左侧 / 右侧看车，松开恢复']] : []),
    ...(race.isAircraft ? [['Q', '下降'], ['双击空格', '翻滚闪避']] : race.isLongboard ? [['F', '按住俯冲'], ['G', '只喷射氮气'], ['Q', '切换站姿'], ['X', '站立刹滑']] : [])]),
    ...(race.challenge.combat ? [['J', '按住连射'], ['K', '锁定后发射导弹']] : [['R', '救援 · +5 秒罚时']]), ['ESC / P', '暂停 / 继续'], ['C', race.followCameraKey ? '跟随 / 近距 / 贴身 / 低位' : '切换镜头'],
  ].map(([key, value]) => `<div><kbd>${key}</kbd><strong>${value}</strong></div>`).join('')}</div><p class="driver-tip">挑战成绩按玩法、地图、车辆、难度、油门和追逐角色分别保存。标准竞速保留原有计时与影子回放。</p>${back}`;
  if (type === 'stage' && race.challenge.combat) return `<span class="eyebrow">AIR COMBAT</span><h2>云岭群岛</h2><p class="dialog-intro">开放空域，无需穿门。贴近地面时自动抬升。可在机库选择任意飞行器。</p><button class="secondary-button" data-stage="${race.stageId}" ${disabled} aria-pressed="true">云岭群岛 · 当前空域</button>${back}`;
  if (type === 'stage') return `<span class="eyebrow">${EVENTS[race.eventId].name} / COURSES</span><h2>选择挑战地图</h2><p class="dialog-intro">${EVENTS[race.eventId].brief} 此处仅列出适用地图。</p><div class="catalog-grid">${competitionCourses(race).map(stage => {
    const preview = stagePreview(stage);
    return `<button class="catalog-card ${stage.id === race.stageId ? 'selected' : ''}" data-stage="${stage.id}" aria-pressed="${stage.id === race.stageId}" ${disabled} style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top">${stage.english}</span>${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM${stage.jumps ? ` · ${stage.jumps.length} 座跳台` : ''}</span><span class="catalog-choice">${stage.id === race.stageId ? '已选择 ✓' : '选择路线 →'}</span></button>`;
  }).join('')}</div>${back}`;
  if (type === 'garage' && race.isMixed) return vehicleGarage(race) + back;
  if (type === 'garage' && ['drift', 'stunt', 'pursuit'].includes(race.eventId)) return `<span class="eyebrow">CHALLENGE GARAGE</span><h2>选择挑战用车</h2><p class="dialog-intro">${EVENTS[race.eventId].name}使用汽车。加速、转向与抓地差异仍然生效。</p><div class="catalog-grid">${VEHICLES.filter(vehicle => vehicle.mode === 'car').map(vehicle => `<button class="catalog-card vehicle-card ${vehicle.id === race.vehicleId ? 'selected' : ''}" data-vehicle="${vehicle.id}" aria-pressed="${vehicle.id === race.vehicleId}" ${disabled}>${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong><span class="catalog-specs">${motorSpecs(vehicle)}<br>${vehicle.type} · ${vehicle.engineSound.name}</span></button>`).join('')}</div>${back}`;
  if (type !== 'results') return null;
  const c = race.challenge; const best = bestEventRecord(race); const lost = c.outcome === 'lost';
  if (race.isMixed && !lost) return `<span class="eyebrow">混合竞速 / ${race.track.definition.name}</span>
    <h2>第 ${race.rank} 名冲线</h2><div class="result-time">${formatTime(race.totalTime)}</div>
    <p class="result-note">${newRecord ? '新的个人最佳' : '个人最佳 ' + formatTime(best?.time ?? null)} · 救援罚时 +${race.penalty} 秒</p>
    <div class="finish-order">${race.standings.map((row, i) => `<div class="${row.player ? 'is-player' : ''}"><b>${i + 1}</b><i style="background:${row.color}"></i>
      <span>${row.name}<small>${row.vehicle}</small></span><strong>${row.finishTime === null ? Math.floor(row.distance / race.track.length * 100) + '% · 未完赛' : formatTime(row.finishTime)}</strong></div>`).join('')}</div>
    <div class="result-actions"><button class="primary-button" data-action="restart">再赛一场</button><button class="secondary-button" data-action="home">返回主菜单</button></div>`;
  return `<span class="eyebrow">${EVENTS[c.id].name} / ${newRecord ? 'NEW PERSONAL BEST' : lost ? 'TRY AGAIN' : 'CHALLENGE COMPLETE'}</span><h2>${lost ? '挑战未完成' : c.id === 'elimination' ? '淘汰赛冠军！' : c.id === 'pursuit' ? c.role === 'escape' ? '成功逃脱！' : '追击成功！' : '挑战完成！'}</h2><p class="dialog-intro">${c.reason}</p><div class="result-time">${c.scored ? Math.floor(c.score).toLocaleString() + ' 分' : formatTime(race.totalTime)}</div><p class="result-note">${race.track.definition.name} · ${race.vehicle.name} · ${newRecord ? '新的个人最佳' : best ? `个人最佳 ${c.scored ? best.score + ' 分' : formatTime(best.time)}` : '完成挑战后记录个人最佳'}</p><div class="result-stats"><div><span>本次用时</span><strong>${formatTime(race.totalTime)}</strong></div><div><span>${c.combat ? '击落无人机' : c.id === 'stunt' ? '完成关卡' : c.id === 'elimination' ? '最终名次' : '通过检查点'}</span><strong>${c.combat ? c.combat.kills + ' / ' + TOTAL_DRONES : c.id === 'stunt' ? c.stage + ' / 3' : c.id === 'elimination' ? 'P' + race.rank : race.splits.filter(split => !split.missed).length + ' / ' + race.checkpointCount}</strong></div><div><span>${race.isFlying ? '机体状态' : '车辆状态'}</span><strong>${Math.round(race.integrity)}%</strong></div></div>${c.id === 'elimination' ? `<div class="finish-order">${race.standings.map((row, i) => `<div class="${row.player ? 'is-player' : ''}"><b>${i + 1}</b><span>${row.name}</span><strong>${c.eliminated.includes(row.id) ? '已淘汰' : '仍在场'}</strong></div>`).join('')}</div>` : ''}<p class="driver-tip">${race.isFlying && !c.combat ? `漏门 ${race.missedFlightGates} 次 · 累计罚时 +${race.penalty} 秒。` : ''}${rules(race)}</p><div class="result-actions"><button class="primary-button" data-action="restart">再次挑战</button><button class="secondary-button" data-action="home">返回主菜单</button></div>`;
}
