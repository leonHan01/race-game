import { t } from '../i18n';
import { settings } from '../settings';
import { MINI_STAGE } from '../content/mini';
import { HOME_STAGE } from '../content/mini-home';
import { CITIES } from '../content/city-maps';
import { MIXED_SPEED, mixedClass } from '../content/mixed';
import { flyingRiderControls } from './flight-ui';
import type { RaceMode } from '../content/modes';
import { FREE_MAPS } from '../content/free-maps';
import { freeName } from '../content/free-roam';
import { freeDialog, vehicleGarage } from './free-ui';
import type { Race } from '../simulation/race';
import { EVENTS, eventStageAllowed } from '../content/events';
import { STAGES, DOWNHILL_STAGES, MTB_STAGES } from '../content/stages';
import { FLIGHT_STAGES } from '../content/flight-stages';
import { OFFROAD_VEHICLES } from '../content/vehicles';
import { bestEventRecord } from '../event-records';
import { stagePreview } from './stage-preview';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  value = t(value);
  if (element && element.textContent !== value) element.textContent = value;
};
export function competitionCourses(race: Race) {
  if (race.isMini) return [MINI_STAGE, HOME_STAGE];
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
  set('#selected-event', race.isMixed ? definition.name : presetName(race.mode, race.isFree ? 'free' : 'race'));
  if (race.isMini) {
    const stage = race.track.definition, home = stage === HOME_STAGE;
    set('#mode-description', race.track.definition.description);
    set('#start-label', home ? '开始全屋竞速' : '开始书桌竞速');
    set('#stage-action-label', '选择 Mini 地图');
    set('#vehicle-selection-label', '选择玩具车');
    set('#countdown > span', stage.english);
    set('#countdown > p', home ? '六辆玩具车 · 两段床底穿行 · 一圈决胜' : '六辆玩具车 · 三座跳台 · 一圈决胜');
    document.querySelector('#world')?.setAttribute('aria-label', t(stage.name + ' 3D 玩具车竞速'));
    return;
  }
  if (race.isMTB) {
    if (!active) {
      set('#mode-description', race.track.definition.description);
      set('#start-label', '开始下山');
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
    document.querySelector('#nitro-button')?.setAttribute('aria-label', t('按住按钮或 Shift 收身加速，氮气无限'));
    document.querySelector('#world')?.setAttribute('aria-label', t(`${race.track.definition.name} 3D 山地自行车速降`));
    for (const [key, label] of [['ArrowUp', '踩踏'], ['ArrowDown', '刹车'], ['Space', '后刹']]) {
      const selector = `.touch-controls [data-control="${key}"]`;
      set(selector, label);
      document.querySelector(selector)?.setAttribute('aria-label', t(label));
    }
  }
  if (!active) return;
  if (race.isFree) {
    set('#vehicle-selection-label', '选择载具');
    set('#mode-description', race.track.definition.description);
    set('#start-label', race.isMTB ? '开始骑行' : race.isLongboard ? '开始滑行' : `开始${name}`);
    const city = race.track.definition.city;
    if (city) {
      const starts = CITIES[city].starts;
      set('#stage-length', (starts[race.track.cityStart] ?? starts[0]).name);
    } else if (race.track.definition.freeCourse) {
      set('#stage-length', (race.track.length / 1000).toFixed(2) + ' KM');
    } else set('#stage-length', '无限');
    set('#hud-stage', name);
    if (race.isMountain && race.isMarsh) set('#driving-hint', 'W 油门 · S 刹车 / 倒车 · A/D 转向 · L 低速挡 · G 试车道 · Z/X 差速锁 · H 绞盘');
    else if (race.isMountain) set('#driving-hint', 'W 油门 · S 刹车 / 倒车 · A/D 转向 · L 低速挡 · ' + (race.isPass ? 'G 攀爬场 · ' : '') + 'C 切换视角 · R 返回起点');
    if (race.isFlying && !race.isFlyingRider) set('#driving-hint', 'W / S 加减速 · A / D 转向 · SPACE 上升 · Q 下降 · SHIFT 加速 · R 返航');
    document.querySelector('#world')?.setAttribute('aria-label', t(`${race.track.definition.name} 3D ${name}场景`));
    return;
  }
  if (race.isMixed) {
    set('#vehicle-selection-label', '选择参赛载具');
    set('#car-spec', `${race.vehicle.type} · ${race.isDownhillRider ? '动力辅助 · ' : ''}${MIXED_SPEED} KM/H`);
    if (race.isMixedJet && !race.isFlyingRider) set('#driving-hint', 'W / S 加减速 · A / D 转向 · 空格 / Q 升降 · 双击空格翻滚 · Shift 加速');
    if (race.isLongboard) set('#driving-hint', 'W 持续加速 · S 脚刹 · A / D 压弯 · 空格 刹滑 · Q 换脚 · F 俯冲 · Shift 收身喷氮 · G 仅喷氮');
    set('#countdown > span', 'MIXED GRID');
    document.querySelector('#world')?.setAttribute('aria-label', t(`${race.track.definition.name} 3D 混合竞速场景`));
  }
  set('#mode-description', definition.brief);
  set('#start-label', `开始${definition.name}`);
  set('#hud-stage', `${definition.name} / ${race.track.definition.name}`);
  set('#countdown > p', definition.brief);
}
export function updateCompetitionHUD(race: Race) {
  document.querySelector('#event-hud')?.classList.toggle('hidden', !race.isMixed);
  if (!race.isMixed) return;
  set('#event-title', settings.language === 'en' ? `Mixed race · P${race.rank} / 6` : `混合竞速 · 第 ${race.rank} / 6 名`);
  set('#event-detail', `${mixedClass(race.vehicle)} · 检查点 ${race.splits.length} / ${race.checkpointCount}`);
}

const mixedRules = '五名电脑对手每场随机选车，六人的载具各不相同。沿赛道依次通过检查点，按冲线先后排名。常规极速统一为 216 km/h，长板和山地自行车有动力辅助。飞行器在公路上方 9–18 米飞行，从检查点正上方通过。';

function presetName(mode: RaceMode, event: 'race' | 'free') {
  if (mode === 'classic') return event === 'free' ? freeName(false) : '经典竞速';
  if (mode === 'flight') return event === 'free' ? freeName(true) : '飞行模式';
  if (mode === 'downhill') return event === 'free' ? '自由滑行' : '长板速降';
  if (mode === 'mtb') return event === 'free' ? '自由骑行' : '山地自行车';
  return mode === 'mini' ? 'Mini 模式' : '山地越野';
}

function eventMenu(race: Race) {
  const disabled = race.phase === 'menu' ? '' : 'disabled';
  const option = (action: string, label: string, brief: string, selected: boolean, mode?: RaceMode) =>
    `<button class="event-card" data-action="${action}" ${mode ? `data-mode="${mode}"` : ''} aria-pressed="${selected}" ${disabled}>
      <strong>${label}</strong><span>${brief}</span></button>`;
  const preset = (mode: RaceMode, event: 'race' | 'free', brief: string) =>
    option(`event-${event}`, presetName(mode, event), brief, race.mode === mode && race.eventId === event, mode);
  const standard = race.eventId === 'race';
  return `<h2>选择玩法</h2>
    <div class="event-heading"><h3>标准竞速</h3>
      ${standard ? `<button class="watch-race" data-action="spectate-ai" ${disabled}>观看 AI 比赛 ▶</button>
        <button class="watch-race" data-action="spectate" ${disabled}>空中观赛 · 含回放 ↗</button>` : ''}
    </div>
    <div class="event-catalog racing">
      ${preset('classic', 'race', '汽车与摩托车同场竞速')}
      ${preset('mini', 'race', '书桌大环线 · 全屋穿梭')}
      ${preset('downhill', 'race', '六人下坡，压弯抢线')}
      ${preset('flight', 'race', '低空穿越门环')}
      ${option('event-mixed', EVENTS.mixed.name, '六类载具任选，与五名对手同场竞速', race.eventId === 'mixed')}
      ${preset('mtb', 'race', `${MTB_STAGES.length} 条赛道 · 六人速降 · 林道、飞坡与雪地`)}
    </div>
    <h3>自由探索 · 所有载具均可任选地图</h3>
    <div class="event-catalog">
      ${preset('classic', 'free', '汽车与摩托车')}
      ${preset('mtb', 'free', '山地自行车')}
      ${preset('downhill', 'free', '长板')}
      ${preset('mountain', 'free', `${OFFROAD_VEHICLES.length} 款越野车`)}
      ${preset('flight', 'free', '飞行器 · 空中漫游')}
    </div>
    ${disabled ? '<p class="dialog-intro">返回主菜单后可切换玩法。</p>' : ''}`;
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
  if (race.isMini) {
    if (type === 'garage') return vehicleGarage(race) + back;
    if (type === 'stage') {
      const cards = competitionCourses(race).map(stage => {
        const preview = stagePreview(stage), selected = stage.id === race.stageId;
        return `<button type="button" class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" aria-pressed="${selected}" ${disabled}
            style="--terrain:${stage.theme.ground};--route:${stage.theme.road}">
          <span class="catalog-top"><span>${stage.number} / ${stage.english}</span><b>${stage.surface}</b></span>
          ${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span>
          <span class="catalog-specs">一圈 · ${(preview.length / 1000).toFixed(2)} KM</span>
          <span class="catalog-choice">${selected ? '已选择 ✓' : '选择此地图 →'}</span></button>`;
      }).join('');
      return `<span class="eyebrow">MINI GP</span><h2>选择 Mini 地图</h2>
        <div class="catalog-grid">${cards}</div>${back}`;
    }
  }
  if (race.isFree) return freeDialog(type, race);
  if (!race.isMixed) return null;
  if (type === 'controls') return `<span class="eyebrow">${EVENTS[race.eventId].name}</span><h2>混合竞速规则</h2><p class="dialog-intro">${mixedRules}</p><div class="controls-list">${[
    ...(race.isMTB ? [['W / F', '坐姿踩踏 / 站姿蹬车'], ['A / D', '转向压弯'], ['S / 空格', '双轮制动 / 后刹'], ['J', '跳跃'], ['SHIFT', '收身喷氮']]
      : race.isFlyingRider ? flyingRiderControls : [['W / S', race.isLongboard ? '持续加速 / 脚刹' : '加速 / 减速'], ['A / D', '左转 / 右转'],
    ['SPACE', race.isAircraft ? '上升' : race.isLongboard ? '低速站立横刹，高速手刹' : '手刹漂移'], ['SHIFT', race.isLongboard ? '收身并喷射氮气' : '加速'],
    ...(race.vehicleMode === 'car' && !race.isAircraft ? [['Q / E', '按住从左侧 / 右侧看车，松开恢复']] : []),
    ...(race.isAircraft ? [['Q', '下降'], ['双击空格', '翻滚闪避']] : race.isLongboard ? [['F', '按住俯冲'], ['G', '只喷射氮气'], ['Q', '切换站姿'], ['X', '站立刹滑']] : [])]),
    ['R', '救援 · +5 秒罚时'], ['ESC / P', '暂停 / 继续'], ['C', race.isMini ? '跟随 / 俯视 / 斜上方 / 近距 / 贴身 / 低位' : race.followCameraKey ? '跟随 / 近距 / 贴身 / 低位' : '切换镜头'],
  ].map(([key, value]) => `<div><kbd>${key}</kbd><strong>${value}</strong></div>`).join('')}</div><p class="driver-tip">混合竞速按地图、载具、难度和油门设置分别保存最佳用时。</p>${back}`;
  if (type === 'stage') return `<span class="eyebrow">${EVENTS[race.eventId].name} / COURSES</span><h2>选择混合竞速地图</h2><p class="dialog-intro">${EVENTS[race.eventId].brief} 此处仅列出适用地图。</p><div class="catalog-grid">${competitionCourses(race).map(stage => {
    const preview = stagePreview(stage);
    return `<button class="catalog-card ${stage.id === race.stageId ? 'selected' : ''}" data-stage="${stage.id}" aria-pressed="${stage.id === race.stageId}" ${disabled} style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top">${stage.english}</span>${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM${stage.jumps ? ` · ${stage.jumps.length} 座跳台` : ''}</span><span class="catalog-choice">${stage.id === race.stageId ? '已选择 ✓' : '选择路线 →'}</span></button>`;
  }).join('')}</div>${back}`;
  if (type === 'garage') return vehicleGarage(race) + back;
  if (type !== 'results') return null;
  const best = bestEventRecord(race);
  return `<span class="eyebrow">混合竞速 / ${race.track.definition.name}</span>
    <h2>第 ${race.rank} 名冲线</h2><div class="result-time">${formatTime(race.totalTime)}</div>
    <p class="result-note">${newRecord ? '新的个人最佳' : '个人最佳 ' + formatTime(best?.time ?? null)} · 救援罚时 +${race.penalty} 秒</p>
    <div class="finish-order">${race.standings.map((row, i) => `<div class="${row.player ? 'is-player' : ''}"><b>${i + 1}</b><i style="background:${row.color}"></i>
      <span>${row.name}<small>${row.vehicle}</small></span><strong>${row.finishTime === null ? Math.floor(row.distance / race.track.length * 100) + '% · 未完赛' : formatTime(row.finishTime)}</strong></div>`).join('')}</div>
    <div class="result-actions"><button class="primary-button" data-action="restart">再赛一场</button><button class="secondary-button" data-action="home">返回主菜单</button></div>`;
}
