import { PUSH_SPEED_LIMIT } from '../simulation/longboard';
import { NITRO_SPEED_BONUS_KMH } from '../simulation/nitro';
import type { Race } from '../simulation/race';
import { stageDrop } from '../content/stages';
import { longboardCatalog } from './longboard-catalog';

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element && element.textContent !== value) element.textContent = value;
};

export function configureLongboardUI(race: Race) {
  const board = race.isLongboard;
  set('#vehicle-selection-label', board ? '长板与服装' : '选择车辆');
  set('#nitro-button .nitro-heading strong', board ? '氮气加速 · G' : '氮气加速 · SHIFT');
  document.querySelector('#nitro-button')?.setAttribute('aria-label', board ? '氮气加速，按住按钮或 G' : '氮气加速，按住按钮或 Shift');
  set('.gear > small', board ? 'RIDE' : 'GEAR');
  set('.condition > span', board ? '滑手状态' : '车辆状态');
  set('.touch-controls [data-control="Space"]', board ? '刹车' : race.vehicleMode === 'motorcycle' ? '后刹' : '手刹');
  set('.touch-controls [data-control="ArrowDown"]', board ? '脚刹' : '刹车 / 倒车');
  set('.touch-controls [data-control="ArrowUp"]', board ? '蹬地' : '油门');
  for (const control of ['Space', 'ArrowDown', 'ArrowUp']) {
    const button = document.querySelector(`.touch-controls [data-control="${control}"]`);
    if (button) button.setAttribute('aria-label', button.textContent ?? '');
  }
  set('#countdown > span', board ? 'READY TO DROP IN?' : 'READY TO GET DIRTY?');
  set('#countdown > p', board ? '六人速降 · 倒计时结束一起出发。' : '六车同场 · 倒计时结束一起发车。');
  set('#start-button small', board ? 'DROP INTO THE DESCENT' : 'START YOUR ENGINE');
  set('.hero h2', board ? '俯身迎风，一路向下。' : '越过尘土，驶向山野。');
  if (!board) {
    const hint = document.querySelector('#driving-hint');
    if (hint) hint.innerHTML = `<kbd>W</kbd> 油门 <kbd>S</kbd> 刹车 / 倒车 <kbd>A</kbd><kbd>D</kbd> 转向 <kbd>SPACE</kbd> <span data-brake-hint>${race.vehicleMode === 'motorcycle' ? '后刹蓄能' : '漂移蓄能'}</span> <kbd>SHIFT</kbd> 氮气`;
    return;
  }
  set('#start-label', '开始速降');
  set('#mode-description', `${stageDrop(race.track.definition)} 米落差，六人同场。从山顶沿公路下山，直道收身，回头弯前减速。`);
  set('#car-spec', `${race.vehicle.type} · ${race.vehicle.weight} KG · 重力驱动`);
  set('#driving-hint', 'W 蹬地　S 脚刹　A / D 压弯　空格 刹滑　Q 换脚　Shift 收身　G 氮气');
  document.querySelector('#world')?.setAttribute('aria-label', `${race.track.definition.name} 3D 长板竞速场景`);
}

export function longboardDriveState(race: Race) {
  const traffic = race.downhillTraffic;
  if (traffic?.fall) return traffic.fall.cause === 'rail' ? '撞上护栏 · 即将原地起步' : '撞车 · 即将原地起步';
  if (traffic?.car) {
    const gap = traffic.car.distanceAt(race.elapsed) - race.distance;
    if (gap > 0 && gap < (race.speed + traffic.car.speed) * 3) {
      return traffic.car.lane < 0 ? '左侧来车 · 注意避让' : '右侧来车 · 注意避让';
    }
  }
  if (!race.isLongboard || race.missedCheckpoint || race.wrongWay || Math.abs(race.lane) > race.track.roadWidth / 2 - 0.3) return;
  if (race.longboard.switching) return '180° 滑转 · 重心切换';
  if (race.handbrake) return race.longboard.label || '刹滑减速';
  if (race.footbraking) return '脚刹制动';
  if (race.boosting) return race.tucking ? '收身 · 氮气加速' : '氮气加速中';
  if (race.pushing && !race.tucking) return '蹬地起步';
  if (race.isMixed) return race.tucking ? '收身加速' : '动力滑行';
  const grade = Math.abs(race.track.grade(race.distance) * 100).toFixed(1);
  return `${race.tucking ? '收身速降' : '重力滑行'} · 下坡 ${grade}%`;
}

export function updateLongboardHUD(race: Race) {
  if (!race.isBoard) return;
  set('#longboard-stance', race.longboard.stance === 'switch' ? 'SWITCH' : 'REGULAR');
  const switchStance = race.longboard.stance === 'switch';
  const { carve } = race.longboard.pose;
  const rail = carve * (switchStance ? -1 : 1) < 0 ? '板中' : '板头';
  const planted = Math.abs(carve) > .82 && !race.longboard.switching && !race.footbraking && race.longboard.style !== 'standup';
  const flyingAction = race.isFlyingRider && (race.longboard.switching ? '180° 换脚' : race.footbraking ? '脚刹'
    : race.handbrake ? race.longboard.label : race.pushing ? '蹬腿起步' : planted ? (race.isMagicRide ? '俯身压弯' : '压弯抓板') : race.tucking ? '收身' : '');
  set('#longboard-action', flyingAction || (planted
    ? (carve > 0 ? '右手撑地 · 左手抓' : '左手撑地 · 右手抓') + rail
    : switchStance ? '右脚在前' : '左脚在前'));
  const standup = document.querySelector<HTMLButtonElement>('#standup-button');
  const switchButton = document.querySelector<HTMLButtonElement>('#switch-button');
  if (standup) { standup.disabled = race.phase !== 'racing'; standup.setAttribute('aria-pressed', String(race.longboard.style === 'standup')); }
  if (switchButton) switchButton.disabled = race.phase !== 'racing' || race.longboard.switching || race.speed < 3;
  if (race.isFlyingRider) return;
  set('#gear', switchStance ? 'SW' : race.tucking ? '↓' : 'DH');
  const tuckButton = document.querySelector<HTMLButtonElement>('#tuck-button');
  if (tuckButton) { tuckButton.disabled = race.phase !== 'racing'; tuckButton.setAttribute('aria-pressed', String(race.tucking)); }
  const status = race.phase !== 'racing' ? '比赛开始后可用'
    : race.boosting ? '加速中 · 松开停止'
    : race.nitroCharging ? '刹滑蓄能中 +'
    : race.footbraking || race.handbrake ? '制动或换脚优先'
    : race.nitro <= 0 ? '刹滑补充氮气' : '按住加速 · 刹滑补充';
  set('#nitro-status', `${status}　↓ ${Math.round(race.descent)} M`);
}

export function longboardDialog(type: string, race: Race, formatTime: (time: number | null) => string): string | null {
  if (!race.isLongboard) return null;
  const back = '<button class="primary-button dialog-primary" data-action="close">返回速降</button>';
  if (type === 'controls') return `<span class="eyebrow">LONGBOARD / RIDER BRIEFING</span><h2>迎风收身，入弯减速。</h2><p class="dialog-intro">坡度提供动力，双脚控制节奏。六位滑手争夺冲线名次。</p><div class="controls-list">${[
    ['W / ↑', '蹬地起步 · 低速时有效'], ['S / ↓', '脚刹减速 · 按住可停下'], ['A / D · ← / →', '重心压弯 · 深压弯时内手撑地、外手抓板沿'], ['SPACE', '刹车 · 每次随机选手刹或横刹'], ['X', '站立式 Speed Check · 按住减速'], ['Q', '180° 换脚'], ['SHIFT', '收身降低风阻 · 松开恢复站姿'], ['G', '按住氮气加速 · 刹滑补充氮气'], ['C', '跟随 / 低位视角'], ['R', '救援回赛道 · 罚时 5 秒'], ['ESC / P', '暂停 / 继续'],
  ].map(([key, action]) => `<div><kbd>${key}</kbd><strong>${action}</strong></div>`).join('')}</div><p class="driver-tip">下坡时松开按键也会自然加速；蹬地只在约 ${Math.round(PUSH_SPEED_LIMIT * 3.6)} km/h 以下有效。直道按住 Shift 收身，可同时按住 G 加速。起步氮气满槽，约可持续 4 秒。脚刹、刹滑和换脚时暂停消耗。每次按空格随机选定手刹或横刹，按住持续减速，松开收板。手刹时内手撑地，外手抓板，低速时逐渐抬手。横刹时屈膝推出板尾，双手离地。反打方向可以减小板角。X 为站立刹滑，减速较轻。约 11 km/h 以上按 Q 可滑转 180°，前后脚互换，继续沿原方向下坡。<br>脚刹优先于刹滑；两种刹滑及 180° 滑转均优先于蹬地、收身。必须按顺序通过 5 个计时点，驶离柏油路会大幅减速并损失状态。触屏可组合使用转向、刹车、站立刹滑、收身和氮气按钮，点击「180°」切换站姿。<br>当前板型常规速度上限 ${race.vehicle.topSpeed} km/h，氮气加速时上限提高 ${NITRO_SPEED_BONUS_KMH} km/h。成绩按地图、板型和速降模式单独保存。</p>${back}`;
  if (type === 'garage' || type === 'stage') return longboardCatalog(type, race, formatTime);
  return null;
}
