import type { Race } from '../simulation/race';
import { flightGates, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH, FLIGHT_MISSED_GATE_PENALTY } from '../simulation/flight';
import { movingFlightGate } from '../simulation/air-obstacles';
import { FLIGHT_STAGES } from '../content/flight-stages';
import { AIRCRAFT } from '../content/aircraft';
import { bestTime, settings } from '../settings';
import { stagePreview } from './stage-preview';
import { aircraftThumbnail } from './aircraft-thumbnail';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element && element.textContent !== value) element.textContent = value;
};

export function configureFlightUI(race: Race) {
  set('#menu-nav [data-action="garage"]', race.isFlying ? '机库 ↗' : '车库 ↗');
  if (!race.isFlying) return;
  set('#start-label', '驾驶战斗机'); set('#start-button small', 'LOW ALTITUDE / FULL THRUST');
  set('.hero h2', '驾驶战斗机，低空掠过河谷。');
  set('#menu-nav .nav-active', '六机低空竞速');
  set('#vehicle-selection-label', '选择战斗机'); set('.condition > span', '机体状态');
  set('#mode-description', `${race.checkpointCount} 座低空门环，六机同场。沿河道手动升降与转向，漏门自动罚时 ${FLIGHT_MISSED_GATE_PENALTY} 秒并继续。`);
  set('#driving-hint', 'W / S 加减速 · A / D 转向 · SPACE 上升 · Q 下降 · SHIFT 加速 · R 救援');
  set('#car-spec', `${race.vehicle.type} · 双发喷气动力 · ${race.vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H`);
  set('#nitro-button .nitro-heading strong', '加力推进 · SHIFT');
  document.querySelector('#nitro-button')?.setAttribute('aria-label', '飞行加速，按住 Shift，松开后恢复能量');
  set('.gear > small', 'FLIGHT');
  set('.touch-controls [data-control="Space"]', '上升');
  set('.touch-controls [data-control="ArrowDown"]', '减速');
  for (const control of ['Space', 'ArrowDown']) {
    const button = document.querySelector(`.touch-controls [data-control="${control}"]`);
    button?.setAttribute('aria-label', button.textContent ?? '');
  }
  set('#countdown > span', 'READY FOR TAKEOFF?');
  set('#countdown > p', '六架战斗机低空竞速 · 倒计时结束一起出发。');
  document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D 战斗机低空竞速场景`);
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
  set('#drive-state', race.position.y <= race.track.definition.flight!.floor + 9 ? '高度过低 · 按 SPACE 上升'
    : race.position.y >= race.track.definition.flight!.ceiling - 1 ? '已达飞行高度上限 · Q 下降'
    : `离地 ${Math.round(race.airHeight)} m · ${race.flight.verticalSpeed >= 0 ? '↑' : '↓'} ${Math.abs(race.flight.verticalSpeed).toFixed(1)} m/s${race.missedFlightGates ? ` · 漏门 ${race.missedFlightGates} / +${race.missedFlightGates * FLIGHT_MISSED_GATE_PENALTY}s` : ''}`);
  set('#nitro-status', race.phase !== 'racing' ? '比赛开始后可用' : race.boosting ? '飞行加速中 · 松开恢复能量' : '松开 SHIFT 自动充能 · 刹车优先');
  set('#camera-label', settings.camera === 1 ? '低位飞行' : '低空跟随');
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
  if (type === 'controls') return `<span class="eyebrow">FLIGHT / PILOT BRIEFING</span><h2>看准空门，控制高度。</h2><p class="dialog-intro">驾驶双发战斗机，与五位飞行员低空竞速。金色双环标记下一座目标空门。</p><div class="controls-list">${[
    ['W / ↑', '加速前进'], ['S / ↓', '空中减速 · 可以悬停'], ['A / D · ← / →', '左转 / 右转'], ['SPACE', '上升 · 松开后逐渐稳住高度'], ['Q', '下降 · 松开后逐渐稳住高度'], ['SHIFT', '消耗能量加速 · 松开自动充能'], ['R', '救援回航线 · 罚时 5 秒'], ['C', '跟随 / 低位视角'], ['ESC / P', '暂停 / 继续'],
  ].map(([key, action]) => `<div><kbd>${key}</kbd><strong>${action}</strong></div>`).join('')}</div><p class="driver-tip">航线共有 ${race.checkpointCount} 座空门，正确穿过可免罚。每漏过一门自动罚时 ${FLIGHT_MISSED_GATE_PENALTY} 秒，并切换到下一目标，无需掉头补穿；最后一道门也适用。HUD 提示下一门的方向、距离和高度差；小光点勾勒航线。战斗机可相互穿越，避免拥挤碰撞。低空触底会损失状态；最高高度为 ${race.track.definition.flight!.ceiling} 米。触屏使用上升、下降和加速按钮。成绩、机型与地图选择独立保存。</p>${back}`;
  if (type === 'stage') return `<span class="eyebrow">FLIGHT / ${FLIGHT_STAGES.length} AIR COURSES</span><h2>下一站，飞向哪里。</h2><p class="dialog-intro">${disabled ? '当前比赛已暂停；返回主菜单后可切换航线。' : '河谷、峡湾与落日湿地，沿离地约 30–50 米的航线低空穿行。'}</p><div class="catalog-grid">${FLIGHT_STAGES.map(stage => {
    const preview = stagePreview(stage); const selected = stage.id === race.stageId;
    return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" ${disabled} aria-pressed="${selected}" style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top"><span>${stage.number} / ${stage.english}</span><b>${stage.level}</b></span>${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM · ${stage.flight!.gates} 座空门 · 直径 ${stage.flight!.radius * 2} M</span><span class="catalog-record">金牌 ${formatTime(preview.length / stage.goldSpeed)} · 当前机型最佳 ${formatTime(bestTime({ ...race, stageId: stage.id, vehicleId: race.vehicleId }))}</span><span class="catalog-choice">${selected ? '已选择 ✓' : '选择此航线 →'}</span></button>`;
  }).join('')}</div><p class="driver-tip">飞行竞赛有独立成绩与影子回放。金色门环为当前目标，漏门自动罚时 ${FLIGHT_MISSED_GATE_PENALTY} 秒并推进到下一门。</p>${back}`;
  if (type === 'garage') return `<span class="eyebrow">FLIGHT / FIGHTER HANGAR</span><h2>选一架，低空穿行。</h2><p class="dialog-intro">${disabled ? '返回主菜单后可更换战斗机。' : '七款战斗机采用后掠翼、封闭座舱、双垂尾和尾部喷口，各有不同的加速、转向与极速特点。'}</p><div class="catalog-grid">${AIRCRAFT.map(vehicle => `<button class="catalog-card vehicle-card ${vehicle.id === race.vehicleId ? 'selected' : ''}" data-vehicle="${vehicle.id}" ${disabled} aria-pressed="${vehicle.id === race.vehicleId}"><span class="catalog-top"><span>${vehicle.type}</span><b>FLIGHT</b></span>${aircraftThumbnail(vehicle)}<strong>${vehicle.name}</strong><span class="catalog-description">${vehicle.description}</span><span class="catalog-specs">${vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H · 加力 +${FLIGHT_NITRO_SPEED_BONUS_KMH} KM/H</span><span class="catalog-choice">${vehicle.id === race.vehicleId ? '已选择 ✓' : '驾驶这架战斗机 →'}</span></button>`).join('')}</div>${back}`;
  return null;
}
