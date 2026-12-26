import test from 'node:test';
import assert from 'node:assert/strict';
import { preferredLanguage, recordKey, saveSettings, settings } from '../src/settings.ts';
import { bindShell, english, localizePanel, t } from '../src/i18n/index.ts';
import { showroomFilter, showroomSearchKeys } from '../src/ui/showroom-search.ts';
import { showroomModels, showroomPage } from '../src/ui/showroom-ui.ts';
import { competitionDialog } from '../src/ui/competition-ui.ts';
import { ghostLegend, UI } from '../src/ui/ui.ts';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { LONGBOARDS } from '../src/content/vehicles.ts';
import { STAGES, DOWNHILL_STAGES, MTB_STAGES } from '../src/content/stages.ts';
import { FREE_MAPS } from '../src/content/free-maps.ts';
import { MINI_STAGE } from '../src/content/mini.ts';
import { HOME_STAGE } from '../src/content/mini-home.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import type { Race } from '../src/simulation/race.ts';

test('language defaults, validation and persistence leave race records alone', async () => {
  assert.equal(preferredLanguage(undefined, 'en-GB'), 'en');
  assert.equal(preferredLanguage('invalid', 'zh-TW'), 'zh-CN');
  assert.equal(preferredLanguage('en', 'zh-CN'), 'en');
  assert.equal(preferredLanguage('zh-CN', 'en-US'), 'zh-CN');
  assert.equal(preferredLanguage(null, 'fr'), 'zh-CN');
  const before = settings.language, key = recordKey(settings);
  let saved = '';
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    setItem(name: string, value: string) { assert.equal(name, 'dustline-settings'); saved = value; },
    getItem(name: string) { return name === 'dustline-settings' ? saved : null; },
  } });
  try {
    settings.language = 'en';
    saveSettings();
    const restored = await import('../src/settings.ts?language-test');
    assert.equal(restored.settings.language, 'en');
    assert.equal(recordKey(settings), key);
    assert.equal(restored.settings.vehicleId, settings.vehicleId);
  } finally {
    settings.language = before;
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('localize and restore shell text, metadata and labels without changing selection values', () => {
  const before = settings.language;
  const button = { nodeValue: '选择玩法' }, language = { nodeValue: '简体中文', parentElement: { hasAttribute: () => true } };
  const label = { value: '游戏设置', nodeValue: '游戏设置' }, value = { value: '汽车', nodeValue: '汽车' };
  const root = {
    querySelectorAll: () => [{ getAttributeNode: (name: string) => name === 'aria-label' ? label : name === 'value' ? value : null }],
  } as unknown as Element;
  const doc = {
    documentElement: { lang: '' }, title: '', querySelector: () => null,
    createTreeWalker() {
      const nodes = [button, language];
      return { nextNode: () => nodes.shift() };
    },
  };
  Object.assign(globalThis, { document: doc, NodeFilter: { SHOW_TEXT: 4 } });
  try {
    const render = bindShell(root);
    settings.language = 'en';
    render();
    assert.equal(doc.documentElement.lang, 'en');
    assert.equal(button.nodeValue, 'Choose mode');
    assert.equal(language.nodeValue, '简体中文');
    assert.equal(label.nodeValue, 'Game settings');
    assert.equal(value.nodeValue, '汽车');
    settings.language = 'zh-CN';
    render();
    assert.equal(doc.documentElement.lang, 'zh-CN');
    assert.equal(button.nodeValue, '选择玩法');
    assert.equal(label.nodeValue, '游戏设置');
    button.nodeValue = '开始赛段';
    settings.language = 'en';
    localizePanel(root);
    assert.equal(button.nodeValue, 'Start stage');
  } finally {
    settings.language = before;
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'NodeFilter');
  }
});

test('English covers current maps, vehicles, event choices and showroom content', () => {
  const texts: string[] = [];
  for (const stage of [...STAGES, ...DOWNHILL_STAGES, ...MTB_STAGES, ...FLIGHT_STAGES, ...FREE_MAPS, MINI_STAGE, HOME_STAGE]) {
    texts.push(stage.name, stage.description, stage.surface, stage.level, stage.weather);
  }
  for (const vehicle of [...showroomModels, ...LONGBOARDS, ...AIRCRAFT]) {
    texts.push(vehicle.name, vehicle.type, vehicle.description);
    if (vehicle.engineSound) texts.push(vehicle.engineSound.name);
  }
  const menu = competitionDialog('events', { phase: 'menu', mode: 'classic', eventId: 'race' } as Race, String)!;
  texts.push(...(menu + showroomPage()).split(/[<>"]/));
  for (const text of texts) assert.doesNotMatch(english(text), /\p{Script=Han}/u, text);
  assert.equal(english('布加迪 威龙'), 'Bugatti Veyron');
  assert.equal(english('J-20 · 歼-20 威龙'), 'J-20 · Mighty Dragon');
});

test('search accepts English, Chinese and pinyin without renaming saved models', () => {
  const car = showroomModels.find(v => v.id === 'veyron')!;
  const keys = showroomSearchKeys(car.name);
  for (const term of ['Bugatti Veyron', '布加迪', 'bujiadi', 'bjd']) assert.ok(showroomFilter(term)(keys), term);
  assert.equal(car.name, '布加迪 威龙');
});

test('live HUD values, keyboard hints and ghost times survive both languages', () => {
  const before = settings.language;
  try {
    const runs = [{ totalTime: 8, duration: 8 }] as Parameters<typeof ghostLegend>[0];
    settings.language = 'en';
    assert.equal(t('经典竞速 / 松岭山道 · 宝马 M4'), 'Classic race / Pine Ridge · BMW M4');
    assert.equal(t('左弯 3 · 100 M'), 'Left 3 · 100 M');
    assert.equal(t('松开 SHIFT 自动充能 · 刹车优先'), 'Release Shift to recharge · Braking');
    assert.match(ghostLegend(runs, 9), /Ghost #1 · 00:08.00 · Finished/);
    settings.language = 'zh-CN';
    assert.equal(t('左弯 3 · 100 M'), '左弯 3 · 100 M');
    assert.match(ghostLegend(runs, 9), /历史第 1 名 · 00:08.00 · 已完赛/);
  } finally { settings.language = before; }
});

test('language selector updates the open settings dialog and preserves the paused session', () => {
  const before = settings.language;
  const race = Object.freeze({ mode: 'classic', motorized: true, eventId: 'race', phase: 'paused', difficulty: 'medium' }) as Race;
  const heading = { nodeValue: '' };
  let change = () => {}, focusCount = 0;
  const select = {
    id: 'language-setting', value: '',
    addEventListener(_: string, listener: () => void) { change = listener; },
    focus() { focusCount++; },
  };
  const content = {
    html: '', querySelectorAll: () => [],
    set innerHTML(html: string) {
      this.html = html;
      heading.nodeValue = html.match(/<h2>(.*?)<\/h2>/)![1];
    },
  };
  const ui = Object.assign(Object.create(UI.prototype), {
    dialog: {
      open: true, dataset: {}, querySelector: () => select,
      querySelectorAll: (s: string) => s === 'select' ? [select] : [],
    },
    get: (id: string) => id === 'dialog-content' ? content : { classList: { add() {} } },
    setSelection(current: Race) { assert.equal(current, race); },
    onSetting(key: string) { assert.equal(key, 'language'); },
    updateSound() {}, updateRecording() {}, refreshShell() {},
    recording: ['paused', 4], ghostTimes: [], mapMarkers: new Map(),
  });
  const globals = { document: { createTreeWalker() {
    const nodes = [heading];
    return { nextNode: () => nodes.shift() };
  } }, NodeFilter: { SHOW_TEXT: 4 }, localStorage: { setItem() {} } };
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  try {
    for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value });
    settings.language = 'zh-CN';
    ui.openDialog('settings', race);
    assert.match(content.html, /id="language-setting"/);
    assert.match(content.html, /车辆破损.*data-toggle="vehicleDamage" checked/);
    assert.equal(english('车辆破损'), 'Vehicle damage');
    select.value = 'en';
    change();
    assert.equal(heading.nodeValue, 'Driving preferences');
    assert.match(content.html, /value="en" lang="en" selected/);
    select.value = 'zh-CN';
    change();
    assert.equal(heading.nodeValue, '驾驶偏好');
    assert.equal(focusCount, 2);
    assert.equal(ui.dialog.dataset.page, 'settings');
  } finally {
    settings.language = before;
    for (const key of Object.keys(globals)) {
      if (originals[key]) Object.defineProperty(globalThis, key, originals[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
