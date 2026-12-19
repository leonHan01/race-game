import { drawWithoutReplacement } from './rider-kits';

interface Helmet {
  name: string;
  shell: string;
  trim: string;
}

export const helmets = {
  match: { name: '随装搭配', shell: '', trim: '' },
  fox: { name: '霓虹狐', shell: '#24213f', trim: '#ff5097' },
  blaze: { name: '赤焰', shell: '#c72a22', trim: '#ffcd43' },
  falcon: { name: '雪隼', shell: '#f2f6f2', trim: '#008aca' },
  crown: { name: '黑曜金', shell: '#171d29', trim: '#ffc34c' },
  trail: { name: '青岚', shell: '#095558', trim: '#b0ff54' },
  pulse: { name: '紫电', shell: '#622cc7', trim: '#44f8ea' },
  sunset: { name: '落日', shell: '#ff7540', trim: '#49205a' },
} as const satisfies Record<string, Helmet>;
export type HelmetId = keyof typeof helmets;
export const helmetIds = Object.keys(helmets) as HelmetId[];
export const isHelmet = (id: unknown): id is HelmetId => typeof id === 'string' && Object.hasOwn(helmets, id);

export interface HelmetChoice { readonly style: HelmetId; readonly ribbons: boolean }
export const defaultHelmet: HelmetChoice = { style: 'match', ribbons: true };

export function readHelmet(value: unknown): HelmetChoice {
  if (!value || typeof value !== 'object') return defaultHelmet;
  return {
    style: 'style' in value && isHelmet(value.style) ? value.style : 'match',
    ribbons: !('ribbons' in value && value.ribbons === false),
  };
}

export function drawHelmets(count: number, player?: HelmetId, random = Math.random): HelmetId[] {
  return drawWithoutReplacement(helmetIds.filter(id => id !== player), count, random);
}
