import { t } from '../i18n';
import { headlightColors, isHeadlightColor, supportsHeadlightColor } from '../content/headlight-colors';
import { caliperColors, isCaliperColor, isRimColor, isRimStyle, rimColors, rims, type RimDesign } from '../content/rims';
import type { VehicleId } from '../content/vehicles';
import { saveSettings, settings } from '../settings';

function palette(part: 'rim' | 'caliper' | 'headlight', label: string, colors: Record<string, { name: string; hex: string }>) {
  return `<div class="rim-colors" data-palette="${part}" role="group" aria-label="${label}颜色">${label}
    <button type="button" data-${part}-color="default" title="恢复${label}原色">原色</button>
    ${Object.entries(colors).map(([id, { name, hex }]) =>
      `<button type="button" data-${part}-color="${id}" aria-label="${name}" title="${label} · ${name}" style="--swatch:${hex}"></button>`).join('')}
    <output data-${part}-name></output>
  </div>`;
}

function rimButton(id: string, { name, count, color, outline, windows, inspiration, crossed, beadlock, vane }: RimDesign) {
  const contour = (points: RimDesign['outline']) =>
    'M' + points.map(([x, y]) => Math.round(x * 10) / 10 + ',' + Math.round(-y * 10) / 10).join(' ') + 'Z';
  const spoke = contour(outline) + (windows ?? []).map(contour).join('');
  const blade = vane ? `<path d="${contour(vane.outline)}" transform="rotate(${vane.angle})" fill="var(--rim-color, ${vane.color})"/>` : '';
  const title = inspiration ? `${name} · 灵感来自 ${inspiration}` : name;
  const ring = beadlock ? `<circle r="89" fill="none" stroke="var(--rim-color, #d5c5ab)" stroke-width="17"/>
    <circle r="89" fill="none" stroke="#363e48" stroke-width="7" stroke-dasharray="8 26.95"/>` : '';
  return `<button type="button" data-rim="${id}" aria-label="${name}" title="${title}">
    <svg aria-hidden="true" viewBox="-112 -112 224 224" fill="var(--rim-color, ${color})" fill-rule="evenodd">
      <circle r="99" fill="#151e27" stroke="var(--rim-color, ${color})" stroke-width="12"/>
      ${Array.from({ length: count }, (_, i) => `<g transform="rotate(${i * 360 / count})">
        ${blade}<path d="${spoke}"/>${crossed ? `<path d="${spoke}" transform="scale(-1 1)"/>` : ''}</g>`).join('')}
      ${ring}
      <circle r="24"/><circle r="11" fill="#151e27"/>
    </svg></button>`;
}

export function rimPicker() {
  return `<div class="rim-picker" role="group" aria-label="车辆配件与配色" title="为当前车辆单独保存外观设置">
    <div class="rim-shapes">
      <div>轮毂造型<span aria-live="polite"></span></div>
      <button type="button" data-rim="stock" title="恢复原厂轮毂造型">原厂</button>
      ${Object.entries(rims).map(([id, design]) => rimButton(id, design)).join('')}
    </div>
    <div class="wheel-paints">
      ${palette('rim', '轮毂', rimColors)}
      ${palette('caliper', '卡钳', caliperColors)}
      ${palette('headlight', '前灯', headlightColors)}
    </div></div>`;
}

export function bindRimPicker(root: HTMLElement, changed: (part: 'wheels' | 'headlight') => void, signal?: AbortSignal) {
  const picker = root.querySelector<HTMLElement>('.rim-picker')!;
  const buttons = picker.querySelectorAll<HTMLButtonElement>('[data-rim]');
  const swatches = picker.querySelectorAll<HTMLButtonElement>('[data-rim-color]');
  const calipers = picker.querySelectorAll<HTMLButtonElement>('[data-caliper-color]');
  const headlights = picker.querySelectorAll<HTMLButtonElement>('[data-headlight-color]');
  const headlightRow = picker.querySelector<HTMLElement>('[data-palette="headlight"]')!;
  let vehicle: VehicleId;
  function update(id: VehicleId) {
    vehicle = id;
    const style = settings.rims[id];
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.rim === (style ?? 'stock')));
    picker.querySelector('span')!.textContent = t(style ? rims[style].name : '原厂轮毂');
    const color = settings.rimColors[id];
    for (const swatch of swatches) swatch.setAttribute('aria-pressed', String(swatch.dataset.rimColor === (color ?? 'default')));
    picker.querySelector('[data-rim-name]')!.textContent = t(color ? rimColors[color].name : '原色');
    picker.style.setProperty('--rim-color', color ? rimColors[color].hex : '');
    const caliper = settings.caliperColors[id];
    for (const button of calipers) button.setAttribute('aria-pressed', String(button.dataset.caliperColor === (caliper ?? 'default')));
    picker.querySelector('[data-caliper-name]')!.textContent = t(caliper ? caliperColors[caliper].name : '原色');
    headlightRow.hidden = !supportsHeadlightColor(id);
    const light = settings.headlightColors[id];
    for (const button of headlights) button.setAttribute('aria-pressed', String(button.dataset.headlightColor === (light ?? 'default')));
    picker.querySelector('[data-headlight-name]')!.textContent = t(light ? headlightColors[light].name : '原色');
  }
  function commit(part: 'wheels' | 'headlight' = 'wheels') {
    update(vehicle);
    saveSettings();
    changed(part);
  }
  for (const button of buttons) button.addEventListener('click', () => {
    const style = button.dataset.rim;
    if (style === 'stock') delete settings.rims[vehicle];
    else if (isRimStyle(style)) settings.rims[vehicle] = style;
    else return;
    commit();
  }, { signal });
  for (const swatch of swatches) swatch.addEventListener('click', () => {
    const color = swatch.dataset.rimColor;
    if (color === 'default') delete settings.rimColors[vehicle];
    else if (isRimColor(color)) settings.rimColors[vehicle] = color;
    else return;
    commit();
  }, { signal });
  for (const button of calipers) button.addEventListener('click', () => {
    const color = button.dataset.caliperColor;
    if (color === 'default') delete settings.caliperColors[vehicle];
    else if (isCaliperColor(color)) settings.caliperColors[vehicle] = color;
    else return;
    commit();
  }, { signal });
  for (const button of headlights) button.addEventListener('click', () => {
    if (headlightRow.hidden) return;
    const color = button.dataset.headlightColor;
    if (color === 'default') delete settings.headlightColors[vehicle];
    else if (isHeadlightColor(color)) settings.headlightColors[vehicle] = color;
    else return;
    commit('headlight');
  }, { signal });
  return update;
}
