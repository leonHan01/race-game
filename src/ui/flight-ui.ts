import type { Race } from '../simulation/race';
import { flightGates, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH } from '../simulation/flight';
import { movingFlightGate } from '../simulation/air-obstacles';
import { FLIGHT_STAGES } from '../content/flight-stages';
import { VEHICLES } from '../content/vehicles';
import { bestTime, settings } from '../settings';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element && element.textContent !== value) element.textContent = value;
};

export function configureFlightUI(race: Race) {
  if (!race.isFlying) return;
  set('#start-label', '开始飞行竞赛'); set('#start-button small', 'RACE THROUGH THE SKY');
  set('.hero h2', '展开机翼，穿过云海。');
  set('#menu-nav .nav-active', '六车空中竞速');
  set('#mode-description', `${race.checkpointCount} 座空中门环，六车同场。手动升降与转向，按顺序穿门冲线。`);
  set('#driving-hint', 'W / S 加减速 · A / D 转向 · SPACE 上升 · Q 下降 · SHIFT 加速 · R 救援');
  set('#car-spec', `${race.vehicle.type} · 悬浮动力与机翼 · ${race.vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H`);
  set('#nitro-button .nitro-heading strong', '飞行加速 · SHIFT');
  document.querySelector('#nitro-button')?.setAttribute('aria-label', '飞行加速，按住 Shift，松开后恢复能量');
  set('.gear > small', 'FLIGHT');
  set('.touch-controls [data-control="Space"]', '上升');
  set('.touch-controls [data-control="ArrowDown"]', '减速');
  for (const control of ['Space', 'ArrowDown']) {
    const button = document.querySelector(`.touch-controls [data-control="${control}"]`);
    button?.setAttribute('aria-label', button.textContent ?? '');
  }
  set('#countdown > span', 'READY FOR TAKEOFF?');
  set('#countdown > p', '六车空中竞速 · 倒计时结束一起出发。');
  document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D 汽车飞行竞赛场景`);
}

export function updateFlightHUD(race: Race) {
  if (!race.isFlying) return;
  const index = Math.min(race.splits.length, race.checkpointCount - 1);
  const gate = race.eventId === 'air-obstacles' ? movingFlightGate(race.track, index, race.elapsed) : flightGates(race.track)[index];
  const rise = gate.y - race.position.y;
  const distance = Math.hypot(gate.x - race.position.x, gate.y - race.position.y, gate.z - race.position.z);
  const desired = Math.atan2(-(gate.x - race.position.x), -(gate.z - race.position.z));
  const turn = Math.atan2(Math.sin(desired - race.heading), Math.cos(desired - race.heading));
  set('#gear', 'FLY');
  set('#drive-state', race.missedCheckpoint ? '漏过空门 · 返回穿门或 R 救援'
    : race.position.y <= race.track.definition.flight!.floor + 9 ? '高度过低 · 按 SPACE 上升'
    : race.position.y >= race.track.definition.flight!.ceiling - 1 ? '已达飞行高度上限 · Q 下降'
    : `离地 ${Math.round(race.airHeight)} m · ${race.flight.verticalSpeed >= 0 ? '↑' : '↓'} ${Math.abs(race.flight.verticalSpeed).toFixed(1)} m/s`);
  set('#nitro-status', race.phase !== 'racing' ? '比赛开始后可用' : race.boosting ? '飞行加速中 · 松开恢复能量' : '松开 SHIFT 自动充能 · 刹车优先');
  set('#camera-label', settings.camera === 1 ? '低位飞行' : '空中跟随');
  const note = document.querySelector('#pace-note');
  note?.classList.toggle('hidden', race.phase !== 'racing'); note?.classList.remove('tight-turn');
  set('#pace-arrow', Math.abs(turn) < 0.18 ? '◎' : turn > 0 ? '←' : '→');
  set('#pace-grade', String(race.sector).padStart(2, '0'));
  set('#pace-direction', `${Math.abs(rise) < 5 ? '保持高度' : rise > 0 ? `上升 ${Math.round(rise)}m` : `下降 ${Math.round(-rise)}m`} · 目标 ${Math.round(gate.y)}m`);
  set('#pace-distance', `${Math.round(distance)} M`);
  document.querySelectorAll<HTMLButtonElement>('.flight-actions button').forEach(button => { button.disabled = race.phase !== 'racing'; });
}

export function flightDialog(type: string, race: Race, formatTime: (time: number | null) => string): string | null {
  if (!race.isFlying) return null;
  const disabled = race.phase === 'menu' ? '' : 'disabled';
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回飞行</button>';
  if (type === 'controls') return `<span class="eyebrow">FLIGHT / PILOT BRIEFING</span><h2>看准空门，控制高度。</h2><p class="dialog-intro">汽车全程悬浮，与五位飞行车手竞速。金色双环标记下一座必须通过的空门。</p><div class="controls-list">${[
    ['W / ↑', '加速前进'], ['S / ↓', '空中减速 · 可以悬停'], ['A / D · ← / →', '左转 / 右转'], ['SPACE', '上升 · 松开后逐渐稳住高度'], ['Q', '下降 · 松开后逐渐稳住高度'], ['SHIFT', '消耗能量加速 · 松开自动充能'], ['R', '救援回航线 · 罚时 5 秒'], ['C', '跟随 / 低位视角'], ['ESC / P', '暂停 / 继续'],
  ].map(([key, action]) => `<div><kbd>${key}</kbd><strong>${action}</strong></div>`).join('')}</div><p class="driver-tip">按顺序穿过全部 ${race.checkpointCount} 座空门：方向、横向位置和高度都必须正确。漏门后可以返回补穿，或按 R 回到未通过门环之前。HUD 提示下一门的方向、距离和高度差；小光点勾勒航线。空中车辆可相互穿越，避免拥挤碰撞。低空触底会损失状态；最高高度为 ${race.track.definition.flight!.ceiling} 米。触屏使用上升、下降和加速按钮。成绩、车型与地图选择独立保存。</p>${back}`;
  if (type === 'stage') return `<span class="eyebrow">FLIGHT / ${FLIGHT_STAGES.length} AIR COURSES</span><h2>下一站，飞向哪里。</h2><p class="dialog-intro">${disabled ? '当前比赛已暂停；返回主菜单后可切换航线。' : '云海练习、峡湾穿梭与高空闭环。选择航线，准备六车竞速。'}</p><div class="catalog-grid">${FLIGHT_STAGES.map(stage => {
    const preview = stagePreview(stage); const selected = stage.id === race.stageId;
    return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" ${disabled} aria-pressed="${selected}" style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top"><span>${stage.number} / ${stage.english}</span><b>${stage.level}</b></span>${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM · ${stage.flight!.gates} 座空门 · 直径 ${stage.flight!.radius * 2} M</span><span class="catalog-record">金牌 ${formatTime(preview.length / stage.goldSpeed)} · 当前车型最佳 ${formatTime(bestTime({ ...race, stageId: stage.id, vehicleId: race.vehicleId }))}</span><span class="catalog-choice">${selected ? '已选择 ✓' : '选择此航线 →'}</span></button>`;
  }).join('')}</div><p class="driver-tip">飞行竞赛有独立成绩与影子回放。金色门环为当前目标，漏门不会计入进度。</p>${back}`;
  if (type === 'garage') return `<span class="eyebrow">FLIGHT / FLYING CARS</span><h2>选一台，飞向高空。</h2><p class="dialog-intro">${disabled ? '返回主菜单后可换车。' : '七款汽车配备机翼与悬浮推进器，保留各自的加速、转向与极速特点。'}</p><div class="catalog-grid">${VEHICLES.filter(vehicle => vehicle.mode === 'car').map(vehicle => `<button class="catalog-card vehicle-card ${vehicle.id === race.vehicleId ? 'selected' : ''}" data-vehicle="${vehicle.id}" ${disabled} aria-pressed="${vehicle.id === race.vehicleId}"><span class="catalog-top"><span>${vehicle.type}</span><b>FLIGHT</b></span>${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong><span class="catalog-description">${vehicle.description}</span><span class="catalog-specs">${vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H · 氮气 +${FLIGHT_NITRO_SPEED_BONUS_KMH} KM/H</span><span class="catalog-choice">${vehicle.id === race.vehicleId ? '已选择 ✓' : '驾驶这台飞行汽车 →'}</span></button>`).join('')}</div>${back}`;
  return null;
}
