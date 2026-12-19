import { mixedVehicle } from './content/mixed';
import { offroadStage } from './content/free-roam';
import { parseLandscape, type LandscapeSetting } from './content/landscapes';
import type { Difficulty } from './simulation/race';
import { parseDifficulty } from './content/difficulties';
import { getStage, DOWNHILL_STAGE, type StageDefinition, type StageId } from './content/stages';
import { getVehicle, LONGBOARD, type VehicleId } from './content/vehicles';
import { getAircraft } from './content/aircraft';
import type { RaceMode } from './content/modes';
import { FLIGHT_STAGES } from './content/flight-stages';
import { eventStageAllowed, parseEvent, type EventId, type PursuitRole } from './content/events';

export const LIVERIES = [
  { name: '砂岩白', color: '#dedbd0', accent: '#d77c35' },
  { name: '森林绿', color: '#52675a', accent: '#e8c25b' },
  { name: '竞赛红', color: '#ae4133', accent: '#efebe0' },
];
export const RIDER_OUTFITS = {
  alpine: '山岚 T 恤＋短裤', varsity: '27 号球衫＋短裤', breaker: '蓝潮 T 恤＋短裤', voltage: '闪电 T 恤＋短裤',
  bloom: '野花 T 恤＋短裤', checkers: '方格旗 T 恤＋短裤', orbit: '星环 T 恤＋短裤', leathers: '竞速皮衣',
};
export type RiderOutfit = keyof typeof RIDER_OUTFITS;
export const isRiderOutfit = (id: unknown): id is RiderOutfit => typeof id === 'string' && Object.hasOwn(RIDER_OUTFITS, id);
const toggles = ['sound', 'voice', 'autoThrottle', 'night', 'rain'] as const;
export type ToggleSetting = typeof toggles[number];
export interface Settings extends Record<ToggleSetting, boolean> { mixedStageId: StageId; mixedVehicleId: VehicleId; landscape: LandscapeSetting; quality: 'low' | 'standard'; difficulty: Difficulty; riderOutfit: RiderOutfit; livery: number; camera: number; stageId: StageId; vehicleId: VehicleId; downhillStageId: StageId; downhillVehicleId: VehicleId; flightStageId: StageId; flightVehicleId: VehicleId; mountainStageId: StageId; mountainVehicleId: VehicleId; mode: RaceMode; eventId: EventId; pursuitRole: PursuitRole }
export const settings: Settings = { mixedStageId: 'pine', mixedVehicleId: 'falcon', landscape: 'auto', quality: 'standard', night: false, rain: false, sound: true, voice: true, autoThrottle: false, difficulty: 'medium', riderOutfit: 'alpine', livery: 0, camera: 0, stageId: 'pine', vehicleId: 'falcon', downhillStageId: DOWNHILL_STAGE.id, downhillVehicleId: LONGBOARD.id, flightStageId: FLIGHT_STAGES[0].id, flightVehicleId: 'falcon', mountainStageId: 'granite-pass', mountainVehicleId: 'ibex', mode: 'classic', eventId: 'race', pursuitRole: 'escape' };
try {
  const saved: unknown = JSON.parse(localStorage.getItem('dustline-settings') ?? 'null');
  if (saved && typeof saved === 'object') {
    const s = saved as Partial<Settings>;
    settings.landscape = parseLandscape(s.landscape);
    if (s.quality === 'low' || s.quality === 'standard') settings.quality = s.quality;
    for (const key of toggles) if (typeof s[key] === 'boolean') settings[key] = s[key];
    settings.difficulty = parseDifficulty(s.difficulty);
    settings.mixedVehicleId = mixedVehicle(s.mixedVehicleId).id;
    const mixedStage = getStage(s.mixedStageId);
    if (s.mixedStageId && eventStageAllowed('mixed', mixedStage)) settings.mixedStageId = mixedStage.id;
    settings.eventId = parseEvent(s.eventId); settings.pursuitRole = s.pursuitRole === 'chase' ? 'chase' : 'escape';
    settings.mountainStageId = offroadStage(s.mountainStageId).id;
    const mountainVehicle = getVehicle(s.mountainVehicleId);
    if (mountainVehicle.suspension) settings.mountainVehicleId = mountainVehicle.id;
    if (s.mode === 'mountain') settings.eventId = 'free';
    if (s.mode === 'mountain' || s.mode === 'classic' || s.mode === 'downhill' || s.mode === 'flight') settings.mode = s.mode;
    if (isRiderOutfit(s.riderOutfit)) settings.riderOutfit = s.riderOutfit;
    if (Number.isInteger(s.livery) && s.livery! >= 0 && s.livery! < LIVERIES.length) settings.livery = s.livery!;
    if (s.camera === 0 || s.camera === 1) settings.camera = s.camera;
    const stage = getStage(s.stageId); const vehicle = getVehicle(s.vehicleId);
    const downhillStage = getStage(s.downhillStageId); const downhillVehicle = getVehicle(s.downhillVehicleId);
    settings.stageId = stage.downhill || stage.flight || stage.freeRoam ? 'pine' : stage.id;
    settings.vehicleId = vehicle.suspension || vehicle.mode === 'longboard' ? 'falcon' : vehicle.id;
    settings.downhillStageId = downhillStage.downhill ? downhillStage.id : DOWNHILL_STAGE.id;
    settings.downhillVehicleId = downhillVehicle.mode === 'longboard' ? downhillVehicle.id : LONGBOARD.id;
    const flightStage = getStage(s.flightStageId); const flightVehicle = getAircraft(s.flightVehicleId);
    settings.flightStageId = flightStage.flight && !flightStage.freeRoam ? flightStage.id : FLIGHT_STAGES[0].id;
    settings.flightVehicleId = flightVehicle.id;
  }
} catch { /* Storage is optional, including private browsing. */ }
export type Weather = Pick<Settings, 'night' | 'rain'>;
export function stageWeather(stage: StageDefinition, preferences: Weather = settings): Weather {
  return { night: !stage.venue && preferences.night, rain: !stage.venue && preferences.rain };
}
export function weatherLabel(stage: StageDefinition, preferences: Weather = settings) {
  const { night, rain } = stageWeather(stage, preferences);
  if (night) return rain ? '夜晚 · 下雨' : '夜晚';
  return rain ? '下雨' : stage.weather;
}
export function saveSettings() { try { localStorage.setItem('dustline-settings', JSON.stringify(settings)); } catch { /* Keep session settings. */ } }
export type RecordCategory = Pick<Settings, 'difficulty' | 'autoThrottle'> & Partial<Pick<Settings, 'stageId' | 'vehicleId' | 'mode'>>;
export const RECORD_PREFIX = 'dustline-best-v3-';
export const stageRecordPrefix = (stageId: string) => `${RECORD_PREFIX}${stageId}-`;
export const recordKey = (category: RecordCategory, difficulty: string = category.difficulty) => `${stageRecordPrefix(category.stageId ?? 'pine')}${category.vehicleId ?? 'falcon'}-${difficulty}-${category.autoThrottle ? 'auto' : 'manual'}${category.mode && category.mode !== 'classic' ? `-${category.mode}` : ''}`;
export function bestTime(category: RecordCategory = settings): number | null {
  try {
    const current = localStorage.getItem(recordKey(category));
    const oldDifficulty = category.difficulty === 'medium' ? 'club' : category.difficulty === 'hard' ? 'pro' : null;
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
