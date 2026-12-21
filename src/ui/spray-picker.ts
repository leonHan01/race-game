import { isSprayPattern, pony, sprayPatterns, type SprayPattern } from '../content/spray-patterns';

export function sprayPicker(selected: SprayPattern, photo = true) {
  const choices = Object.entries(sprayPatterns).map(([id, { name, number, base, layers }]) => {
    const art = layers.map(({ fill, path }) => `<path d="${path}" fill="${fill}"/>`).join('');
    const symbol = id === 'endurance' ? `<path d="${pony}" stroke="white" stroke-width="14" fill="none"/>` : '';
    const icon = number ? `<svg viewBox="0 100 1000 316" preserveAspectRatio="none" aria-hidden="true">
      <rect width="1000" height="416" fill="${base}"/>${art}${symbol}
      <rect x="150" y="169" width="252" height="187" fill="${id === 'endurance' ? '#ce0b23' : '#101423'}"/>
      <text x="276" y="322" font-size="169" font-weight="900" text-anchor="middle" fill="white">${number}</text></svg>` : '无';
    return `<button type="button" data-spray="${id}" title="${name}" aria-label="${name}" aria-pressed="${id === selected}">${icon}</button>`;
  });
  return `<div class="spray-picker" role="group" aria-label="喷漆图案">喷漆图案${choices.join('')}
    <span aria-live="polite">${sprayPatterns[selected].name}</span>
    <label data-spray-base${selected === 'none' ? ' hidden' : ''} title="取消勾选后使用自选底漆">
      <input type="checkbox"${photo ? ' checked' : ''}>实拍配色</label></div>`;
}

export function bindSprayPicker(root: HTMLElement, select: (id: SprayPattern, photo: boolean) => void,
  signal?: AbortSignal) {
  const group = root.querySelector<HTMLElement>('.spray-picker');
  if (!group) return;
  const base = group.querySelector<HTMLElement>('[data-spray-base]')!;
  const photo = base.querySelector('input')!;
  photo.addEventListener('change', () => {
    const current = group.querySelector<HTMLElement>('[data-spray][aria-pressed=true]')?.dataset.spray;
    if (isSprayPattern(current)) select(current, photo.checked);
  }, { signal });
  group.addEventListener('click', event => {
    const id = (event.target as Element).closest<HTMLElement>('[data-spray]')?.dataset.spray;
    if (!isSprayPattern(id)) return;
    group.querySelectorAll<HTMLElement>('[data-spray]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.spray === id)));
    group.querySelector('span')!.textContent = sprayPatterns[id].name;
    base.hidden = id === 'none';
    photo.checked = true;
    select(id, true);
  }, { signal });
  // Explicitly choosing a solid colour or team wrap reveals that base again.
  root.querySelector('.livery-picker, #showroom-panel-2')?.addEventListener('click', event => {
    if (!base.hidden && photo.checked && (event.target as Element).closest('button')) photo.click();
  }, { signal });
}
