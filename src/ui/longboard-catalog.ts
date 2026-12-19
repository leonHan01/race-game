import { DOWNHILL_STAGES, stageDrop } from '../content/stages';
import { LONGBOARDS } from '../content/vehicles';
import { bestTime, RIDER_OUTFITS, settings, weatherLabel } from '../settings';
import type { Race } from '../simulation/race';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

export function outfitPicker() {
  const buttons = Object.entries(RIDER_OUTFITS).map(([id, name]) => {
    const leather = id === 'leathers', alpine = id === 'alpine';
    const sleeve = leather ? 'M16 7 6 11 0 33 8 35 15 18H33L40 35 48 33 42 11 32 7Z' : 'M16 7 6 11 1 21 11 25 16 17H32L37 25 47 21 42 11 32 7Z';
    return `<button data-outfit="${id}" aria-pressed="${settings.riderOutfit === id}">
      <svg viewBox="0 0 48 44" aria-hidden="true">
        <path fill="${leather ? '#e7e4dc' : alpine ? '#269293' : '#193446'}" d="${sleeve}"/>
        <path fill="${leather ? '#213340' : alpine ? '#fff3d8' : '#e7472b'}" d="M18 5Q24 10 30 5L36 9 34 20 36 39H12L14 20 12 9Z"/>
        ${alpine ? '<circle cx="24" cy="20" r="6" fill="#fa682f"/><path fill="#123344" d="M15 25 20 19 22 21 25 16 33 25Z"/>' :
          '<text x="24" y="26" font-size="13" font-weight="900" text-anchor="middle" fill="#fff3d8">27</text>'}
        ${leather ? '<path stroke="#fb8d3d" stroke-width="2" fill="none" d="M13 10 18 14H30L35 10M14 30H34"/>' : ''}
      </svg>${name}</button>`;
  }).join('');
  return `<div class="outfit-picker" role="group" aria-label="滑手服装">${buttons}</div>`;
}

/** Catalogues are built on demand; only the selected course gets a 3D scene. */
export function longboardCatalog(type: 'stage' | 'garage', race: Race, formatTime: (time: number | null) => string) {
  const selecting = race.phase === 'menu';
  const disabled = selecting ? '' : 'disabled';
  const back = `<button class="secondary-button dialog-primary" data-action="close">${selecting ? '返回出发区' : '返回速降'}</button>`;
  if (type === 'stage') return `<span class="eyebrow">DOWNHILL / ${DOWNHILL_STAGES.length} ROUTES</span><h2>从山顶滑到谷底。</h2>
    <p class="dialog-intro">${selecting ? '沿双黄线盘山公路连续下坡。留意弯道外侧的黄黑导向牌，在回头弯前减速。' : '当前比赛已暂停；返回主菜单后可切换速降地图。'}</p>
    <div class="catalog-grid">${DOWNHILL_STAGES.map(stage => {
      const track = stagePreview(stage);
      const selected = stage.id === race.stageId;
      const best = bestTime({ difficulty: race.difficulty, autoThrottle: race.autoThrottle, stageId: stage.id, vehicleId: race.vehicleId, mode: 'downhill' });
      return `<button class="catalog-card ${selected ? 'selected' : ''}" data-stage="${stage.id}" ${disabled} aria-pressed="${selected}" style="--terrain:${stage.theme.ground};--route:${stage.theme.road}">
        <span class="catalog-top"><span>${stage.number} / ${stage.english}</span><b>${stage.level}</b></span>
        ${track.html}<strong>${stage.name}</strong><span class="catalog-description">${stage.description}</span>
        <span class="catalog-specs">${(track.length / 1000).toFixed(2)} KM · 落差 ${stageDrop(stage)} M · ${stage.roadWidth} 米路宽</span>
        <span class="catalog-record">${stage.surface} · ${weatherLabel(stage)}</span><span class="catalog-record">金牌 ${formatTime(track.length / stage.goldSpeed)} · 当前长板最佳 ${formatTime(best)}</span>
        <span class="catalog-choice">${selected ? '已选择 ✓' : '选择此路线 →'}</span></button>`;
    }).join('')}</div><p class="driver-tip">每条路线设有 5 个顺序计时点。纪录按地图、长板型号、难度和自动蹬地设置分别保存。</p>${back}`;
  return `<span class="eyebrow">DOWNHILL EQUIPMENT / ${LONGBOARDS.length} BOARDS</span><h2>长板与服装</h2>
    <p class="dialog-intro">${selecting ? '挑选服装和长板。短袖会随风摆动，涂装可搭配头盔、护具与板面。' : '当前比赛已暂停；返回主菜单后可更换长板。'}</p>
    <div class="catalog-grid">${LONGBOARDS.map(vehicle => {
      const selected = vehicle.id === race.vehicleId;
      return `<button class="catalog-card vehicle-card ${selected ? 'selected' : ''}" data-vehicle="${vehicle.id}" ${disabled} aria-pressed="${selected}">
        <span class="catalog-top"><span>${vehicle.type}</span><b>GRAVITY</b></span>${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong>
        <span class="catalog-description">${vehicle.description}</span><span class="catalog-specs">${vehicle.board!.length.toFixed(2)} M · ${vehicle.weight} KG · 上限 ${vehicle.topSpeed} KM/H</span>
        <span class="vehicle-ratings">${([['转向', vehicle.steering / 1.65], ['抓地', vehicle.grip / 1.55], ['脚刹', vehicle.braking / 6.5]] as const).map(([name, value]) => `<span>${name}<i><em style="width:${Math.min(1, value) * 100}%"></em></i></span>`).join('')}</span>
        <span class="catalog-choice">${selected ? '已选择 ✓' : '使用这块长板 →'}</span></button>`;
    }).join('')}</div><p class="driver-tip">所有板型均支持蹬地、收身、脚刹、低位刹滑、站滑与 180° Switch。更换服装不影响操控和纪录。</p>${back}`;
}
