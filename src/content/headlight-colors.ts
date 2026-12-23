import { getVehicle, type VehicleId } from './vehicles';

export const headlightColors = {
  white: { name: '雪白', hex: '#ffffff' },
  gold: { name: '竞速黄', hex: '#ffda23' },
  amber: { name: '琥珀橙', hex: '#ff8426' },
  pink: { name: '霓虹粉', hex: '#ff499e' },
  violet: { name: '极光紫', hex: '#ac58ff' },
  blue: { name: '电光蓝', hex: '#377aff' },
  cyan: { name: '冰川蓝', hex: '#46eaff' },
  mint: { name: '薄荷绿', hex: '#40ff99' },
} as const;

export type HeadlightColor = keyof typeof headlightColors;
export type HeadlightChoices = Partial<Record<VehicleId, HeadlightColor>>;

export function isHeadlightColor(value: unknown): value is HeadlightColor {
  return typeof value === 'string' && Object.hasOwn(headlightColors, value);
}

export function supportsHeadlightColor(id: string): id is VehicleId {
  const vehicle = getVehicle(id);
  return vehicle.id === id && (vehicle.mode === 'car' || vehicle.mode === 'motorcycle');
}

export function readHeadlightColors(saved: unknown): HeadlightChoices {
  const choices: HeadlightChoices = {};
  if (saved && typeof saved === 'object') {
    for (const [id, color] of Object.entries(saved)) {
      if (isHeadlightColor(color) && supportsHeadlightColor(id)) choices[id] = color;
    }
  }
  return choices;
}
