import type { Difficulty } from './simulation/race';
import { parseDifficulty } from './content/difficulties';
import { getStage, DOWNHILL_STAGE, type StageId } from './content/stages';
import { getVehicle, LONGBOARD, type VehicleId } from './content/vehicles';
import type { RaceMode } from './content/modes';
import { FLIGHT_STAGES } from './content/flight-stages';
import { parseEvent, type EventId, type PursuitRole } from './content/events';

export const LIVERIES = [
  { name: '砂岩白', color: '#dedbd0', accent: '#d77c35' },
  { name: '森林绿', color: '#52675a', accent: '#e8c25b' },
  { name: '竞赛红', color: '#ae4133', accent: '#efebe0' },
];
export interface Settings { quality: 'low' | 'standard'; sound: boolean; voice: boolean; autoThrottle: boolean; difficulty: Difficulty; livery: number; camera: number; stageId: StageId; vehicleId: VehicleId; downhillStageId: StageId; downhillVehicleId: VehicleId; flightStageId: StageId; flightVehicleId: VehicleId; mode: RaceMode; eventId: EventId; pursuitRole: PursuitRole }
export const settings: Settings = { quality: 'standard', sound: true, voice: true, autoThrottle: false, difficulty: 'medium', livery: 0, camera: 0, stageId: 'pine', vehicleId: 'falcon', downhillStageId: DOWNHILL_STAGE.id, downhillVehicleId: LONGBOARD.id, flightStageId: FLIGHT_STAGES[0].id, flightVehicleId: 'falcon', mode: 'classic', eventId: 'race', pursuitRole: 'escape' };
try {
  const saved: unknown = JSON.parse(localStorage.getItem('dustline-settings') ?? 'null');
  if (saved && typeof saved === 'object') {
    const s = saved as Partial<Settings>;
    if (s.quality === 'low' || s.quality === 'standard') settings.quality = s.quality;
    for (const key of ['sound', 'voice', 'autoThrottle'] as const) if (typeof s[key] === 'boolean') settings[key] = s[key];
    settings.difficulty = parseDifficulty(s.difficulty);
    settings.eventId = parseEvent(s.eventId); settings.pursuitRole = s.pursuitRole === 'chase' ? 'chase' : 'escape';
    if (s.mode === 'classic' || s.mode === 'downhill' || s.mode === 'flight') settings.mode = s.mode;
    if (Number.isInteger(s.livery) && s.livery! >= 0 && s.livery! < LIVERIES.length) settings.livery = s.livery!;
    if (s.camera === 0 || s.camera === 1) settings.camera = s.camera;
    const stage = getStage(s.stageId); const vehicle = getVehicle(s.vehicleId);
    const downhillStage = getStage(s.downhillStageId); const downhillVehicle = getVehicle(s.downhillVehicleId);
    settings.stageId = stage.downhill || stage.flight ? 'pine' : stage.id;
    settings.vehicleId = vehicle.mode === 'longboard' ? 'falcon' : vehicle.id;
    settings.downhillStageId = downhillStage.downhill ? downhillStage.id : DOWNHILL_STAGE.id;
    settings.downhillVehicleId = downhillVehicle.mode === 'longboard' ? downhillVehicle.id : LONGBOARD.id;
    const flightStage = getStage(s.flightStageId); const flightVehicle = getVehicle(s.flightVehicleId);
    settings.flightStageId = flightStage.flight ? flightStage.id : FLIGHT_STAGES[0].id;
    settings.flightVehicleId = flightVehicle.mode === 'car' ? flightVehicle.id : 'falcon';
  }
} catch { /* Storage is optional, including private browsing. */ }
export function saveSettings() { try { localStorage.setItem('dustline-settings', JSON.stringify(settings)); } catch { /* Keep session settings. */ } }
export type RecordCategory = Pick<Settings, 'difficulty' | 'autoThrottle'> & Partial<Pick<Settings, 'stageId' | 'vehicleId' | 'mode'>>;
export const recordKey = (category: RecordCategory, difficulty: string = category.difficulty) => `dustline-best-v3-${category.stageId ?? 'pine'}-${category.vehicleId ?? 'falcon'}-${difficulty}-${category.autoThrottle ? 'auto' : 'manual'}${category.mode && category.mode !== 'classic' ? `-${category.mode}` : ''}`;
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
