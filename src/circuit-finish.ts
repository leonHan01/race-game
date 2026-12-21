import { FINISH_COAST_SECONDS, type Race } from './simulation/race';

// Audio and particles use the same post-line clock. Neither the race timer
// nor the ghost timeline advances after the last checkpoint.
export function nightFinishTime(race: Race, night: boolean) {
  if (!night || race.phase !== 'finished' || !race.track.definition.grandstands ||
      race.spectating || race.crashed || race.isFree || race.challenge.outcome === 'lost' ||
      !race.checkpointCount || race.splits.length !== race.checkpointCount) return;
  return FINISH_COAST_SECONDS - race.finishCoastRemaining;
}
