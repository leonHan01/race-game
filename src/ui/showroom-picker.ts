import { localizePanel, t } from '../i18n';
import { featuredBrandCount, showroomBrands, showroomModels, showroomOptions, showroomPaths, type ShowroomFinish } from './showroom-catalog';
import { showroomFilter, showroomSearchKeys } from './showroom-search';
import { satisfactionStore, saveShowroomFlags, showroomFlags } from './showroom-flags';
import { showroomSource, showroomSourceLight } from './showroom-source';
import { vehicleThumbnail } from './vehicle-thumbnail';

export function bindShowroomPicker(root: HTMLDialogElement, signal: AbortSignal,
  select: (finish: ShowroomFinish) => void, resize: () => void) {
  const picker = root.querySelector<HTMLElement>('#showroom-list')!;
  const current = root.querySelector<HTMLButtonElement>('.showroom-current')!;
  const flag = root.querySelector<HTMLButtonElement>('.showroom-flag')!;
  const filter = picker.querySelector<HTMLButtonElement>('.showroom-flag-filter')!;
  const flags = showroomFlags();
  const satisfiedButton = root.querySelector<HTMLButtonElement>('.showroom-satisfied')!;
  const satisfiedFilter = picker.querySelector<HTMLButtonElement>('.showroom-satisfied-filter')!;
  const saveStatus = root.querySelector<HTMLElement>('.showroom-save-status')!;
  const store = satisfactionStore();
  const satisfied = new Set<string>();
  let activeFilter: Set<string> | undefined;
  const search = picker.querySelector<HTMLInputElement>('input')!;
  const results = picker.querySelector<HTMLElement>('.showroom-results')!;
  const empty = results.querySelector<HTMLElement>('[role=status]')!;
  const choices = Array.from(results.querySelectorAll<HTMLButtonElement>('[data-model]'));
  const keys = showroomModels.map(v => showroomSearchKeys(v.id.startsWith('mjx') ? v.name + ' ' + v.id : v.name));
  const tabs = Array.from(picker.querySelectorAll<HTMLButtonElement>('[role=tab]'));
  const panels = Array.from(picker.querySelectorAll<HTMLElement>('[role=tabpanel]'));
  const brandButtons = Array.from(panels[0].querySelectorAll<HTMLButtonElement>('button[aria-pressed]'));
  const more = picker.querySelector<HTMLButtonElement>('.showroom-more')!;
  const extraBrands = picker.querySelector<HTMLElement>('#showroom-more-brands')!;
  let selected: ShowroomFinish;
  let draft: ShowroomFinish;
  let level = 0;
  let visible: HTMLButtonElement[] = [];

  function mark(button: HTMLButtonElement, id: string) {
    const on = flags.has(id);
    const approved = satisfied.has(id);
    button.setAttribute('data-flagged', String(on));
    button.setAttribute('data-satisfied', String(approved));
    button.setAttribute('aria-description', t(approved ? '已标记为满意' : on ? '已标记为不够逼真' : ''));
  }

  function refreshFlags(changed: Set<string>) {
    filter.textContent = t('红灯 ' + flags.size);
    satisfiedFilter.textContent = t('满意 ' + satisfied.size);
    choices.forEach((button, i) => {
      const id = showroomPaths[i].model.id;
      if (changed.has(id)) mark(button, id);
    });
    if (level === 1 && results.hidden && draft) {
      const models = showroomPaths[draft.index].brand.models;
      visible.forEach((button, i) => mark(button, models[i].id));
    }
  }
  refreshFlags(flags);

  function updateFlagButton() {
    const id = showroomPaths[selected.index].model.id;
    flag.setAttribute('aria-pressed', String(flags.has(id)));
    flag.disabled = satisfied.has(id);
    flag.title = t(flag.disabled ? '请先取消「满意」标记' : '标记当前车型不够逼真，再次点击取消');
    satisfiedButton.setAttribute('aria-pressed', String(satisfied.has(id)));
    satisfiedButton.textContent = t(satisfied.has(id) ? '✓ 满意' : '满意');
    mark(current, id);
  }

  let loaded = false;
  async function syncSatisfied(id?: string) {
    satisfiedButton.disabled = true;
    try {
      const ids = id ? await store.save(id, !satisfied.has(id)) : await store.load();
      if (signal.aborted) return;
      loaded = true;
      const changed = new Set([...satisfied, ...ids]);
      satisfied.clear();
      let cleared = false;
      for (const key of ids) {
        satisfied.add(key);
        if (flags.delete(key)) cleared = true;
      }
      if (cleared) saveShowroomFlags(flags);
      saveStatus.hidden = store.project || !satisfied.size;
      saveStatus.textContent = t(store.project ? '' : '满意标记仅保存在此浏览器，未同步到项目。');
      satisfiedButton.title = t(store.project ? '标记当前车型满意，后续跳过优化。再次点击取消' : saveStatus.textContent);
      refreshFlags(changed);
      if (selected) updateFlagButton();
      if (activeFilter && !picker.hidden) searchModels();
    } catch {
      if (signal.aborted) return;
      saveStatus.hidden = false;
      saveStatus.textContent = t(id ? '满意标记保存失败，请重试。' : '满意清单读取失败，点击「满意」重新读取。');
    } finally {
      satisfiedButton.disabled = false;
      if (!signal.aborted) resize();
    }
  }
  void syncSatisfied();
  satisfiedButton.addEventListener('click', () => {
    if (!satisfiedButton.disabled) void syncSatisfied(loaded ? showroomPaths[selected.index].model.id : undefined);
  }, { signal });

  flag.addEventListener('click', () => {
    const id = showroomPaths[selected.index].model.id;
    if (satisfied.has(id)) return;
    if (!flags.delete(id)) flags.add(id);
    const saved = saveShowroomFlags(flags);
    flag.textContent = t(saved ? '不够逼真' : '不够逼真（仅本次）');
    updateFlagButton();
    refreshFlags(new Set([id]));
    if (activeFilter && !picker.hidden) searchModels();
  }, { signal });

  function visibleBrands() {
    if (more.hidden) return brandButtons;
    const buttons = brandButtons.slice(0, featuredBrandCount);
    buttons.push(more);
    if (!extraBrands.hidden) buttons.push(...brandButtons.slice(featuredBrandCount));
    return buttons;
  }

  function collapse() {
    picker.hidden = true;
    current.setAttribute('aria-expanded', 'false');
    current.focus();
    resize();
  }

  function commit(finish: ShowroomFinish) {
    const fromSearch = !results.hidden && !activeFilter;
    if (finish !== selected || finish !== draft) select(finish);
    else if (fromSearch) {
      draft = selected;
      show(level, false);
    }
    if (fromSearch) tabs[level].focus();
  }

  function labelTab(tab: HTMLButtonElement, label: string) {
    tab.querySelector('strong')!.textContent = t(label);
    tab.title = t(label);
  }

  function show(next: number, focusTab = true) {
    level = next;
    activeFilter = undefined;
    filter.setAttribute('aria-pressed', 'false');
    satisfiedFilter.setAttribute('aria-pressed', 'false');
    search.value = '';
    results.hidden = true;
    const { brand, model } = showroomPaths[draft.index];
    const labels = [brand.name, model.name, draft.name];
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === level));
      tab.tabIndex = i === level ? 0 : -1;
      labelTab(tab, labels[i]);
      panels[i].hidden = i !== level;
    });
    const panel = panels[level];
    if (level === 1) {
      panel.innerHTML = brand.models.map(item => {
        const vehicle = showroomModels[item.finishes[0].index];
        return `<button aria-pressed="${item === model}">
          ${vehicleThumbnail(vehicle)}${showroomSourceLight(vehicle)}<span>${item.name}</span><b>${item.finishes.length} 款涂装</b></button>`;
      }).join('');
      localizePanel(panel);
    } else if (level === 2) {
      panel.innerHTML = showroomOptions(draft.index).map(item => `<button aria-pressed="${item === draft}">
        ${item.color ? `<i style="background:${item.color}"></i>` : vehicleThumbnail(showroomModels[item.index])}<span>${item.name}</span></button>`).join('');
      localizePanel(panel);
    }
    if (level === 0) {
      brandButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(showroomBrands[i] === brand)));
      visible = visibleBrands();
    } else visible = Array.from(panel.querySelectorAll<HTMLButtonElement>('button'));
    if (level === 1) visible.forEach((button, i) => mark(button, brand.models[i].id));
    panel.scrollTop = 0;
    resize();
    if (focusTab) tabs[level].focus();
  }

  picker.querySelector('.showroom-collapse')!.addEventListener('click', collapse, { signal });
  current.addEventListener('click', () => {
    if (!picker.hidden) return collapse();
    picker.hidden = false;
    current.setAttribute('aria-expanded', 'true');
    draft = selected;
    show(0);
  }, { signal });
  tabs.forEach((tab, i) => tab.addEventListener('click', () => show(i), { signal }));
  panels.forEach(panel => panel.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button) return;
    if (button === more) {
      extraBrands.hidden = !extraBrands.hidden;
      more.setAttribute('aria-expanded', String(!extraBrands.hidden));
      visible = visibleBrands();
      resize();
      return;
    }
    const i = level === 0 ? brandButtons.indexOf(button) : visible.indexOf(button);
    if (i < 0) return;
    const { brand } = showroomPaths[draft.index];
    if (level === 0) {
      if (showroomBrands[i] !== brand) draft = showroomBrands[i].models[0].finishes[0];
      show(1);
    } else if (level === 1) {
      commit(brand.models[i].finishes[0]);
    } else commit(showroomOptions(draft.index)[i]);
  }, { signal }));

  // Search results may identify a specific edition rather than the entire model.
  choices.forEach((button, i) => button.addEventListener('click', () =>
    commit(showroomPaths[i].finishes[0]), { signal }));
  function searchModels() {
    if (!activeFilter && !search.value.trim()) return show(level, false);
    panels[level].hidden = true;
    results.hidden = false;
    const matches = showroomFilter(search.value);
    const seen = new Set<string>();
    visible = choices.filter((button, i) => {
      const id = showroomPaths[i].model.id;
      button.hidden = !matches(keys[i]) || (!!activeFilter && (!activeFilter.has(id) || seen.has(id)));
      if (activeFilter && !button.hidden) seen.add(id);
      return !button.hidden;
    });
    empty.textContent = t(activeFilter === flags && !flags.size ? '还没有红灯标记，点击「不够逼真」即可添加'
      : activeFilter === satisfied && !satisfied.size ? '还没有满意标记，点击「满意」即可添加' : '没有匹配的车辆');
    empty.hidden = visible.length > 0;
    results.scrollTop = 0;
    resize();
  }
  search.addEventListener('input', searchModels, { signal });
  function toggleFilter(ids: Set<string>) {
    activeFilter = activeFilter === ids ? undefined : ids;
    filter.setAttribute('aria-pressed', String(activeFilter === flags));
    satisfiedFilter.setAttribute('aria-pressed', String(activeFilter === satisfied));
    searchModels();
  }
  filter.addEventListener('click', () => toggleFilter(flags), { signal });
  satisfiedFilter.addEventListener('click', () => toggleFilter(satisfied), { signal });

  return {
    update(finish: ShowroomFinish) {
      if (selected) choices[selected.index].setAttribute('aria-pressed', 'false');
      const { brand, model } = showroomPaths[finish.index];
      const previous = draft && showroomPaths[draft.index];
      selected = draft = finish;
      updateFlagButton();
      if (!picker.hidden) {
        // Update in place so the active list keeps its focus and scroll position.
        if (activeFilter) {
          labelTab(tabs[0], brand.name);
          labelTab(tabs[1], model.name);
          labelTab(tabs[2], finish.name);
        } else if (level === 1 && results.hidden && previous?.brand === brand) {
          labelTab(tabs[1], model.name);
          labelTab(tabs[2], finish.name);
          visible.forEach((button, i) => button.setAttribute('aria-pressed', String(brand.models[i] === model)));
        } else if (level === 2 && results.hidden && previous?.model === model) {
          labelTab(tabs[2], finish.name);
          const options = showroomOptions(finish.index);
          visible.forEach((button, i) => button.setAttribute('aria-pressed', String(options[i] === finish)));
        } else show(level, false);
      }
      const choice = choices[finish.index];
      choice.setAttribute('aria-pressed', 'true');
      current.innerHTML = choice.innerHTML;
      const vehicle = showroomModels[finish.index];
      const source = showroomSource(vehicle);
      current.setAttribute('aria-label', t('选择欣赏车辆，当前为 ' + vehicle.name + (source ? '，' + source : '')));
    },
    handleKey(event: KeyboardEvent) {
      const { key, target } = event;
      if (picker.hidden || !picker.contains(target as Node)) return false;
      if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        collapse();
        return true;
      }
      if (target !== search && (key === '[' || key === ']')) return false;
      event.stopPropagation();
      const tab = tabs.indexOf(target as HTMLButtonElement);
      if (target === search && key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) (results.hidden ? choices[selected.index] : visible[0])?.click();
      } else if ((target === search || tab >= 0) && (key === 'ArrowDown' || key === 'ArrowUp')) {
        event.preventDefault();
        visible.at(key === 'ArrowDown' ? 0 : -1)?.focus();
      } else if (tab >= 0 && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) {
        event.preventDefault();
        show(key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 :
          (tab + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length);
      } else {
        const i = visible.indexOf(target as HTMLButtonElement);
        if (i < 0) return true;
        const last = visible.length - 1;
        const next = key === 'Home' ? 0 : key === 'End' ? last :
          key === 'ArrowUp' || key === 'ArrowLeft' ? i - 1 :
          key === 'ArrowDown' || key === 'ArrowRight' ? Math.min(last, i + 1) : null;
        if (next !== null) {
          event.preventDefault();
          (visible[next] ?? (results.hidden ? tabs[level] : search)).focus();
        }
      }
      return true;
    },
  };
}
