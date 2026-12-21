import { recordKey } from './settings';
import type { Race } from './simulation/race';

export interface EventRecord { score: number; time: number }
export const eventRecordKey = (race: Race) => `dustline-event-v1-${race.eventId}-${race.eventId === 'pursuit' ? race.challenge.role : 'solo'}-${recordKey(race)}${race.mixedVehicleId?.startsWith('flight:') ? '-flight' : ''}`;
export function bestEventRecord(race: Race): EventRecord | null {
  try {
    const record = JSON.parse(localStorage.getItem(eventRecordKey(race)) ?? 'null');
    return record && Number.isFinite(record.score) && record.score >= 0 && Number.isFinite(record.time) && record.time > 0 ? record : null;
  } catch { return null; }
}
export function saveEventRecord(race: Race) {
  if (race.isFree || race.eventId === 'race' || race.crashed || race.spectating || race.phase !== 'finished' || !['won', 'complete'].includes(race.challenge.outcome)) return false;
  const record = { score: Math.floor(race.challenge.score), time: race.totalTime };
  if (!Number.isFinite(record.score) || record.score < 0 || !Number.isFinite(record.time) || record.time <= 0) return false;
  const best = bestEventRecord(race);
  if (best && (race.challenge.scored ? record.score < best.score || (record.score === best.score && record.time >= best.time) : record.time >= best.time)) return false;
  try { localStorage.setItem(eventRecordKey(race), JSON.stringify(record)); } catch { /* A private session can still finish a challenge. */ }
  return true;
}
