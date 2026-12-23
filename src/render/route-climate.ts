import type { StageDefinition, StageId } from '../content/stages';
import { landscapeFor } from '../content/landscapes';

// Wind is the direction of travel in the XZ plane, in radians. Local
// animation, cloud motion and projected cloud shadows use the same vector.
export type Verge = 'leaf' | 'flower' | 'reed' | 'snow' | 'seed' | 'butterfly' | 'sand' | 'flag' | 'paper' | 'water' | 'vent' | 'pennants';
export type Skyline = 'swifts' | 'kites' | 'gulls' | 'geese' | 'glider' | 'hawk' | 'lanterns' | 'airliner' | 'signal';

function climate(verge: Verge, color: string, accent: string, skyline: Skyline, bearing: number, speed: number, haze: number) {
  return { verge, color, accent, skyline, bearing, speed, haze };
}

export const routeClimate = {
  akina: climate('leaf', '#e45218', '#ffbf34', 'swifts', 2.78, .92, .36),
  akagi: climate('butterfly', '#fff8b1', '#e186af', 'geese', -.49, .58, .57),
  myogi: climate('seed', '#ffd98c', '#c36942', 'hawk', 2.71, 1.43, .28),
  usui: climate('reed', '#608541', '#cca46b', 'geese', -.26, .61, .73),
  pine: climate('seed', '#cfe6ed', '#dcce90', 'glider', 2.8, 1.05, .39),
  kelo: climate('snow', '#bbd6ff', '#fff9ec', 'geese', -2.64, 1.3, .65),
  bahrain: climate('flag', '#e63541', '#fff2d4', 'airliner', .21, 1.46, .5),
  monaco: climate('flag', '#f44443', '#fdf9e0', 'glider', 2.46, .89, .24),
  kirisame: climate('leaf', '#ed8234', '#ac3520', 'lanterns', -.54, .53, .89),
  gotham: climate('paper', '#a0b3ca', '#becbd4', 'airliner', 2.53, 1.58, .92),

  'open-range': climate('flower', '#eee382', '#ffffee', 'kites', .23, 1.15, .32),
  'granite-pass': climate('snow', '#d1edfa', '#90bdd8', 'hawk', 2.44, 1.36, .56),
  'mud-flats': climate('reed', '#858638', '#d49451', 'geese', -.35, .84, .7),
  'open-sky': climate('water', '#9de6ef', '#fff7cc', 'gulls', 2.9, 1.25, .58),
  hikari: climate('leaf', '#ffbea5', '#fff1d2', 'gulls', -.37, .86, .22),

  tsukuba: climate('butterfly', '#ffe8f5', '#ff94bf', 'swifts', .72, .78, .31),
  monza: climate('flag', '#1e9e72', '#f1493c', 'swifts', 2.68, 1.06, .33),
  eifelring: climate('reed', '#53864f', '#d5d481', 'hawk', -.55, .91, .76),
  'red-mesa': climate('sand', '#c46d38', '#ffc088', 'hawk', .26, 1.52, .32),
  silverstone: climate('flag', '#306acf', '#f35b50', 'airliner', -2.37, 1.61, .67),
  spa: climate('flower', '#c4b0ff', '#eeeee3', 'swifts', 2.78, .81, .79),
  fuji: climate('flag', '#faf5e1', '#dd3241', 'geese', -.29, 1.06, .29),
  'fuji-lake': climate('leaf', '#ffb9c7', '#fff0ee', 'swifts', .34, .87, .21),
  valley: climate('butterfly', '#ffce42', '#fbf9c6', 'swifts', .67, .92, .38),
  canyon: climate('sand', '#ed8853', '#e3ae63', 'glider', 2.95, 1.35, .29),
  alpine: climate('snow', '#f2f7fd', '#bad6ee', 'glider', -.68, 1.51, .81),
  meadow: climate('flower', '#fbc539', '#fff0be', 'geese', .53, .84, .4),
  quarry: climate('sand', '#e6a44e', '#c1734d', 'airliner', -.26, 1.27, .64),
  'jade-serpent': climate('butterfly', '#2ad6ec', '#83ffbd', 'swifts', 2.41, .69, .86),
  'crescent-dunes': climate('sand', '#ffb94b', '#ffe2a9', 'kites', -.63, 1.17, .51),
  'aurora-ring': climate('snow', '#83e7ef', '#f2edff', 'airliner', .41, .87, .19),
  hangar: climate('vent', '#f7ac29', '#ffe3a3', 'signal', .42, 1.26, 0),
  dome: climate('pennants', '#e64037', '#6fcfff', 'signal', 2.76, .74, 0),

  'fir-trail': climate('seed', '#eed587', '#f6ecbf', 'swifts', 2.86, .69, .52),
  'prairie-trail': climate('flower', '#ffd74a', '#f9faf5', 'kites', .45, 1.38, .26),
  'mesa-trail': climate('sand', '#d48557', '#ffd692', 'hawk', -2.83, 1.31, .31),
  'dune-trail': climate('sand', '#ffcd73', '#ffeac2', 'glider', .7, 1.57, .41),
  'harvest-trail': climate('reed', '#daa039', '#ffe081', 'swifts', -.27, 1.13, .42),
  'frost-trail': climate('snow', '#e3f8ff', '#94cbea', 'hawk', -2.63, 1.07, .52),

  'ridge-descent': climate('seed', '#d3edff', '#ffeac5', 'hawk', .44, 1.62, .67),
  'bamboo-descent': climate('leaf', '#83ae4b', '#d9d45b', 'swifts', -.64, .86, .57),
  'sunset-descent': climate('flower', '#ed7a3b', '#ffd352', 'lanterns', 2.56, .68, .46),
  'maple-descent': climate('leaf', '#f65b22', '#ffc543', 'geese', .66, 1.1, .36),
  'canyon-descent': climate('sand', '#f9964e', '#ffc77f', 'swifts', 2.69, 1.41, .33),
  'mist-descent': climate('seed', '#add7ef', '#f7ead8', 'lanterns', -.39, .51, .96),
  'cedar-descent': climate('reed', '#4e873a', '#cec865', 'swifts', -.71, .97, .63),
  'terrace-descent': climate('reed', '#96ae49', '#e7d376', 'geese', 2.93, .79, .64),

  'cloud-gates': climate('water', '#b4fff7', '#fffff7', 'geese', -.44, .92, .43),
  'canyon-wings': climate('water', '#ffc284', '#fff6d8', 'hawk', 2.42, 1.34, .48),
  'sunset-skyway': climate('water', '#ffaf7d', '#ffe9bb', 'gulls', .39, .88, .57),
} satisfies Partial<Record<StageId, ReturnType<typeof climate>>>;

const themes = {
  prairie: routeClimate['prairie-trail'], fields: routeClimate['harvest-trail'],
  mountains: routeClimate.pine, desert: routeClimate['dune-trail'], wasteland: routeClimate.quarry,
};

export function climateFor(stage: StageDefinition) {
  const theme = stage.scenery?.landscape;
  if (theme && theme !== landscapeFor(stage, 'auto')) return themes[theme];
  if (Object.hasOwn(routeClimate, stage.id)) return routeClimate[stage.id as keyof typeof routeClimate];
}
