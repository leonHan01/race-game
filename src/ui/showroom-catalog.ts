import { fittedTeamWrap } from '../content/team-wraps';
import type { PaintChoice } from '../content/shared-wraps';
import { MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { isBasicPaint, LIVERIES, type Settings } from '../settings';
import type { RaceMode } from '../content/modes';

const garageVehicles = [
  ...VEHICLES.filter(v => v.mode === 'car'), ...OFFROAD_VEHICLES, ...MOUNTAIN_BIKES,
  ...VEHICLES.filter(v => v.mode === 'motorcycle'),
];

export interface ShowroomFinish {
  index: number;
  paint: number | 'team';
  name: string;
  color?: string;
}

interface Model {
  id: string;
  name: string;
  variants: { vehicle: VehicleDefinition; wrap: string }[];
  finishes: ShowroomFinish[];
}
interface Brand { name: string; models: Model[] }

function modelNames(name: string) {
  // Some off-road names omit the space. Keep the AMG variants under 奔驰.
  const normalized = name.replace(/^梅赛德斯-AMG SLS /, '奔驰 SLS ').replace(/^梅赛德斯-AMG /, '奔驰 AMG ');
  const brand = ['美嘉欣 MJX', '京商 Kyosho', '田宫 Tamiya', '奔驰', '路虎', '丰田', '福特', '铃木', 'MOUNTAIN CYCLE']
    .find(prefix => normalized.startsWith(prefix)) ?? normalized.split(' ')[0];
  return { brand, model: normalized.slice(brand.length).trim() };
}

function finishesFor(vehicle: VehicleDefinition, index: number, wrap: string) {
  const finishes: ShowroomFinish[] = [];
  const edition = vehicle.edition && !vehicle.velocity;
  if (edition) {
    // A named wrap has its own vehicle ID. Its label can itself contain " · ".
    finishes.push({ index, paint: 0, name: wrap });
  }
  const team = fittedTeamWrap(vehicle.id);
  const stock = vehicle.suspension ?? roadSpec(vehicle);
  if (team) finishes.push({ index, paint: 'team', name: team.name, color: team.color });
  LIVERIES.forEach((paint, i) => {
    if (edition && !isBasicPaint(i)) return;
    const { name, color } = !i && stock ? { name: '原厂涂装', color: '#' + stock.color } : paint;
    finishes.push({ index, paint: i, name, color });
  });
  return finishes;
}

const brands = new Map<string, Brand>();
for (const vehicle of garageVehicles) {
  const [title, ...label] = vehicle.name.split(' · ');
  const names = modelNames(title);
  const brand: Brand = brands.get(names.brand) ?? { name: names.brand, models: [] };
  brands.set(brand.name, brand);
  let model = brand.models.find(item => item.name === names.model);
  if (!model) {
    model = { id: vehicle.id, name: names.model, variants: [], finishes: [] };
    brand.models.push(model);
  }
  model.variants.push({ vehicle, wrap: label.join(' · ') });
}

export const showroomBrands = [...brands.values()].sort((a, b) =>
  b.models.length - a.models.length || a.name.localeCompare(b.name, 'zh-CN'));
export const featuredBrandCount = showroomBrands.filter(brand => brand.models.length > 1).length;

// Search and paint selection address individual editions. Browsing counts each model once.
const modelStarts: number[] = [];
export const showroomPaths: { brand: Brand; model: Model; modelIndex: number; finishes: ShowroomFinish[] }[] = [];
export const showroomModels: VehicleDefinition[] = [];
for (const brand of showroomBrands) {
  for (const model of brand.models) {
    const modelIndex = modelStarts.length;
    modelStarts.push(showroomModels.length);
    for (const { vehicle, wrap } of model.variants) {
      const finishes = finishesFor(vehicle, showroomModels.length, wrap);
      // Multiple editions share a model. List the basic colours only once.
      const first = model.finishes.length === 0;
      model.finishes.push(...finishes.filter(f => first || !isBasicPaint(f.paint)));
      showroomModels.push(vehicle);
      showroomPaths.push({ brand, model, modelIndex, finishes });
    }
  }
}
export const showroomModelCount = modelStarts.length;

export function showroomFinish(index: number, paint: ShowroomFinish['paint']) {
  const { finishes } = showroomPaths[index];
  return finishes.find(finish => finish.paint === paint) ?? finishes[0];
}

export function adjacentShowroomFinish(index: number, step: -1 | 1, paint: ShowroomFinish['paint']) {
  const next = (showroomPaths[index].modelIndex + step + showroomModelCount) % showroomModelCount;
  return showroomFinish(modelStarts[next], paint);
}

type ShowroomSelection = Pick<Settings, 'spray' | 'sprayPhoto'> & { finish: ShowroomFinish };

// Only the explicit "use" action commits a preview. Keep each event's saved route.
export function selectShowroomVehicle(target: Settings, { finish, spray, sprayPhoto }: ShowroomSelection): RaceMode {
  const vehicle = showroomModels[finish.index];
  target.livery = finish.paint === 'team' ? 0 : finish.paint;
  if (fittedTeamWrap(vehicle.id)) target.teamWrap = finish.paint === 'team';
  target.spray = spray;
  target.sprayPhoto = sprayPhoto;

  if (target.mode === 'mini' && (vehicle.mode === 'car' || vehicle.mode === 'motorcycle')) {
    target.miniVehicleId = vehicle.id;
    return 'mini';
  }
  // Other races accept off-road vehicles only in a mixed grid.
  if (target.eventId === 'mixed' || vehicle.suspension) {
    target.eventId = 'mixed';
    target.mixedVehicleId = vehicle.id;
    return 'classic';
  }
  target.eventId = 'race';
  if (vehicle.mode === 'bicycle') {
    target.mtbVehicleId = vehicle.id;
    return 'mtb';
  }
  target.vehicleId = vehicle.id;
  return 'classic';
}

// A previous donor also replaces the window numbers and wing endplates.
// Restore the whole atlas on selection, leaving subsequent previews available.
export function showroomSpray(finish: ShowroomFinish, current: PaintChoice): PaintChoice {
  const vehicle = showroomModels[finish.index];
  const ownArtwork = vehicle.edition === 'f296' || vehicle.id === 'mustanggt3' ||
    vehicle.id === 'ae86' || vehicle.id === 'z4gt3';
  return ownArtwork && finish.paint === 0 ? 'none' : current;
}

// Keep the selected edition's wheels and trim when comparing solid colours.
export function showroomOptions(index: number) {
  return showroomPaths[index].model.finishes.map(f => isBasicPaint(f.paint) ? showroomFinish(index, f.paint) : f);
}
