import { flyingRiderControls } from './flight-ui';
import { mudTrials } from '../simulation/mud-flats';
import { climbTrails } from '../simulation/climb-trails';
import { OFFROAD_VEHICLES } from '../content/vehicles';
import { freeName, OFFROAD_STAGES } from '../content/free-roam';
import type { Race } from '../simulation/race';
import { vehicleThumbnail } from './vehicle-thumbnail';

export function freeDistance(metres: number) {
  return metres < 1000 ? `${Math.floor(metres)} M` : `${(metres / 1000).toFixed(2)} KM`;
}

export function freeHeading(heading: number) {
  const degrees = (Math.round(-heading * 180 / Math.PI) % 360 + 360) % 360;
  const direction = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(degrees / 45) % 8];
  return `${direction} · ${String(degrees).padStart(3, '0')}°`;
}

export function freeDialog(type: string, race: Race) {
  const flying = race.isFlying, name = race.isMountain ? '山地越野' : freeName(flying);
  const stage = race.track.definition;
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回</button>';
  if (race.isMountain && type === 'garage') return `<header><span class="eyebrow">${stage.english} / 4×4 + 6×6</span><h2>选择越野车</h2></header>
    <div class="catalog-grid offroad-grid">${OFFROAD_VEHICLES.map(v => {
      const spec = v.suspension!;
      return `<button class="catalog-card vehicle-card ${v.id === race.vehicleId ? 'selected' : ''}" data-vehicle="${v.id}"
        aria-pressed="${v.id === race.vehicleId}" title="${v.description}" ${race.phase === 'menu' ? '' : 'disabled'}>
        ${vehicleThumbnail(v)}<span class="offroad-info">
          <strong>${v.name}</strong><span class="offroad-type">${v.type} · ${v.power} HP</span>
          <span class="catalog-description">${v.description}</span>
          <span class="catalog-specs">轮径 ${Math.round(spec.radius * 2000)} mm · 行程 ${Math.round((spec.bump + spec.droop) * 1000)} mm</span>
        </span></button>`;
    }).join('')}</div>${back}`;
  if (type === 'pause') return `<span class="eyebrow">${stage.english}</span><h2>${name}已暂停</h2>
    <p class="dialog-intro">${stage.name} · ${race.vehicle.name} · 本次里程 ${freeDistance(race.distance)}</p>
    <div class="pause-actions"><button class="primary-button" data-action="resume">继续${flying ? '飞行' : '驾驶'}</button>
    <button class="secondary-button" data-action="restart">重新出发</button>
    <button class="secondary-button" data-action="controls">操作指南</button>
    <button class="text-button" data-action="home">返回主菜单</button></div>`;
  if (race.isMountain && type === 'stage') return `<span class="eyebrow">OFF-ROAD / FREE ROAM</span><h2>选择越野地图</h2>
    <div class="catalog-grid">${OFFROAD_STAGES.map(map => {
      const selected = map.id === race.stageId;
      return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${map.id}"
        aria-pressed="${selected}" ${race.phase === 'menu' ? '' : 'disabled'}>
        <span class="catalog-top">${map.english}<b>${map.level}</b></span>
        <strong>${map.name}</strong><span class="catalog-description">${map.description}</span>
        <span class="catalog-specs">${map.surface} · ${(map.offroad === 'mud' ? mudTrials : climbTrails.map(t => t.name)).join(' / ')}</span>
        <span class="catalog-choice">${selected ? '已选择 ✓' : '选择此地图 →'}</span></button>`;
    }).join('')}</div>
    <p class="driver-tip">${race.isMarsh ? '大石可撞碎后碾过。深泥中停留或空转会越陷越深。按 L 切入低速挡，Z / X 锁止前后差速器。靠近青旗时按 H 可用绞盘脱困。' : '向北约 945 米穿过最高的橙旗登顶。大石可撞碎后碾过。按 G 直达巨石阵、红泥陡坡或花岗岩壁，依次穿过六道旗门。按 Z / X 锁止前后差速器，按 H 用绞盘脱困，按 C 从侧面观察悬挂。'}</p>${back}`;
  if (type === 'stage') return `<span class="eyebrow">OPEN WORLD</span><h2>${stage.name}</h2>
    <p class="dialog-intro">${stage.description}</p><p class="driver-tip">地图向四周无限延伸。切换到竞赛玩法可选择固定路线。</p>${back}`;
  if (type !== 'controls') return null;
  const controls = [
    ...(race.isFlyingRider ? flyingRiderControls : [['W / ↑', '加速'], ['S / ↓', flying ? '减速至悬停' : '刹车，停稳后倒车'], ['A / D', '左右转向'],
    ...(flying ? [['SPACE / Q', '上升 / 下降'], ['双击 SPACE', '翻滚一周'], ['SHIFT', '加力推进，松开充能']]
      : [['SPACE', race.vehicleMode === 'motorcycle' ? '后刹滑胎蓄能' : '手刹漂移蓄能'], ['SHIFT', '氮气加速']])]),
    ...(race.isMountain ? [['L', '低速挡 · 约 9 km/h · 再按退出'],
      ['G', race.isMarsh ? '切换泥地试车道 · 自动使用低速挡' : '切换攀爬场地 · 自动使用低速挡'], ['Z / X', '分别开关前差速锁和后差速锁'],
      ['T', '六款攀爬车切换四轮反向、蟹行和前轮转向'],
      ['H', '低速挂钩收绳 · 再按或踩刹车脱钩']] : []),
    ...(race.vehicleMode === 'car' ? [['Q / E', '按住从左侧 / 右侧看车，松开恢复']] : []),
    ['C', race.isMountain ? '跟随 / 右侧观轮 / 左侧观轮 / 低位' : '切换视角'], ['R', '返回出发点，保留里程'], ['ESC / P', '暂停 / 继续'],
  ];
  return `<span class="eyebrow">${stage.english}</span><h2>${name}</h2><p class="dialog-intro">${stage.description}</p>
    <div class="controls-list">${controls.map(([key, label]) => `<div><kbd>${key}</kbd><strong>${label}</strong></div>`).join('')}</div>
    <p class="driver-tip">左上角显示本次里程和方向。暂停后可重新出发或返回主菜单。自由模式不保存成绩和回放。</p>${back}`;
}
