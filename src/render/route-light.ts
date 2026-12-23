import * as THREE from 'three';
import { landscapeFor } from '../content/landscapes';
import type { StageDefinition, StageId } from '../content/stages';
import type { Weather } from '../settings';
import { climateFor } from './route-climate';

// The skylight in shadow, upper and lower storm deck, night zenith,
// reflected horizon light, and the colour of direct moonlight.
function palette(fill: string, storm: string, breakLight: string, zenith: string, glow: string, moon: string) {
  return { fill, storm, breakLight, zenith, glow, moon };
}
const regions = {
  autumn: palette('#d8d6f2', '#504f69', '#e5c4ad', '#160f31', '#ad6658', '#ffdfbd'),
  grove: palette('#d9f1fb', '#40566b', '#bdcdc3', '#07182f', '#437887', '#c1e8ff'),
  mist: palette('#cfdfed', '#434f63', '#a3b7c3', '#0a1426', '#587d91', '#bfdcfa'),
  meadow: palette('#dfebff', '#536681', '#dedbb2', '#101942', '#788ab3', '#d0e1ff'),
  snow: palette('#c9e1ff', '#4a6380', '#d0dfeb', '#091935', '#517eaa', '#b1d8ff'),
  polar: palette('#c0ceff', '#3b4b68', '#a2bdd9', '#0a102c', '#45669c', '#99e5ff'),
  desert: palette('#efdcff', '#685676', '#f2bd96', '#190e34', '#a45965', '#f1cead'),
  mesa: palette('#d4dcff', '#604f62', '#dab390', '#140e29', '#855366', '#ebcbbe'),
  coast: palette('#d4efff', '#385673', '#aacdd6', '#051536', '#317b99', '#bcecff'),
  wetland: palette('#cbe7e1', '#354f60', '#a2c2b9', '#05182d', '#396e74', '#a5ebdf'),
  circuit: palette('#d9e6ff', '#424e6a', '#bec8d9', '#0b1331', '#7673a4', '#b6ceff'),
  city: palette('#ecdfff', '#474467', '#c9979a', '#0c102c', '#b56f8b', '#c5cdff'),
  harbour: palette('#d2e8ff', '#323f5f', '#719aaa', '#030d21', '#327297', '#8bc5fd'),
  sunset: palette('#e3d3ff', '#634b76', '#ffad8b', '#1d103b', '#b96187', '#ffdab9'),
};

// Sun azimuth (from -Z), elevation, moon phase in degrees from full,
// overcast strength and the amount of light returned from settlements.
function exposure(region: keyof typeof regions, azimuth: number, height: number, moon: number, rain: number, lights: number) {
  return { colors: regions[region], azimuth, height, moon, rain, lights };
}
export const exposures = {
  akina: exposure('autumn', 154, 33, -44, .68, .39),
  akagi: exposure('grove', 154, 33, 32, .71, .19),
  myogi: exposure('mesa', 154, 33, 94, .53, .12),
  usui: exposure('mist', 154, 33, -23, .95, .26),
  pine: exposure('snow', -38, 39, 55, .65, .08),
  kelo: exposure('polar', 36, 18, -15, .69, .2),
  bahrain: exposure('desert', -29, 11, 105, .47, .93),
  monaco: exposure('coast', -47, 31, -42, .61, .95),
  kirisame: exposure('autumn', 29, 21, 74, .98, .48),
  gotham: exposure('harbour', -23, 28, -62, .96, 1),
  'open-range': exposure('meadow', 32, 26, 41, .58, .06),
  'granite-pass': exposure('snow', -54, 36, -28, .79, .02),
  'mud-flats': exposure('wetland', 21, 25, 86, .94, .11),
  'open-sky': exposure('coast', -27, 34, -18, .74, .03),
  hikari: exposure('city', 49, 33, 63, .72, .99),
  tsukuba: exposure('circuit', 24, 35, -75, .76, .76),
  monza: exposure('grove', -46, 32, 28, .58, .68),
  eifelring: exposure('mist', 51, 32, -49, .88, .2),
  'red-mesa': exposure('mesa', -34, 49, -17, .44, .06),
  silverstone: exposure('circuit', -55, 34, 43, .84, .84),
  spa: exposure('grove', 42, 24, -27, .91, .57),
  fuji: exposure('snow', 31, 29, 19, .67, .61),
  'fuji-lake': exposure('snow', -68, 24, 35, .54, .14),
  valley: exposure('meadow', -37, 42, 77, .65, .18),
  canyon: exposure('mesa', 57, 27, -70, .53, .08),
  alpine: exposure('snow', 46, 22, 9, .81, .12),
  meadow: exposure('meadow', -42, 19, 61, .55, .26),
  quarry: exposure('sunset', 38, 13, -57, .62, .53),
  'jade-serpent': exposure('wetland', -24, 39, -35, 1, .04),
  'crescent-dunes': exposure('desert', -16, 12, 124, .39, .11),
  'aurora-ring': exposure('polar', 54, 17, 103, .63, .04),
  hangar: exposure('autumn', 0, 70, 0, .71, 1),
  dome: exposure('circuit', 0, 70, 0, .84, 1),
  'fir-trail': exposure('grove', -57, 37, 83, .72, .07),
  'prairie-trail': exposure('meadow', 35, 37, -59, .51, .07),
  'mesa-trail': exposure('mesa', -44, 38, 68, .46, .03),
  'dune-trail': exposure('desert', 48, 43, -83, .41, .03),
  'harvest-trail': exposure('autumn', -34, 18, 21, .62, .19),
  'frost-trail': exposure('snow', -36, 26, -67, .72, .05),
  'ridge-descent': exposure('snow', 154, 33, 38, .62, .03),
  'bamboo-descent': exposure('grove', 154, 33, -86, .82, .17),
  'sunset-descent': exposure('sunset', 154, 33, -31, .56, .37),
  'maple-descent': exposure('autumn', 154, 33, 52, .73, .22),
  'canyon-descent': exposure('mesa', 154, 33, 15, .48, .31),
  'mist-descent': exposure('mist', 154, 33, 69, 1, .32),
  'cedar-descent': exposure('grove', 154, 33, -12, .86, .05),
  'terrace-descent': exposure('meadow', 154, 33, -101, .8, .24),
  'cloud-gates': exposure('coast', -34, 28, 62, .64, .08),
  'canyon-wings': exposure('mesa', 31, 15, -52, .52, .09),
  'sunset-skyway': exposure('sunset', -24, 13, 28, .73, .14),
} satisfies Partial<Record<StageId, ReturnType<typeof exposure>>>;

const overrides = {
  mountains: exposures.pine, fields: exposures['harvest-trail'], prairie: exposures['prairie-trail'],
  desert: exposures['dune-trail'], wasteland: exposures.quarry,
};

// Evaluated once per weather/route change. The sky, rain, road and shadow
// map share one result, including when a custom landscape replaces the route.
export function routeLight(stage: StageDefinition, { night, rain }: Weather) {
  const theme = stage.scenery?.landscape;
  const custom = theme && theme !== landscapeFor(stage, 'auto');
  const look = custom ? overrides[theme] :
    exposures[stage.id as keyof typeof exposures] ?? exposures.valley;
  const haze = climateFor(stage)?.haze ?? .4;
  const { colors, lights, rain: storm } = look;
  const angle = THREE.MathUtils.degToRad(look.moon);
  const moonLit = .5 + .5 * Math.cos(angle);
  const altitude = THREE.MathUtils.degToRad(night ? 24 + 15 * moonLit : look.height);
  const azimuth = THREE.MathUtils.degToRad(look.azimuth);
  const direction = new THREE.Vector3(Math.sin(azimuth) * Math.cos(altitude), Math.sin(altitude),
    -Math.cos(azimuth) * Math.cos(altitude));
  const glow = new THREE.Color(colors.glow);
  const cloud = new THREE.Color(colors.breakLight);
  const moon = new THREE.Color(colors.moon);
  const sky = night ? new THREE.Color(colors.zenith).lerp(glow, rain ? .061 : .011 * lights)
    : new THREE.Color(colors.storm).multiplyScalar(1.18 - .44 * storm);
  const horizon = night ? glow.clone().multiplyScalar((.46 + .58 * lights) * (rain ? .76 : 1))
    : cloud.clone().multiplyScalar(1.2 - .43 * storm);
  const fog = sky.clone().lerp(horizon, night ? .37 + .14 * haze : .59 + .2 * haze);
  if (night && rain) fog.lerp(cloud, .036 + lights * .037);
  const shadow = stage.venue ? .62 : rain ? .5 - storm * .29 :
    night ? .37 + .22 * moonLit : .97 - .22 * haze;
  const visibility = rain ? .86 - .22 * storm : night ? 1 - .09 * haze : 1;
  return {
    colors, direction, sky, horizon, fog, moon, cloud, storm, lights, angle, moonLit,
    haze, shadow, visibility, night,
  };
}
export type RouteLight = ReturnType<typeof routeLight>;
