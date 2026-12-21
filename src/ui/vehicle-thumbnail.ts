import { roadAssetPath, roadSpec, type VehicleDefinition } from '../content/vehicles';

/** The adjacent label names the vehicle. Keep previews static even in large catalogues. */
export function thumbnailImage(src: string, offroad = false) {
  return `<img class="${offroad ? 'offroad' : 'vehicle'}-preview" loading="lazy" decoding="async" width="528" height="${offroad ? 316 : 254}" src="${src}" alt="">`;
}

export function vehicleThumbnail(vehicle: VehicleDefinition) {
  if (vehicle.mode === 'bicycle') return thumbnailImage(`/vehicles/${vehicle.id}.png`);
  if (vehicle.suspension) return thumbnailImage(`/offroad/${vehicle.id}.png`, true);
  if (vehicle.edition) return thumbnailImage(`/editions/${vehicle.id}.png`);
  if (roadSpec(vehicle)) return thumbnailImage(`${roadAssetPath(vehicle)}.png`);
  const folder = vehicle.mode === 'longboard' ? 'boards' : 'vehicles';
  return thumbnailImage(`/${folder}/${vehicle.id}.webp`);
}
