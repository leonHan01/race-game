import { getVehicle, type VehicleId } from './vehicles';

// The picker and the casting share the same outline, in hundredths of the rim radius.
type Contour = readonly (readonly [number, number])[];
export interface RimDesign {
  name: string;
  count: number;
  color: string;
  outline: Contour;
  windows?: readonly Contour[];
  inspiration?: string;
  crossed?: boolean;
  beadlock?: boolean;
  vane?: { outline: Contour; color: string; angle: number };
}

// Clockwise outer face, counterclockwise openings. Both the icon and the
// extrusion use the same circles, including the bore behind the centre cap.
function circle(radius: number, segments: number, x = 0, y = 0): Contour {
  return Array.from({ length: segments }, (_, i) => {
    const angle = i * 2 * Math.PI / segments;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
}

// Alternating circular ports and smaller vents in a continuous wheel face.
function countachWindows(): Contour[] {
  const holes: Contour[] = [circle(14, 16)];
  for (let i = 0; i < 5; i++) {
    const angle = i * 2 * Math.PI / 5;
    holes.push(circle(21, 16, 68 * Math.sin(angle), 68 * Math.cos(angle)));
    const c = Math.cos(angle + Math.PI / 5), s = Math.sin(angle + Math.PI / 5);
    holes.push([[-5, 40], [5, 40], [11, 71], [8, 79], [-8, 79], [-11, 71]]
      .map(([x, y]) => [x * c + y * s, y * c - x * s]));
  }
  return holes;
}

export const rims = {
  star: { name: '五芒星', count: 5, color: '#e2e8ee',
    outline: [[-12, 9], [-9, 45], [-13, 95], [13, 95], [9, 45], [12, 9]] },
  fork: { name: '分叉 Y 辐', count: 5, color: '#d7a66b',
    outline: [[-9, 9], [-6, 48], [-27, 93], [-19, 95], [0, 60], [19, 95], [27, 93], [6, 48], [9, 9]] },
  turbine: { name: '涡扇七辐', count: 7, color: '#92adc5',
    outline: [[-6, 9], [-11, 50], [-31, 92], [-7, 97], [4, 53], [6, 9]] },
  radial: { name: '密集十二辐', count: 12, color: '#f1d59c',
    outline: [[-4, 9], [-2.5, 76], [-4, 96], [4, 96], [2.5, 76], [4, 9]] },
  vortex: { name: '三叶回旋', count: 3, color: '#5ee1dd',
    outline: [[-14, 9], [-15, 32], [-22, 53], [-37, 72], [-54, 81], [-36, 90],
      [-16, 96], [3, 96], [15, 69], [19, 43], [15, 9]],
    windows: [[[-6, 32], [6, 43], [4, 61], [-4, 83], [-26, 80], [-13, 60]]] },
  bolt: { name: '雷霆闪电', count: 4, color: '#ffe15b',
    outline: [[-10, 10], [-25, 59], [-4, 54], [-35, 90], [-13, 96],
      [23, 39], [0, 44], [13, 10]] },
  honeycomb: { name: '蜂巢六角', count: 6, color: '#ff9452',
    outline: [[-6, 10], [-10, 31], [-28, 54], [-28, 70], [-11, 87], [-11, 96],
      [11, 96], [11, 87], [28, 70], [28, 54], [10, 31], [6, 10]],
    windows: [[[0, 37], [19, 56], [19, 67], [0, 81], [-19, 67], [-19, 56]]] },
  scythe: { name: '疾风弯刀', count: 8, color: '#88beff',
    outline: [[-5, 10], [-5, 33], [0, 54], [10, 72], [27, 92], [44, 86],
      [57, 78], [36, 72], [20, 61], [10, 45], [5, 27], [5, 10]] },
  trident: { name: '海神三叉戟', count: 5, color: '#c5a2ff',
    outline: [[-9, 10], [-12, 46], [-38, 89], [-29, 92], [-4, 58], [-4, 96],
      [4, 96], [4, 58], [29, 92], [38, 89], [12, 46], [9, 10]] },
  lace: { name: '钻石蛛网', count: 9, color: '#e7cca5',
    outline: [[-4, 10], [-5, 31], [-16, 54], [-8, 73], [-16, 95], [-10, 96],
      [0, 77], [10, 96], [16, 95], [8, 73], [16, 54], [5, 31], [4, 10]],
    windows: [[[0, 37], [10, 55], [0, 69], [-10, 55]]] },
  aero: { name: '赤焰风盾', count: 6, color: '#f66358',
    outline: [[-5, 10], [-19, 39], [-43, 86], [-22, 94], [0, 97], [22, 94],
      [43, 86], [18, 40], [5, 10]],
    windows: [[[-13, 51], [0, 48], [30, 82], [8, 88]]] },
  dial: { name: '米兰五孔', inspiration: 'Alfa Romeo Giulia', count: 1, color: '#87939f',
    outline: [...circle(96, 48)].reverse(),
    windows: [circle(14, 16), ...Array.from({ length: 5 }, (_, i) => {
      const angle = i * 2 * Math.PI / 5;
      return circle(31, 20, 60 * Math.sin(angle), 60 * Math.cos(angle));
    })] },
  petal: { name: '银翼五瓣', inspiration: 'Porsche 911 S · Fuchs', count: 5, color: '#e3e5e3',
    outline: [[-10, 10], [-16, 27], [-19, 44], [-17, 58], [-10, 76], [-8, 87],
      [-16, 95], [16, 95], [8, 87], [10, 76], [17, 58], [19, 44], [16, 27], [10, 10]] },
  mesh: { name: '金网交织', inspiration: 'BMW M3 E30 · BBS', count: 12, color: '#d7ab64', crossed: true,
    outline: [[-9, 13], [62, 74], [67, 70], [-4, 10]] },
  forged: { name: '古铜六辐', inspiration: 'RAYS Volk Racing TE37', count: 6, color: '#b88151',
    outline: [[-7, 10], [-12, 28], [-10, 42], [-10, 84], [-15, 95],
      [15, 95], [10, 84], [10, 42], [12, 28], [7, 10]] },
  spider: { name: '钛刃双叉', inspiration: 'Corvette Z06 · Spider', count: 5, color: '#a8b4c0',
    outline: [[-9, 9], [-15, 29], [-18, 59], [-31, 92], [-21, 94], [-9, 62],
      [0, 35], [9, 62], [21, 94], [31, 92], [18, 59], [15, 29], [9, 9]] },
  beadlock: { name: '荒野锁圈', inspiration: 'Ford Bronco Raptor', count: 8, color: '#68737a', beadlock: true,
    outline: [[-5, 10], [-12, 34], [-11, 62], [-18, 87], [18, 87], [11, 62], [12, 34], [5, 10]],
    windows: [[[-5, 42], [5, 42], [5, 65], [-5, 65]]] },
  speciale: { name: '钻切星芒', inspiration: 'Ferrari 296 Speciale', count: 5, color: '#89939f',
    outline: [[-9, 10], [-11, 27], [-24, 73], [-27, 93], [-7, 96], [11, 95],
      [16, 82], [10, 47], [11, 24], [8, 10]],
    windows: [[[-6, 43], [-2, 37], [0, 66], [-3, 84], [-17, 83]]] },
  stradale: { name: '绯红旋翼', inspiration: 'Ferrari SF90 Stradale', count: 5, color: '#e1e5e9',
    outline: [[-10, 10], [-12, 39], [-7, 70], [4, 96], [23, 94],
      [11, 68], [6, 41], [10, 10]],
    vane: { color: '#d44035', angle: 36,
      outline: [[-19, 94], [0, 97], [19, 95], [9, 89], [-5, 71], [-11, 72]] } },
  revuelto: { name: '雷霆双角', inspiration: 'Lamborghini Revuelto', count: 5, color: '#edaa49',
    outline: [[-7, 9], [-11, 41], [-23, 57], [-42, 87], [-30, 92], [-16, 71], [0, 64],
      [16, 71], [30, 92], [42, 87], [23, 57], [11, 41], [7, 9]],
    windows: [[[0, 33], [6, 42], [12, 54], [0, 59], [-12, 54], [-6, 42]]] },
  countach: { name: '幻影拨盘', inspiration: 'Lamborghini Countach LPI 800-4', count: 1, color: '#d3cbbd',
    outline: [...circle(96, 48)].reverse(), windows: countachWindows() },
  veyron: { name: '极光八翼', inspiration: 'Bugatti Veyron Fbg par Hermès', count: 8, color: '#e4edf4',
    outline: [[-5, 10], [-10, 28], [-10, 64], [-25, 78], [-31, 91], [0, 97],
      [31, 91], [25, 78], [10, 64], [10, 28], [5, 10]],
    windows: [[[-17, 82], [-9, 76], [9, 76], [17, 82], [17, 87], [0, 90], [-17, 87]]] },
  purSport: { name: '蓝焰风环', inspiration: 'Bugatti Chiron Pur Sport', count: 5, color: '#439ada',
    outline: [[-8, 10], [-6, 36], [-12, 52], [-36, 90], [-27, 93], [-6, 62],
      [0, 57], [6, 62], [27, 93], [36, 90], [12, 52], [6, 36], [8, 10]],
    vane: { color: '#364150', angle: 0,
      outline: [[-28, 92], [0, 97], [28, 92], [19, 79], [4, 83], [-12, 78], [-19, 79]] } },
} as const satisfies Record<string, RimDesign>;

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
