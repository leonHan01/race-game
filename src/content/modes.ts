import { mixedVehicle } from './mixed';
import { getStage, getMountainBikeStage, DOWNHILL_STAGE } from './stages';
import { getVehicle, getOffroader, getMountainBike, LONGBOARD } from './vehicles';
import { getFreeMap } from './free-maps';
import { offroadStage } from './free-roam';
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

export function eventSelection(event: EventId, mode: RaceMode, stageId: unknown, vehicleId: unknown) {
  if (event === 'free') {
    const { vehicle } = raceSelection(mode, stageId, vehicleId);
    return { mode, stage: getFreeMap(stageId), vehicle };
  }
  if (event === 'mixed') {
    const stage = getStage(stageId);
    return { mode: 'classic' as const, stage: eventStageAllowed(event, stage) ? stage : getStage('pine'), vehicle: mixedVehicle(vehicleId, mode === 'flight') };
  }
  if (mode === 'mountain') mode = 'classic';
  const { stage, vehicle } = raceSelection(mode, stageId, vehicleId);
  return { mode, stage, vehicle };
}
