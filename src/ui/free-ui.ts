import { localizePanel } from '../i18n';
import { CITIES, CITY_STAGES } from '../content/city-maps';
import { motorSpecs } from './motor-specs';
import { flyingRiderControls } from './flight-ui';
import { mudTrials } from '../simulation/mud-flats';
import { climbTrails } from '../simulation/climb-trails';
import { LONGBOARDS, MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES, roadSpec } from '../content/vehicles';
import { MIXED_SPEED } from '../content/mixed';
import { AIRCRAFT } from '../content/aircraft';
import { FLIGHT_SPEED_MULTIPLIER } from '../simulation/flight';
import { aircraftThumbnail } from './aircraft-thumbnail';
import { FREE_MAP_GROUPS, FREE_MAPS } from '../content/free-maps';
import { freeName } from '../content/free-roam';
import type { Race } from '../simulation/race';
import { NITRO_SPEED_BONUS_KMH } from '../simulation/nitro';
import { vehicleThumbnail } from './vehicle-thumbnail';

export function freeDistance(metres: number) {
  return metres < 1000 ? `${Math.floor(metres)} M` : `${(metres / 1000).toFixed(2)} KM`;
}

export function freeHeading(heading: number) {
  const degrees = (Math.round(-heading * 180 / Math.PI) % 360 + 360) % 360;
  const direction = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(degrees / 45) % 8];
  return `${direction} · ${String(degrees).padStart(3, '0')}°`;
}

const groups = [
  { label: '汽车', mode: 'classic', vehicles: VEHICLES.filter(v => v.mode === 'car').sort((a, b) => Number(!!roadSpec(b)) - Number(!!roadSpec(a))) },
  { label: '摩托车', mode: 'classic', vehicles: VEHICLES.filter(v => v.mode === 'motorcycle') },
  { label: '山地自行车', mode: 'mtb', vehicles: MOUNTAIN_BIKES },
  { label: '长板', mode: 'downhill', vehicles: LONGBOARDS },
  { label: '越野车', mode: 'mountain', vehicles: OFFROAD_VEHICLES },
  { label: '飞行器', mode: 'flight', vehicles: AIRCRAFT },
] as const;

function vehicleCards(race: Race, group: typeof groups[number]) {
  const flying = group.mode === 'flight';
  return group.vehicles.map(v => {
    const selected = flying === Boolean(race.isAircraft) && v.id === race.vehicleId;
    const spec = v.suspension;
    const chassis = spec ? `轮径 ${Math.round(spec.radius * 2000)} mm · 行程 ${Math.round((spec.bump + spec.droop) * 1000)} mm`
      : `${v.weight} KG`;
    const details = race.isMixed ? `混合竞速 · ${MIXED_SPEED} KM/H`
      : race.isMini ? `玩具车 · 极速 ${v.topSpeed} KM/H · 氮气 +${NITRO_SPEED_BONUS_KMH} KM/H`
      : flying ? `${v.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H`
      : v.engineSound ? `${motorSpecs(v)}<br>${chassis}`
      : `${v.topSpeed} KM/H · ${chassis}`;
    return `<button class="catalog-card vehicle-card ${selected ? 'selected' : ''}" data-vehicle="${v.id}" data-mode="${group.mode}"
      aria-pressed="${selected}" title="${v.description}" ${!race.isFree && race.phase !== 'menu' ? 'disabled' : ''}>
      ${flying ? aircraftThumbnail(v) : vehicleThumbnail(v)}<span class="offroad-info">
        <strong>${v.name}</strong><span class="offroad-type">${v.type}${v.engineSound ? ' · ' + v.engineSound.name : ''}</span>
        <span class="catalog-description">${v.description}</span><span class="catalog-specs">${details}</span>
      </span></button>`;
  }).join('');
}

const miniGroups = groups.filter(group => group.mode === 'classic' || group.mode === 'mountain');
const garageGroups = (race: Race) => race.isMini ? miniGroups : groups;

function activeGroup(race: Race) {
  return groups.find(group => (group.mode === 'flight') === Boolean(race.isAircraft) && group.vehicles.some(v => v.id === race.vehicleId)) ?? groups[0];
}

export function vehicleGarage(race: Race) {
  const current = activeGroup(race);
  const title = race.isMini ? '选择玩具车' : race.isMixed ? '选择参赛载具' : race.phase === 'menu' ? '选择载具' : '原地切换载具';
  return `<header class="garage-heading">
      <div><span class="eyebrow">${race.isMini ? race.track.definition.english : race.isMixed ? 'MIXED RACE' : 'FREE ROAM'}</span><h2>${title}</h2></div>
    </header>
    <div class="stage-filters free-categories" role="group" aria-label="载具类别">
      ${garageGroups(race).map((group, i) => `<button data-free-category="${i}" aria-pressed="${group === current}">${group.label}<span>${group.vehicles.length}</span></button>`).join('')}
    </div>
    <div class="catalog-grid offroad-grid">${vehicleCards(race, current)}</div>`;
}

// Browsing a category only swaps thumbnails. Load the model on selection.
export function bindFreeGarage(dialog: HTMLDialogElement, race: Race) {
  const buttons = dialog.querySelectorAll<HTMLButtonElement>('[data-free-category]');
  const current = activeGroup(race);
  const groups = garageGroups(race);
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    const grid = dialog.querySelector<HTMLElement>('.catalog-grid')!;
    dialog.querySelector('.garage-tools')?.classList.toggle('hidden', groups[i] !== current);
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    grid.innerHTML = vehicleCards(race, groups[i]);
    localizePanel(grid);
    grid.scrollTop = 0;
  }));
}

function freeMapPicker(race: Race) {
  return `<span class="eyebrow">FREE ROAM / ${FREE_MAPS.length} MAPS</span><h2>选择地图</h2>
    <p class="dialog-intro">${race.vehicle.name} · ${race.phase === 'menu'
      ? '换地图保留载具。城市可选择出发街区，跨河请走桥面。'
      : '保留当前载具和本次里程，从新地图的出发点继续探索。'}</p>
    <div class="free-map-tools">
      <select aria-label="地图分类" data-map-group><option value="">全部地图 · ${FREE_MAPS.length}</option>
        ${FREE_MAP_GROUPS.map(group => `<option value="${group.label}">${group.label} · ${group.maps.length}</option>`).join('')}
      </select>
      <input type="search" aria-label="搜索地图" placeholder="搜索地图名称或编号" data-map-search>
      <select aria-label="从城市街区出发" data-city-start><option value="">从城市街区出发</option>
        ${CITY_STAGES.map(stage => `<optgroup label="${stage.name}">${CITIES[stage.city!].starts.map((start, i) =>
          `<option value="${stage.id}/${i}">${stage.name} · ${start.name}</option>`).join('')}</optgroup>`).join('')}
      </select>
    </div>
    <div class="catalog-grid free-map-grid">${FREE_MAP_GROUPS.map(group => group.maps.map(map => {
      const selected = map.id === race.stageId;
      const details = map.offroad === 'mud' ? mudTrials.join(' / ') : map.offroad === 'granite'
        ? climbTrails.map(t => t.name).join(' / ') : map.weather;
      const kind = map.venue ? '开放场馆' : map.flight ? '航线' : map.closed ? '环线' : map.bikeTrail ? '林道' : map.downhill ? '下坡' : '公路';
      return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${map.id}" data-group="${group.label}"
        aria-pressed="${selected}">
        <span class="catalog-top">${map.number} / ${map.english}${map.velocity ? ' · Velocity' : ''}<b>${selected ? '已选择 ✓' : group.label}</b></span>
        <strong>${map.name}</strong>
        <span class="catalog-specs">${map.surface} · ${map.freeCourse ? kind + ' · ' : ''}${details}</span>
      </button>`;
    }).join('')).join('')}</div>
    <p class="driver-tip hidden" data-map-empty role="status">没找到匹配的地图，试试其他名称或分类。</p>`;
}

export function bindFreeMaps(dialog: HTMLDialogElement) {
  const group = dialog.querySelector<HTMLSelectElement>('[data-map-group]')!;
  const search = dialog.querySelector<HTMLInputElement>('[data-map-search]')!;
  const grid = dialog.querySelector<HTMLElement>('.free-map-grid')!;
  const cards = grid.querySelectorAll<HTMLButtonElement>('[data-stage]');
  const empty = dialog.querySelector<HTMLElement>('[data-map-empty]')!;
  const filter = () => {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    cards.forEach(card => {
      const match = (!group.value || card.dataset.group === group.value) &&
        (!query || card.textContent!.toLowerCase().includes(query) || card.dataset.stage!.includes(query));
      card.classList.toggle('hidden', !match);
      if (match) count++;
    });
    empty.classList.toggle('hidden', count > 0);
    grid.scrollTop = 0;
  };
  group.addEventListener('change', filter);
  search.addEventListener('input', filter);
}

export function freeDialog(type: string, race: Race) {
  const flying = race.isFlying, name = race.isMountain ? '山地越野' : freeName(flying);
  const stage = race.track.definition;
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回</button>';
  if (type === 'garage') return vehicleGarage(race) + back;
  if (type === 'pause') return `<span class="eyebrow">${stage.english}</span><h2>${name}已暂停</h2>
    <p class="dialog-intro">${stage.name} · ${race.vehicle.name} · 本次里程 ${freeDistance(race.distance)}</p>
    <div class="pause-actions"><button class="primary-button" data-action="resume">继续${flying ? '飞行' : race.isMTB ? '骑行' : race.isLongboard ? '滑行' : '驾驶'}</button>
    <button class="secondary-button" data-action="garage">切换载具</button>
    <button class="secondary-button" data-action="stage">切换地图</button>
    <button class="secondary-button" data-action="restart">重新出发</button>
    <button class="secondary-button" data-action="controls">操作指南</button>
    <button class="text-button" data-action="home">返回主菜单</button></div>`;
  if (type === 'stage') return freeMapPicker(race) + back;
  if (type !== 'controls') return null;
  const controls = [
    ...(race.isMTB ? [['W / ↑', '坐姿踩踏'], ['F', '站姿蹬车'], ['J', '跳跃，落地后可再跳'], ['K / L', '一键前空翻 / 后空翻'], ['G / H', '一键左旋 / 右旋 360°'], ['U / I / O', '空中甩尾 / 侧压车身 / 双脚离踏'], ['S / ↓', '双轮刹车'], ['A / D', '转向压弯'], ['SPACE', '后刹'], ['SHIFT', '收身加速，氮气无限']]
      : race.isLongboard ? [['W / ↑', '蹬地起步'], ['S / ↓', '脚刹'], ['A / D', '转向压弯'], ['SPACE', '低速站立横刹，高速手刹'], ['X', '站立刹滑'], ['Q', '换脚'], ['F', '按住俯冲'], ['SHIFT / G', '收身加速 / 仅喷氮，氮气无限']]
      : race.isFlyingRider ? flyingRiderControls : [['W / ↑', '加速'], ['S / ↓', flying ? '减速至悬停' : '刹车，停稳后倒车'], ['A / D', '左右转向'],
    ...(flying ? [['SPACE / Q', '上升 / 下降'], ['双击 SPACE', '翻滚一周'], ['SHIFT', '加力推进，松开充能']]
      : [['SPACE', race.vehicleMode === 'motorcycle' ? '后刹滑胎蓄能' : '手刹漂移蓄能'], ['SHIFT', '氮气加速']])]),
    ...(race.isMountain ? [['L', '低速挡 · 约 9 km/h · 再按退出'],
      ['Z / X', '分别开关前差速锁和后差速锁'],
      ['T', '六款攀爬车切换四轮反向、蟹行和前轮转向']] : []),
    ...(race.isMountain && stage.offroad ? [['G', race.isMarsh ? '切换泥地试车道 · 自动使用低速挡' : '切换攀爬场地 · 自动使用低速挡'],
      ['H', '低速挂钩收绳 · 再按或踩刹车脱钩']] : []),
    ...(!flying && race.vehicleMode === 'car' ? [['Q / E', '按住从左侧 / 右侧看车，松开恢复']] : []),
    ['B', '原地切换载具'], ['M', '切换地图，保留当前载具'], ['C', race.isMountain ? '跟随 / 右侧观轮 / 左侧观轮 / 低位' : race.followCameraKey ? '跟随 / 近距 / 贴身 / 低位' : '切换视角'], ['R', '返回出发点，保留里程'], ['ESC / P', '暂停 / 继续'],
  ];
  return `<span class="eyebrow">${stage.english}</span><h2>${name}</h2><p class="dialog-intro">${stage.description}</p>
    <div class="controls-list">${controls.map(([key, label]) => `<div><kbd>${key}</kbd><strong>${label}</strong></div>`).join('')}</div>
    <p class="driver-tip">左上角显示本次里程和方向。暂停后可重新出发或返回主菜单。自由模式不保存成绩和回放。</p>${back}`;
}
