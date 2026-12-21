import { CITY_CLEARANCE } from '../content/city-maps';
import type { FlightCue } from '../render/flight-view';
import type { Race } from '../simulation/race';
import { flightGates, FLIGHT_SPEED_MULTIPLIER, FLIGHT_NITRO_SPEED_BONUS_KMH, FLIGHT_MISSED_GATE_PENALTY } from '../simulation/flight';
import { movingFlightGate } from '../simulation/air-obstacles';
import { FLIGHT_STAGES } from '../content/flight-stages';
import { AIRCRAFT } from '../content/aircraft';
import { getAirframe, airframeWingSweep } from '../content/airframes';
import { bestTime } from '../settings';
import { stagePreview } from './stage-preview';
import { aircraftThumbnail } from './aircraft-thumbnail';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element && element.textContent !== value) element.textContent = value;
};

export const flyingRiderControls = [
  ['W / ↑', '低速蹬腿起步，持续加速'], ['S / ↓', '脚刹减速至悬停'], ['A / D · ← / →', '左右压弯，深压弯俯身支撑'],
  ['SPACE', '随机手刹或横刹'], ['X', '站立刹滑'], ['Q', '180° 换脚 · 约 11 km/h 以上'],
  ['SHIFT', '收身，消耗能量加速'], ['E / Z', '上升 / 下降'], ['F', '翻滚一周 · 按住左方向可向左翻滚'],
];

export function configureFlightUI(race: Race) {
  if (!race.isAircraft) return;
  const board = race.isFlyingRider;
  const frame = getAirframe(race.vehicleId);
  const power = frame.nozzle === 'none' ? (frame.id === 'sword' ? '御剑飞行' : frame.id === 'cloud' ? '乘云飞行' : '御风飞行')
    : frame.engineX.length === 1 ? '单发喷气动力' : '双发喷气动力';
  set('#start-label', race.isMagicRide ? power : board ? '踏板起飞' : '驾驶战斗机'); set('#start-button small', 'LOW ALTITUDE / FULL THRUST');
  set('.hero h2', frame.id === 'carpet' ? '乘飞毯掠过水面，穿越金色门环。'
    : frame.id === 'sword' ? '御剑穿云，贴着河面掠过金色门环。'
    : frame.id === 'cloud' ? '踏上筋斗云，翻过下一道山脊。' : board ? '踏上飞行滑板，贴着河面穿过门环。' : '驾驶战斗机，低空掠过河谷。');
  set('#vehicle-selection-label', '选择飞行器'); set('.condition > span', '机体状态');
  set('#mode-description', `${race.checkpointCount} 座低空门环，六机同场。沿河道手动升降与转向，漏门自动罚时 ${FLIGHT_MISSED_GATE_PENALTY} 秒并继续。`);
  set('#driving-hint', board ? 'W / S 起步脚刹 · A / D 压弯 · 空格 刹滑 · X 站滑 · Q 换脚 · SHIFT 收身 · E / Z 升降 · F 翻滚'
    : 'W / S 加减速 · A / D 转向 · SPACE 上升 · Q 下降 · SHIFT 加速 · R 救援');
  set('#car-spec', `${race.vehicle.type} · ${power} · ${race.vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H`);
  set('#nitro-button .nitro-heading strong', board ? '收身加速 · SHIFT' : '加力推进 · SHIFT');
  document.querySelector('#nitro-button')?.setAttribute('aria-label', board ? '按住 Shift 收身加速，松开后恢复能量' : '飞行加速，按住 Shift，松开后恢复能量');
  set('.gear > small', 'FLIGHT');
  for (const [control, label, key] of [['Ascend', '↑ 上升', board ? 'E' : 'SPACE'], ['Descend', '↓ 下降', board ? 'Z' : 'Q']]) {
    const button = document.querySelector(`.flight-actions [data-control="${control}"]`);
    if (button) {
      button.textContent = `${label} · ${key}`;
      button.setAttribute('aria-label', `按住${label.slice(2)}，快捷键 ${key}`);
    }
  }
  set('.touch-controls [data-control="Space"]', board ? '刹滑' : '上升');
  set('.touch-controls [data-control="ArrowUp"]', race.isMagicRide ? '加速' : board ? '蹬板加速' : '油门');
  set('.touch-controls [data-control="ArrowDown"]', board ? '脚刹' : '减速');
  for (const control of ['Space', 'ArrowDown', 'ArrowUp']) {
    const button = document.querySelector(`.touch-controls [data-control="${control}"]`);
    button?.setAttribute('aria-label', button.textContent ?? '');
  }
  set('#countdown > span', 'READY FOR TAKEOFF?');
  set('#countdown > p', '瞄准金色门环 · 青色圆圈表示航迹已对准');
  document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D ${race.vehicle.type}低空竞速场景`);
}

export function updateFlightHUD(race: Race, cue?: FlightCue) {
  if (!race.isAircraft) return;
  set('#gear', 'FLY');
  const danger = race.airHeight < Math.max(9, 4 - race.flight.verticalSpeed * 0.85);
  const state = race.isMixedJet ? (race.missedCheckpoint ? '漏过检查点 · R 救援' : `离地 ${race.airHeight.toFixed(1)} m · ${race.isFlyingRider ? 'E / Z' : '空格 / Q'} 升降`)
    : race.track.definition.freeRoam && race.airHeight <= (race.track.definition.city ? CITY_CLEARANCE + .1 : 18.1) ? '低空保护 · 自动抬升' : danger ? (race.isFlyingRider ? '贴地危险 · 按 E 拉升' : '贴地危险 · 按 SPACE 拉升')
    : race.position.y >= race.flightCeiling - 1 ? (race.isFlyingRider ? '已达飞行高度上限 · Z 下降' : '已达飞行高度上限 · Q 下降')
    : `离地 ${Math.round(race.airHeight)} m · ${race.flight.verticalSpeed >= 0 ? '↑' : '↓'} ${Math.abs(race.flight.verticalSpeed).toFixed(1)} m/s${race.missedFlightGates ? ` · 漏门 ${race.missedFlightGates} / +${race.missedFlightGates * FLIGHT_MISSED_GATE_PENALTY}s` : ''}`;
  const frame = getAirframe(race.vehicleId);
  set('#drive-state', state + (frame.sweep ? ` · 翼后掠 ${Math.round(airframeWingSweep(frame, race.speed) * 180 / Math.PI)}°` : ''));
  set('#nitro-status', race.phase !== 'racing' ? '开始后可用' : race.boosting ? '飞行加速中 · 松开恢复能量' : '松开 SHIFT 自动充能 · 刹车优先');
  document.querySelectorAll<HTMLButtonElement>('.flight-actions button').forEach(button => { button.disabled = race.phase !== 'racing'; });
  if (race.isMixedJet || race.track.definition.freeRoam) return;
  const index = Math.min(race.splits.length, race.checkpointCount - 1);
  const gate = race.eventId === 'air-obstacles' ? movingFlightGate(race.track, index, race.elapsed) : flightGates(race.track)[index];
  const rise = gate.y - race.position.y;
  const distance = Math.hypot(gate.x - race.position.x, gate.y - race.position.y, gate.z - race.position.z);
  const desired = Math.atan2(-(gate.x - race.position.x), -(gate.z - race.position.z));
  const turn = Math.atan2(Math.sin(desired - race.heading), Math.cos(desired - race.heading));
  const note = document.querySelector('#pace-note');
  note?.classList.toggle('hidden', race.phase !== 'racing'); note?.classList.remove('tight-turn');
  const aligned = (cue?.visible && cue.state === 'aligned') || Math.abs(turn) < Math.atan2(8, Math.max(25, distance));
  set('#pace-arrow', danger ? '↑' : aligned ? '◎' : turn > 0 ? '←' : '→');
  set('#pace-grade', String(race.sector).padStart(2, '0'));
  note?.classList.toggle('pull-up', danger);
  set('#pace-direction', danger ? '贴地危险 · 立即拉升' : `${Math.abs(rise) < 5 ? '保持高度' : rise > 0 ? `上升 ${Math.round(rise)}m` : `下降 ${Math.round(-rise)}m`} · 目标 ${Math.round(gate.y)}m`);
  set('#pace-distance', `${Math.round(distance)} M`);
  const marker = document.querySelector<SVGElement>('#flight-cue');
  marker?.classList.toggle('hidden', !cue?.visible);
  if (marker && cue?.visible) {
    marker.dataset.state = cue.state;
    marker.style.transform = `translate3d(${cue.point.x * 50}vw, ${-cue.point.y * 50}vh, 0)`;
  }
  const last = race.splits.at(-1);
  const result = last && race.totalTime - last.total < 1.05
    ? last.missed ? `漏门  +${FLIGHT_MISSED_GATE_PENALTY} s` : `✓ 通过  ${last.time.toFixed(2)} s` : '';
  set('#flight-result', result);
  note?.classList.toggle('missed', Boolean(last?.missed));
}

export function flightDialog(type: string, race: Race, formatTime: (time: number | null) => string): string | null {
  if (!race.isFlying) return null;
  const disabled = race.phase === 'menu' ? '' : 'disabled';
  const back = '<button class="secondary-button dialog-primary" data-action="close">返回飞行</button>';
  if (type === 'results' && race.crashed) return `<span class="eyebrow">FLIGHT / AIRCRAFT LOST</span><h2>${race.isMagicRide ? '触地坠落' : race.isSkyboard ? '飞行滑板坠毁' : '飞机坠毁'}</h2><p class="dialog-intro">触及地面或水面，本次飞行结束。</p><div class="result-stats"><div><span>已飞航线</span><strong>${Math.floor(race.progress * 100)}%</strong></div><div><span>飞行用时</span><strong>${formatTime(race.totalTime)}</strong></div><div><span>机体状态</span><strong>0%</strong></div></div><p class="driver-tip">本次未完赛，不保存成绩或历史回放。重新出发后，按 ${race.isFlyingRider ? 'E' : 'SPACE'} 抬升，按 ${race.isFlyingRider ? 'Z' : 'Q'} 下降。</p><div class="result-actions"><button class="primary-button" data-action="restart">重新起飞</button><button class="secondary-button" data-action="home">返回主菜单</button></div>`;
  if (type === 'controls') return `<span class="eyebrow">FLIGHT / PILOT BRIEFING</span><h2>看准空门，控制高度。</h2><p class="dialog-intro">与五位飞行员同场低空竞速。金色双环标记下一座目标空门。</p><div class="controls-list">${[
    ...(race.isFlyingRider ? flyingRiderControls : [['W / ↑', '加速前进'], ['S / ↓', '空中减速 · 可以悬停'], ['A / D · ← / →', '快速转弯 · 松开后回平'], ['按住 SPACE', '上升 · 松开后逐渐稳住高度'], ['双击 SPACE', '360° 翻滚 · 默认向右，按住左方向则向左'], ['Q', '下降 · 松开后逐渐稳住高度'], ['SHIFT', '消耗能量加速 · 松开自动充能']]),
    ['R', '救援回航线 · 罚时 5 秒'], ['C', '跟随 / 低位视角'], ['ESC / P', '暂停 / 继续'],
  ].map(([key, action]) => `<div><kbd>${key}</kbd><strong>${action}</strong></div>`).join('')}</div><p class="driver-tip">航线共有 ${race.checkpointCount} 座空门，正确穿过可免罚。每漏过一门自动罚时 ${FLIGHT_MISSED_GATE_PENALTY} 秒，并切换到下一目标，无需掉头补穿；最后一道门也适用。带翼圆圈表示沿当前速度和方向飞到门环时的落点。预计 4 秒内到达时，青色表示能穿过，橙色表示需要调整。移动门按预计到达时的位置判断。飞行器可相互穿越，避免拥挤碰撞。机身触及地面或水面会立即坠毁，本局失败且不保存完赛成绩；最高高度为 ${race.track.definition.flight!.ceiling} 米。触屏使用上升、下降和加速按钮。成绩、机型与地图选择独立保存。</p>${back}`;
  if (type === 'stage') return `<span class="eyebrow">FLIGHT / ${FLIGHT_STAGES.length} AIR COURSES</span><h2>下一站，飞向哪里。</h2><p class="dialog-intro">${disabled ? '当前比赛已暂停；返回主菜单后可切换航线。' : '河谷、峡湾与落日湿地，沿离地约 30–50 米的航线低空穿行。'}</p><div class="catalog-grid">${FLIGHT_STAGES.map(stage => {
    const preview = stagePreview(stage); const selected = stage.id === race.stageId;
    return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" ${disabled} aria-pressed="${selected}" style="--terrain:${stage.theme.ground};--route:${stage.theme.road}"><span class="catalog-top"><span>${stage.number} / ${stage.english}</span><b>${stage.level}</b></span>${preview.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span><span class="catalog-specs">${(preview.length / 1000).toFixed(2)} KM · ${stage.flight!.gates} 座空门 · 直径 ${stage.flight!.radius * 2} M</span><span class="catalog-record">金牌 ${formatTime(preview.length / stage.goldSpeed)} · 当前机型最佳 ${formatTime(bestTime({ ...race, stageId: stage.id, vehicleId: race.vehicleId }))}</span><span class="catalog-choice">${selected ? '已选择 ✓' : '选择此航线 →'}</span></button>`;
  }).join('')}</div><p class="driver-tip">飞行竞赛有独立成绩与影子回放。金色门环为当前目标，漏门自动罚时 ${FLIGHT_MISSED_GATE_PENALTY} 秒并推进到下一门。</p>${back}`;
  if (type === 'garage') return `<span class="eyebrow">FLIGHT / ${AIRCRAFT.length} AIRFRAMES</span><h2>选一架，低空穿行。</h2><p class="dialog-intro">${disabled ? '返回主菜单后可更换飞行器。' : `${AIRCRAFT.length} 款飞行器。飞行滑板、飞毯、筋斗云和飞剑共用滑手操作，E / Z 升降，F 翻滚。长直线试试歼-20 威龙，连续弯道试试苏-35 侧卫。F-14 雄猫的主翼随速度自动展开或后掠。`}</p><div class="catalog-grid">${AIRCRAFT.map(vehicle => {
    const airframe = getAirframe(vehicle.id); const selected = vehicle.id === race.vehicleId;
    return `<button class="catalog-card vehicle-card ${selected ? 'selected' : ''}" data-vehicle="${vehicle.id}" ${disabled} aria-pressed="${selected}"><span class="catalog-top"><span>${airframe.style}</span><b>${airframe.nozzle === 'none' ? 'MAGIC' : airframe.engineX.length === 1 ? 'SINGLE' : 'TWIN'}</b></span>${aircraftThumbnail(vehicle, selected ? race.speed : 0)}<strong>${vehicle.name}</strong><span class="catalog-description">${vehicle.description}</span><span class="catalog-specs">${vehicle.topSpeed * FLIGHT_SPEED_MULTIPLIER} KM/H · 加力 +${FLIGHT_NITRO_SPEED_BONUS_KMH} KM/H</span><span class="catalog-specs">转向 ${Math.round(vehicle.steering * 100)} · 推力 ${Math.round(vehicle.acceleration / 14 * 100)} <small>（FALCON = 100）</small></span><span class="catalog-choice">${selected ? '已选择 ✓' : vehicle.id === 'carpet' ? '乘上飞毯 →' : vehicle.id === 'cloud' ? '踏上筋斗云 →' : vehicle.id === 'sword' ? '御剑起飞 →' : vehicle.id === 'skyboard' ? '踏板起飞 →' : '驾驶这架战斗机 →'}</span></button>`;
  }).join('')}</div>${back}`;
  return null;
}
