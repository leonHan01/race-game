import { teamWraps } from '../content/team-wraps';
import { MOUNTAIN_BIKES, OFFROAD_VEHICLES, VEHICLES, roadSpec } from '../content/vehicles';
import { isBasicPaint, LIVERIES } from '../settings';

// Keep search and previous/next in the original garage order, independent of brand sorting.
export const showroomModels = [
  ...VEHICLES.filter(v => v.mode === 'car'), ...OFFROAD_VEHICLES, ...MOUNTAIN_BIKES,
  ...VEHICLES.filter(v => v.mode === 'motorcycle'),
];

export interface ShowroomFinish {
  index: number;
  paint: number | 'team';
  name: string;
  color?: string;
}

interface Model { id: string; name: string; finishes: ShowroomFinish[] }
interface Brand { name: string; models: Model[] }

function modelNames(name: string) {
  // Some off-road names omit the space. Keep the AMG variants under 奔驰.
  const normalized = name.replace(/^梅赛德斯-AMG SLS /, '奔驰 SLS ').replace(/^梅赛德斯-AMG /, '奔驰 AMG ');
  const brand = ['奔驰', '路虎', '丰田', '福特', '铃木', 'MOUNTAIN CYCLE']
    .find(prefix => normalized.startsWith(prefix)) ?? normalized.split(' ')[0];
  return { brand, model: normalized.slice(brand.length).trim() };
}

function finishesFor(index: number, wrap: string) {
  const vehicle = showroomModels[index];
  const finishes: ShowroomFinish[] = [];
  const edition = vehicle.edition && !vehicle.velocity;
  if (edition) {
    // A named wrap has its own vehicle ID. Its label can itself contain " · ".
    finishes.push({ index, paint: 0, name: wrap });
  }
  const team = teamWraps[vehicle.id];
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
export const showroomPaths = showroomModels.map((vehicle, index) => {
  const [title, ...label] = vehicle.name.split(' · ');
  const names = modelNames(title);
  const brand: Brand = brands.get(names.brand) ?? { name: names.brand, models: [] };
  brands.set(brand.name, brand);
  let model = brand.models.find(item => item.name === names.model);
  if (!model) {
    model = { id: vehicle.id, name: names.model, finishes: [] };
    brand.models.push(model);
  }
  const finishes = finishesFor(index, label.join(' · '));
  // Multiple editions share a model. List the basic colours only once.
  const first = model.finishes.length === 0;
  model.finishes.push(...finishes.filter(f => first || !isBasicPaint(f.paint)));
  return { brand, model, finishes };
});

export const showroomBrands = [...brands.values()].sort((a, b) =>
  b.models.length - a.models.length || a.name.localeCompare(b.name, 'zh-CN'));
export const featuredBrandCount = showroomBrands.filter(brand => brand.models.length > 1).length;

export function showroomFinish(index: number, paint: ShowroomFinish['paint']) {
  const { finishes } = showroomPaths[index];
  return finishes.find(finish => finish.paint === paint) ?? finishes[0];
}

// Keep the selected edition's wheels and trim when comparing solid colours.
export function showroomOptions(index: number) {
  return showroomPaths[index].model.finishes.map(f => isBasicPaint(f.paint) ? showroomFinish(index, f.paint) : f);
}
