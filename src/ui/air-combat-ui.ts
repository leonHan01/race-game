import { LOCK_TIME, MISSILE_DELAY, SQUAD, TOTAL_DRONES, WAVES } from '../simulation/air-combat';
import type { FlightCue } from '../render/flight-view';
import type { Race } from '../simulation/race';

export const combatHUD = `<div class="combat-hud">
  <div class="combat-sights" aria-hidden="true">
    <div id="combat-aim"></div>
    ${Array.from({ length: SQUAD }, (_, i) => `<div class="drone-tag" id="drone-${i}"><i></i><span></span></div>`).join('')}
  </div>
  <div id="combat-alert" role="status"></div>
  <div class="combat-actions">
    <button data-control="Fire" aria-label="按住 J 连射"><strong>脉冲机炮 <kbd>J</kbd></strong><small id="gun-state"></small></button>
    <button data-control="Missile" aria-label="锁定后按 K 发射导弹"><strong>导弹 <kbd>K</kbd></strong><small id="missile-state"></small></button>
  </div>
</div>`;

function label(id: string, text: string) {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
}

export function updateCombatHUD(race: Race, cue?: FlightCue) {
  const c = race.challenge.combat!;
  label('event-title', `空战  ${c.wave} / ${WAVES} 波　·　${race.challenge.remaining.toFixed(1)} s`);
  label('event-detail', `击落 ${c.kills}/${TOTAL_DRONES}　机体 ${race.integrity}%　${c.score.toLocaleString()} 分`);
  label('event-notice', c.noticeUntil > race.elapsed ? c.notice : '');
  label('gun-state', c.aligned ? '已对准 · 按住连射' : '按住连射');
  label('missile-state', c.missileDelay ? `冷却 ${c.missileDelay.toFixed(1)} s` : c.locked ? '已锁定 · 发射' :
    c.target >= 0 ? `锁定 ${Math.round(100 * c.lock / LOCK_TIME)}%` : '等待目标');
  const button = document.querySelector<HTMLElement>('[data-control="Missile"]');
  button?.style.setProperty('--charge', `${100 * (1 - c.missileDelay / MISSILE_DELAY)}%`);
  button?.classList.toggle('ready', c.locked && !c.missileDelay);
  document.querySelectorAll<HTMLButtonElement>('.combat-actions button').forEach(b => { b.disabled = race.phase !== 'racing'; });
  if (!cue) return;
  const move = (el: HTMLElement, point: { x: number; y: number }) => {
    el.style.transform = `translate3d(${point.x * 50}vw, ${-point.y * 50}vh, 0)`;
  };
  const aim = document.getElementById('combat-aim')!;
  const aimVisible = Math.abs(cue.point.z) < 1;
  aim.classList.toggle('hidden', !aimVisible);
  if (aimVisible) move(aim, cue.point);
  aim.classList.toggle('aligned', c.aligned);
  let visible = false, nearest = Infinity, hint = '';
  cue.drones.forEach((point, i) => {
    const d = c.drones[i], el = document.getElementById('drone-' + i)!;
    const shown = d.hp > 0 && Math.abs(point.z) < 1 && Math.abs(point.x) < 0.95 && Math.abs(point.y) < 0.9;
    el.classList.toggle('hidden', !shown);
    if (!shown) {
      if (d.hp <= 0 || visible) return;
      const behind = Math.abs(point.z) >= 1;
      const distance = behind ? Number.MAX_VALUE : Math.hypot(point.x, point.y);
      if (distance >= nearest) return;
      nearest = distance;
      if (!behind && Math.abs(point.y) > Math.abs(point.x)) {
        hint = point.y > 0 ? '↑  上升寻找编队' : '↓  下降寻找编队';
      } else {
        const side = (d.x - race.position.x) * Math.cos(race.heading) - (d.z - race.position.z) * Math.sin(race.heading);
        hint = (behind ? side : point.x) < 0 ? '←  向左转寻找编队' : '向右转寻找编队  →';
      }
      return;
    }
    visible = true; move(el, point);
    el.style.setProperty('--health', d.hp + '%');
    el.classList.toggle('locked', c.target === i && c.locked);
    el.classList.toggle('attacking', c.warning?.drone === i);
    const text = c.warning?.drone === i ? '来袭' : c.target === i && c.locked ? '锁定' : '';
    const status = el.querySelector('span')!;
    if (status.textContent !== text) status.textContent = text;
  });
  label('combat-alert', c.warning ? '来袭！改变高度或翻滚' :
    !visible && !c.intermission ? hint : '');
}
