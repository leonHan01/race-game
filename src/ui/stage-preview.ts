import type { StageDefinition } from '../content/stages';
import { Track } from '../simulation/track';
import { routeThumbnail } from './route-thumbnail';
import { stageElevation } from './stage-elevation';

const previews = new WeakMap<StageDefinition, { length: number; html: string }>();

/** Cache immutable route art, leaving selection and personal records live. */
export function stagePreview(stage: StageDefinition) {
  let preview = previews.get(stage);
  if (!preview) {
    const track = new Track(stage);
    preview = { length: track.length, html: routeThumbnail(track) + stageElevation(track) };
    previews.set(stage, preview);
  }
  return preview;
}
