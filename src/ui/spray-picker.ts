import { localizePanel, t } from '../i18n';
import { isPaintChoice, sharedById, sharedWraps, type PaintChoice } from '../content/shared-wraps';
import { showroomFilter, showroomSearchKeys } from './showroom-search';
import { isSprayPattern, pony, sprayPatterns } from '../content/spray-patterns';
import { chargingBull, isCollectionSpray, pony64 } from '../content/collection-sprays';

// Compact versions of the most recognisable marks. Keep the picker as SVG
// so browsing the collection doesn't allocate any vehicle textures.
function spraySymbol(id: string) {
  switch (id) {
    case 'endurance':
    case 'pony64':
      return `<path d="${id === 'pony64' ? pony64 : pony}" stroke="white" stroke-width="14" fill="none"/>`;
    case 'daytona':
    case 'summit':
      return `<path d="${chargingBull}" transform="translate(${id === 'summit' ? -50 : 0} 0)" fill="#db0f2c" stroke="white" stroke-width="9"/>`;
    case 'bubble':
      return '<text x="456" y="304" font-size="120" font-weight="900" fill="#0042b4">BWT</text>';
    case 'glacier':
      return '<text x="442" y="310" font-size="110" font-style="italic" font-weight="900" fill="#c80423">DENSO</text>';
    case 'orbit':
      return '<path d="M475 255a57 57 0 1 0 114 0a57 57 0 1 0 -114 0M563 284a49 49 0 1 0 98 0a49 49 0 1 0 -98 0M773 195a58 58 0 1 0 116 0a58 58 0 1 0 -116 0" fill="none" stroke="#ff674e" stroke-width="12"/>';
    case 'dakar':
      return [300,367,434,501].map(x => `<circle cx="${x}" cy="262" r="53" fill="none" stroke="white" stroke-width="13"/>`).join('');
    case 'heritage':
      return '<circle cx="697" cy="273" r="86" fill="#ec1833" stroke="white" stroke-width="10"/><rect x="575" y="248" width="244" height="50" fill="#092352"/>';
    case 'dex':
      return '<text x="442" y="321" font-size="135" font-style="italic" font-weight="900" transform="rotate(-9 442 321)" fill="white">DEX</text>';
    case 'silverstar':
      return '<path fill="#555b70" d="M484 354L887 124H1000V308L686 322Z"/>' +
        [654,751,848,945].map((x,i) => `<path transform="translate(${x} ${285-i*20}) scale(${.52+i*.2})" fill="white" d="M0 -64L12 -6L56 32L0 12L-56 32L-12 -6Z"/>`).join('');
    default: return '';
  }
}

const whiteBadges = new Set(['glacier','acid','panther','tricolore','prism','orchid','claw','orbit','brooklands','corsa','outback']);
const dtmBadges = new Set(['bubble','alpina','ember']);
function swatchNumber(id: string, number: string) {
  if (!number) return '';
  const dtm = dtmBadges.has(id);
  const light = dtm || whiteBadges.has(id) || id === 'heritage' || id === 'mclhy' || id === 'hex';
  const red = ['endurance','daytona','heart','pony64','hybrid919'].includes(id);
  const green = ['dex','sunset','champagne'].includes(id);
  const background = light ? 'white' : red ? '#ce0b23' : green ? '#12824a' : '#101423';
  let badge = `<rect x="135" y="169" width="282" height="187" fill="${background}" stroke="#101423" stroke-width="5"/>`;
  if (dtm) badge += '<path d="M135 169H417V202H135Z" fill="#00815a"/><path d="M135 328H417V356H135Z" fill="#ffca18"/>';
  if (id === 'mclhy' || id === 'heritage') badge = '<ellipse cx="276" cy="262" rx="114" ry="112" fill="white"/>';
  if (id === 'hex') badge = '<path d="M120 262L190 170H367L427 262L367 354H190Z" fill="#e2e4e5" stroke="#151621" stroke-width="10"/>';
  const ink = id === 'mclhy' ? '#224832' : light ? '#101423' : 'white';
  return badge + `<text x="276" y="${dtm ? 312 : 320}" font-size="${dtm ? 132 : number.length === 3 ? 146 : 169}" font-weight="900" text-anchor="middle" fill="${ink}">${number}</text>`;
}

export function sprayPicker(selected: PaintChoice, photo = true) {
  const classic: string[] = [], collection: string[] = [];
  const shared = sharedById.has(selected);
  const showNew = selected === 'none' || isCollectionSpray(selected);
  const classicOpen = !shared && !showNew;
  let off = '';
  for (const [id, { name, number, base, layers }] of Object.entries(sprayPatterns)) {
    const art = layers.map(({ fill, path }) => `<path d="${path}" fill="${fill}"/>`).join('');
    const symbol = spraySymbol(id);
    const plaque = swatchNumber(id,number);
    const icon = id === 'none' ? '无' : `<svg viewBox="0 100 1000 316" preserveAspectRatio="none" aria-hidden="true">
      <rect width="1000" height="416" fill="${base}"/>${art}${symbol}${plaque}</svg>`;
    const button = `<button type="button" data-spray="${id}" title="${name}" aria-label="${name}" aria-pressed="${id === selected}">${icon}</button>`;
    if (id === 'none') off = button;
    else if (isCollectionSpray(id)) collection.push(button);
    else classic.push(button);
  }
  return `<div class="spray-picker" data-active-spray="${selected}" role="group" aria-label="喷漆图案">
    <div class="spray-controls">喷漆图案${off}
      <span aria-live="polite">${choiceName(selected)}</span>
      <label data-spray-base${selected === 'none' || shared ? ' hidden' : ''} title="取消勾选后使用自选底漆">
        <input type="checkbox"${photo ? ' checked' : ''}>实拍配色</label>
      <div class="spray-sets">
        <button type="button" data-spray-set="new" aria-expanded="${showNew}">新涂装 · ${collection.length}</button>
        <button type="button" data-spray-set="classic" aria-expanded="${classicOpen}">经典涂装 · ${classic.length}</button>
        <button type="button" data-spray-set="shared" aria-expanded="${shared}">专属涂装 · ${sharedWraps.length}</button>
      </div>
    </div>
    <div class="spray-options" data-set="classic"${classicOpen ? '' : ' hidden'}>${classic.join('')}</div>
    <div class="spray-options" data-set="new"${showNew ? '' : ' hidden'}>${collection.join('')}</div>
    <div class="shared-wraps" data-set="shared"${shared ? '' : ' hidden'}>
      <div class="wrap-tools">
        <input type="search" data-wrap-search placeholder="搜索来源车型、涂装名或车号" aria-label="搜索专属涂装" autocomplete="off">
        <select data-wrap-kind aria-label="涂装来源">
          <option value="">全部</option><option value="edition">特别版</option><option value="team">车队</option>
        </select>
        <button type="button" data-wrap-page="-1" aria-label="上一页涂装">‹</button>
        <output aria-live="polite"></output>
        <button type="button" data-wrap-page="1" aria-label="下一页涂装">›</button>
      </div>
      <div class="wrap-cards"></div>
    </div>
  </div>`;
}

function choiceName(id: PaintChoice) {
  if (isSprayPattern(id)) return sprayPatterns[id].name;
  const wrap = sharedById.get(id)!;
  return wrap.team ? wrap.source.name + ' · ' + wrap.label : wrap.source.name;
}

// Only insert thumbnails for the current page. Browsing doesn't load the
// full-size atlas or create the donor vehicle.
function bindSharedWraps(panel: HTMLElement, current: () => string) {
  const input = panel.querySelector<HTMLInputElement>('[data-wrap-search]')!;
  const kind = panel.querySelector<HTMLSelectElement>('[data-wrap-kind]')!;
  const cards = panel.querySelector<HTMLElement>('.wrap-cards')!;
  const keys = sharedWraps.map(({source,team}) =>
    showroomSearchKeys(team ? `${source.name} ${team.name} ${team.team} ${team.number}` : source.name));
  const size = 6;
  let page = Math.max(0,Math.floor(sharedWraps.findIndex(w => w.id === current())/size));
  function draw() {
    const matches = showroomFilter(input.value);
    const list = sharedWraps.filter((item,i) => item.id.startsWith(kind.value) && matches(keys[i]));
    const pages = Math.ceil(list.length/size);
    page = Math.max(0,Math.min(page,pages-1));
    panel.querySelector('output')!.textContent = `${pages ? page+1 : 0}/${pages}`;
    panel.querySelectorAll<HTMLButtonElement>('[data-wrap-page]').forEach(button => {
      button.disabled = Number(button.dataset.wrapPage) < 0 ? !page : page+1 >= pages;
    });
    cards.innerHTML = list.slice(page*size,page*size+size).map(({id,source,label,team}) => {
      const model = source.name.split(' · ')[0];
      const preview = team ? `<i style="background:${team.color}">${team.number}</i>`
        : `<img src="/editions/${source.id}.png" alt="" decoding="async">`;
      return `<button type="button" data-spray="${id}" aria-pressed="${current() === id}"
        title="${model} · ${label}" aria-label="${model} · ${label}">${preview}<b>${label}<small>${model}</small></b></button>`;
    }).join('') || '<small>没有匹配的涂装</small>';
    localizePanel(cards);
  }
  input.addEventListener('input', () => { page = 0; draw(); });
  kind.addEventListener('change', () => { page = 0; draw(); });
  panel.querySelectorAll<HTMLButtonElement>('[data-wrap-page]').forEach(button => {
    button.addEventListener('click', () => { page += Number(button.dataset.wrapPage); draw(); });
  });
  draw();
}

export function bindSprayPicker(root: HTMLElement, select: (id: PaintChoice, photo: boolean) => void,
  signal?: AbortSignal) {
  const group = root.querySelector<HTMLElement>('.spray-picker');
  if (!group) return;
  const base = group.querySelector<HTMLElement>('[data-spray-base]')!;
  const photo = base.querySelector('input')!;
  const current = () => group.dataset.activeSpray ?? 'none';
  let sharedBound = false;
  const openShared = () => {
    if (sharedBound) return;
    bindSharedWraps(group.querySelector<HTMLElement>('.shared-wraps')!,current);
    sharedBound = true;
  };
  if (sharedById.has(current())) openShared();
  const choose = (id: PaintChoice) => {
    group.dataset.activeSpray = id;
    group.querySelectorAll<HTMLElement>('[data-spray]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.spray === id)));
    group.querySelector('span')!.textContent = t(choiceName(id));
    base.hidden = id === 'none' || sharedById.has(id);
    photo.checked = true;
    select(id, true);
  };
  photo.addEventListener('change', () => {
    const id = current();
    if (isSprayPattern(id)) select(id,photo.checked);
  }, { signal });
  group.addEventListener('click', event => {
    const set = (event.target as Element).closest<HTMLElement>('[data-spray-set]')?.dataset.spraySet;
    if (set) {
      group.querySelectorAll<HTMLElement>('[data-spray-set]').forEach(button =>
        button.setAttribute('aria-expanded', String(button.dataset.spraySet === set)));
      group.querySelectorAll<HTMLElement>('[data-set]').forEach(panel => panel.hidden = panel.dataset.set !== set);
      if (set === 'shared') openShared();
      return;
    }
    const id = (event.target as Element).closest<HTMLElement>('[data-spray]')?.dataset.spray;
    if (isPaintChoice(id)) choose(id);
  }, { signal });
  // Full liveries include their own base. A deliberate finish choice clears
  // one, while an ordinary spray stays layered above the chosen paint.
  root.querySelector('.livery-picker, #showroom-panel-2')?.addEventListener('click', event => {
    if (!(event.target as Element).closest('button')) return;
    if (sharedById.has(current())) choose('none');
    else if (!base.hidden && photo.checked) photo.click();
  }, { signal });
  return choose;
}
