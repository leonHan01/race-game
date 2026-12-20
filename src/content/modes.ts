import { mixedVehicle } from './mixed';
import { getStage, MTB_STAGE, DOWNHILL_STAGE } from './stages';
import { getVehicle, getOffroader, MTB, LONGBOARD } from './vehicles';
import { freeStage, offroadStage } from './free-roam';
import { FLIGHT_STAGES } from './flight-stages';
import { getAircraft } from './aircraft';
import { eventStageAllowed, type EventId } from './events';
export type RaceMode = 'mtb' | 'classic' | 'downhill' | 'flight' | 'mountain';
export const RACE_MODES: Record<RaceMode, string> = { mtb: '山地自行车', mountain: '山地越野', classic: '经典竞速', downhill: '长板速降', flight: '低空飞行竞速' };

/** Car and motorcycle preferences survive a detour into longboard downhill. */
export function raceSelection(mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  if (mode === 'mtb') return { stage: MTB_STAGE, vehicle: MTB };
  if (mode === 'mountain') return { stage: offroadStage(stageId), vehicle: getOffroader(vehicleId) };
  const stage = getStage(stageId); const vehicle = getVehicle(vehicleId);
  if (mode === 'flight') return { stage: stage.flight && !stage.freeRoam ? stage : FLIGHT_STAGES[0], vehicle: getAircraft(vehicleId) };
  if (mode === 'downhill') return { stage: stage.downhill ? stage : DOWNHILL_STAGE, vehicle: vehicle.mode === 'longboard' ? vehicle : LONGBOARD };
  return { stage: stage.bikeTrail || stage.downhill || stage.flight || stage.freeRoam ? getStage('pine') : stage, vehicle: vehicle.mode === 'bicycle' || vehicle.suspension || vehicle.body === 'longboard' ? getVehicle('falcon') : vehicle };
}

/** Choose a compatible course when a challenge needs a different driving discipline. */
export function eventSelection(event: EventId, mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  if (mode === 'mtb' && event !== 'race') mode = 'classic';
  if (event === 'mixed') {
    const stage = getStage(stageId);
    return { mode: 'classic' as const, stage: eventStageAllowed(event, stage) ? stage : getStage('pine'), vehicle: mixedVehicle(vehicleId) };
  }
  if (event === 'air-combat') return { mode: 'flight' as const, stage: freeStage(true), vehicle: getAircraft(vehicleId) };
  if (mode === 'mountain') {
    if (event === 'free') return { mode, ...raceSelection(mode, stageId, vehicleId) };
    mode = 'classic';
  }
  if (event === 'free') {
    if (mode === 'downhill') mode = 'classic';
    return { mode, stage: freeStage(mode === 'flight'), vehicle: raceSelection(mode, stageId, vehicleId).vehicle };
  }
  if (event === 'air-obstacles') mode = 'flight';
  else if (event === 'drift' || event === 'stunt' || event === 'pursuit' || (event === 'elimination' && mode === 'downhill')) mode = 'classic';
  let { stage, vehicle } = raceSelection(mode, stageId, vehicleId);
  if (!eventStageAllowed(event, stage)) stage = getStage(event === 'stunt' ? 'comet-ring' : event === 'pursuit' ? 'pine' : mode === 'flight' ? 'sunset-skyway' : 'pinball-ring');
  if ((event === 'drift' || event === 'stunt' || event === 'pursuit') && vehicle.mode !== 'car') vehicle = getVehicle('falcon');
  return { mode, stage, vehicle };
}
