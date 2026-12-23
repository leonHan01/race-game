import type { StageDefinition, StageId } from '../content/stages';
import { landscapeFor } from '../content/landscapes';

// Station and signed offset are in metres. Point locations for the open
// worlds use -Z and X instead. The planner can move a site past an obstacle.
function scene(label: string, station: number, offset: number, sky: string, horizon: string, sun: string, cover: number) {
  return { label, station, offset, sky, horizon, sun, cover };
}
export const stageMoods = {
  'open-range': scene('晨风气球节', 186, 38, '#358ac1', '#ffebae', '#ffdc9e', -.09),
  'granite-pass': scene('雪线测量站', 888, 49, '#396598', '#cde1ea', '#ffe4bd', .02),
  'mud-flats': scene('芦湾渔寮', 125, -36, '#627d80', '#e7d0a7', '#ffe2bc', .21),
  'open-sky': scene('白礁灯塔', 398, -134, '#2189b6', '#9fe1de', '#fff2ca', -.08),
  hikari: scene('东港摩天轮', -170, 730, '#349bd2', '#ffdcc2', '#ffe6b4', -.12),
  tsukuba: scene('花见鸟居', 318, -37, '#619ed2', '#ffd8db', '#ffeddb', -.05),
  monza: scene('公园旧拱廊', 872, 68, '#3578ad', '#ffe1ac', '#ffdb9f', -.07),
  eifelring: scene('林海钟楼', 1270, -48, '#586f8a', '#c6d3c1', '#fff1d2', .11),
  'red-mesa': scene('风蚀石门', 372, 78, '#296da0', '#ffb57e', '#ffcf87', -.17),
  silverstone: scene('银翼展馆', 369, 71, '#566d89', '#dedbd1', '#ebf3ff', .14),
  spa: scene('松谷山庄', 720, -50, '#507d96', '#d3dfc7', '#ffedd4', .08),
  fuji: scene('长直道雪顶', 1040, -225, '#3d83bd', '#ffe1ce', '#fff0d5', -.13),
  'fuji-lake': scene('湖畔五重塔', 593, -47, '#418fce', '#ffead6', '#ffefda', -.15),
  valley: scene('溪谷水车', 337, 38, '#51a2ce', '#ffefba', '#ffe7ab', -.02),
  canyon: scene('峡谷铁路栈桥', 630, -65, '#357390', '#ffb286', '#ffd192', -.16),
  alpine: scene('冰川缆车', 545, 66, '#637ea5', '#f7dfdc', '#e3efff', .13),
  meadow: scene('红顶奶牛场', 403, -49, '#739bc5', '#ffd382', '#ffd28c', -.04),
  quarry: scene('碎石输送架', 558, 57, '#686787', '#f79656', '#ffb56a', -.12),
  'jade-serpent': scene('雨林叠瀑', 465, -42, '#547f85', '#c0e2d4', '#e3fff3', .15),
  'crescent-dunes': scene('金顶绿洲', 730, -59, '#82567c', '#ff994e', '#ffad68', -.19),
  'aurora-ring': scene('极地天线阵', 383, 45, '#132143', '#7060a6', '#a8dbfa', -.16),
  hangar: scene('琥珀吊车', 156, 0, '#4b4d49', '#62645a', '#ffdc91', 0),
  dome: scene('悬空方格灯箱', 173, 0, '#474c4e', '#676a62', '#bfd7ff', 0),
  'fir-trail': scene('杉林原木场', 197, -21, '#43859e', '#d0e5ce', '#ffe4ab', .02),
  'prairie-trail': scene('白塔风车', 271, 32, '#3e95c7', '#ffeba5', '#ffdf99', -.11),
  'mesa-trail': scene('平衡岩群', 216, -28, '#426c8e', '#eea26d', '#ffc184', -.18),
  'dune-trail': scene('沙脊风筝阵', 202, 27, '#2a86bc', '#ffe2a0', '#ffda89', -.21),
  'harvest-trail': scene('稻草人田埂', 161, 18, '#829ab9', '#ffbf68', '#ffca81', -.07),
  'frost-trail': scene('冰挂岩廊', 286, 37, '#4776a4', '#d0e3f7', '#f2f8ff', -.04),
  'ridge-descent': scene('云端观景台', 237, -28, '#356f9d', '#daeafa', '#fff0dd', .01),
  'bamboo-descent': scene('竹海茶亭', 189, 28, '#548b92', '#ffe3af', '#ffda9b', .05),
  'sunset-descent': scene('暮色钟楼', 351, -33, '#705583', '#ff8351', '#ffac73', -.05),
  'maple-descent': scene('红叶太鼓桥', 274, 36, '#6481a6', '#ffcf94', '#ffcc88', -.025),
  'canyon-descent': scene('赤壁山城', 345, 49, '#426d87', '#ffa269', '#ffb876', -.14),
  'mist-descent': scene('雾中引航灯', 220, -26, '#506784', '#c1cbd4', '#e2ecff', .23),
  'cedar-descent': scene('护林瞭望塔', 368, 31, '#417780', '#d1ded3', '#ffdda3', .04),
  'terrace-descent': scene('山腰梯田', 305, -52, '#577fac', '#f9d6a9', '#ffdbaf', .03),
  'cloud-gates': scene('河湾风电场', 641, 146, '#3d98c8', '#d9f6ee', '#fff4d0', .015),
  'canyon-wings': scene('双翼砂岩峰', 591, -135, '#946588', '#ffa164', '#ffb568', -.11),
  'sunset-skyway': scene('金湾帆影', 483, 40, '#834d77', '#ff835f', '#ffa366', -.06),
} satisfies Partial<Record<StageId, ReturnType<typeof scene>>>;

export type ScenicRoute = keyof typeof stageMoods;

export function scenicRoute(stage: StageDefinition): ScenicRoute | undefined {
  const override = stage.scenery?.landscape;
  if (override && override !== landscapeFor(stage, 'auto')) return;
  if (Object.hasOwn(stageMoods, stage.id)) return stage.id as ScenicRoute;
}
