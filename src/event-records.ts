import { recordKey } from './settings';
import type { Race } from './simulation/race';

export interface EventRecord { time: number }
export const eventRecordKey = (race: Race) => `dustline-event-v1-${race.eventId}-solo-${recordKey(race)}${race.mixedVehicleId?.startsWith('flight:') ? '-flight' : ''}`;
export function bestEventRecord(race: Race): EventRecord | null {
  try {
    const record = JSON.parse(localStorage.getItem(eventRecordKey(race)) ?? 'null');
    return record && Number.isFinite(record.time) && record.time > 0 ? record : null;
  } catch { return null; }
}
export function saveEventRecord(race: Race) {
  if (!race.isMixed || race.crashed || race.spectating || race.phase !== 'finished' || race.splits.length !== race.checkpointCount) return false;
  const record = { time: race.totalTime };
  if (!Number.isFinite(record.time) || record.time <= 0) return false;
  const best = bestEventRecord(race);
  if (best && record.time >= best.time) return false;
  try { localStorage.setItem(eventRecordKey(race), JSON.stringify(record)); } catch { /* A private session can still finish a race. */ }
  return true;
}
