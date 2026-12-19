import { getAirframe } from '../content/airframes';
import type { VehicleDefinition } from '../content/vehicles';
import { thumbnailImage } from './vehicle-thumbnail';

// Older aircraft share IDs with road cars. Keep the two sets of images separate.
export function aircraftThumbnail(vehicle: VehicleDefinition, speed = 0) {
  const { sweep } = getAirframe(vehicle.id);
  const pose = sweep && speed >= sweep.endSpeed ? '-swept' : '';
  return thumbnailImage(`/aircraft/${vehicle.id}${pose}.webp`);
}
