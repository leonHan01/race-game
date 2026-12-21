import { mixedVehicle } from './mixed';
import { getStage, getMountainBikeStage, DOWNHILL_STAGE } from './stages';
import { getVehicle, getOffroader, getMountainBike, LONGBOARD } from './vehicles';
import { getFreeMap } from './free-maps';
import { freeStage, offroadStage } from './free-roam';
import { FLIGHT_STAGES } from './flight-stages';
import { getAircraft } from './aircraft';
import { eventStageAllowed, type EventId } from './events';
export type RaceMode = 'mtb' | 'classic' | 'downhill' | 'flight' | 'mountain';
export const RACE_MODES: Record<RaceMode, string> = { mtb: '山地自行车', mountain: '山地越野', classic: '经典竞速', downhill: '长板速降', flight: '低空飞行竞速' };

/** Car and motorcycle preferences survive a detour into longboard downhill. */
export function raceSelection(mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  if (mode === 'mtb') return { stage: getMountainBikeStage(stageId), vehicle: getMountainBike(vehicleId) };
  if (mode === 'mountain') return { stage: offroadStage(stageId), vehicle: getOffroader(vehicleId) };
  const stage = getStage(stageId); const vehicle = getVehicle(vehicleId);
  if (mode === 'flight') return { stage: stage.flight && !stage.freeRoam ? stage : FLIGHT_STAGES[0], vehicle: getAircraft(vehicleId) };
  if (mode === 'downhill') return { stage: stage.downhill ? stage : DOWNHILL_STAGE, vehicle: vehicle.mode === 'longboard' ? vehicle : LONGBOARD };
  return { stage: stage.bikeTrail || stage.downhill || stage.flight || stage.freeRoam ? getStage('pine') : stage, vehicle: vehicle.mode === 'bicycle' || vehicle.suspension || vehicle.body === 'longboard' ? getVehicle('falcon') : vehicle };
}

/** Choose a compatible course when a challenge needs a different driving discipline. */
export function eventSelection(event: EventId, mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  if (event === 'free') {
    const { vehicle } = raceSelection(mode, stageId, vehicleId);
    return { mode, stage: getFreeMap(stageId), vehicle };
  }
  if (mode === 'mtb' && event !== 'race') mode = 'classic';
  if (event === 'mixed') {
    const stage = getStage(stageId);
    return { mode: 'classic' as const, stage: eventStageAllowed(event, stage) ? stage : getStage('pine'), vehicle: mixedVehicle(vehicleId, mode === 'flight') };
  }
  if (event === 'air-combat') return { mode: 'flight' as const, stage: freeStage(true), vehicle: getAircraft(vehicleId) };
  if (mode === 'mountain') mode = 'classic';
  if (event === 'air-obstacles') mode = 'flight';
  else if (event === 'drift' || event === 'stunt' || event === 'pursuit' || (event === 'elimination' && mode === 'downhill')) mode = 'classic';
  let { stage, vehicle } = raceSelection(mode, stageId, vehicleId);
  if (!eventStageAllowed(event, stage)) {
    const fallback = event === 'stunt' ? 'red-mesa' : event === 'pursuit' ? 'pine'
      : mode === 'flight' ? 'sunset-skyway' : event === 'drift' ? 'kirisame' : 'tsukuba';
    stage = getStage(fallback);
  }
  if ((event === 'drift' || event === 'stunt' || event === 'pursuit') && vehicle.mode !== 'car') vehicle = getVehicle('falcon');
  return { mode, stage, vehicle };
}
