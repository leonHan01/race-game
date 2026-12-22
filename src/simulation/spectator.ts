import type { Race } from './race';
import { GHOST_COLORS } from '../content/ghosts';

const REPLAY_START = 5;

function spectatorEntry(race: Race, index: number, elapsed: number) {
  if (index < REPLAY_START) {
    const car = race.opponents.cars[index];
    return { index, name: `AI · ${car.name}`, color: car.color, position: car.position,
      distance: car.distance, speed: car.speed, finishTime: car.finishTime };
  }
  const i = index - REPLAY_START, run = race.ghost.replays[i];
  const pose = race.ghost.sample(Math.min(elapsed, run.duration), i)!;
  return { index, name: `历史 #${i + 1}`, color: GHOST_COLORS[i], position: pose.position,
    distance: pose.distance, speed: pose.speed, finishTime: elapsed >= run.duration ? run.duration : null };
}

/** Stable entry order is used for camera selection; standings use live progress. */
export function spectatorEntries(race: Race, elapsed = race.elapsed) {
  const entries = [];
  for (let i = 0; i < race.opponents.cars.length; i++) entries.push(spectatorEntry(race, i, elapsed));
  for (let i = 0; i < race.ghost.replays.length; i++) entries.push(spectatorEntry(race, i + REPLAY_START, elapsed));
  return entries;
}

export function spectatorStandings(race: Race) {
  return spectatorEntries(race).sort((a, b) =>
    a.finishTime !== null && b.finishTime !== null ? a.finishTime - b.finishTime
      : a.finishTime !== null ? -1 : b.finishTime !== null ? 1 : b.distance - a.distance);
}

export function spectatorFocus(race: Race, elapsed = race.elapsed) {
  const { spectatorTarget: target, ghost } = race;
  const cars = race.opponents.cars;
  if (cars[target] || ghost.replays[target - REPLAY_START]) return spectatorEntry(race, target, elapsed);
  if (race.spectatorMode === 'ai' && race.phase === 'finished') {
    const winner = cars.reduce((best, car, i) => (car.finishTime ?? Infinity) < (cars[best].finishTime ?? Infinity) ? i : best, 0);
    return spectatorEntry(race, winner, elapsed);
  }
  // Strict comparisons preserve the stable ordering on ties. Once everyone
  // finishes the camera returns to the first entrant.
  let best = cars.length ? 0 : REPLAY_START, distance = -Infinity;
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    if (car.finishTime === null && car.distance > distance) {
      best = i; distance = car.distance;
    }
  }
  for (let i = 0; i < ghost.replays.length; i++) {
    if (elapsed >= ghost.replays[i].duration) continue;
    const pose = ghost.sample(elapsed, i)!;
    if (pose.distance > distance) {
      best = i + REPLAY_START; distance = pose.distance;
    }
  }
  return spectatorEntry(race, best, elapsed);
}
