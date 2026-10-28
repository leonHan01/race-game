import { getStage, DOWNHILL_STAGE } from './stages';
import { getVehicle, LONGBOARD } from './vehicles';
import { FLIGHT_STAGES } from './flight-stages';
import { getAircraft } from './aircraft';
import { eventStageAllowed, type EventId } from './events';
export type RaceMode = 'classic' | 'downhill' | 'flight';
export const RACE_MODES: Record<RaceMode, string> = { classic: '经典竞速', downhill: '长板速降', flight: '战斗机低空竞速' };

/** Car and motorcycle preferences survive a detour into longboard downhill. */
export function raceSelection(mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  const stage = getStage(stageId); const vehicle = getVehicle(vehicleId);
  if (mode === 'flight') return { stage: stage.flight ? stage : FLIGHT_STAGES[0], vehicle: getAircraft(vehicleId) };
  if (mode === 'downhill') return { stage: stage.downhill ? stage : DOWNHILL_STAGE, vehicle: vehicle.mode === 'longboard' ? vehicle : LONGBOARD };
  return { stage: stage.downhill || stage.flight ? getStage('pine') : stage, vehicle: vehicle.body === 'longboard' ? getVehicle('falcon') : vehicle };
}

/** Choose a compatible course when a challenge needs a different driving discipline. */
export function eventSelection(event: EventId, mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  if (event === 'air-obstacles') mode = 'flight';
  else if (event === 'drift' || event === 'stunt' || event === 'pursuit' || (event === 'elimination' && mode === 'downhill')) mode = 'classic';
  let { stage, vehicle } = raceSelection(mode, stageId, vehicleId);
  if (!eventStageAllowed(event, stage)) stage = getStage(event === 'stunt' ? 'comet-ring' : event === 'pursuit' ? 'pine' : mode === 'flight' ? 'sunset-skyway' : 'pinball-ring');
  if ((event === 'drift' || event === 'stunt' || event === 'pursuit') && vehicle.mode !== 'car') vehicle = getVehicle('falcon');
  return { mode, stage, vehicle };
}
