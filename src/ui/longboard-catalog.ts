import { DOWNHILL_STAGES, stageDrop } from '../content/stages';
import { LONGBOARDS } from '../content/vehicles';
import { riderKits, pantsColors, type RiderGear } from '../content/rider-kits';
import { bestTime, RIDER_OUTFITS, settings, weatherLabel, type RiderOutfit } from '../settings';
import type { Race } from '../simulation/race';
import { stagePreview } from './stage-preview';
import { vehicleThumbnail } from './vehicle-thumbnail';

function gearPreview(gear: RiderGear) {
  return `<g transform="translate(49 10)">
    <path fill="var(--worn-shell, ${gear.helmet})" d="M1 16C-2 -2 21 -6 24 9L23 15 25 20 15 23 12 19 4 19Z"/>
    <path fill="var(--worn-trim, ${gear.helmetStripe})" d="M1 10 15 14 12 17 1 13ZM8 1Q17 0 21 7L17 8Q14 3 8 1Z"/>
    <path fill="#112033" d="M12 9 24 8 25 14 20 16 13 13Z"/>
    <path fill="#90cde2" d="M15 10 23 9 22 11 16 11Z"/>
    <path fill="${gear.shoe}" stroke="#fff5" d="M1 42 2 32 9 33 12 30 17 36 24 39 26 43 22 45H2Z"/>
    <path fill="${gear.helmet}" d="M3 34 9 35 14 41H3Z"/>
    <path fill="${gear.shoeStripe}" d="M2 39 15 36 17 38 3 42Z"/>
    <path fill="#f2f3e9" d="M1 42Q15 44 26 42L25 45Q17 47 1 45Z"/>
  </g>`;
}

export function outfitPicker(label = '滑手服装') {
  const buttons = (Object.keys(RIDER_OUTFITS) as RiderOutfit[]).map(id => {
    const kit = id === 'leathers' ? undefined : riderKits[id];
    const mark = kit?.art.map(([ink, d]) => `<path fill="${ink}" d="${d}"/>`).join('');
    const sleeve = kit ? 'M16 7 6 11 1 21 11 25 16 17H32L37 25 47 21 42 11 32 7Z' : 'M16 7 6 11 0 33 8 35 15 18H33L40 35 48 33 42 11 32 7Z';
    return `<button data-outfit="${id}" aria-pressed="${settings.riderOutfit === id}">
      <svg viewBox="0 0 ${kit ? 76 : 48} 62" aria-hidden="true">
        <g class="${kit ? 'tee-preview' : ''}">
        <path fill="${kit?.sleeve ?? '#e7e4dc'}" d="${sleeve}"/>
        <path fill="${kit?.body ?? '#213340'}" d="M18 5Q24 10 30 5L36 9 34 20 36 39H12L14 20 12 9Z"/>
        <path fill="none" stroke="${kit?.trim ?? '#fb8d3d'}" stroke-width="2" d="M18 6Q24 11 30 6M12 38H36"/>
        ${mark ? `<g transform="translate(14 13) scale(.2)">${mark}</g>` :
          id === 'varsity' ? '<text x="24" y="26" font-size="13" font-weight="900" text-anchor="middle" fill="#fff3d8">27</text>' : ''}
        </g>
        ${kit ? `<g fill="var(--pants, ${kit.shorts})" stroke="#ffffff40">
          <g class="short-cut"><path d="M13 42H35L41 59 26 61 24 50 22 61 7 59Z"/>
            <path fill="none" stroke="${kit.stripe}" stroke-width="2.5" d="M15 43 11 59M33 43 37 59"/></g>
          <g class="long-cut"><path d="M14 33H34L37 61H26L24 41 22 61H11Z"/>
            <path fill="none" stroke="${kit.stripe}" stroke-width="2" d="M16 34 14 60M32 34 34 60"/></g>
        </g>` :
          '<path stroke="#fb8d3d" stroke-width="2" fill="#213340" d="M14 42H34V60H26L24 46 22 60H14Z"/>'}
        ${kit ? gearPreview(kit.gear) : ''}
      </svg><span>${RIDER_OUTFITS[id]}</span></button>`;
  }).join('');
  const colors = Object.entries(pantsColors).map(([id, { name, color }]) =>
    `<label><input type="radio" name="rider-pants-color" value="${id}" ${settings.riderPantsColor === id ? 'checked' : ''}>
      ${color ? `<i style="background:${color}"></i>` : ''}${name}</label>`).join('');
  const color = pantsColors[settings.riderPantsColor].color;
  return `<div class="outfit-picker" role="group" aria-label="${label}" ${color ? `style="--pants:${color}"` : ''}>${buttons}</div>
    <fieldset class="pants-picker"><legend>裤型、颜色与纹身</legend>
      <div class="pants-length">
        <label><input type="radio" name="rider-pants-length" value="short" ${settings.riderPantsLength === 'short' ? 'checked' : ''}>宽松短裤</label>
        <label><input type="radio" name="rider-pants-length" value="long" ${settings.riderPantsLength === 'long' ? 'checked' : ''}>宽松长裤</label>
        <label><input type="checkbox" data-toggle="riderTattoos" ${settings.riderTattoos ? 'checked' : ''}>显示纹身</label>
      </div>${colors}</fieldset>`;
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
    <p class="dialog-intro">${selecting ? 'T 恤可搭配宽松短裤或长裤。自由选择裤色，衣摆和裤腿会随风摆动。' : '当前比赛已暂停；返回主菜单后可更换长板。'}</p>
    <div class="catalog-grid">${LONGBOARDS.map(vehicle => {
      const selected = vehicle.id === race.vehicleId;
      return `<button class="catalog-card vehicle-card ${selected ? 'selected' : ''}" data-vehicle="${vehicle.id}" ${disabled} aria-pressed="${selected}">
        <span class="catalog-top"><span>${vehicle.type}</span><b>GRAVITY</b></span>${vehicleThumbnail(vehicle)}<strong>${vehicle.name}</strong>
        <span class="catalog-description">${vehicle.description}</span><span class="catalog-specs">${vehicle.board!.length.toFixed(2)} M · ${vehicle.weight} KG · 上限 ${vehicle.topSpeed} KM/H</span>
        <span class="vehicle-ratings">${([['转向', vehicle.steering / 1.65], ['抓地', vehicle.grip / 1.55], ['脚刹', vehicle.braking / 6.5]] as const).map(([name, value]) => `<span>${name}<i><em style="width:${Math.min(1, value) * 100}%"></em></i></span>`).join('')}</span>
        <span class="catalog-choice">${selected ? '已选择 ✓' : '使用这块长板 →'}</span></button>`;
    }).join('')}</div><p class="driver-tip">所有板型均支持蹬地、收身、脚刹、低位刹滑、站滑与 180° Switch。更换服装不影响操控和纪录。</p>${back}`;
}
