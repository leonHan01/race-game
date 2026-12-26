import { t, localizePanel } from '../i18n';
import { PUSH_SPEED_LIMIT } from '../simulation/longboard';
import { HAND_BRAKE_SPEED_KMH } from '../simulation/longboard-motion';
import { NITRO_SPEED_BONUS_KMH } from '../simulation/nitro';
import type { Race } from '../simulation/race';
import { stageDrop } from '../content/stages';
import { settings, supportsDownhillStyle } from '../settings';
import { longboardCatalog } from './longboard-catalog';

export function downhillStylePicker() {
  return `<div class="downhill-style" role="group" aria-label="速降画面风格">
    <span>画面风格</span>
    <button data-style-choice="original" aria-pressed="${settings.downhillStyle === 'original'}">
      <svg viewBox="0 0 40 26" aria-hidden="true">
        <circle cx="28" cy="9" r="6" fill="#ffe8a0"/>
        <path fill="#849885" d="M0 19 13 6 22 16 29 12 40 20V26H0Z"/>
        <path fill="#354d46" d="M0 14 16 21 40 15V26H0Z"/>
        <path fill="#e8daba" d="M19 18Q11 21 20 22T14 26H24Q30 23 21 21T19 18"/>
      </svg>原版</button>
    <button data-style-choice="comic" aria-pressed="${settings.downhillStyle === 'comic'}">
      <svg viewBox="0 0 40 26" aria-hidden="true">
        <path fill="#fff6da" d="M0 6 19 13 0 11ZM40 3 21 12 40 7ZM40 20 18 16 40 25Z"/>
        <path fill="#ffdb40" stroke="#14172c" stroke-width="1.6" d="M24 -2 8 16 18 15 13 28 33 9 23 10 32 -2Z"/>
      </svg>热血漫画</button>
    <button data-style-choice="manga" aria-pressed="${settings.downhillStyle === 'manga'}">
      <svg viewBox="0 0 40 26" aria-hidden="true">
        <path fill="#fff" stroke="#111" stroke-width="1.5" d="M-2 22 13 6 21 14 27 10 42 22V28H-2Z"/>
        <path fill="#111" d="M0 21 13 6 9 15 15 12 11 20 21 14 30 19 40 16V26H0Z"/>
        <path fill="#fff" d="M26 15Q12 19 21 21T16 26H27Q32 22 24 20T26 15"/>
        <path stroke="#111" stroke-width="1.5" d="M22 0 20 8M31 0 24 7M40 4 30 8"/>
      </svg>黑白日漫</button>
  </div>`;
}

const set = (selector: string, value: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  value = t(value);
  if (element && element.textContent !== value) element.textContent = value;
};

export function configureLongboardUI(race: Race) {
  const board = race.isLongboard;
  set('#vehicle-selection-label', board ? '长板与服装' : '选择车辆');
  set('#nitro-button .nitro-heading strong', board ? '无限氮气 · SHIFT / G' : '氮气加速 · SHIFT');
  document.querySelector('#nitro-button')?.setAttribute('aria-label', t(board ? '按住按钮或 G 喷射氮气，按住 Shift 同时收身加速' : '氮气加速，按住按钮或 Shift'));
  set('.gear > small', board ? '滑行状态' : '挡位');
  set('.condition > span', board ? '滑手状态' : '车辆状态');
  set('.touch-controls [data-control="Space"]', board ? '刹车' : race.vehicleMode === 'motorcycle' ? '后刹' : '手刹');
  set('.touch-controls [data-control="ArrowDown"]', board ? '脚刹' : '刹车 / 倒车');
  set('.touch-controls [data-control="ArrowUp"]', board ? '蹬地' : '油门');
  for (const control of ['Space', 'ArrowDown', 'ArrowUp']) {
    const button = document.querySelector(`.touch-controls [data-control="${control}"]`);
    if (button) button.setAttribute('aria-label', t(button.textContent ?? ''));
  }
  set('#countdown > span', board ? 'READY TO DROP IN?' : 'READY TO GET DIRTY?');
  set('#countdown > p', board ? '六人速降 · 倒计时结束一起出发。' : '六车同场 · 倒计时结束一起发车。');
  set('#start-button small', board ? 'DROP INTO THE DESCENT' : 'START YOUR ENGINE');
  set('.hero h2', board ? '俯身迎风，一路向下。' : '越过尘土，驶向山野。');
  if (!board) {
    const hint = document.querySelector('#driving-hint');
    if (hint) {
      hint.innerHTML = `<kbd>W</kbd> 油门 <kbd>S</kbd> 刹车 / 倒车 <kbd>A</kbd><kbd>D</kbd> 转向 <kbd>SPACE</kbd> <span data-brake-hint>${race.vehicleMode === 'motorcycle' ? '后刹蓄能' : '漂移蓄能'}</span> <kbd>SHIFT</kbd> 氮气`;
      localizePanel(hint);
    }
    return;
  }
  set('#start-label', '开始速降');
  set('#mode-description', `${stageDrop(race.track.definition)} 米落差，六人同场。从山顶沿公路下山，直道收身，回头弯前减速。`);
  set('#car-spec', `${race.vehicle.type} · ${race.vehicle.weight} KG · 重力驱动`);
  set('#driving-hint', 'W 蹬地　S 脚刹　A / D 压弯　空格 刹滑　Q 换脚　F 俯冲　Shift 收身喷氮　G 仅喷氮');
  document.querySelector('#world')?.setAttribute('aria-label', t(`${race.track.definition.name} 3D 长板竞速场景`));
}

export function longboardDriveState(race: Race) {
  const traffic = race.downhillTraffic;
  if (traffic?.fall) return '撞车 · 即将原地起步';
  if (traffic?.car) {
    const gap = traffic.car.distanceAt(race.elapsed) - race.distance;
    if (gap > 0 && gap < (race.speed + traffic.car.speed) * 3) {
      return traffic.car.lane < 0 ? '左侧来车 · 注意避让' : '右侧来车 · 注意避让';
    }
  }
  if (!race.isLongboard || race.missedCheckpoint || race.wrongWay || Math.abs(race.lane) > race.track.boundaryEdge) return;
  if (race.longboard.switching) return '180° 滑转 · 重心切换';
  if (race.handbrake) return race.longboard.label || '刹滑减速';
  if (race.footbraking) return '脚刹制动';
  if (race.longboard.pose.dive > .5) return race.boosting ? '俯冲 · 氮气加速' : '俯冲滑行';
  if (race.boosting) return race.tucking ? '收身 · 氮气加速' : '氮气加速中';
  if (race.pushing && !race.tucking) return '蹬地起步';
  if (race.isMixed) return race.tucking ? '收身加速' : '动力滑行';
  if (race.isFree) return race.tucking ? '收身滑行' : '自由滑行';
  const grade = Math.abs(race.track.grade(race.distance) * 100).toFixed(1);
  return `${race.tucking ? '收身速降' : '重力滑行'} · 下坡 ${grade}%`;
}

// Tapered katakana silhouettes keep their brush tips even without Japanese fonts.
export function comicLettering() {
  const dakuten = 'M61 2 73 4 78 17 68 16ZM77 0 89 3 92 15 83 14Z';
  const za = `M1 36 17 34 15 16 33 19 32 32 49 30 50 10 66 15 63 28 79 25 76 40 61 41 Q56 79 15 91 Q42 70 47 43 L32 45 31 60 20 64 18 47 4 51Z ${dakuten}`;
  const words = {
    // ゴォッ
    boost: `<path d="M4 26 83 20 70 82 49 88 51 81 1 87 5 68 54 64 60 40 10 47Z ${dakuten}
      M88 42 119 39 117 25 133 27 132 37 148 35 145 47 132 48 132 85 108 75 119 73 119 57 Q106 74 79 80 L109 51 91 54Z"/>`,
    // ザザッ
    slide: `<path d="${za}"/><path transform="translate(78 16) scale(.8)" d="${za}"/>`,
    // ヒュッ
    switch: `<path d="M11 10 33 17 28 42 76 17 82 38 25 54 23 65 Q22 72 78 58 L71 79 Q-2 96 5 67Z
      M96 42 142 36 134 68 151 66 147 78 82 84 86 72 120 69 124 51 99 56Z"/>`,
  };
  const lettering = (action: keyof typeof words, text: string) => `<span class="impact-${action}"><b>${text}</b>
    <svg viewBox="-6 -6 218 106" fill="#080808" stroke="white" stroke-width="5" stroke-linejoin="round" paint-order="stroke fill">
      ${words[action]}
      <path d="M150 49 161 46 165 65ZM164 43 176 41 178 61ZM188 37 205 42 Q192 78 151 88 Q182 66 188 37Z"/>
      <path stroke-width="2" d="M-5 17 51 12 1 21ZM44 95 151 87 71 94ZM138 31 208 19 168 29Z"/>
    </svg></span>`;
  return lettering('boost', '咻!') + lettering('slide', '嚓!') + lettering('switch', '唰!');
}

export function comicAction(race: Race) {
  if (!supportsDownhillStyle(race.mode) || race.phase !== 'racing' || race.spectating ||
      race.downhillTraffic?.fall || race.wrongWay || race.missedCheckpoint) return '';
  // Reuse the three lettering plates for a jump, a rush of air and a skid.
  if (race.mode === 'mtb' ? race.airborne : race.longboard.switching) return 'switch';
  if (race.boosting) return 'boost';
  return race.handbrake && race.driftIntensity > .22 ? 'slide' : '';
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
  if (standup) { standup.disabled = race.phase !== 'racing'; standup.setAttribute('aria-pressed', String(race.longboard.speedChecking)); }
  if (switchButton) switchButton.disabled = race.phase !== 'racing' || race.longboard.switching || race.speed < 3;
  if (race.isFlyingRider) return;
  set('#gear', switchStance ? 'SW' : race.tucking ? '↓' : 'DH');
  const tuckButton = document.querySelector<HTMLButtonElement>('#tuck-button');
  if (tuckButton) { tuckButton.disabled = race.phase !== 'racing'; tuckButton.setAttribute('aria-pressed', String(race.tucking)); }
  const status = race.phase !== 'racing' ? '比赛开始后可用'
    : race.boosting ? '加速中 · 松开停止'
    : race.footbraking || race.handbrake ? '制动或换脚优先'
    : '按住持续加速';
  set('#nitro-status', race.isFree ? status : `${status}　↓ ${Math.round(race.descent)} M`);
}

export function longboardDialog(type: string, race: Race, formatTime: (time: number | null) => string): string | null {
  if (!race.isLongboard) return null;
  const back = '<button class="primary-button dialog-primary" data-action="close">返回速降</button>';
  if (type === 'controls') return `<span class="eyebrow">LONGBOARD / RIDER BRIEFING</span><h2>迎风收身，入弯减速。</h2><p class="dialog-intro">坡度提供动力，双脚控制节奏。六位滑手争夺冲线名次。</p><div class="controls-list">${[
    ['W / ↑', '蹬地起步 · 低速时有效'], ['S / ↓', '脚刹减速 · 按住可停下'], ['A / D · ← / →', '重心压弯 · 深压弯时内手撑地、外手抓板沿'], ['SPACE', '低速站立横刹，高速手刹'], ['X', '站立式 Speed Check · 按住减速'], ['Q', '180° 换脚'], ['F', '按住俯冲，双臂自然后摆'], ['SHIFT', '收身减阻并喷射氮气'], ['G', '只喷射氮气'], ['C', '跟随 / 近距 / 贴身 / 低位'], ['R', '救援回赛道 · 罚时 5 秒'], ['ESC / P', '暂停 / 继续'],
  ].map(([key, action]) => `<div><kbd>${key}</kbd><strong>${action}</strong></div>`).join('')}</div><p class="driver-tip">下坡时松开按键也会自然加速；蹬地只在约 ${Math.round(PUSH_SPEED_LIMIT * 3.6)} km/h 以下有效。直道按住 Shift 收身并喷射氮气。只想加速时按住 G。长板有无限氮气，脚刹、刹滑和换脚时暂停加速。按住空格持续减速，松开收板。时速达到 ${HAND_BRAKE_SPEED_KMH} km/h 时用手刹，内手撑地、外手抓板。低于该速度时自动转为站立横刹，双手离地、板尾横摆。反打方向可以减小板角。X 为站立刹滑，减速较轻。约 11 km/h 以上按 Q 可滑转 180°，前后脚互换，继续沿原方向下坡。<br>脚刹优先于刹滑；两种刹滑及 180° 滑转均优先于蹬地、收身。必须按顺序通过 5 个计时点。沿路肩滑行不会额外减速，撞上护栏才会减速并损失耐久。触屏可组合使用转向、刹车、站立刹滑、收身和氮气按钮，点击「180°」切换站姿。<br>当前板型常规速度上限 ${race.vehicle.topSpeed} km/h，氮气加速时上限提高 ${NITRO_SPEED_BONUS_KMH} km/h。成绩按地图、板型和速降模式单独保存。</p>${back}`;
  if (type === 'garage' || type === 'stage') return longboardCatalog(type, race, formatTime);
  return null;
}
