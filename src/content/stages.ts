import { HOME_STAGE } from './mini-home';
import { MINI_STAGE } from './mini';
import { AKAGI } from './akagi';
import { AKINA } from './akina';
import { MYOGI } from './myogi';
import { USUI } from './usui';
import { MTB_STAGES } from './mountain-bike-stages';
import { mountainRoad } from './road-curve';
import type { Landscape } from './landscapes';
import { FREE_STAGES } from './free-roam';
import type { CityId } from './city-maps';
import { GRAND_PRIX_CIRCUITS, VELOCITY_CIRCUITS, type GrandPrixId, type VelocityCircuitId } from './velocity-circuits';
import { ENDURANCE_STAGES, ENDURANCE_DOWNHILL_STAGES } from './endurance-stages';
import { ADVENTURE_STAGES } from './adventure-stages';
import { FESTIVAL_STAGES } from './festival-stages';
import { FLIGHT_STAGES } from './flight-stages';

export { MTB_STAGE, MTB_STAGES, getMountainBikeStage } from './mountain-bike-stages';

export type StageId = 'desktop' | 'mini-home' | GrandPrixId | VelocityCircuitId | CityId | 'akina' | 'akagi' | 'myogi' | 'usui' | 'fir-trail' | 'pine' | 'valley' | 'canyon' | 'alpine' | 'hangar' | 'dome' | 'depot' | 'ridge-descent' | 'meadow' | 'quarry' | 'skyline'
  | 'prairie-trail' | 'mesa-trail' | 'dune-trail' | 'harvest-trail' | 'frost-trail'
  | 'bamboo-descent' | 'sunset-descent' | 'maple-descent' | 'canyon-descent' | 'mist-descent'
  | 'jade-serpent' | 'dune-switchbacks' | 'frost-serpent' | 'amber-ridge' | 'basalt-run' | 'highland-crest'
  | 'forest-ring' | 'mesa-ring' | 'cedar-descent' | 'terrace-descent' | 'fuji-lake'
  | 'glacier-ring' | 'caldera-ring' | 'maple-ring' | 'dune-ring'
  | 'clover-garden' | 'corkscrew-pass' | 'crescent-dunes' | 'canyon-staircase' | 'triple-jump-ring'
  | 'windmill-ring' | 'redstone-ring' | 'frostwood-ring' | 'twin-jump-ring'
  | 'sky-plunge' | 'cyclone-ring' | 'candy-wave'
  | 'pinball-ring' | 'aurora-ring' | 'comet-ring' | 'cloudfall-run'
  | 'cloud-gates' | 'canyon-wings' | 'sunset-skyway' | 'open-range' | 'open-sky' | 'granite-pass' | 'mud-flats';
/** A rounded earth crest, measured along the road in metres. */
export interface JumpCrest { distance: number; height: number; approach: number; landing: number }
export interface IndoorVenue {
  kind: 'desk' | 'hangar' | 'dome' | 'depot'; height: number; margin: number;
  wall: string; structure: string; accent: string; light: string;
}
export interface StageDefinition {
  id: StageId; number: string; name: string; english: string; level: string; description: string;
  roadWidth: number; grip: number; goldSpeed: number; surface: string; surfaceCode: string; weather: string;
  theme: { sky: string; horizon: string; fog: string; road: string; shoulder: string; ground: string; rock: string; trees: string; density: number };
  points: readonly { x: number; y: number; z: number }[];
  velocity?: boolean;
  driftPad?: { x: number; radius: number };
  grandstands?: {
    accent: string;
    sections: readonly [centre: number, side: -1 | 1, bays: number][];
    /** Turn-in distances in metres, paired with the outside of the approach. */
    braking: readonly [turn: number, side: -1 | 1][];
  };
  city?: CityId;
  freeRoam?: boolean;
  /** Free exploration on a race layout, with its original landscape. */
  freeCourse?: boolean;
  offroad?: 'granite' | 'mud';
  venue?: IndoorVenue;
  scenery?: { landscape?: Landscape; trees?: 'broadleaf' | 'conifer'; mountains?: 'mesa' | 'peak' };
  coaster?: { rail: string; accent: string };
  flight?: { gates: number; radius: number; floor: number; ceiling: number; accent: string; landscape?: 'river' | 'canyon' | 'wetland' };
  closed?: boolean;
  downhill?: boolean;
  /** Motor route and bilingual guide boards, in metres from the summit. */
  mountainPass?: { route: string; signs: readonly [distance: number, title: string, subtitle: string][] };
  bikeTrail?: boolean;
  /** Scale of rolling ground, wheel ruts and chatter on the bike trails. */
  trailRoughness?: number;
  /** Upper and lower stations of a grade-separated crossing, in metres. */
  overpass?: { distance: number; under: number; halfSpan: number; ramp: number; height: number };
  jumps?: readonly JumpCrest[];
}
const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));
export const STAGES: readonly StageDefinition[] = [
  ...VELOCITY_CIRCUITS,
  ...GRAND_PRIX_CIRCUITS,
  {
    id: 'valley', number: '12', name: '绿谷短途', english: 'GREEN VALLEY', level: '入门',
    description: '宽阔的压实砂石路，缓弯与长直道交替。适合练习刹车点，熟悉手动转向。',
    roadWidth: 26.4, grip: 1.2, goldSpeed: 34, surface: '压实砂石', surfaceCode: 'HARDPACK', weather: '22°C 晴',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#8faeb8', horizon: '#dedcc4', fog: '#c2cbb2', road: '#caba92', shoulder: '#a7a277', ground: '#829267', rock: '#90917d', trees: '#718354', density: 0.55 },
    points: points([[0,22,360],[0,22,0],[70,23,-360],[180,24,-700],[220,25,-1060],[90,26,-1420],[-90,26,-1800],[-180,25,-2180],[-110,24,-2580],[40,23,-2980],[60,22,-3440]]),
  },
  {
    id: 'pine', number: '13', name: '松岭山道', english: 'PINE RIDGE', level: '标准',
    description: '从松林攀上山脊，连续 S 弯与下坡连接。提前收油，控制入弯速度，再争取出弯加速。',
    roadWidth: 21.6, grip: 1, goldSpeed: 31, surface: '松散砂石', surfaceCode: 'GRAVEL', weather: '16°C 晴',
    theme: { sky: '#6e8f9a', horizon: '#d8ceb0', fog: '#b7b9a7', road: '#d5bc95', shoulder: '#aa9875', ground: '#66715a', rock: '#788278', trees: '#536447', density: 1 },
    points: points([[0,22,360],[0,23,60],[90,30,-310],[320,39,-600],[440,46,-880],[300,52,-1120],[-60,64,-1260],[-360,68,-1520],[-390,60,-1840],[-100,49,-2080],[290,43,-2220],[400,42,-2480],[150,55,-2700],[-200,69,-2760],[-410,83,-3000],[-180,91,-3280],[210,86,-3560],[380,72,-3940],[200,57,-4260],[-140,44,-4500],[-220,33,-4900],[0,26,-5300],[60,24,-5640]]),
  },
  {
    id: 'canyon', number: '14', name: '赤岩峡谷', english: 'RED CANYON', level: '进阶',
    description: '红土峡谷中的连续急弯。高速段后接折返，抓地力较低，反打与刹车时机更重要。',
    roadWidth: 19.2, grip: 0.83, goldSpeed: 26, surface: '浮土碎石', surfaceCode: 'LOOSE DIRT', weather: '31°C 干燥',
    scenery: { mountains: 'mesa' },
    theme: { sky: '#96a6ad', horizon: '#ecd3ae', fog: '#cfb397', road: '#bc875e', shoulder: '#a47556', ground: '#947558', rock: '#aa795e', trees: '#777451', density: 0.12 },
    points: points([[0,22,360],[0,24,-40],[200,31,-420],[480,39,-620],[540,44,-880],[180,48,-970],[-340,51,-1080],[-510,53,-1350],[-200,54,-1480],[320,52,-1640],[510,49,-1940],[130,45,-2040],[-410,42,-2180],[-520,41,-2480],[-120,44,-2640],[410,49,-2800],[530,54,-3100],[90,52,-3260],[-400,45,-3560],[-320,36,-3920],[60,28,-4300],[60,24,-4760]]),
  },
  {
    id: 'alpine', number: '15', name: '雪岭关隘', english: 'FROST PASS', level: '专家',
    description: '积雪山口，连续弯道切换，制动和抓地力明显降低。轻踩油门，给每次转向留出余量。',
    roadWidth: 16.8, grip: 0.63, goldSpeed: 21, surface: '压雪冰面', surfaceCode: 'SNOW', weather: '−8°C 多云',
    theme: { sky: '#9aaebc', horizon: '#e4e7e4', fog: '#cbd4d7', road: '#d8dfdc', shoulder: '#bac7cc', ground: '#c5d0cf', rock: '#9baeb6', trees: '#adbeba', density: 0.6 },
    points: points([[0,35,360],[0,36,0],[240,42,-340],[490,50,-530],[450,57,-740],[-40,66,-810],[-490,75,-930],[-510,79,-1180],[-60,84,-1300],[480,89,-1430],[500,93,-1690],[30,97,-1790],[-460,100,-1940],[-500,96,-2210],[-20,90,-2300],[470,85,-2440],[510,79,-2720],[50,74,-2820],[-490,66,-2980],[-460,60,-3260],[50,54,-3420],[440,47,-3680],[190,40,-4040],[-140,36,-4400],[0,33,-4880],[0,32,-5340]]),
  },
  {
    id: 'hangar', number: '16', name: '机库练习场', english: 'HANGAR RUN', level: '入门',
    description: '封闭机库里的宽阔沥青环道，钢梁与暖白顶灯下连接缓弯。绕行一圈回到起终点，练习并排超车和手刹入弯。',
    roadWidth: 26.4, grip: 1.28, goldSpeed: 30, surface: '干燥沥青', surfaceCode: 'ASPHALT', weather: '室内 · 暖白照明',
    theme: { sky: '#4b4d49', horizon: '#62645a', fog: '#646659', road: '#686963', shoulder: '#b2aa84', ground: '#9b9b8e', rock: '#7d837c', trees: '#69705e', density: 0 },
    venue: { kind: 'hangar', height: 24, margin: 27, wall: '#b5b5a2', structure: '#4e625b', accent: '#d2ae4d', light: '#fff1cf' },
    closed: true,
    points: points([[-250,0,160],[-250,0,0],[-250,0,-300],[-170,0,-450],[0,0,-500],[170,0,-450],[250,0,-300],[250,0,0],[250,0,300],[170,0,450],[0,0,500],[-170,0,450],[-250,0,300]]),
  },
  {
    id: 'dome', number: '17', name: '穹顶拉力馆', english: 'RALLY DOME', level: '进阶',
    description: '带阶梯看台的全封闭赛事馆，压实红土环道串联回头弯与内收 S 弯。大跨度拱形顶棚下争抢出弯位置，绕行一圈冲线。',
    roadWidth: 21.6, grip: 1.02, goldSpeed: 25, surface: '压实红土', surfaceCode: 'CLAY', weather: '室内 · 赛事照明',
    theme: { sky: '#474c4e', horizon: '#676a62', fog: '#706e61', road: '#b8956c', shoulder: '#c6b79b', ground: '#86887c', rock: '#737872', trees: '#69705e', density: 0 },
    venue: { kind: 'dome', height: 22, margin: 34, wall: '#9faaa3', structure: '#465a58', accent: '#b76346', light: '#fff4dc' },
    closed: true,
    points: points([[-340,0,200],[-340,0,40],[-340,0,-200],[-280,0,-420],[-120,0,-500],[130,0,-470],[290,0,-350],[270,0,-190],[70,0,-110],[30,0,30],[230,0,130],[280,0,270],[190,0,430],[-30,0,490],[-260,0,430],[-340,0,340]]),
  },
  {
    id: 'meadow', number: '18', name: '丘陵牧场', english: 'MEADOW HILLS', level: '标准',
    description: '起伏草坡间的宽阔砂石路，三处圆顶土坡提供初次飞跃体验。低速贴地通过，加速迎坡自然腾空。',
    roadWidth: 26.4, grip: 1.16, goldSpeed: 35, surface: '丘陵砂石', surfaceCode: 'ROLLING GRAVEL', weather: '20°C 晴',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#93b3bf', horizon: '#e5dec4', fog: '#bdc6ab', road: '#caba90', shoulder: '#aaa075', ground: '#81935e', rock: '#93917d', trees: '#637d48', density: 0.38 },
    points: points([[0,24,360],[0,24,120],[0,27,-280],[0,32,-680],[130,40,-1020],[260,35,-1280],[260,28,-1660],[260,27,-2080],[120,38,-2420],[-110,49,-2680],[-110,40,-3080],[-110,28,-3480],[0,24,-3840],[0,24,-4220]]),
    jumps: [
      { distance: 600, height: 4.5, approach: 34, landing: 42 },
      { distance: 2140, height: 5, approach: 36, landing: 44 },
      { distance: 3620, height: 5.5, approach: 38, landing: 46 },
    ],
  },
  {
    id: 'quarry', number: '19', name: '砂岩采石场', english: 'QUARRY RUN', level: '进阶',
    description: '赭色采石场里上下穿行，四处土坡连接高低平台与制动弯。起跳前摆正车头，预留落地后的刹车距离。',
    roadWidth: 24, grip: 0.98, goldSpeed: 32, surface: '砂岩碎石', surfaceCode: 'QUARRY GRAVEL', weather: '27°C 干燥',
    scenery: { mountains: 'mesa' },
    theme: { sky: '#9aadb5', horizon: '#e8d4ad', fog: '#c7b699', road: '#c59b6b', shoulder: '#ac855e', ground: '#a58c64', rock: '#ae8a63', trees: '#7d8057', density: 0.1 },
    points: points([[0,26,360],[0,26,100],[0,36,-300],[0,50,-700],[290,65,-940],[420,58,-1240],[420,40,-1620],[420,33,-2020],[70,52,-2280],[-290,70,-2500],[-290,53,-2920],[-290,31,-3320],[0,44,-3640],[170,56,-3900],[170,42,-4260],[170,30,-4700],[170,30,-5300]]),
    jumps: [
      { distance: 600, height: 6.5, approach: 38, landing: 48 },
      { distance: 2220, height: 7, approach: 40, landing: 50 },
      { distance: 3880, height: 7.5, approach: 42, landing: 52 },
      { distance: 5340, height: 7, approach: 38, landing: 50 },
    ],
  },
  ...ENDURANCE_STAGES,
  ...ADVENTURE_STAGES,
  ...FESTIVAL_STAGES,
  AKINA,
  AKAGI,
  MYOGI,
  USUI,
  {
    id: 'fuji-lake', number: '27', name: '富士山湖畔环线', english: 'FUJI LAKESIDE', level: '标准', closed: true,
    description: '迎着富士山雪顶沿湖加速，经过朱红五重塔后右转上坡。山脊上连续换向，出末弯再向雪峰冲线。',
    roadWidth: 20, grip: 1.23, goldSpeed: 34, surface: '干燥柏油', surfaceCode: 'ASPHALT', weather: '16°C 晴',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#519ad1', horizon: '#ffebd9', fog: '#c2d9e6', road: '#656a75', shoulder: '#b4ad99', ground: '#87aa70', rock: '#818998', trees: '#42745b', density: .31 },
    points: points([
      [0,28,0],[0,28,-210],[0,27,-435],[-28,26,-630],[0,26,-830],[84,28,-958],
      [261,34,-1010],[433,41,-955],[588,47,-1000],[699,51,-1130],[849,55,-1152],
      [954,57,-1046],[945,56,-888],[833,51,-774],[813,49,-649],[925,49,-539],
      [1103,53,-498],[1195,57,-385],[1167,58,-260],[1040,55,-208],[883,48,-282],
      [749,42,-242],[684,37,-98],[734,35,54],[891,37,149],[951,40,274],[889,42,388],
      [724,42,428],[568,38,359],[449,34,232],[314,31,227],[174,29,351],[62,28,338],[0,28,214],
    ]),
  },
];
export const DOWNHILL_STAGE: StageDefinition = {
  id: 'ridge-descent', number: 'DH01', name: '云脊速降', english: 'RIDGELINE DESCENT', level: '标准', downhill: true,
  description: '从山顶沿双黄线公路滑向谷底，落差 260 米。沿山腰连续折返，看到弯外的黄黑箭头时提前减速。',
  roadWidth: 11.4, grip: 1.3, goldSpeed: 17.5, surface: '细粒柏油', surfaceCode: 'ASPHALT', weather: '18°C 山风',
  theme: { sky: '#739da9', horizon: '#f1dfbd', fog: '#bacabd', road: '#697277', shoulder: '#83817a', ground: '#74866b', rock: '#8c9588', trees: '#4d6c5a', density: 0.55 },
  points: mountainRoad([
    [0,360],[0,205],[0,55],[90,-80],[300,-176],[510,-201],[626,-270],[632,-380],
    [526,-450],[265,-492],[10,-556],[-198,-666],[-262,-780],[-197,-883],[15,-944],
    [241,-962],[427,-1038],[486,-1156],[396,-1252],[124,-1309],[-209,-1442],[-415,-1626],
    [-380,-1830],[-165,-2012],[-66,-2220],[-66,-2470],
  ], 260, 5240.97891288926, 40),
};
export const DOWNHILL_STAGES: readonly StageDefinition[] = [
  DOWNHILL_STAGE,
  {
    id: 'bamboo-descent', number: 'DH02', name: '青岚林道', english: 'JADE FOREST', level: '入门', downhill: true,
    description: '从青岚山顶沿林间公路下山，落差 150 米。宽缓的回头弯留足转向空间，适合练习收身与脚刹。',
    roadWidth: 13.2, grip: 1.42, goldSpeed: 14, surface: '平整柏油', surfaceCode: 'ASPHALT', weather: '21°C 晨光',
    theme: { sky: '#93b9b0', horizon: '#e8ecd3', fog: '#c1d5b5', road: '#707b77', shoulder: '#83817a', ground: '#729568', rock: '#89947e', trees: '#3f7453', density: 0.85 },
    points: mountainRoad([
      [0,360],[0,165],[0,-40],[-104,-240],[-343,-375],[-481,-540],[-456,-703],
      [-276,-825],[-25,-916],[261,-972],[412,-1108],[399,-1298],[231,-1450],
      [-41,-1555],[-200,-1726],[-188,-1935],[-69,-2145],[20,-2360],[20,-2600],
    ], 150, 4088.560163589775),
  },
  {
    id: 'sunset-descent', number: 'DH03', name: '落日山麓', english: 'SUNSET FOOTHILLS', level: '标准', downhill: true,
    description: '暖金草坡下的高速长弯，落差 300 米。长直道适合收身追赶，终段连续弯前要提前站起减速。',
    roadWidth: 12, grip: 1.3, goldSpeed: 19, surface: '干燥柏油', surfaceCode: 'ASPHALT', weather: '24°C 夕照',
    theme: { sky: '#ba9f94', horizon: '#ffddaa', fog: '#d9bba0', road: '#716c70', shoulder: '#83817a', ground: '#a59a65', rock: '#b29b83', trees: '#787954', density: 0.22 },
    points: mountainRoad([
      [0,360],[0,100],[0,-180],[140,-430],[465,-620],[694,-783],[744,-981],
      [611,-1133],[270,-1220],[-117,-1352],[-351,-1510],[-554,-1693],[-574,-1864],
      [-460,-2006],[-152,-2098],[172,-2182],[369,-2375],[312,-2610],[48,-2842],
      [-86,-3074],[-99,-3340],[-99,-3620],
    ], 300, 5874.291445639726),
  },
  {
    id: 'maple-descent', number: 'DH04', name: '枫谷回旋', english: 'AMBER SWITCHBACKS', level: '进阶', downhill: true,
    description: '秋色山谷里接连反向的技术弯，落差 280 米。短直道后立即换边，适合灵活板型练习低位刹滑。',
    roadWidth: 11.4, grip: 1.24, goldSpeed: 16.5, surface: '山路柏油', surfaceCode: 'ASPHALT', weather: '17°C 秋晴',
    theme: { sky: '#91a7ad', horizon: '#f1dfbe', fog: '#c8bea2', road: '#706d66', shoulder: '#83817a', ground: '#a28b60', rock: '#97877a', trees: '#ac6945', density: 0.7 },
    points: mountainRoad([
      [0,360],[0,190],[0,30],[-80,-94],[-252,-176],[-418,-180],[-531,-256],
      [-513,-372],[-368,-438],[-126,-460],[114,-560],[292,-584],[423,-655],[427,-766],
      [303,-828],[57,-868],[-150,-932],[-289,-1025],[-278,-1137],[-142,-1199],[92,-1225],
      [300,-1302],[352,-1396],[293,-1499],[72,-1573],[-170,-1672],[-302,-1815],
      [-301,-1980],[-151,-2160],[-72,-2318],[-72,-2500],
    ], 280, 5738.956332302677),
  },
  {
    id: 'canyon-descent', number: 'DH05', name: '赤壁天路', english: 'RED CLIFF DROP', level: '专家', downhill: true,
    description: '赭红岩壁间的陡降公路，落差 390 米。窄路快弯与大幅折返交错，长直道末端需要果断制动。',
    roadWidth: 10.8, grip: 1.17, goldSpeed: 19, surface: '粗粒柏油', surfaceCode: 'ASPHALT', weather: '29°C 干热',
    theme: { sky: '#9bafba', horizon: '#f1cfad', fog: '#d5b398', road: '#696465', shoulder: '#83817a', ground: '#ad825e', rock: '#bd7857', trees: '#8b8258', density: 0.08 },
    points: mountainRoad([
      [0,360],[0,182],[0,14],[82,-120],[346,-212],[566,-240],[697,-300],[706,-398],
      [597,-463],[355,-478],[83,-551],[-225,-636],[-424,-651],[-539,-729],[-516,-823],
      [-392,-864],[-177,-882],[65,-951],[306,-1022],[466,-1042],[561,-1108],[533,-1211],
      [382,-1260],[96,-1303],[-170,-1378],[-366,-1496],[-384,-1636],[-253,-1774],
      [-98,-1898],[-45,-2064],[-45,-2250],
    ], 390, 5962.461098099747),
  },
  {
    id: 'mist-descent', number: 'DH06', name: '雾岭长降', english: 'MIST RIDGE ENDURO', level: '耐力', downhill: true,
    description: '冷色高山林带中的长距离速降，落差 480 米。湿润柏油抓地较低，连续长弯考验控速与路线规划。',
    roadWidth: 11.4, grip: 1.06, goldSpeed: 18, surface: '微湿柏油', surfaceCode: 'ASPHALT', weather: '12°C 山雾',
    theme: { sky: '#8196a9', horizon: '#d0dce1', fog: '#aebec9', road: '#616d79', shoulder: '#83817a', ground: '#718782', rock: '#89969d', trees: '#49685f', density: 0.6 },
    points: mountainRoad([
      [0,360],[0,138],[0,-75],[92,-257],[314,-408],[549,-486],[710,-617],[698,-768],
      [518,-878],[210,-969],[-94,-1072],[-286,-1235],[-387,-1430],[-577,-1577],
      [-726,-1693],[-740,-1828],[-615,-1916],[-364,-1938],[-55,-2030],[245,-2176],
      [452,-2209],[595,-2315],[588,-2461],[414,-2552],[137,-2612],[-120,-2755],
      [-303,-2960],[-320,-3166],[-156,-3367],[97,-3519],[217,-3724],[145,-3950],[0,-4170],[0,-4400],
    ], 480, 8064.053993555344),
  },
  ...ENDURANCE_DOWNHILL_STAGES,
];
// The downhill flag selects the longboard discipline. Cars can share its road construction.
export const isMountainPass = (stage: StageDefinition) => !!stage.downhill || !!stage.mountainPass;
export const stageDrop = (stage: StageDefinition) => Math.round(stage.points[0].y - stage.points[stage.points.length - 1].y);
// Old saves fall back to Pine Ridge even when the catalogue is reordered.
const defaultStage = STAGES.find(stage => stage.id === 'pine')!;
export const getStage = (id: unknown): StageDefinition => id === HOME_STAGE.id ? HOME_STAGE : id === MINI_STAGE.id ? MINI_STAGE : MTB_STAGES.find(stage => stage.id === id) ?? FREE_STAGES.find(stage => stage.id === id) ?? FLIGHT_STAGES.find(stage => stage.id === id) ?? DOWNHILL_STAGES.find(stage => stage.id === id) ?? STAGES.find(stage => stage.id === id) ?? defaultStage;
