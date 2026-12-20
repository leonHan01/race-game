import { helmetIds, helmets, type HelmetId } from '../content/helmets';
import { riderKits } from '../content/rider-kits';
import type { VehicleMode } from '../content/vehicles';
import { LIVERIES, riderMode, settings, smokeSides } from '../settings';

function matchingPaint(mode: VehicleMode) {
  const gear = mode === 'longboard' && settings.riderOutfit !== 'leathers' ? riderKits[settings.riderOutfit].gear : undefined;
  const livery = LIVERIES[settings.livery];
  return { shell: gear?.helmet ?? livery.color, trim: gear?.helmetStripe ?? livery.accent };
}

export function refreshHelmetPaint(dialog: HTMLElement) {
  const picker = dialog.querySelector<HTMLElement>('.helmet-picker');
  if (!picker) return;
  const mode = picker.dataset.rider === 'longboard' ? 'longboard' : 'motorcycle';
  const paint = matchingPaint(mode);
  picker.style.setProperty('--auto-shell', paint.shell);
  picker.style.setProperty('--auto-trim', paint.trim);
  const selected = helmets[settings.helmets[mode].style];
  picker.parentElement?.style.setProperty('--worn-shell', selected.shell);
  picker.parentElement?.style.setProperty('--worn-trim', selected.trim);
}

function preview(id: HelmetId) {
  return `<svg viewBox="0 0 116 80" aria-hidden="true">
    <defs><linearGradient id="lens-${id}" x2="0" y2="1">
      <stop stop-color="#152041"/><stop offset=".42" stop-color="#75f3ff"/><stop offset=".74" stop-color="#6653db"/><stop offset="1" stop-color="#101326"/>
    </linearGradient>
    <pattern id="chevron-${id}" width="6" height="10" patternUnits="userSpaceOnUse">
      <rect width="6" height="10" fill="#09368e"/>
      <path d="M0 0L3 3L6 0M0 3L3 6L6 3" stroke="#2af4df" stroke-width="2" fill="none"/>
      <path d="M0 5L3 8L6 5" stroke="white" fill="none"/>
    </pattern></defs>
    <path fill="var(--shell)" stroke="#fff6" d="M30 62Q12 35 38 23Q63 10 82 29L87 40 84 51 92 66 76 75 57 63Z"/>
    <path fill="#091725" opacity=".55" d="M25 51 57 57 77 68 90 63 92 66 76 75 57 63 30 62Z"/>
    <path fill="var(--trim)" d="M18 34 56 43 45 48 25 44ZM29 51 44 54 50 58 34 56ZM62 21Q77 22 84 35L77 36Z"/>
    <path fill="#fff" opacity=".24" d="M32 32Q46 15 68 23L55 25Z"/>
    <g class="helmet-tails" fill="none" stroke-width="4">
      <rect x="18" y="20" width="15" height="7" rx="3" fill="#111827" transform="rotate(36 18 20)"/>
      <rect x="27" y="24" width="5" height="10" rx="2" fill="#c7d6e3" transform="rotate(36 27 24)"/>
      <path d="M19 23C8 25 14 54 2 69" stroke="#101421"/>
      <path d="M19 23C11 29 16 52 7 65" stroke="#b22c78"/>
      <path d="M19 23C13 30 19 57 11 73" stroke="#2958d7"/>
      <path d="M19 23C16 32 23 52 16 67" stroke="url(#chevron-${id})"/>
      <path d="M19 23C20 35 27 56 21 72" stroke="#d9f829"/>
    </g>
    <path fill="url(#lens-${id})" stroke="#101725" stroke-width="2.5" d="M58 39 85 34 90 48 79 55 60 49Z"/>
    <path stroke="#fff" opacity=".72" stroke-width="1.6" d="M65 42 84 39"/>
    <circle fill="#152735" stroke="var(--trim)" stroke-width="2" cx="58" cy="45" r="4"/>
    <path d="M75 59 85 56 88 62 79 65Z" fill="#101725"/>
  </svg>`;
}

export function helmetPicker(vehicle: VehicleMode) {
  const mode = riderMode(vehicle);
  if (mode === 'car') return '';
  const choice = settings.helmets[mode], match = matchingPaint(mode);
  return `<section class="helmet-picker" data-rider="${mode}" aria-label="选择头盔" style="--auto-shell:${match.shell};--auto-trim:${match.trim}">
    <div class="helmet-heading"><strong>头盔与特效</strong>
      <label><input type="checkbox" name="helmet-ribbons" ${choice.ribbons ? 'checked' : ''}>显示飘带 <small>含同类 AI</small></label>
      <div class="helmet-smoke-controls" role="group" aria-label="头盔口部彩烟，仅自己">
        <span>头盔口部彩烟</span>
        ${smokeSides.map(side => {
          const { enabled, color } = settings.helmetSmoke[mode][side];
          const label = side === 'left' ? '左侧' : '右侧';
          return `<div class="helmet-smoke-side">
            <label><input type="checkbox" name="helmet-smoke" data-side="${side}" ${enabled ? 'checked' : ''}>${label}</label>
            <input type="color" name="helmet-smoke-color" data-side="${side}" value="${color}" aria-label="${label}彩烟颜色">
          </div>`;
        }).join('')}
        <small>仅自己</small>
      </div>
    </div>
    <div class="helmet-styles">${helmetIds.map(id => {
      const style = helmets[id];
      return `<label style="--shell:${style.shell || 'var(--auto-shell)'};--trim:${style.trim || 'var(--auto-trim)'}">
        <input type="radio" name="helmet-style" value="${id}" ${id === choice.style ? 'checked' : ''}>
        ${preview(id)}<span>${style.name}</span></label>`;
    }).join('')}</div>
  </section>`;
}
