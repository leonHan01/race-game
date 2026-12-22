import type { StageDefinition, StageId } from './stages';

export const landscapeNames = {
  auto: '跟随赛道', wasteland: '末日废土', prairie: '风车草原', mountains: '雪峰山川',
  fields: '金色原野', desert: '流金沙漠', original: '原版风景',
};
export type LandscapeSetting = keyof typeof landscapeNames;
export type Landscape = Exclude<LandscapeSetting, 'auto' | 'original'>;

export function parseLandscape(value: unknown): LandscapeSetting {
  return typeof value === 'string' && Object.hasOwn(landscapeNames, value) ? value as LandscapeSetting : 'auto';
}

// Preserve the autumn, rainforest, amusement park and polar routes' own art direction.
const defaults: Partial<Record<StageId, Landscape>> = {
  'prairie-trail': 'prairie', 'dune-trail': 'desert', 'harvest-trail': 'fields',
  quarry: 'wasteland', 'basalt-run': 'wasteland', 'redstone-ring': 'wasteland', 'caldera-ring': 'wasteland',
  valley: 'prairie', 'windmill-ring': 'prairie', 'open-range': 'prairie', 'clover-garden': 'prairie',
  'twin-jump-ring': 'prairie', 'highland-crest': 'prairie',
  'fir-trail': 'mountains', pine: 'mountains', skyline: 'mountains', 'ridge-descent': 'mountains', 'terrace-descent': 'mountains',
  'corkscrew-pass': 'mountains', 'cloudfall-run': 'mountains',
  meadow: 'fields', 'sunset-descent': 'fields', 'triple-jump-ring': 'fields',
  'dune-ring': 'desert', 'dune-switchbacks': 'desert', 'crescent-dunes': 'desert',
};

const palettes: Record<Landscape, Omit<StageDefinition['theme'], 'road' | 'shoulder'>> = {
  wasteland: { sky: '#608998', horizon: '#ff9a4c', fog: '#cda58b', ground: '#985335', rock: '#673c33', trees: '#70542b', density: 0 },
  prairie: { sky: '#449bd0', horizon: '#ffefc4', fog: '#aabdc6', ground: '#83a848', rock: '#989369', trees: '#467541', density: .085 },
  mountains: { sky: '#437ead', horizon: '#ffebcd', fog: '#b6cdda', ground: '#79914f', rock: '#727575', trees: '#345d48', density: .56 },
  fields: { sky: '#799fc6', horizon: '#ffda92', fog: '#d4bea1', ground: '#ca963b', rock: '#a37347', trees: '#6d792f', density: .065 },
  desert: { sky: '#2985ac', horizon: '#ffe1a0', fog: '#e2c29d', ground: '#da984e', rock: '#ae5731', trees: '#678154', density: 0 },
};

export function supportsLandscape(stage: StageDefinition) {
  // Velocity landmarks are authored against each map's own terrain, foliage and sky.
  return !stage.velocity && !stage.city && !stage.venue && !stage.flight && !stage.offroad;
}

export function landscapeFor(stage: StageDefinition, setting: LandscapeSetting) {
  if (!supportsLandscape(stage) || setting === 'original') return undefined;
  return setting === 'auto' ? defaults[stage.id] : setting;
}

/** Only the renderer gets this copy. The race, road surface and records retain the original stage. */
export function landscapeStage(stage: StageDefinition, setting: LandscapeSetting): StageDefinition {
  const landscape = landscapeFor(stage, setting);
  if (!landscape) return stage;
  return {
    ...stage, theme: { ...stage.theme, ...palettes[landscape] },
    scenery: { landscape, trees: landscape === 'mountains' ? 'conifer' : 'broadleaf' },
  };
}
