import type { Track } from '../simulation/track';

export const BAY_LENGTH = 24;

// The same deck determines the view from each seat, the fence run and the
// nearest source of crowd noise, including on curved sections of the track.
export function standLayout(track: Track) {
  return track.definition.grandstands!.sections.map(([distance, side, bays]) => ({
    side, bays, halfLength: BAY_LENGTH * bays / 2,
    centre: track.position(distance, side * (track.boundaryEdge + 12)),
    frame: track.sample(distance),
  }));
}
