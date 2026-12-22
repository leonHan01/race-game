import { caliperColors, isCaliperColor, isRimColor, isRimStyle, rimColors, rims } from '../content/rims';
import type { VehicleId } from '../content/vehicles';
import { saveSettings, settings } from '../settings';

function palette(part: 'rim' | 'caliper', label: string, colors: typeof rimColors | typeof caliperColors) {
  return `<div class="rim-colors" role="group" aria-label="${label}颜色">${label}
    <button type="button" data-${part}-color="default" title="恢复${label}原色">原色</button>
    ${Object.entries(colors).map(([id, { name, hex }]) =>
      `<button type="button" data-${part}-color="${id}" aria-label="${name}" title="${label} · ${name}" style="--swatch:${hex}"></button>`).join('')}
    <output data-${part}-name></output>
  </div>`;
}

export function rimPicker() {
  return `<div class="rim-picker" role="group" aria-label="轮毂与刹车卡钳" title="为当前车辆单独保存轮毂和卡钳颜色">
    <div class="rim-shapes">轮毂造型<button type="button" data-rim="stock" title="恢复原厂轮毂造型">原厂</button>
    ${Object.entries(rims).map(([id, { name, count, color, outline }]) => {
      const points = outline.map(([x, y]) => x + ',' + -y).join(' ');
      return `<button type="button" data-rim="${id}" aria-label="${name}" title="${name}">
        <svg aria-hidden="true" viewBox="-112 -112 224 224" fill="var(--rim-color, ${color})">
          <circle r="99" fill="#151e27" stroke="var(--rim-color, ${color})" stroke-width="12"/>
          ${Array.from({ length: count }, (_, i) => `<polygon points="${points}" transform="rotate(${i * 360 / count})"/>`).join('')}
          <circle r="24"/><circle r="11" fill="#151e27"/>
        </svg></button>`;
    }).join('')}
    <span aria-live="polite"></span></div>
    <div class="wheel-paints">
      ${palette('rim', '轮毂', rimColors)}
      ${palette('caliper', '卡钳', caliperColors)}
    </div></div>`;
}

export function bindRimPicker(root: HTMLElement, changed: () => void, signal?: AbortSignal) {
  const picker = root.querySelector<HTMLElement>('.rim-picker')!;
  const buttons = picker.querySelectorAll<HTMLButtonElement>('[data-rim]');
  const swatches = picker.querySelectorAll<HTMLButtonElement>('[data-rim-color]');
  const calipers = picker.querySelectorAll<HTMLButtonElement>('[data-caliper-color]');
  let vehicle: VehicleId;
  function update(id: VehicleId) {
    vehicle = id;
    const style = settings.rims[id];
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.rim === (style ?? 'stock')));
    picker.querySelector('span')!.textContent = style ? rims[style].name : '原厂轮毂';
    const color = settings.rimColors[id];
    for (const swatch of swatches) swatch.setAttribute('aria-pressed', String(swatch.dataset.rimColor === (color ?? 'default')));
    picker.querySelector('[data-rim-name]')!.textContent = color ? rimColors[color].name : '原色';
    picker.style.setProperty('--rim-color', color ? rimColors[color].hex : '');
    const caliper = settings.caliperColors[id];
    for (const button of calipers) button.setAttribute('aria-pressed', String(button.dataset.caliperColor === (caliper ?? 'default')));
    picker.querySelector('[data-caliper-name]')!.textContent = caliper ? caliperColors[caliper].name : '原色';
  }
  function commit() {
    update(vehicle);
    saveSettings();
    changed();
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
  return update;
}
