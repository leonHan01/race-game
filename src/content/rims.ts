import { getVehicle, type VehicleId } from './vehicles';

// The picker and the casting share the same outline, in hundredths of the rim radius.
export const rims = {
  star: { name: '五芒星', count: 5, color: '#e2e8ee',
    outline: [[-12, 9], [-9, 45], [-13, 95], [13, 95], [9, 45], [12, 9]] },
  fork: { name: '分叉 Y 辐', count: 5, color: '#d7a66b',
    outline: [[-9, 9], [-6, 48], [-27, 93], [-19, 95], [0, 60], [19, 95], [27, 93], [6, 48], [9, 9]] },
  turbine: { name: '涡扇七辐', count: 7, color: '#92adc5',
    outline: [[-6, 9], [-11, 50], [-31, 92], [-7, 97], [4, 53], [6, 9]] },
  radial: { name: '密集十二辐', count: 12, color: '#f1d59c',
    outline: [[-4, 9], [-2.5, 76], [-4, 96], [4, 96], [2.5, 76], [4, 9]] },
} as const;

export const rimColors = {
  black: { name: '曜石黑', hex: '#292e36' },
  silver: { name: '钛银', hex: '#abb6c4' },
  white: { name: '珍珠白', hex: '#fffdf5' },
  gold: { name: '香槟金', hex: '#f4c465' },
  bronze: { name: '古铜', hex: '#bd7947' },
  red: { name: '赛车红', hex: '#ef3836' },
  blue: { name: '电光蓝', hex: '#338aff' },
  purple: { name: '极光紫', hex: '#af70ff' },
} as const;

export const caliperColors = {
  red: { name: '赛车红', hex: '#fc3326' },
  orange: { name: '熔岩橙', hex: '#ff771a' },
  yellow: { name: '明黄', hex: '#ffdc24' },
  lime: { name: '荧光绿', hex: '#a2ed29' },
  blue: { name: '电光蓝', hex: '#218bff' },
  purple: { name: '极光紫', hex: '#ae65ff' },
  silver: { name: '钛银', hex: '#c3ccd5' },
  black: { name: '曜石黑', hex: '#282c32' },
} as const;

export type CaliperColor = keyof typeof caliperColors;
export type CaliperChoices = Partial<Record<VehicleId, CaliperColor>>;
export type RimColor = keyof typeof rimColors;
export type RimColorChoices = Partial<Record<VehicleId, RimColor>>;
export type RimStyle = keyof typeof rims;
export type RimChoices = Partial<Record<VehicleId, RimStyle>>;

export function isRimStyle(value: unknown): value is RimStyle {
  return typeof value === 'string' && Object.hasOwn(rims, value);
}

export function isRimColor(value: unknown): value is RimColor {
  return typeof value === 'string' && Object.hasOwn(rimColors, value);
}

export function isCaliperColor(value: unknown): value is CaliperColor {
  return typeof value === 'string' && Object.hasOwn(caliperColors, value);
}

function readChoices<T extends string>(saved: unknown, valid: (value: unknown) => value is T) {
  const choices: Partial<Record<VehicleId, T>> = {};
  if (saved && typeof saved === 'object') {
    for (const [id, choice] of Object.entries(saved)) {
      if (!valid(choice)) continue;
      const vehicle = getVehicle(id);
      if (vehicle.id === id && !vehicle.board) choices[vehicle.id] = choice;
    }
  }
  return choices;
}

export const readRims = (saved: unknown): RimChoices => readChoices(saved, isRimStyle);
export const readRimColors = (saved: unknown): RimColorChoices => readChoices(saved, isRimColor);
export const readCaliperColors = (saved: unknown): CaliperChoices => readChoices(saved, isCaliperColor);
