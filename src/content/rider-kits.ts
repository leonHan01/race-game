import type { RiderOutfit } from '../settings';

export type ShirtId = Exclude<RiderOutfit, 'leathers'>;

export const pantsColors = {
  auto: { name: '随上衣', color: '' },
  black: { name: '黑色', color: '#202128' },
  white: { name: '米白', color: '#f1ead6' },
  red: { name: '红色', color: '#cf303b' },
  yellow: { name: '黄色', color: '#f3bd2d' },
  green: { name: '绿色', color: '#238557' },
  blue: { name: '蓝色', color: '#3166be' },
  purple: { name: '紫色', color: '#7951ba' },
  khaki: { name: '卡其', color: '#bb9566' },
};
export type PantsLength = 'short' | 'long';
export type PantsColor = keyof typeof pantsColors;
export const isPantsColor = (id: unknown): id is PantsColor => typeof id === 'string' && Object.hasOwn(pantsColors, id);

export function drawWithoutReplacement<T>(choices: T[], count: number, random: () => number) {
  const remaining: T[] = [];
  return Array.from({ length: count }, () => {
    if (!remaining.length) remaining.push(...choices);
    return remaining.splice(Math.floor(random() * remaining.length), 1)[0];
  });
}

/** Reserve the player's shirt while they're racing. */
export function rivalShirts(count: number, player?: RiderOutfit, random = Math.random): ShirtId[] {
  const choices = (Object.keys(riderKits) as ShirtId[]).filter(id => id !== player);
  return drawWithoutReplacement(choices, count, random);
}

export interface RivalPants {
  readonly length: PantsLength;
  readonly color: Exclude<PantsColor, 'auto'>;
}

/** Shuffle both cuts across the grid, with a random extra cut for odd fields. */
export function rivalPants(count: number, random = Math.random): RivalPants[] {
  if (!count) return [];
  const colors = (Object.keys(pantsColors) as PantsColor[]).filter(id => id !== 'auto');
  let longLeft = Math.floor(count / 2) + (count % 2 && random() < .5 ? 1 : 0);
  return drawWithoutReplacement(colors, count, random).map((color, i) => {
    const long = random() < longLeft / (count - i);
    if (long) longLeft--;
    return { length: long ? 'long' : 'short', color };
  });
}

export interface RiderGear {
  helmet: string; helmetStripe: string;
  shoe: string; shoeStripe: string;
}

interface Kit {
  body: string; sleeve: string; trim: string; shorts: string; stripe: string;
  gear: RiderGear;
  loose: boolean;
  // The cloth print and wardrobe thumbnail use the same 100 × 100 artwork.
  art: readonly [string, string][];
  label?: string;
}

const navy = '#123344', ivory = '#fff3d8', citrus = '#e0ff51', aqua = '#43e1d7';

function plainTee(body: string, trim: string, shorts: string): Kit {
  return {
    body, sleeve: body, trim, shorts, stripe: body, loose: true, art: [],
    gear: { helmet: body, helmetStripe: trim, shoe: ivory, shoeStripe: body },
  };
}

export const riderKits: Record<ShirtId, Kit> = {
  alpine: {
    body: ivory, sleeve: '#207275', trim: '#fa682f', shorts: '#213340', stripe: '#207275', loose: false,
    gear: { helmet: '#207275', helmetStripe: '#ff843e', shoe: ivory, shoeStripe: '#fa682f' },
    art: [['#fa682f', 'M50 9A31 31 0 1 0 50 71A31 31 0 1 0 50 9'], [navy, 'M3 73 27 46 35 53 50 29 65 50 73 43 97 73Z']],
  },
  varsity: {
    body: '#e7472b', sleeve: navy, trim: ivory, shorts: '#213340', stripe: '#e7472b', loose: true, art: [],
    gear: { helmet: '#e7472b', helmetStripe: ivory, shoe: navy, shoeStripe: ivory },
  },
  breaker: {
    body: '#1249aa', sleeve: '#0c2e73', trim: aqua, shorts: '#172841', stripe: aqua, loose: true, label: 'HIGH TIDE',
    gear: { helmet: '#1358bd', helmetStripe: aqua, shoe: '#97f4ed', shoeStripe: '#ffbc50' },
    art: [
      ['#ffbc50', 'M67 8A22 22 0 1 0 67 52A22 22 0 1 0 67 8'],
      [ivory, 'M3 59C30 61 29 19 59 20Q82 20 81 41Q71 29 62 38Q54 48 71 54Q80 58 97 50Q73 77 44 65Q21 73 3 59Z'],
      [aqua, 'M5 63Q28 69 42 42Q50 30 64 29Q44 43 56 55Q72 68 97 55Q72 79 45 69Q21 78 5 63ZM18 78Q36 69 55 76T90 74Q74 86 54 81T18 78Z'],
    ],
  },
  voltage: {
    body: '#242433', sleeve: '#393955', trim: citrus, shorts: '#31314b', stripe: '#a595ff', loose: false, label: 'OVERDRIVE',
    gear: { helmet: citrus, helmetStripe: '#493997', shoe: '#393955', shoeStripe: citrus },
    art: [
      ['#a595ff', 'M6 19H37L25 31H6ZM6 39H22L11 51H6ZM62 62H94V74H50ZM77 42H94V54H66Z'],
      [citrus, 'M51 4H82L53 34H77L21 84L40 47H15Z'],
      [ivory, 'M53 8H64L30 41H23Z'],
    ],
  },
  bloom: {
    body: '#ffabbd', sleeve: '#ae2955', trim: '#fff4cf', shorts: '#611d40', stripe: '#ff829d', loose: false, label: 'WILDFLOWER',
    gear: { helmet: '#ff91ad', helmetStripe: '#8d204b', shoe: '#9e244f', shoeStripe: '#fff4cf' },
    art: [
      [ivory, 'M50 21C65 -10 89 12 71 33C108 27 99 61 73 53C100 79 67 94 58 66C53 98 19 85 34 61C3 78 -5 43 26 42C-2 21 26 1 40 26Q43 7 50 21Z'],
      ['#a61e51', 'M51 26A18 18 0 1 0 51 62A18 18 0 1 0 51 26'],
      ['#ffd23f', 'M51 32A12 12 0 1 0 51 56A12 12 0 1 0 51 32'],
    ],
  },
  checkers: {
    body: '#ff782d', sleeve: '#24212b', trim: ivory, shorts: '#282630', stripe: '#ff782d', loose: true, label: 'LAST LAP',
    gear: { helmet: '#ff782d', helmetStripe: '#24212b', shoe: '#282630', shoeStripe: '#ff913b' },
    art: [
      [ivory, 'M14 14H96L83 70H1Z'],
      ['#211f27', 'M14 14H34L31 28H11ZM54 14H74L71 28H51ZM31 28H51L48 42H28ZM71 28H93L90 42H68ZM8 42H28L25 56H5ZM48 42H68L65 56H45ZM25 56H45L42 70H21ZM65 56H86L83 70H62Z'],
    ],
  },
  orbit: {
    body: '#503397', sleeve: '#9272ef', trim: '#ffda72', shorts: '#1a1c3e', stripe: '#c4a5ff', loose: true, label: 'NIGHT ORBIT',
    gear: { helmet: '#6540bd', helmetStripe: '#ffda72', shoe: '#c4a5ff', shoeStripe: '#ffda72' },
    art: [
      ['#d4c4ff', 'M50 13A29 29 0 1 0 50 71A29 29 0 1 0 50 13'],
      ['#8956cc', 'M21 44Q52 48 75 27Q84 42 70 59Q39 74 21 44Z'],
      ['#ffda72', 'M23 40Q-20 73 55 42Q112 16 72 23L67 19Q121 8 65 41Q-30 86 22 34ZM15 7L18 15 26 18 18 21 15 29 12 21 4 18 12 15ZM84 50L87 58 95 61 87 64 84 72 81 64 73 61 81 58Z'],
    ],
  },
  black: plainTee('#191b21', '#545963', pantsColors.khaki.color),
  red: plainTee('#e32232', '#a51828', pantsColors.black.color),
  yellow: plainTee('#ffda25', '#e69f14', pantsColors.blue.color),
  green: plainTee('#12af59', '#0a7648', pantsColors.white.color),
};
