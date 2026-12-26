import { readHeadlightColors, type HeadlightChoices } from './content/headlight-colors';
import { readDriverHelmet, type DriverHelmetChoice } from './content/driver-helmet-choice';
import { readCaliperColors, type CaliperChoices, readRimColors, readRims, type RimChoices, type RimColorChoices } from './content/rims';
import { isPaintChoice, type PaintChoice } from './content/shared-wraps';
import { isPantsColor, type PantsColor, type PantsLength } from './content/rider-kits';
import { defaultHelmet, readHelmet, type HelmetChoice } from './content/helmets';
import { mixedVehicle, type MixedVehicleId } from './content/mixed';
import { offroadStage } from './content/free-roam';
import { parseLandscape, type LandscapeSetting } from './content/landscapes';
import type { Difficulty } from './simulation/race';
import { parseAIDifficulty, parseDifficulty, type AIDifficulty } from './content/difficulties';
import { getStage, getMountainBikeStage, MTB_STAGE, DOWNHILL_STAGE, type StageDefinition, type StageId } from './content/stages';
import { DEFAULT_CAR, getMountainBike, getVehicle, LONGBOARD, MTB, type VehicleId, type VehicleMode } from './content/vehicles';
import { getAircraft } from './content/aircraft';
import type { RaceMode } from './content/modes';
import { FLIGHT_STAGES } from './content/flight-stages';
import { eventStageAllowed, parseEvent, type EventId } from './content/events';

export type PaintFinish = 'matte' | 'gloss' | 'metallic' | 'sage' | 'burgundy';
interface Livery {
  name: string;
  color: string;
  accent: string;
  finish?: PaintFinish;
}
// Saved games store the index. Keep the original three entries in place.
export const LIVERIES: Livery[] = [
  { name: '砂岩白', color: '#dedbd0', accent: '#d77c35' },
  { name: '森林绿', color: '#52675a', accent: '#e8c25b' },
  { name: '竞赛红', color: '#ae4133', accent: '#efebe0' },
  { name: '哑光黑', color: '#202226', accent: '#555a60', finish: 'matte' },
  { name: '哑光灰', color: '#777b80', accent: '#35383d', finish: 'matte' },
  { name: '白色', color: '#f8f9fa', accent: '#454d56', finish: 'gloss' },
  { name: '银色', color: '#bfc6ce', accent: '#505963', finish: 'metallic' },
  { name: '深绿', color: '#516054', accent: '#141718', finish: 'sage' },
  { name: '深红色', color: '#81112c', accent: '#19191d', finish: 'burgundy' },
];
export function isBasicPaint(index: number | 'team') {
  return typeof index === 'number' && !!LIVERIES[index]?.finish;
}
export const RIDER_OUTFITS = {
  alpine: '山岚 T 恤', varsity: '27 号球衫', breaker: '蓝潮 T 恤', voltage: '闪电 T 恤',
  bloom: '野花 T 恤', checkers: '方格旗 T 恤', orbit: '星环 T 恤',
  black: '黑色 T 恤', red: '红色 T 恤', yellow: '黄色 T 恤', green: '绿色 T 恤', leathers: '竞速皮衣',
};
export type RiderOutfit = keyof typeof RIDER_OUTFITS;
export const isRiderOutfit = (id: unknown): id is RiderOutfit => typeof id === 'string' && Object.hasOwn(RIDER_OUTFITS, id);
const toggles = ['sound', 'voice', 'downhillPaceNotes', 'downhillVoice', 'autoThrottle', 'vehicleDamage', 'night', 'rain', 'riderTattoos', 'speedFire', 'showGhosts', 'recordHUD'] as const;
export const smokeSides = ['left', 'right'] as const;
export type SmokeSide = typeof smokeSides[number];
interface SmokeChoice { enabled: boolean; color: string }
type SmokeSettings = Record<SmokeSide, SmokeChoice>;

function readSmoke(saved?: SmokeSettings | boolean, oldColor?: string): SmokeSettings {
  // Older saves only had a right nozzle, with its colour stored separately.
  const pair = typeof saved === 'object' ? saved : undefined;
  const color = (value: unknown, fallback: string) =>
    typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  return {
    left: { enabled: pair?.left?.enabled === true, color: color(pair?.left?.color, '#ff487d') },
    right: { enabled: saved === true || pair?.right?.enabled === true, color: color(pair?.right?.color ?? oldColor, '#32d8ff') },
  };
}
export type DownhillStyle = 'original' | 'comic' | 'manga';

export function supportsDownhillStyle(mode: RaceMode) {
  return mode === 'downhill' || mode === 'mtb';
}

// Ground vehicles and downhill riders share the preset order, with separate saved choices.
export const followCameras = { follow: '跟随视角', near: '近距跟随', close: '贴身跟随', low: '低位视角' } as const;
export type FollowCamera = keyof typeof followCameras;
export const isFollowCamera = (id: unknown): id is FollowCamera => typeof id === 'string' && Object.hasOwn(followCameras, id);
export function nextFollowCamera(current: FollowCamera) {
  const views = Object.keys(followCameras) as FollowCamera[];
  return views[(views.indexOf(current) + 1) % views.length];
}

export const miniCameras = {
  follow: followCameras.follow, overhead: '俯视角', oblique: '斜上方视角',
  near: followCameras.near, close: followCameras.close, low: followCameras.low,
} as const;
export type MiniCamera = keyof typeof miniCameras;
export const isMiniCamera = (id: unknown): id is MiniCamera => typeof id === 'string' && Object.hasOwn(miniCameras, id);
export function nextMiniCamera(current: MiniCamera) {
  const views = Object.keys(miniCameras) as MiniCamera[];
  return views[(views.indexOf(current) + 1) % views.length];
}

export function isDownhillStyle(value: unknown): value is DownhillStyle {
  return value === 'original' || value === 'comic' || value === 'manga';
}
export type ToggleSetting = typeof toggles[number];
export type Language = 'zh-CN' | 'en';
export function preferredLanguage(saved: unknown, browser = ''): Language {
  if (saved === 'en' || saved === 'zh-CN') return saved;
  return /^en(?:-|$)/i.test(browser) ? 'en' : 'zh-CN';
}

export interface Settings extends Record<ToggleSetting, boolean> {
  language: Language;
  miniStageId?: 'desktop' | 'mini-home'; miniVehicleId?: VehicleId; miniCamera: MiniCamera; driverHelmet: DriverHelmetChoice; rims: RimChoices; rimColors: RimColorChoices; caliperColors: CaliperChoices; headlightColors: HeadlightChoices; spray: PaintChoice; sprayPhoto: boolean; teamWrap: boolean; mixedStageId: StageId; mixedVehicleId: MixedVehicleId; landscape: LandscapeSetting; quality: 'low' | 'standard'; difficulty: Difficulty; aiDifficulty: AIDifficulty; riderOutfit: RiderOutfit; helmetSmoke: Record<'longboard' | 'motorcycle', SmokeSettings>; helmets: Record<'longboard' | 'motorcycle', HelmetChoice>; riderPantsLength: PantsLength; riderPantsColor: PantsColor; livery: number; camera: number; vehicleCamera: FollowCamera; longboardCamera: FollowCamera; stageId: StageId; vehicleId: VehicleId; downhillStyle: DownhillStyle; downhillStageId: StageId; downhillVehicleId: VehicleId; flightStageId: StageId; flightVehicleId: VehicleId; freeStageId: StageId; mountainStageId: StageId; mountainVehicleId: VehicleId; mtbStageId: StageId; mtbVehicleId: VehicleId; mode: RaceMode; eventId: EventId }
export const settings: Settings = {
  vehicleDamage: true,
  language: preferredLanguage(undefined, typeof window === 'undefined' ? '' : window.navigator?.language),
  miniCamera: 'follow', driverHelmet: 'auto', rims: {}, rimColors: {}, caliperColors: {}, headlightColors: {}, spray: 'none', sprayPhoto: true, teamWrap: true, mixedStageId: 'pine', mixedVehicleId: DEFAULT_CAR, landscape: 'auto', quality: 'standard', night: false, rain: false, sound: true, voice: true, downhillPaceNotes: false, downhillVoice: false, autoThrottle: false, difficulty: 'medium', aiDifficulty: 'auto', riderOutfit: 'alpine', riderTattoos: true, speedFire: true, showGhosts: true, recordHUD: false, helmetSmoke: { longboard: readSmoke(), motorcycle: readSmoke() }, helmets: { longboard: defaultHelmet, motorcycle: defaultHelmet }, riderPantsLength: 'short', riderPantsColor: 'auto', livery: 0, camera: 0, vehicleCamera: 'follow', longboardCamera: 'follow', stageId: 'pine', vehicleId: DEFAULT_CAR, downhillStyle: 'original', downhillStageId: DOWNHILL_STAGE.id, downhillVehicleId: LONGBOARD.id, flightStageId: FLIGHT_STAGES[0].id, flightVehicleId: 'falcon', freeStageId: 'open-range', mountainStageId: 'granite-pass', mountainVehicleId: 'ibex', mtbStageId: MTB_STAGE.id, mtbVehicleId: MTB.id, mode: 'classic', eventId: 'race' };
try {
  const saved: unknown = JSON.parse(localStorage.getItem('dustline-settings') ?? 'null');
  if (saved && typeof saved === 'object') {
    const s = saved as Partial<Settings> & {
      waistSmoke?: Partial<Record<'longboard' | 'motorcycle', SmokeSettings | boolean>>;
      waistSmokeColor?: Partial<Record<'longboard' | 'motorcycle', string>>;
    };
    settings.language = preferredLanguage(s.language, settings.language);
    settings.rims = readRims(s.rims);
    settings.rimColors = readRimColors(s.rimColors);
    settings.caliperColors = readCaliperColors(s.caliperColors);
    settings.headlightColors = readHeadlightColors(s.headlightColors);
    settings.landscape = parseLandscape(s.landscape);
    if (s.quality === 'low' || s.quality === 'standard') settings.quality = s.quality;
    for (const key of toggles) if (typeof s[key] === 'boolean') settings[key] = s[key];
    settings.difficulty = parseDifficulty(s.difficulty);
    settings.aiDifficulty = parseAIDifficulty(s.aiDifficulty);
    settings.mixedVehicleId = mixedVehicle(s.mixedVehicleId).mixedId;
    const mixedStage = getStage(s.mixedStageId);
    if (s.mixedStageId && eventStageAllowed('mixed', mixedStage)) settings.mixedStageId = mixedStage.id;
    settings.eventId = parseEvent(s.eventId);
    settings.mtbStageId = getMountainBikeStage(s.mtbStageId).id;
    settings.mtbVehicleId = getMountainBike(s.mtbVehicleId).id;
    settings.mountainStageId = offroadStage(s.mountainStageId).id;
    const freeMap = getStage(s.freeStageId);
    // Migrate saves from before the shared free map picker.
    settings.freeStageId = freeMap.id === s.freeStageId ? freeMap.id : s.mode === 'mountain' ? settings.mountainStageId
      : s.eventId === 'free' && s.mode === 'flight' ? 'open-sky' : 'open-range';
    const mountainVehicle = getVehicle(s.mountainVehicleId);
    if (mountainVehicle.suspension) settings.mountainVehicleId = mountainVehicle.id;
    if (s.mode === 'mountain') settings.eventId = 'free';
    if (s.mode === 'mtb' && settings.eventId !== 'free') settings.eventId = 'race';
    if (s.mode === 'mini') settings.eventId = 'race';
    settings.miniStageId = s.miniStageId === 'mini-home' ? 'mini-home' : 'desktop';
    const mini = getVehicle(s.miniVehicleId);
    if (s.miniVehicleId === mini.id && (mini.mode === 'car' || mini.mode === 'motorcycle')) settings.miniVehicleId = mini.id;
    if (s.mode === 'mini' || s.mode === 'mtb' || s.mode === 'mountain' || s.mode === 'classic' || s.mode === 'downhill' || s.mode === 'flight') settings.mode = s.mode;
    if (isRiderOutfit(s.riderOutfit)) settings.riderOutfit = s.riderOutfit;
    settings.driverHelmet = readDriverHelmet(s.driverHelmet);
    settings.helmets.longboard = readHelmet(s.helmets?.longboard);
    settings.helmets.motorcycle = readHelmet(s.helmets?.motorcycle);
    for (const mode of ['longboard', 'motorcycle'] as const) {
      settings.helmetSmoke[mode] = readSmoke(s.helmetSmoke?.[mode] ?? s.waistSmoke?.[mode], s.waistSmokeColor?.[mode]);
    }
    if (s.riderPantsLength === 'long') settings.riderPantsLength = 'long';
    const pantsColor = s.riderPantsColor ?? ('riderShorts' in s ? s.riderShorts : undefined);
    if (isPantsColor(pantsColor)) settings.riderPantsColor = pantsColor;
    if (Number.isInteger(s.livery) && s.livery! >= 0 && s.livery! < LIVERIES.length) settings.livery = s.livery!;
    if (typeof s.sprayPhoto === 'boolean') settings.sprayPhoto = s.sprayPhoto;
    if (isPaintChoice(s.spray)) settings.spray = s.spray;
    if (typeof s.teamWrap === 'boolean') settings.teamWrap = s.teamWrap;
    if (s.camera === 0 || s.camera === 1) settings.camera = s.camera;
    // Older saves used the numeric aircraft camera for all motor vehicles.
    const legacy = settings.camera === 1 ? 'low' : 'follow';
    settings.vehicleCamera = isFollowCamera(s.vehicleCamera) ? s.vehicleCamera : legacy;
    settings.miniCamera = isMiniCamera(s.miniCamera) ? s.miniCamera : 'follow';
    settings.longboardCamera = isFollowCamera(s.longboardCamera) ? s.longboardCamera : legacy;
    const stage = getStage(s.stageId); const vehicle = getVehicle(s.vehicleId);
    const downhillStage = getStage(s.downhillStageId); const downhillVehicle = getVehicle(s.downhillVehicleId);
    settings.stageId = stage.venue?.kind === 'desk' || stage.bikeTrail || stage.downhill || stage.flight || stage.freeRoam ? 'pine' : stage.id;
    settings.vehicleId = vehicle.mode === 'bicycle' || vehicle.suspension || vehicle.mode === 'longboard' ? DEFAULT_CAR : vehicle.id;
    if (isDownhillStyle(s.downhillStyle)) settings.downhillStyle = s.downhillStyle;
    settings.downhillStageId = downhillStage.downhill ? downhillStage.id : DOWNHILL_STAGE.id;
    settings.downhillVehicleId = downhillVehicle.mode === 'longboard' ? downhillVehicle.id : LONGBOARD.id;
    const flightStage = getStage(s.flightStageId); const flightVehicle = getAircraft(s.flightVehicleId);
    settings.flightStageId = flightStage.flight && !flightStage.freeRoam ? flightStage.id : FLIGHT_STAGES[0].id;
    settings.flightVehicleId = flightVehicle.id;
  }
} catch { /* Storage is optional, including private browsing. */ }
// Mountain bikes and longboards share a wardrobe and the existing saved helmet slot.
export function riderMode(mode: VehicleMode) {
  return mode === 'bicycle' ? 'longboard' : mode;
}

export interface LongboardAppearance {
  outfit: RiderOutfit; pantsLength: PantsLength; pantsColor: PantsColor;
  helmet: HelmetChoice; tattoos: boolean; livery: number;
}

/** Older replays only contain a deck and a pose. Never use unchecked storage keys for model lookups. */
export function longboardAppearance(saved?: LongboardAppearance): LongboardAppearance {
  return {
    outfit: isRiderOutfit(saved?.outfit) ? saved.outfit : settings.riderOutfit,
    pantsLength: saved?.pantsLength === 'long' || saved?.pantsLength === 'short' ? saved.pantsLength : settings.riderPantsLength,
    pantsColor: isPantsColor(saved?.pantsColor) ? saved.pantsColor : settings.riderPantsColor,
    helmet: saved?.helmet ? readHelmet(saved.helmet) : settings.helmets.longboard,
    tattoos: typeof saved?.tattoos === 'boolean' ? saved.tattoos : settings.riderTattoos,
    livery: saved && Number.isInteger(saved.livery) && saved.livery >= 0 && saved.livery < LIVERIES.length ? saved.livery : settings.livery,
  };
}

export type Weather = Pick<Settings, 'night' | 'rain'>;
export function stageWeather(stage: StageDefinition, preferences: Weather = settings): Weather {
  return { night: stage.city === 'gotham' || (!stage.venue && preferences.night), rain: !stage.venue && preferences.rain };
}
export function weatherLabel(stage: StageDefinition, preferences: Weather = settings) {
  const { night, rain } = stageWeather(stage, preferences);
  if (night) return rain ? '夜晚 · 下雨' : '夜晚';
  return rain ? '下雨' : stage.weather;
}
export function saveSettings() { try { localStorage.setItem('dustline-settings', JSON.stringify(settings)); } catch { /* Keep session settings. */ } }
export type RecordCategory = Pick<Settings, 'difficulty' | 'autoThrottle'> & Partial<Pick<Settings, 'stageId' | 'vehicleId' | 'mode' | 'aiDifficulty'>>;
export const RECORD_PREFIX = 'dustline-best-v3-';
export const stageRecordPrefix = (stageId: string) => `${RECORD_PREFIX}${stageId}-${stageId === 'desktop' ? 'bridge-v2-' : ''}`;
// Following the game level and explicitly choosing that same level share the original records.
const aiSuffix = ({ aiDifficulty, difficulty, mode }: RecordCategory) =>
  (!mode || mode === 'classic' || mode === 'mini') && aiDifficulty && aiDifficulty !== 'auto' && aiDifficulty !== difficulty ? `-ai-${aiDifficulty}` : '';
export const recordKey = (category: RecordCategory, difficulty: string = category.difficulty) => `${stageRecordPrefix(category.stageId ?? 'pine')}${category.vehicleId ?? 'falcon'}-${difficulty}-${category.autoThrottle ? 'auto' : 'manual'}${category.mode && category.mode !== 'classic' ? `-${category.mode}` : ''}${aiSuffix(category)}`;
export function bestTime(category: RecordCategory = settings): number | null {
  try {
    const current = localStorage.getItem(recordKey(category));
    const oldDifficulty = aiSuffix(category) ? null : category.difficulty === 'medium' ? 'club' : category.difficulty === 'hard' ? 'pro' : null;
    const previous = oldDifficulty ? localStorage.getItem(recordKey(category, oldDifficulty)) : null;
    const legacy = oldDifficulty && (!category.mode || category.mode === 'classic') && (category.stageId ?? 'pine') === 'pine' && (category.vehicleId ?? 'falcon') === 'falcon'
      ? localStorage.getItem(`dustline-best-v2-${oldDifficulty}-${category.autoThrottle ? 'auto' : 'manual'}`) : null;
    const n = Number(current ?? previous ?? legacy);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch { return null; }
}
export function saveRecord(time: number, category: RecordCategory = settings): boolean {
  if (!Number.isFinite(time) || time <= 0) return false;
  const best = bestTime(category);
  if (best !== null && time >= best) return false;
  try { localStorage.setItem(recordKey(category), String(time)); } catch { /* Results still work without persistent storage. */ }
  return true;
}
