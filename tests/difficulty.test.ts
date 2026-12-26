import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as freeRoam from '../src/content/free-roam.ts';
import * as helmets from '../src/content/helmets.ts';
import * as driverHelmet from '../src/content/driver-helmet-choice.ts';
import * as headlights from '../src/content/headlight-colors.ts';
import * as rims from '../src/content/rims.ts';
import * as riderKits from '../src/content/rider-kits.ts';
import * as landscapes from '../src/content/landscapes.ts';
import * as difficulties from '../src/content/difficulties.ts';
import * as mixed from '../src/content/mixed.ts';
import * as events from '../src/content/events.ts';
import * as flightStages from '../src/content/flight-stages.ts';
import * as stages from '../src/content/stages.ts';
import * as sharedWraps from '../src/content/shared-wraps.ts';
import * as vehicles from '../src/content/vehicles.ts';
import * as aircraft from '../src/content/aircraft.ts';
import { aiDifficultySetting, difficultySetting } from '../src/ui/ui.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';

const settingsCode = ts.transpileModule(readFileSync(new URL('../src/settings.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function storedSettings(saved: unknown, values = new Map<string, string>()) {
  values.set('dustline-settings', JSON.stringify(saved));
  const imports: Record<string, unknown> = {
    './content/driver-helmet-choice': driverHelmet, './content/headlight-colors': headlights, './content/rims': rims,
    './content/free-roam': freeRoam,
    './content/shared-wraps': sharedWraps,
    './content/helmets': helmets, './content/rider-kits': riderKits,
    './content/landscapes': landscapes, './content/difficulties': difficulties, './content/stages': stages, './content/vehicles': vehicles,
    './content/flight-stages': flightStages,
    './content/aircraft': aircraft,
    './content/events': events, './content/mixed': mixed,
  };
  const context = vm.createContext({ exports: {}, require: (id: string) => imports[id], localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  } });
  vm.runInContext(settingsCode, context);
  return { module: context.exports as typeof import('../src/settings.ts'), values };
}

test('downhill style defaults to original, persists, and shares times between styles', () => {
  const { module, values } = storedSettings({ mode: 'downhill' });
  assert.equal(module.settings.downhillStyle, 'original');
  assert.equal(storedSettings({ downhillStyle: 'other' }).module.settings.downhillStyle, 'original');
  const key = module.recordKey(module.settings);
  for (const style of ['comic', 'manga', 'original'] as const) {
    module.settings.downhillStyle = style;
    module.saveSettings();
    const reloaded = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
    assert.equal(reloaded.downhillStyle, style);
    assert.equal(module.recordKey(reloaded), key);
  }
});

test('vehicle damage defaults on for old or invalid preferences and saves both choices', () => {
  const { module, values } = storedSettings({});
  assert.equal(module.settings.vehicleDamage, true);
  assert.equal(storedSettings({ vehicleDamage: 'false' }).module.settings.vehicleDamage, true);
  for (const enabled of [false, true]) {
    module.settings.vehicleDamage = enabled;
    module.saveSettings();
    const saved = JSON.parse(values.get('dustline-settings')!);
    assert.equal(saved.vehicleDamage, enabled);
    assert.equal(storedSettings(saved).module.settings.vehicleDamage, enabled);
  }
});

test('rider tattoos default on and retain an explicit opt-out across saves', () => {
  const { module, values } = storedSettings({});
  assert.equal(module.settings.riderTattoos, true);
  assert.equal(storedSettings({ riderTattoos: 'false' }).module.settings.riderTattoos, true);
  for (const enabled of [false, true]) {
    module.settings.riderTattoos = enabled;
    module.saveSettings();
    const saved = JSON.parse(values.get('dustline-settings')!);
    assert.equal(saved.riderTattoos, enabled);
    assert.equal(storedSettings(saved).module.settings.riderTattoos, enabled);
  }
});

test('helmet and streamer preferences save separately and recover from older or invalid saves', () => {
  const { module, values } = storedSettings({});
  assert.equal(module.settings.helmets.longboard.style, 'match');
  assert.equal(module.settings.helmets.motorcycle.ribbons, true);
  const smoke = module.settings.helmetSmoke;
  assert.equal(smoke.longboard.left.enabled, false);
  assert.equal(smoke.longboard.right.enabled, false);
  assert.equal(smoke.longboard.right.color, '#32d8ff');
  smoke.longboard.right = { enabled: true, color: '#eecc11' };
  smoke.longboard.left = { enabled: true, color: '#121212' };
  smoke.motorcycle.left = { enabled: true, color: '#712df6' };
  module.settings.helmets.longboard = { style: 'fox', ribbons: false };
  module.settings.helmets.motorcycle = { style: 'trail', ribbons: true };
  module.saveSettings();
  const saved = JSON.parse(values.get('dustline-settings')!);
  const { helmets: restored, helmetSmoke } = storedSettings(saved).module.settings;
  assert.equal(helmetSmoke.longboard.right.color, '#eecc11');
  assert.equal(helmetSmoke.longboard.left.color, '#121212');
  assert.equal(helmetSmoke.motorcycle.left.color, '#712df6');
  assert.equal(helmetSmoke.longboard.right.enabled, true);
  assert.equal(helmetSmoke.motorcycle.right.enabled, false);
  assert.equal(helmetSmoke.motorcycle.left.enabled, true);
  const migrated = storedSettings({ waistSmoke: helmetSmoke }).module.settings.helmetSmoke;
  assert.deepEqual(JSON.parse(JSON.stringify(migrated)), saved.helmetSmoke);
  const old = storedSettings({ waistSmoke: { longboard: true, motorcycle: 'false' },
    waistSmokeColor: { longboard: '#123456', motorcycle: 'unknown' } }).module.settings.helmetSmoke;
  assert.equal(old.longboard.right.color, '#123456');
  assert.equal(old.longboard.right.enabled, true);
  assert.equal(old.longboard.left.enabled, false);
  assert.equal(old.motorcycle.right.enabled, false);
  assert.equal(old.motorcycle.right.color, '#32d8ff');
  const broken = storedSettings({ waistSmoke: { motorcycle: { left: { enabled: 'false', color: 'oops' } } } });
  assert.equal(broken.module.settings.helmetSmoke.motorcycle.left.enabled, false);
  assert.equal(broken.module.settings.helmetSmoke.motorcycle.left.color, '#ff487d');
  assert.equal(restored.longboard.style, 'fox');
  assert.equal(restored.longboard.ribbons, false);
  assert.equal(restored.motorcycle.style, 'trail');
  assert.equal(restored.motorcycle.ribbons, true);
  const invalid = storedSettings({ helmets: { longboard: { style: 'constructor', ribbons: 'false' } } });
  assert.equal(invalid.module.settings.helmets.longboard.style, 'match');
  assert.equal(invalid.module.settings.helmets.longboard.ribbons, true);
});

test('three difficulty choices load, save and describe the selected level, including old preferences', () => {
  for (const [saved, expected] of [
    ['easy', 'easy'], ['medium', 'medium'], ['hard', 'hard'], ['club', 'medium'], ['pro', 'hard'],
    ['invalid', 'medium'], [null, 'medium'],
  ] as const) {
    const { module, values } = storedSettings({ difficulty: saved });
    assert.equal(module.settings.difficulty, expected);
    module.saveSettings();
    assert.equal(JSON.parse(values.get('dustline-settings')!).difficulty, expected);
    const markup = difficultySetting(module.settings.difficulty);
    assert.equal((markup.match(/<option /g) ?? []).length, 3);
    assert.equal((markup.match(/ selected/g) ?? []).length, 1);
    assert.match(markup, new RegExp(`value="${expected}" selected`));
    for (const label of ['简单', '中等', '困难']) assert.ok(markup.includes(label));
    assert.ok(markup.includes(difficulties.difficultyProfile(expected).description));
  }
  assert.equal(storedSettings(null).module.settings.difficulty, 'medium');
  assert.equal(new Race(new Track()).difficulty, 'medium');
});

test('road AI preferences follow the game by default and keep independent records when overridden', () => {
  for (const invalid of [null, undefined, 'constructor', 'unknown', false]) {
    assert.equal(storedSettings({ aiDifficulty: invalid }).module.settings.aiDifficulty, 'auto');
  }
  const { module, values } = storedSettings({ difficulty: 'medium' });
  const race = new Race(new Track());
  const original = module.recordKey(race);
  values.set('dustline-best-v2-club-manual', '150');
  for (const aiDifficulty of ['auto', 'easy', 'medium', 'hard', 'master'] as const) {
    module.settings.aiDifficulty = aiDifficulty;
    module.saveSettings();
    const saved = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
    assert.equal(saved.aiDifficulty, aiDifficulty);
    const markup = aiDifficultySetting(saved.aiDifficulty, saved.difficulty);
    assert.equal((markup.match(/ selected/g) ?? []).length, 1);
    assert.ok(markup.includes(`value="${aiDifficulty}" selected`));
    assert.ok(markup.includes('大师') && markup.includes('跟随游戏'));
    race.applyDrivingSettings(saved); race.reset();
    assert.equal(race.difficulty, 'medium');
    const level = aiDifficulty === 'auto' ? 'medium' : aiDifficulty;
    assert.equal(race.roadAILevel, level);
    assert.equal(race.opponents.cars[0].nitro, difficulties.ROAD_AI[level].initialNitro);
    assert.equal(module.recordKey(race) === original, level === 'medium');
    assert.equal(module.bestTime(race), level === 'medium' ? 150 : null);
    if (level !== 'medium') assert.ok(module.saveRecord(120, race));
  }
});

test('night and rain preferences save independently, default off and leave record categories unchanged', () => {
  const previous = storedSettings({ quality: 'low' }).module;
  const invalid = storedSettings({ night: 'true', rain: 1 }).module;
  for (const { settings } of [previous, invalid]) {
    assert.equal(settings.night, false);
    assert.equal(settings.rain, false);
  }
  for (const night of [false, true]) for (const rain of [false, true]) {
    const { module, values } = storedSettings({ night, rain });
    module.saveSettings();
    const { settings } = storedSettings(JSON.parse(values.get('dustline-settings')!)).module;
    assert.equal(settings.night, night);
    assert.equal(settings.rain, rain);
    assert.equal(module.recordKey(settings), previous.recordKey(previous.settings));
  }
});

test('mountain garage settings persist separately from the last classic car', () => {
  const { module, values } = storedSettings({ mode: 'mountain', mountainVehicleId: 'lynx', vehicleId: 'swift', stageId: 'dome' });
  assert.equal(module.settings.eventId, 'free');
  module.saveSettings();
  const again = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
  assert.equal(again.mode, 'mountain');
  assert.equal(again.mountainVehicleId, 'lynx');
  for (const vehicle of vehicles.OFFROAD_VEHICLES) {
    const saved = storedSettings({ ...again, mountainVehicleId: vehicle.id }).module.settings;
    assert.equal(saved.mountainVehicleId, vehicle.id);
    assert.equal(saved.vehicleId, 'swift');
  }
  assert.equal(again.vehicleId, 'swift');
  assert.equal(again.stageId, 'dome');
  assert.equal(storedSettings({ mountainVehicleId: 'swift' }).module.settings.mountainVehicleId, 'ibex');
});

test('retired race mode preferences fall back to classic without changing vehicle or stage', () => {
  const { module, values } = storedSettings({ mode: 'items', stageId: 'alpine', vehicleId: 'apex' });
  assert.equal(module.settings.mode, 'classic');
  assert.equal(module.settings.stageId, 'alpine'); assert.equal(module.settings.vehicleId, 'apex');
  module.saveSettings();
  assert.equal(JSON.parse(values.get('dustline-settings')!).mode, 'classic');
});

test('flight preferences survive storage reload independently and reject incompatible saved choices', () => {
  const saved = { mode: 'flight', stageId: 'dome', vehicleId: 'trail',
    downhillStageId: 'maple-descent', downhillVehicleId: 'needle',
    flightStageId: 'canyon-wings', flightVehicleId: 'vortex' };
  for (const jet of aircraft.AIRCRAFT) {
    const selected = { ...saved, flightVehicleId: jet.id };
    const { module, values } = storedSettings(selected);
    module.saveSettings();
    const reloaded = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
    for (const [key, value] of Object.entries(selected)) assert.equal(reloaded[key as keyof typeof reloaded], value, key);
  }
  const invalid = storedSettings({ ...saved, stageId: 'sunset-skyway', flightStageId: 'pine', flightVehicleId: 'apex' }).module.settings;
  assert.equal(invalid.stageId, 'pine');
  assert.equal(invalid.flightStageId, 'cloud-gates'); assert.equal(invalid.flightVehicleId, 'falcon');
  const legacy = storedSettings({ mode: 'classic', stageId: 'alpine', vehicleId: 'apex' }).module.settings;
  assert.equal(legacy.stageId, 'alpine'); assert.equal(legacy.vehicleId, 'apex');
  assert.equal(legacy.flightStageId, 'cloud-gates'); assert.equal(legacy.flightVehicleId, 'falcon');
  for (const id of ['missing', 'trail', 'needle', null]) {
    assert.equal(storedSettings({ ...saved, flightVehicleId: id }).module.settings.flightVehicleId, 'falcon');
  }
  const ground = storedSettings({ ...saved, vehicleId: 'manta', downhillVehicleId: 'kestrel' }).module.settings;
  assert.equal(ground.vehicleId, 'falcon'); assert.equal(ground.downhillVehicleId, 'longboard');
});

test('event choice persists while older or invalid saves keep standard races', () => {
  for (const eventId of events.EVENT_IDS) {
    const { module, values } = storedSettings({ eventId, mode: 'classic', stageId: 'canyon' });
    module.saveSettings();
    const loaded = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
    assert.equal(loaded.eventId, eventId); assert.equal(loaded.stageId, 'canyon');
  }
  for (const eventId of [undefined, '__proto__', 'elimination', 'survival', 'drift', 'stunt', 'air-combat', 'air-obstacles', 'pursuit']) {
    const { module } = storedSettings({ eventId, stageId: 'canyon' });
    assert.equal(module.settings.eventId, 'race');
    assert.equal(module.settings.stageId, 'canyon');
  }
});

test('legacy records map only to their matching difficulty and retain mode, vehicle and stage separation', () => {
  const { module, values } = storedSettings({});
  const medium = { difficulty: 'medium' as const, autoThrottle: false };
  const hard = { ...medium, difficulty: 'hard' as const };
  const easy = { ...medium, difficulty: 'easy' as const };
  values.set('dustline-best-v2-club-manual', '130');
  values.set('dustline-best-v2-pro-manual', '140');
  assert.equal(module.bestTime(medium), 130); assert.equal(module.bestTime(hard), 140);
  assert.equal(module.bestTime(easy), null);
  values.set('dustline-best-v3-pine-falcon-club-manual', '125');
  assert.equal(module.bestTime(medium), 125);
  assert.equal(module.bestTime({ ...medium, autoThrottle: true }), null);
  for (const [mode, stageId, vehicleId] of [
    ['classic', 'alpine', 'apex'], ['downhill', stages.DOWNHILL_STAGE.id, 'longboard'],
  ] as const) {
    const category = { ...hard, mode, stageId, vehicleId };
    values.set(module.recordKey(category, 'pro'), '190');
    assert.equal(module.bestTime(category), 190);
    assert.equal(module.bestTime({ ...category, difficulty: 'medium' }), null);
    assert.equal(module.bestTime({ ...category, difficulty: 'easy' }), null);
    assert.ok(module.saveRecord(180, category));
    assert.equal(module.bestTime(category), 180);
  }
  assert.ok(module.saveRecord(120, medium));
  assert.ok(module.saveRecord(160, easy));
  assert.equal(module.bestTime(medium), 120); assert.equal(module.bestTime(easy), 160);
  assert.equal(module.bestTime(hard), 140);
  assert.equal(values.get('dustline-best-v3-pine-falcon-club-manual'), '125');
});

test('higher difficulty reduces grip without adding steering assistance', () => {
  const slip = difficulties.DIFFICULTIES.map(({ id }) => {
    const race = new Race(new Track()); race.difficulty = id; race.phase = 'racing';
    race.placeOnTrack(-1000); race.speed = 30;
    for (let tick = 0; tick < 25; tick++) race.update(1 / 60, { ...idleControls(), steering: 1 });
    return Math.abs(race.heading - race.travelHeading);
  });
  assert.ok(slip[0] < slip[1] && slip[1] < slip[2]);
});

test('mixed aircraft and road cars with the same ID restore separately', () => {
  for (const mixedVehicleId of ['falcon', 'flight:falcon']) {
    const { module, values } = storedSettings({ eventId: 'mixed', mixedVehicleId });
    module.saveSettings();
    const saved = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
    assert.equal(saved.mixedVehicleId, mixedVehicleId);
  }
});

test('mixed grid settings restore the selected seat and route independently', () => {
  const { module, values } = storedSettings({ eventId: 'mixed', mixedVehicleId: 'kestrel', mixedStageId: 'valley',
    stageId: 'pine', vehicleId: 'apex', flightVehicleId: 'tomcat' });
  module.saveSettings();
  const saved = storedSettings(JSON.parse(values.get('dustline-settings')!)).module.settings;
  assert.equal(saved.mixedVehicleId, 'kestrel'); assert.equal(saved.mixedStageId, 'valley');
  assert.equal(saved.vehicleId, 'apex'); assert.equal(saved.flightVehicleId, 'tomcat');
  assert.equal(saved.stageId, 'pine');
});
