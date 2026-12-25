import { VELOCITY_VEHICLES, type VelocityId, type VelocitySetup, type VelocityShell } from './velocity';
import { motors, type EngineSound } from './powertrains';
import legends from './legends.json';
import racers from './racers.json';
import audi from './audi.json';
import formulaWraps from './formula-wraps.json';
import editions from './editions.json';
import sports from './sports.json';
import exotics from './exotics.json';
import electric from './electric.json';
import offroad from './offroad.json';

export type OffroadSpec = typeof offroad.ibex & { crawler?: boolean; axles?: number; middleAxleZ?: number; sideExhaust?: typeof offroad.g63.sideExhaust };
export type RoadAxle = Pick<typeof sports.m4, 'halfTrack' | 'radius' | 'width'>;
export type VehicleMode = 'bicycle' | 'car' | 'motorcycle' | 'longboard';
type EditionModel = keyof typeof editions;
type EditionId = { [K in EditionModel]: keyof typeof editions[K]['liveries'] }[EditionModel];
export type VehicleId = 'amggtcc' | VelocityId | EditionId | keyof typeof formulaWraps | 'mtb' | keyof typeof legends | keyof typeof racers | keyof typeof audi | keyof typeof sports | keyof typeof exotics | keyof typeof electric | keyof typeof offroad | 'falcon' | 'swift' | 'comet' | 'nomad' | 'thunder' | 'vortex' | 'summit'
  | 'mtb-xc' | 'mtb-enduro' | 'mtb-fat' | 'mtb-truss' | 'mtb-beam' | 'mtb-arc' | 'mtb-reign' | 'mtb-big-nine' | 'mtb-p8'
  | 'mtb-mu-p10' | 'mtb-mu-p9' | 'mtb-k3' | 'mtb-stumpjumper' | 'mtb-zaskar' | 'mtb-super-v'
  | 'mtb-attitude' | 'mtb-y33' | 'mtb-857' | 'mtb-san-andreas' | 'mtb-atx770' | 'mtb-duke600'
  | 'neon' | 'coast' | 'relay' | 'pulse'
  | 'manta' | 'kestrel' | 'specter' | 'lancer' | 'tomcat' | 'j20' | 'su35' | 'rafale' | 'f35a' | 'skyboard' | 'carpet' | 'cloud' | 'sword'
  | 'apex' | 'trail' | 'ember' | 'iron' | 'north'
  | 'longboard' | 'breeze' | 'needle' | 'switchblade' | 'carbon' | 'endurance';
export interface BoardDefinition {
  shape: 'drop-through' | 'pintail' | 'cutaway' | 'race';
  length: number; width: number; wheelbase: number; wheelRadius: number;
  deckColor: string; wheelColor: string;
}
export interface VehicleDefinition {
  id: VehicleId; mode: VehicleMode; name: string; type: string; drive: 'FWD' | 'AWD' | 'RWD' | 'GRAVITY';
  body: 'bicycle' | 'sedan' | 'hatch' | 'coupe' | 'truck' | 'muscle' | 'supercar' | 'suv' | 'retro' | 'wagon' | 'raid'
    | 'roadster' | 'van' | 'prototype' | 'motorcycle' | 'longboard';
  description: string; power: number; weight: number; topSpeed: number;
  torque?: number; engineSound?: EngineSound;
  acceleration: number; braking: number; steering: number; grip: number; drift: number; durability: number; offroadDrag: number;
  scale: readonly [number, number, number];
  board?: BoardDefinition;
  bike?: {
    category: 'DH' | 'XC' | 'EN' | 'FAT' | 'TRUSS' | 'BEAM' | 'ARC' | 'P8' | 'P9' | 'P10' | 'K3';
    hardtail: boolean; rigidFork?: boolean; rollingResistance: number;
    geometry?: { halfBase: number; wheelRadius: number };
    wheelLabel?: string;
  };
  suspension?: OffroadSpec;
  edition?: EditionModel | VelocityShell;
  // A fitted body can share its donor's rig and material names.
  bodyAsset?: EditionId;
  velocity?: VelocitySetup;
  gears?: number;
  electric?: typeof electric.model3 & { driver?: typeof sports.amggt.driver; roofHeight?: number };
  racer?: typeof racers.anvil & {
    rearAxle?: RoadAxle;
    roofHeight?: number;
    driver?: { x: number; y: number; z: number; scale?: number };
  };
  audi?: typeof audi.a7;
  sports?: Omit<typeof sports.m4, 'roofHeight' | 'sideExhaust'> & {
    exhaustLayout?: 'up' | 'left' | 'triple' | 'quad';
    rearAxle?: RoadAxle; driver?: typeof sports.amggt.driver; roofHeight?: number;
    /** For side outlets exhaustX is the lip and exhaustInset is measured inwards from it. */
    sideExhaust?: { z: number; rightOnly?: boolean };
  };
}
export type MotorVehicle = VehicleDefinition & { torque: number; engineSound: EngineSound };

export const fuelRoadSpec = (vehicle: VehicleDefinition) => vehicle.racer ?? vehicle.audi ?? vehicle.sports;
export const roadSpec = (vehicle: VehicleDefinition) => vehicle.suspension ? undefined : fuelRoadSpec(vehicle) ?? vehicle.electric;
export const roadRearAxle = (vehicle: VehicleDefinition) => vehicle.racer?.rearAxle ?? vehicle.sports?.rearAxle;
export const roadAssetPath = (vehicle: VehicleDefinition) => vehicle.velocity ? `/${vehicle.velocity.folder}/${vehicle.id === 'jetv8' || vehicle.id === 'laferrari' ? vehicle.id : vehicle.edition}`
  : vehicle.edition === 'kite' ? '/racers/kite'
  : vehicle.edition ? `/editions/${vehicle.bodyAsset ?? vehicle.edition}` : `/${vehicle.racer ? 'racers' : vehicle.audi ? 'audi' : vehicle.sports ? 'sports' : 'electric'}/${vehicle.id}`;

export const PROCEDURAL_VEHICLES: readonly MotorVehicle[] = [
  { id: 'relay', mode: 'car', name: 'RELAY V5', type: '前驱高顶厢式赛车', drive: 'FWD', body: 'van',
    description: '前移驾驶舱、高顶货厢与对开尾门。直线稳定、车身耐撞，急弯前要留足制动距离。', power: 310, weight: 1890, ...motors.relay,
    acceleration: 11.9, braking: 29, steering: 0.81, grip: 1.09, drift: 0.62, durability: 1.74, offroadDrag: 0.87, scale: [0.908,0.921,1.19] },
  { id: 'apex', mode: 'motorcycle', name: 'APEX R600', type: '赛道运动摩托', drive: 'RWD', body: 'motorcycle',
    description: '低伏骑姿、迅猛加速、灵敏压弯。适合场馆与快弯，注意提前制动。', power: 128, weight: 190, ...motors.apex,
    acceleration: 21.5, braking: 39, steering: 1.25, grip: 1.12, drift: 0.5, durability: 0.62, offroadDrag: 1.05, scale: [1,1,1] },
  { id: 'trail', mode: 'motorcycle', name: 'TRAIL X450', type: '越野拉力摩托', drive: 'RWD', body: 'motorcycle',
    description: '高车把、越野轮胎、轻盈车身。路肩损耗更低，擅长山野与连续弯道。', power: 62, weight: 155, ...motors.trail,
    acceleration: 18.8, braking: 36, steering: 1.38, grip: 1.2, drift: 0.64, durability: 0.95, offroadDrag: 0.5, scale: [1,1.06,1.02] },
  { id: 'ember', mode: 'motorcycle', name: 'EMBER 750', type: '复古咖啡赛车', drive: 'RWD', body: 'motorcycle',
    description: '单圆灯、低把和驼峰短尾。车身轻巧，连续换向快，适合多弯铺装路。', power: 94, weight: 177, ...motors.ember,
    acceleration: 20.4, braking: 40, steering: 1.43, grip: 1.16, drift: 0.58, durability: 0.71, offroadDrag: 1.18, scale: [0.98,0.98,0.98] },
  { id: 'iron', mode: 'motorcycle', name: 'IRON V1200', type: '低座巡航摩托', drive: 'RWD', body: 'motorcycle',
    description: '低座高把、宽后胎与外露双缸。起步有力，长轴距让转向更舒缓，入弯要早刹。', power: 108, weight: 282, ...motors.iron,
    acceleration: 21, braking: 33, steering: 1.01, grip: 1.04, drift: 0.74, durability: 1.22, offroadDrag: 1.22, scale: [1.04,0.96,1.08] },
  { id: 'north', mode: 'motorcycle', name: 'NORTH GT', type: '公路旅行摩托', drive: 'RWD', body: 'motorcycle',
    description: '高风挡、双边箱和直立骑姿。高速抓地稳，车身耐损，适合长距离山路。', power: 141, weight: 258, ...motors.north,
    acceleration: 18.9, braking: 38, steering: 1.13, grip: 1.28, drift: 0.43, durability: 1.1, offroadDrag: 0.89, scale: [1.02,1.02,1.05] },
];
// Physics and garage ratings are balanced for the game. Keep the exported
// meshes in metres and derive collision bounds from their actual overhangs.
export const ELECTRIC_VEHICLES: readonly MotorVehicle[] = [
  { id: 'miniz787', mode: 'car', name: '京商 Kyosho 马自达 787B #55', type: 'MINI-Z · 1991 勒芒后驱原型车', drive: 'RWD', body: 'prototype',
    description: '橙绿菱形涂装、封闭座舱和悬挑尾翼。低重心适合高速长弯，出弯时逐渐给电，避免后轮打滑。', power: 703, weight: 868, ...motors.miniz787,
    acceleration: 25.4, braking: 44, steering: 1.1, grip: 1.54, drift: .78, durability: 1.14, offroadDrag: 1.12,
    scale: [1,1,1], electric: electric.miniz787 },
  { id: 'tt02delta', mode: 'car', name: '田宫 Tamiya 蓝旗亚 Delta Integrale', type: '58570 · TT-02 四驱拉力车', drive: 'AWD', body: 'hatch',
    description: '白色宽体配红蓝条纹、四圆灯和高位尾翼。四驱抓地稳，适合在连续急弯间快速变向。', power: 342, weight: 1190, ...motors.tt02delta,
    acceleration: 18.1, braking: 36, steering: 1.23, grip: 1.28, drift: .95, durability: 1.46, offroadDrag: .47,
    scale: [1,1,1], electric: electric.tt02delta },
  { id: 'mf01bug', mode: 'car', name: '田宫 Tamiya 大众甲壳虫 Rally', type: '58650 · MF-01X 四驱拉力车', drive: 'AWD', body: 'retro',
    description: '217 号红黑甲壳虫带一对网罩射灯。短轴距让它在桌面发卡弯里格外灵活。', power: 195, weight: 910, ...motors.mf01bug,
    acceleration: 14.8, braking: 33, steering: 1.34, grip: 1.21, drift: 1.07, durability: 1.32, offroadDrag: .42,
    scale: [1,1,1], electric: electric.mf01bug },
  { id: 'kyoshowrc', mode: 'car', name: '京商 Kyosho 斯巴鲁 Impreza WRC 2002', type: 'Fazer Mk2 FZ02-R · 1:10 四驱拉力车', drive: 'AWD', body: 'sedan',
    description: '蓝底黄星、金色轮圈和高尾翼。短弯里收油让车头转入，再给电拉直车身。', power: 371, weight: 1230, ...motors.kyoshowrc,
    acceleration: 18.8, braking: 37.6, steering: 1.2, grip: 1.32, drift: .91, durability: 1.43, offroadDrag: .45,
    scale: [1,1,1], electric: electric.kyoshowrc },
  { id: 'infraction', mode: 'car', name: 'ARRMA INFRACTION 6S BLX V2', type: '1:7 四驱街道漂移皮卡', drive: 'AWD', body: 'truck',
    description: '蓝色星纹车壳、低前铲和封闭货斗。直线加速强，长弯里可以持续给电让车尾滑出。', power: 796, weight: 1690, ...motors.infraction,
    acceleration: 24.2, braking: 39, steering: 1.09, grip: 1.12, drift: 1.48, durability: 1.63, offroadDrag: .82,
    scale: [1,1,1], electric: electric.infraction },
  { id: 'mjx14303', mode: 'car', name: '美嘉欣 MJX 雪铁龙 C3 WRC', type: '14303 · 1:14 四驱拉力车', drive: 'AWD', body: 'hatch',
    description: '红黑宽体配双层尾翼。四驱出弯快，遇到碎石和跳台落地时也能稳住车身。', power: 389, weight: 1210, ...motors.mjx14303,
    acceleration: 19.4, braking: 38, steering: 1.18, grip: 1.29, drift: .93, durability: 1.39, offroadDrag: .49,
    scale: [1,1,1], electric: electric.mjx14303 },
  { id: 'mjx14304', mode: 'car', name: '美嘉欣 MJX 大众 Polo R WRC', type: '14304 · 1:14 四驱拉力车', drive: 'AWD', body: 'hatch',
    description: '白蓝短轴两厢，转向轻快，刹车响应直接。连续弯里可以晚些刹车，快速换向。', power: 358, weight: 1165, ...motors.mjx14304,
    acceleration: 18.8, braking: 40, steering: 1.31, grip: 1.25, drift: 1.02, durability: 1.26, offroadDrag: .58,
    scale: [1,1,1], electric: electric.mjx14304 },
  { id: 'mjx10306', mode: 'car', name: '美嘉欣 MJX 福特野马 Shelby GT500', type: '10306 · 1:10 四驱漂移车', drive: 'AWD', body: 'muscle',
    description: '蓝底双白条、长车头和高位尾翼。直线提速强劲，轻点手刹就能带出车尾，适合长弯漂移。', power: 735, weight: 1775, ...motors.mjx10306,
    acceleration: 21.3, braking: 37, steering: 1.08, grip: 1.11, drift: 1.48, durability: 1.33, offroadDrag: 1.23,
    scale: [1,1,1], electric: electric.mjx10306 },
  { id: 'model3', mode: 'car', name: '特斯拉 Model 3', type: '纯电运动轿车', drive: 'RWD', body: 'hatch',
    description: '后驱轻快，出弯给电时容易带出车尾。适合短直道和连续弯。', power: 283, weight: 1765, ...motors.model3,
    acceleration: 15.6, braking: 36, steering: 1.16, grip: 1.12, drift: 1.12, durability: 1, offroadDrag: 1.17,
    scale: [1,1,1], electric: electric.model3 },
  { id: 'su7', mode: 'car', name: '小米 SU7', type: '纯电性能轿跑', drive: 'AWD', body: 'coupe',
    description: '宽轮距、低重心和双电机四驱。起步迅速，高速弯前留足刹车距离。', power: 673, weight: 2205, ...motors.su7,
    acceleration: 20.5, braking: 40, steering: 1.04, grip: 1.22, drift: .89, durability: 1.11, offroadDrag: 1.36,
    scale: [1,1,1], electric: electric.su7 },
  { id: 'g6', mode: 'car', name: '小鹏 G6', type: '纯电轿跑 SUV', drive: 'AWD', body: 'suv',
    description: '四驱抓地稳定，较高的离地间隙适合铺装路与碎石混合赛段。', power: 487, weight: 2120, ...motors.g6,
    acceleration: 17.1, braking: 34, steering: 1.01, grip: 1.24, drift: .72, durability: 1.41, offroadDrag: .74,
    scale: [1,1,1], electric: electric.g6 },
  { id: 'p7', mode: 'car', name: '小鹏 P7', type: '第二代纯电轿跑', drive: 'AWD', body: 'coupe',
    description: '低车头、四辐轮圈和贯穿式灯带。转向灵敏，适合连续弯，出弯时四驱能快速提速。', power: 594, weight: 2150, ...motors.p7,
    acceleration: 19.8, braking: 39, steering: 1.13, grip: 1.21, drift: .97, durability: 1.08, offroadDrag: 1.31,
    scale: [1,1,1], electric: electric.p7 },
];
export const AUDI_VEHICLES: readonly MotorVehicle[] = [
  { id: 'a7', mode: 'car', name: '奥迪 A7 Sportback', type: '55 TFSI quattro · 溜背轿跑', drive: 'AWD', body: 'coupe',
    description: '低矮溜背，转向灵敏，制动有力。适合连续变向，急弯可以轻拉手刹带动车尾。', power: 340, weight: 1890, ...motors.a7,
    acceleration: 17.6, braking: 39, steering: 1.1, grip: 1.25, drift: .92, durability: 1.13, offroadDrag: 1.22,
    scale: [1,1,1], audi: audi.a7 },
];
const safetyCar: MotorVehicle = { id: 'amggt', mode: 'car', name: '奔驰 AMG GT 安全车（原版）', type: '前中置 V8 跑车', drive: 'RWD', body: 'coupe',
    description: 'Black Series 安全车涂装，双风道机盖和双层尾翼。直道提速快，高速弯沉稳，出弯时逐渐加大油门。', power: 557, weight: 1640, ...motors.amggt,
    acceleration: 19.6, braking: 39, steering: 1.01, grip: 1.12, drift: 1.13, durability: 1.04, offroadDrag: 1.39,
    scale: [1,1,1], sports: sports.amggt };

export const SPORTS_VEHICLES: readonly MotorVehicle[] = [
  { id: 'm4', mode: 'car', name: '宝马 M4', type: '直六后驱轿跑', drive: 'RWD', body: 'coupe',
    description: 'LMGT3 Evo 宽体、双层大尾翼和双侧排气。轻点手刹就能带出车尾，适合用油门控制长弯漂移。', power: 510, weight: 1725, ...motors.m4,
    acceleration: 18.1, braking: 37, steering: 1.12, grip: .96, drift: 1.34, durability: 1.07, offroadDrag: 1.21,
    scale: [1,1,1], sports: sports.m4 },
  safetyCar,
  { ...safetyCar, id: 'amggtcc', name: '奔驰 AMG GT 安全车（新版）',
    description: '基于开放公路版车身改装，保留红黑安全车涂装和双层尾翼。与原版安全车共用驾驶参数。' },
  { id: 'p911', mode: 'car', name: '保时捷 911 Carrera S', type: '后置后驱跑车', drive: 'RWD', body: 'coupe',
    description: '圆形头灯和贯穿尾灯。短轴距让车头响应更快，制动有力，适合多弯山路。', power: 450, weight: 1515, ...motors.p911,
    acceleration: 18.8, braking: 42, steering: 1.23, grip: 1.29, drift: .97, durability: .91, offroadDrag: 1.41,
    scale: [1,1,1], sports: sports.p911 },
  { id: 'gtr', mode: 'car', name: '日产 GT-R R35', type: '双涡轮四驱跑车', drive: 'AWD', body: 'coupe',
    description: '四圆尾灯和固定尾翼。四驱起步抓地强，出弯可以较早加速，入弯前记得给重车身留足刹车距离。', power: 570, weight: 1765, ...motors.gtr,
    acceleration: 20.1, braking: 36, steering: 1.03, grip: 1.33, drift: .78, durability: 1.19, offroadDrag: 1.14,
    scale: [1,1,1], sports: sports.gtr },
  { id: 'f458', mode: 'car', name: '法拉利 458 Italia', type: '中置 V8 后驱超跑', drive: 'RWD', body: 'supercar',
    description: '纵向头灯和中置三出排气。转向轻快，收油入弯后轻踩油门，容易带动车尾滑出。', power: 570, weight: 1485, ...motors.f458,
    acceleration: 19.9, braking: 41, steering: 1.25, grip: 1.14, drift: 1.21, durability: .82, offroadDrag: 1.54,
    scale: [1,1,1], sports: sports.f458 },
  { id: 'aventador', mode: 'car', name: '兰博基尼 Aventador', type: '中置 V12 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '楔形车鼻、折线风道和 Y 形灯组。四驱出弯抓地稳，车身宽，贴墙过弯要留出余量。', power: 700, weight: 1690, ...motors.aventador,
    acceleration: 21, braking: 39, steering: 1.07, grip: 1.36, drift: .75, durability: .97, offroadDrag: 1.61,
    scale: [1,1,1], sports: sports.aventador },
  { id: 'p1', mode: 'car', name: '迈凯伦 P1', type: '混动后驱超跑', drive: 'RWD', body: 'supercar',
    description: '弧形侧风道和高位尾翼。制动有力，连续变向灵敏，尽量让四轮都留在铺装路面。', power: 916, weight: 1490, ...motors.p1,
    acceleration: 21.4, braking: 44, steering: 1.19, grip: 1.32, drift: .93, durability: .69, offroadDrag: 1.82,
    scale: [1,1,1], sports: sports.p1 },
  { id: 'veyron', mode: 'car', name: '布加迪 威龙', type: 'W16 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '马蹄形格栅和双色车身。直线加速强劲，车重让变向偏慢，发夹弯前要提早刹车。', power: 1001, weight: 1888, ...motors.veyron,
    acceleration: 22.1, braking: 36, steering: .94, grip: 1.24, drift: .7, durability: 1.23, offroadDrag: 1.49,
    scale: [1,1,1], sports: sports.veyron },
];

export const EXOTIC_VEHICLES: readonly MotorVehicle[] = [
  { id: 'jeskoabsolut', mode: 'car', name: '柯尼塞格 Jesko Absolut', type: '长尾极速超跑', drive: 'RWD', body: 'supercar',
    description: '长尾双鳍，九挡变速箱。长直道尾速高，重刹前先把车身摆正。', power: 1600, weight: 1390, ...motors.jeskoabsolut,
    acceleration: 23.6, braking: 39, steering: 1.01, grip: 1.24, drift: 1.09, durability: .75, offroadDrag: 1.78,
    gears: 9, scale: [1,1,1], sports: exotics.jeskoabsolut },
  { id: 'jesko', mode: 'car', name: '柯尼塞格 Jesko', type: '高下压力超跑', drive: 'RWD', body: 'supercar',
    description: '大尾翼搭配双涡轮 V8，高速弯更稳。刹车点可以比 Absolut 晚一些。', power: 1600, weight: 1420, ...motors.jesko,
    acceleration: 23.9, braking: 48, steering: 1.21, grip: 1.49, drift: .81, durability: .74, offroadDrag: 1.88,
    gears: 9, scale: [1,1,1], sports: exotics.jesko },
  { id: 'chiron', mode: 'car', name: '布加迪 Chiron', type: 'W16 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '四涡轮 W16 配四驱，起步很快。车身较重，连续弯里尽量走顺滑的线路。', power: 1500, weight: 1995, ...motors.chiron,
    acceleration: 24.3, braking: 38, steering: .93, grip: 1.29, drift: .68, durability: 1.28, offroadDrag: 1.46,
    gears: 7, scale: [1,1,1], sports: exotics.chiron },
  { id: 'huayra', mode: 'car', name: '帕加尼 Huayra', type: '双涡轮 V12 超跑', drive: 'RWD', body: 'supercar',
    description: '鸥翼车门和中置四出排气。后轮扭矩充沛，弯心过后逐渐补油。', power: 730, weight: 1350, ...motors.huayra,
    acceleration: 21.7, braking: 42, steering: 1.16, grip: 1.28, drift: 1.16, durability: .74, offroadDrag: 1.68,
    gears: 7, scale: [1,1,1], sports: { ...exotics.huayra, exhaustLayout: 'quad' } },
  { id: 'p918', mode: 'car', name: '保时捷 918 Spyder', type: '混动四驱超跑', drive: 'AWD', body: 'supercar',
    description: '座舱后方的双排气口朝上。混动四驱拉出慢弯很快，适合多弯山路。', power: 887, weight: 1674, ...motors.p918,
    acceleration: 22.8, braking: 46, steering: 1.19, grip: 1.43, drift: .78, durability: .96, offroadDrag: 1.47,
    gears: 7, scale: [1,1,1], sports: { ...exotics.p918, exhaustLayout: 'up' } },
  { id: 'f40', mode: 'car', name: '法拉利 F40', type: '经典双涡轮超跑', drive: 'RWD', body: 'supercar',
    description: '固定尾翼和四圆尾灯。车轻、五挡后驱，轻点手刹就能让车尾滑出。', power: 478, weight: 1100, ...motors.f40,
    acceleration: 19.6, braking: 36, steering: 1.22, grip: 1.13, drift: 1.32, durability: .67, offroadDrag: 1.52,
    gears: 5, scale: [1,1,1], sports: { ...exotics.f40, exhaustLayout: 'triple' } },
  { id: 'rx7fd', mode: 'car', name: '马自达 RX-7 FD', type: '双转子后驱跑车', drive: 'RWD', body: 'coupe',
    description: '短轴距、轻车身和高转双转子发动机。入弯时松油转向，反打控制滑移。', power: 280, weight: 1260, ...motors.rx7fd,
    acceleration: 16.8, braking: 35, steering: 1.31, grip: 1.04, drift: 1.52, durability: .92, offroadDrag: 1.12,
    gears: 5, scale: [1,1,1], sports: { ...exotics.rx7fd, exhaustLayout: 'left' } },
  { id: 'gallardo', mode: 'car', name: '兰博基尼 Gallardo', type: 'V10 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '短车头配低矮座舱，六挡四驱。出弯时可以早些补油，入弯太快会推头。', power: 500, weight: 1430, ...motors.gallardo,
    acceleration: 18.4, braking: 37, steering: 1.16, grip: 1.26, drift: .88, durability: .99, offroadDrag: 1.35,
    gears: 6, scale: [1,1,1], sports: exotics.gallardo },
  { id: 'sesto', mode: 'car', name: '兰博基尼 Sesto Elemento', type: '轻量化四驱超跑', drive: 'AWD', body: 'supercar',
    description: '短悬、镂空车尾和高位排气。车身轻，连续变向很快，适合技术弯。', power: 570, weight: 999, ...motors.sesto,
    acceleration: 22.1, braking: 47, steering: 1.29, grip: 1.5, drift: .74, durability: .66, offroadDrag: 1.79,
    gears: 6, scale: [1,1,1], sports: exotics.sesto },
  { id: 'agera', mode: 'car', name: '柯尼塞格 Agera RS', type: '双涡轮后驱超跑', drive: 'RWD', body: 'supercar',
    description: '环抱式风挡和旋转升降车门。七挡后驱，长直道尾速高，低挡出弯时注意油门。', power: 1160, weight: 1395, ...motors.agera,
    acceleration: 22.7, braking: 43, steering: 1.08, grip: 1.31, drift: 1.13, durability: .77, offroadDrag: 1.71,
    gears: 7, scale: [1,1,1], sports: exotics.agera },
  { id: 'nsx90', mode: 'car', name: '本田 NSX 1990', type: '中置后驱跑车', drive: 'RWD', body: 'coupe',
    description: '低车头和贯穿尾灯，五挡手动。车身重心靠中间，转向灵敏，适合跑山路。', power: 280, weight: 1350, ...motors.nsx90,
    acceleration: 16.2, braking: 36, steering: 1.27, grip: 1.18, drift: 1.21, durability: .91, offroadDrag: 1.18,
    gears: 5, scale: [1,1,1], sports: exotics.nsx90 },
  { id: 'sl300', mode: 'car', name: '奔驰 300 SL 鸥翼门', type: '经典直六跑车', drive: 'RWD', body: 'retro',
    description: '长车头、鸥翼门和镀铬轮盖。四挡后驱，轮胎较窄，入弯前需要提前减速。', power: 215, weight: 1295, ...motors.sl300,
    acceleration: 13.7, braking: 28, steering: 1.05, grip: .97, drift: 1.29, durability: 1.05, offroadDrag: 1.25,
    gears: 4, scale: [1,1,1], sports: { ...exotics.sl300, exhaustLayout: 'left' } },
  { id: 'zproto', mode: 'car', name: '日产 Z Proto', type: '双涡轮后驱原型车', drive: 'RWD', body: 'coupe',
    description: '长机盖配短尾，六挡后驱。中段扭矩充足，弯中补油可以带动车尾。', power: 405, weight: 1555, ...motors.zproto,
    acceleration: 17.1, braking: 36, steering: 1.16, grip: 1.12, drift: 1.38, durability: 1.08, offroadDrag: 1.14,
    gears: 6, scale: [1,1,1], sports: exotics.zproto },
  { id: 'rx7fc', mode: 'car', name: '马自达 RX-7 FC', type: '经典双转子跑车', drive: 'RWD', body: 'coupe',
    description: '方正的跳灯车头和大面积后窗。五挡后驱，抓地比 FD 低，轻点手刹就能起漂。', power: 205, weight: 1250, ...motors.rx7fc,
    acceleration: 15.2, braking: 31, steering: 1.25, grip: .98, drift: 1.58, durability: .94, offroadDrag: 1.09,
    gears: 5, scale: [1,1,1], sports: exotics.rx7fc },
  { id: 'centenario', mode: 'car', name: '兰博基尼 Centenario LP 770-4', type: 'V12 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '楔形车头、贯穿车尾的扩散器和中置三出排气。七挡四驱，出弯能较早开油，高速弯里保持小幅转向。', power: 770, weight: 1520, ...motors.centenario,
    acceleration: 21.9, braking: 44, steering: 1.16, grip: 1.4, drift: .76, durability: .95, offroadDrag: 1.6,
    gears: 7, scale: [1,1,1], sports: { ...exotics.centenario, exhaustLayout: 'triple' } },
  { id: 'amgone', mode: 'car', name: '奔驰 AMG Project ONE', type: 'V6 混动超跑', drive: 'AWD', body: 'supercar',
    description: '车顶进气道接上纵向背鳍。入弯先收油，越过弯心再用四驱把速度带出来。', power: 1063, weight: 1695, ...motors.amgone,
    acceleration: 22.1, braking: 46, steering: 1.18, grip: 1.42, drift: 0.74, durability: 1, offroadDrag: 1.58,
    gears: 7, scale: [1,1,1], sports: exotics.amgone },
  { id: 'one1', mode: 'car', name: '柯尼塞格 One:1', type: '双涡轮 V8 超跑', drive: 'RWD', body: 'supercar',
    description: '环绕式风挡配大尾翼。动力集中在后轮，低挡先摆正方向再全油门。', power: 1360, weight: 1360, ...motors.one1,
    acceleration: 23.3, braking: 45, steering: 1.13, grip: 1.39, drift: 1.01, durability: 1, offroadDrag: 1.58,
    gears: 7, scale: [1,1,1], sports: exotics.one1 },
  { id: 'cayman', mode: 'car', name: '保时捷 718 Cayman GT4', type: '中置水平对置六缸', drive: 'RWD', body: 'coupe',
    description: '紧凑轴距、侧进气口和固定尾翼。转向响应快，适合连续发卡弯。', power: 420, weight: 1420, ...motors.cayman,
    acceleration: 16.7, braking: 41, steering: 1.24, grip: 1.34, drift: 1.04, durability: 1, offroadDrag: 1.58,
    gears: 6, scale: [1,1,1], sports: exotics.cayman },
  { id: 'turbo930', mode: 'car', name: '保时捷 911 Turbo (930)', type: '经典后置涡轮跑车', drive: 'RWD', body: 'coupe',
    description: '宽后翼子板托起鲸尾。四挡后驱，弯中缓收油，避免车尾突然滑出。', power: 260, weight: 1195, ...motors.turbo930,
    acceleration: 13.6, braking: 31, steering: 1.06, grip: 1.08, drift: 1.26, durability: 1, offroadDrag: 1.58,
    gears: 4, scale: [1,1,1], sports: exotics.turbo930 },
  { id: 'vulcan', mode: 'car', name: '阿斯顿·马丁 Vulcan 2016', type: 'V12 赛道超跑', drive: 'RWD', body: 'supercar',
    description: '长车鼻、低前铲和高位尾翼。高速弯抓地充足，出弯逐步给油。', power: 820, weight: 1350, ...motors.vulcan,
    acceleration: 20.8, braking: 47, steering: 1.18, grip: 1.46, drift: 0.88, durability: 1, offroadDrag: 1.58,
    gears: 6, scale: [1,1,1], sports: exotics.vulcan },
  { id: 'veneno', mode: 'car', name: '兰博基尼 Veneno 2013', type: 'V12 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '尖锐翼片、中央背鳍和大尺寸扩散器。快速弯保持小幅转向，出弯靠四驱提速。', power: 750, weight: 1490, ...motors.veneno,
    acceleration: 21.9, braking: 44, steering: 1.15, grip: 1.4, drift: 0.79, durability: 1, offroadDrag: 1.58,
    gears: 7, scale: [1,1,1], sports: exotics.veneno },
  { id: 'r8', mode: 'car', name: '奥迪 R8 V10', type: '中置 V10 跑车', drive: 'AWD', body: 'coupe',
    description: '短车头和侧面进气板围绕中置引擎。四驱起步稳，适合中速连续弯。', power: 610, weight: 1595, ...motors.r8,
    acceleration: 19.4, braking: 41, steering: 1.14, grip: 1.31, drift: 0.83, durability: 1, offroadDrag: 1.58,
    gears: 7, scale: [1,1,1], sports: exotics.r8 },
  { id: 'm570s', mode: 'car', name: '迈凯伦 570S', type: '中置 V8 跑车', drive: 'RWD', body: 'supercar',
    description: '车门向内收出侧进气通道。车身轻巧，适合用油门微调出弯方向。', power: 570, weight: 1440, ...motors.m570s,
    acceleration: 19.6, braking: 41, steering: 1.2, grip: 1.34, drift: 1.03, durability: 1, offroadDrag: 1.58,
    gears: 7, scale: [1,1,1], sports: exotics.m570s },
  { id: 'rxvision', mode: 'car', name: '马自达 RX-VISION', type: '双转子 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '低矮圆顶和细长灯眉，长机盖两侧隆起。转子动力偏向高转，出弯时保持转速。', power: 455, weight: 1320, ...motors.rxvision,
    acceleration: 18.4, braking: 38, steering: 1.1, grip: 1.25, drift: 1.03, durability: 0.9, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.rxvision },
  { id: 'tz3', mode: 'car', name: '阿尔法·罗密欧 TZ3 Stradale', type: 'V10 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '截断式车尾和车门下方的侧排气。低挡扭矩大，弯中给油要留余地。', power: 600, weight: 1450, ...motors.tz3,
    acceleration: 19.8, braking: 40, steering: 1.16, grip: 1.28, drift: 1.14, durability: 0.96, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.tz3 },
  { id: 'z8coupe', mode: 'car', name: '宝马 Z8 Coupé 假想版', type: 'V8 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '按假想图制作的固定硬顶，保留侧鳃和向上收起的尾唇。适合高速巡航。', power: 400, weight: 1585, ...motors.z8coupe,
    acceleration: 16.5, braking: 37, steering: 1.14, grip: 1.24, drift: 1.02, durability: 1.02, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.z8coupe },
  { id: 'f12cilindri', mode: 'car', name: '法拉利 12Cilindri', type: 'V12 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '黑色前脸饰带衔接细灯组，车顶向后收窄。八挡变速箱配高转自然吸气引擎。', power: 830, weight: 1560, ...motors.f12cilindri,
    acceleration: 22.1, braking: 43, steering: 1.07, grip: 1.33, drift: 1.09, durability: 1.01, offroadDrag: 1.48,
    gears: 8, scale: [1,1,1], sports: exotics.f12cilindri },
  { id: 'bristolfighter', mode: 'car', name: 'Bristol Fighter', type: 'V10 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '气泡式车顶接大面积后窗。长轴距有利于高速稳定，急弯前提早收油。', power: 525, weight: 1600, ...motors.bristolfighter,
    acceleration: 18.1, braking: 39, steering: 1.04, grip: 1.26, drift: 1.1, durability: 1.03, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.bristolfighter },
  { id: 'supraa90', mode: 'car', name: '丰田 GR Supra A90', type: '直六 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '双隆起车顶和上翘鸭尾。短轴距配后驱，适合连续弯和短距离漂移。', power: 387, weight: 1520, ...motors.supraa90,
    acceleration: 16.6, braking: 37, steering: 1.17, grip: 1.24, drift: 1.03, durability: 0.99, offroadDrag: 1.48,
    gears: 8, scale: [1,1,1], sports: exotics.supraa90 },
  { id: 'f12berlinetta', mode: 'car', name: '法拉利 F12berlinetta', type: 'V12 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '黄色车身，机盖两侧的导风槽延伸至车门。高转区动力强，出弯逐步开油。', power: 740, weight: 1630, ...motors.f12berlinetta,
    acceleration: 20.6, braking: 42, steering: 1.05, grip: 1.31, drift: 1.08, durability: 1.04, offroadDrag: 1.48,
    gears: 7, scale: [1,1,1], sports: exotics.f12berlinetta },
  { id: 'vipergts', mode: 'car', name: '道奇 Viper GTS', type: 'V10 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '前轮后方的大风道配侧排气。大排量后驱，低速出弯时容易甩尾。', power: 640, weight: 1521, ...motors.vipergts,
    acceleration: 19.9, braking: 41, steering: 1.15, grip: 1.29, drift: 1.14, durability: 0.99, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.vipergts },
  { id: 'peugeot907', mode: 'car', name: '标致 907', type: 'V12 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '玻璃顶延伸至后窗，前翼子板带三道竖向饰条。长机盖下布置自然吸气引擎。', power: 500, weight: 1400, ...motors.peugeot907,
    acceleration: 18.6, braking: 39, steering: 1.17, grip: 1.26, drift: 1.09, durability: 0.94, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.peugeot907 },
  { id: 'sagaris', mode: 'car', name: 'TVR Sagaris', type: '直六 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '短轴距、机盖散热口和低矮尾翼。车身轻，连续变向时小幅修正方向。', power: 406, weight: 1078, ...motors.sagaris,
    acceleration: 19.0, braking: 37, steering: 1.27, grip: 1.24, drift: 1.09, durability: 0.79, offroadDrag: 1.48,
    gears: 5, scale: [1,1,1], sports: exotics.sagaris },
  { id: 'ferrariroma', mode: 'car', name: '法拉利 Roma', type: 'V8 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '平滑车肩和后掠座舱。中段扭矩充足，适合出弯后迅速提速。', power: 620, weight: 1570, ...motors.ferrariroma,
    acceleration: 19.4, braking: 40, steering: 1.08, grip: 1.28, drift: 1.12, durability: 1.01, offroadDrag: 1.48,
    gears: 8, scale: [1,1,1], sports: exotics.ferrariroma },
  { id: 'db7zagato', mode: 'car', name: '阿斯顿·马丁 DB7 Zagato', type: 'V12 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '短尾、椭圆格栅和双隆起车顶。车身较重，入弯前先完成主要制动。', power: 435, weight: 1740, ...motors.db7zagato,
    acceleration: 16.5, braking: 38, steering: 1.11, grip: 1.25, drift: 1.03, durability: 1.09, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.db7zagato },
  { id: 'devongtx', mode: 'car', name: 'Devon GTX', type: 'V10 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '黑色车身配银白色轮拱，座舱紧凑。六挡后驱，直道提速强劲。', power: 650, weight: 1490, ...motors.devongtx,
    acceleration: 20.2, braking: 41, steering: 1.15, grip: 1.29, drift: 1.15, durability: 0.98, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.devongtx },
  { id: 'one77', mode: 'car', name: '阿斯顿·马丁 One-77', type: 'V12 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '低矮座舱和横向侧鳃。长轴距让高速转弯更平稳，注意给宽车身留空间。', power: 750, weight: 1630, ...motors.one77,
    acceleration: 20.7, braking: 42, steering: 1.02, grip: 1.31, drift: 1.1, durability: 1.04, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.one77 },
  { id: 'z4e86', mode: 'car', name: '宝马 Z4 M Coupé E86', type: '直六 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '短车尾和后移的硬顶座舱。自然吸气直六响应直接，适合多弯山路。', power: 343, weight: 1495, ...motors.z4e86,
    acceleration: 16.1, braking: 37, steering: 1.16, grip: 1.23, drift: 0.98, durability: 0.98, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.z4e86 },
  { id: 'alfa8c', mode: 'car', name: '阿尔法·罗密欧 8C Competizione', type: '高转 V8 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '外凸的轮拱与圆润的车顶相接。进弯动作要平顺，出弯靠高转速拉开距离。', power: 450, weight: 1585, ...motors.alfa8c,
    acceleration: 17.2, braking: 38, steering: 1.08, grip: 1.25, drift: 1.02, durability: 1.02, offroadDrag: 1.48,
    gears: 6, scale: [1,1,1], sports: exotics.alfa8c },
  { id: 'slrmclaren', mode: 'car', name: '奔驰 SLR McLaren', type: 'V8 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '长鼻、侧鳃和前轮后的侧排气。机械增压动力来得早，低挡加速时注意后轮抓地。', power: 626, weight: 1768, ...motors.slrmclaren,
    acceleration: 18.6, braking: 40, steering: 1.04, grip: 1.29, drift: 1.09, durability: 1.1, offroadDrag: 1.48,
    gears: 5, scale: [1,1,1], sports: exotics.slrmclaren },
  { id: 'corvettec7', mode: 'car', name: '雪佛兰 Corvette C7 Stingray', type: 'V8 后驱双门轿跑', drive: 'RWD', body: 'coupe',
    description: '棱角分明的车头与斜切侧风道。低转扭矩充足，适合提早升挡稳住车尾。', power: 460, weight: 1518, ...motors.corvettec7,
    acceleration: 17.6, braking: 38, steering: 1.07, grip: 1.25, drift: 1.08, durability: 0.99, offroadDrag: 1.48,
    gears: 7, scale: [1,1,1], sports: exotics.corvettec7 },
];

export const RACING_VEHICLES: readonly MotorVehicle[] = [
  { id: 'kite', mode: 'car', name: 'KITE F9', type: '单座方程式赛车', drive: 'RWD', body: 'prototype',
    description: '开放式车轮、多层前翼与座舱保护环。制动和变向很快，压上路肩容易失速，尽量避免碰撞。', power: 718, weight: 805, ...motors.kite,
    acceleration: 21.2, braking: 45, steering: 1.28, grip: 1.42, drift: .63, durability: .48, offroadDrag: 1.96,
    scale: [1,1,1], racer: racers.kite },
  { id: 'anvil', mode: 'car', name: 'ANVIL 88', type: '后驱漂移皮卡', drive: 'RWD', body: 'truck',
    description: '低趴车身和货斗斜撑，后桥负载轻。大油门容易甩尾，适合用反打维持长弯漂移。', power: 528, weight: 1430, ...motors.anvil,
    acceleration: 17.4, braking: 32, steering: 1.02, grip: .72, drift: 1.55, durability: 1.19, offroadDrag: 1.31,
    scale: [1,1,1], racer: racers.anvil },
  { id: 'clipper', mode: 'car', name: 'CLIPPER LM', type: '长尾耐力赛车', drive: 'RWD', body: 'prototype',
    description: '水滴形座舱和长尾车身。加速强劲，高速弯转向平稳，窄弯要给车尾多留空间。', power: 598, weight: 1038, ...motors.clipper,
    acceleration: 19.7, braking: 39, steering: .96, grip: 1.29, drift: .86, durability: .81, offroadDrag: 1.62,
    scale: [1,1,1], racer: legends.clipper },
  { id: 'mammoth', mode: 'car', name: 'MAMMOTH T16', type: '平头赛道卡车', drive: 'RWD', body: 'truck',
    description: '高位驾驶室、外露车架和大直径轮胎。车重耐撞，出弯提速有力，急弯前要提前制动。', power: 1120, weight: 5160, ...motors.mammoth,
    acceleration: 12.9, braking: 26, steering: .69, grip: 1.08, drift: .73, durability: 2.38, offroadDrag: 1.03,
    scale: [1,1,1], racer: legends.mammoth },
];
// A paint scheme has its own persistent selection ID. Its wheels, chassis and
// handling are shared by every scheme on the same car.
export const EDITION_VEHICLES: readonly MotorVehicle[] = (Object.keys(editions) as EditionModel[]).flatMap(edition => {
  const entry = editions[edition];
  const { name, type, drive, weight, power, description, liveries, spec } = entry;
  const variantNames: Record<string, string> = 'variantNames' in entry ? entry.variantNames : {};
  const bodyVariants: Record<string, { nose: number; tail: number; height: number; roofHeight: number }> = 'variantBodies' in entry ? entry.variantBodies : {};
  const gt = type === 'GT3', classic = edition === 'ae86', hatch = edition === 'a3sport';
  const body = classic ? 'retro' : hatch ? 'hatch' : ('roofHeight' in spec ? spec.roofHeight : spec.height) < 1.21 ? 'supercar' : 'coupe';
  const ratio = power / weight;
  return Object.entries(liveries).map(([id, label]): MotorVehicle => ({
    id: id as EditionId, edition, name: (variantNames[id] ?? name) + ' · ' + label, type, mode: 'car', body,
    drive: drive === 'AWD' ? 'AWD' : 'RWD', description, weight, power, scale: [1, 1, 1],
    ...motors[edition],
    acceleration: Math.min(26, 12 + 21 * ratio), braking: gt ? 47 : classic ? 34 : 42,
    // Keep the Clubsport's original steering calibration with the longer visual wheelbase.
    steering: 1.16 + (1.35 - (edition === 'm4clubsport' ? 1.428 : spec.halfBase)) * .58,
    grip: classic ? .91 : gt ? 1.48 : drive === 'AWD' ? 1.34 : 1.23,
    drift: classic ? 1.55 : drive === 'AWD' ? .8 : 1.04, durability: weight > 1600 ? 1.04 : .91,
    offroadDrag: hatch ? 1.16 : 1.46,
    ...(bodyVariants[id] && { bodyAsset: id as EditionId }),
    ...('exhaustX' in spec ? {
      sports: classic ? { ...spec, exhaustLayout: 'left' } : bodyVariants[id] ? { ...spec, ...bodyVariants[id] } : spec,
    } : { electric: spec }),
  }));
});
const singleSeater = RACING_VEHICLES.find(car => car.id === 'kite')!;
export const FORMULA_VEHICLES: readonly MotorVehicle[] = (Object.keys(formulaWraps) as (keyof typeof formulaWraps)[])
  .map(id => ({
    ...singleSeater, id, edition: 'kite', name: singleSeater.name + ' · ' + formulaWraps[id],
    racer: { ...racers.kite, color: 'ffffff' },
  }));
export const VEHICLES: readonly MotorVehicle[] = [...PROCEDURAL_VEHICLES, ...ELECTRIC_VEHICLES, ...AUDI_VEHICLES, ...SPORTS_VEHICLES, ...EXOTIC_VEHICLES, ...RACING_VEHICLES, ...EDITION_VEHICLES, ...FORMULA_VEHICLES, ...VELOCITY_VEHICLES];
export const OFFROAD_VEHICLES: readonly MotorVehicle[] = [
  { id: 'g63', mode: 'car', name: '奔驰大 G', type: 'AMG G 63 · 高性能越野车', drive: 'AWD', body: 'suv',
    description: '圆灯、直瀑格栅和硬壳备胎罩。加速快，悬挂偏硬，适合在碎石直道上冲坡。', power: 585, weight: 2560, ...motors.g63,
    acceleration: 12.6, braking: 19.1, steering: 1.07, grip: 1.23, drift: .79, durability: 2.21, offroadDrag: .24,
    scale: [1,1,1], suspension: offroad.g63 },
  { id: 'defender', mode: 'car', name: '路虎卫士 110', type: '长轴探险越野车', drive: 'AWD', body: 'suv',
    description: '白色车顶、涉水喉和外挂装备箱。长轴距配合长行程悬挂，擅长跨沟和攀越倒木。', power: 400, weight: 2360, ...motors.defender,
    acceleration: 9.7, braking: 16.9, steering: 1.01, grip: 1.35, drift: .51, durability: 2.44, offroadDrag: .135,
    scale: [1,1,1], suspension: offroad.defender },
  { id: 'landcruiser', mode: 'car', name: '丰田兰德酷路泽', type: 'LC 300 · 全地形越野车', drive: 'AWD', body: 'suv',
    description: '宽幅横条格栅、双层灯组和高位尾翼。悬挂回弹沉稳，适合长坡和连续起伏的山路。', power: 415, weight: 2510, ...motors.landcruiser,
    acceleration: 10.2, braking: 17.8, steering: .98, grip: 1.31, drift: .54, durability: 2.55, offroadDrag: .155,
    scale: [1,1,1], suspension: offroad.landcruiser },
  { id: 'wrangler', mode: 'car', name: 'Jeep 牧马人', type: '四门岩石越野车', drive: 'AWD', body: 'suv',
    description: 'Rubicon 风格机盖、七孔格栅和外扩前翼子板。长行程悬挂适合挂低速挡爬岩坡。', power: 285, weight: 2110, ...motors.wrangler,
    acceleration: 8.9, braking: 16.2, steering: 1.09, grip: 1.37, drift: .48, durability: 2.38, offroadDrag: .13,
    scale: [1,1,1], suspension: offroad.wrangler },
  { id: 'wrangler318', mode: 'car', name: 'Jeep 牧马人 318', type: '双门长轴攀岩越野车', drive: 'AWD', body: 'suv',
    description: '石墨灰半门车身，红色防脱轮圈，车顶扎着露营装备。2.95 米轴距配合长行程悬挂，适合低速跨沟。', power: 285, weight: 2075, ...motors.wrangler318,
    acceleration: 9.2, braking: 15.8, steering: 1.22, grip: 1.13, drift: .43, durability: 2.52, offroadDrag: .103,
    scale: [1,1,1], suspension: offroad.wrangler318 },
  { id: 'bronco', mode: 'car', name: '福特烈马', type: '双门沙地越野车', drive: 'AWD', body: 'suv',
    description: 'Heritage 风格白顶、白色中网和红色 FORD 字标。加速有力，适合在起伏的碎石路上快速穿行。', power: 330, weight: 1990, ...motors.bronco,
    acceleration: 10.8, braking: 17.6, steering: 1.17, grip: 1.23, drift: .74, durability: 2.08, offroadDrag: .18,
    scale: [1,1,1], suspension: offroad.bronco },
  { id: 'broncor', mode: 'car', name: '福特烈马 R #2069', type: 'Bronco R · Baja 1000 沙漠赛车', drive: 'AWD', body: 'suv',
    description: '红黑车身配灰白像素迷彩，蓝色管架托住后置备胎。宽轮距和长行程悬挂让车身在连续沙丘上保持平稳。', power: 405, weight: 1980, ...motors.broncor,
    acceleration: 12.3, braking: 18.4, steering: 1.12, grip: 1.28, drift: .8, durability: 2.24, offroadDrag: .115,
    scale: [1,1,1], suspension: offroad.broncor },
  { id: 'jimny', mode: 'car', name: '铃木吉姆尼', type: '轻型短轴越野车', drive: 'AWD', body: 'suv',
    description: '车身窄、轴距短，方便绕开大石和连续掉头。轮胎较小，过深沟时要放慢车速。', power: 102, weight: 1135, ...motors.jimny,
    acceleration: 7.7, braking: 15.8, steering: 1.43, grip: 1.24, drift: .61, durability: 1.54, offroadDrag: .21,
    scale: [1,1,1], suspension: offroad.jimny },
  { id: 'ridge', mode: 'car', name: 'RIDGE D4', type: '双排穿越皮卡', drive: 'AWD', body: 'truck',
    description: '双排座舱、货斗斜撑和加长轴距。悬挂行程充足，适合低速跨越沟坎。', power: 368, weight: 2290, ...motors.ridge,
    acceleration: 9.2, braking: 15.6, steering: .94, grip: 1.26, drift: .57, durability: 2.4, offroadDrag: .16,
    scale: [1,1,1], suspension: offroad.ridge },
  { id: 'titan', mode: 'car', name: 'TITAN MT', type: '四轮转向大脚车', drive: 'AWD', body: 'truck',
    description: '巨型人字胎、前后整体桥和高架管阵底盘。低速时后轮反打，坡顶要提前收油。', power: 1480, weight: 4750, ...motors.titan,
    acceleration: 9.6, braking: 12.5, steering: .81, grip: 1.18, drift: .52, durability: 3, offroadDrag: .13,
    scale: [1,1,1], suspension: offroad.titan },
  { id: 'ibex', mode: 'car', name: 'IBEX 4X4', type: '短轴攀爬车', drive: 'AWD', body: 'suv',
    description: '短轴距、快速转向，适合低速攀爬和狭窄回头弯。', power: 265, weight: 1640, ...motors.ibex,
    acceleration: 8.8, braking: 15, steering: 1.34, grip: 1.32, drift: .55, durability: 2, offroadDrag: .18,
    scale: [1,1,1], suspension: offroad.ibex },
  { id: 'bison', mode: 'car', name: 'BISON TT', type: '长行程越野皮卡', drive: 'AWD', body: 'truck',
    description: '长轴距、柔软悬挂，擅长连续起伏和高速穿越。', power: 485, weight: 2140, ...motors.bison,
    acceleration: 10.4, braking: 16, steering: .91, grip: 1.11, drift: .78, durability: 2, offroadDrag: .22,
    scale: [1,1,1], suspension: offroad.bison },
  { id: 'lynx', mode: 'car', name: 'LYNX XR', type: '轻型管架越野车', drive: 'AWD', body: 'raid',
    description: '低重心、宽轮距，侧倾小，适合快速变向和斜坡横切。', power: 286, weight: 865, ...motors.lynx,
    acceleration: 12.1, braking: 18, steering: 1.17, grip: 1.19, drift: .91, durability: 1.3, offroadDrag: .24,
    scale: [1,1,1], suspension: offroad.lynx },
  { id: 'fennec', mode: 'car', name: 'FENNEC RX', type: '沙漠长途 UTV', drive: 'AWD', body: 'raid',
    description: '长轴管架、低置货台和长行程避震，适合高速穿过连绵沙丘和起伏碎石路。', power: 348, weight: 982, ...motors.fennec,
    acceleration: 12.4, braking: 17.6, steering: 1.01, grip: 1.17, drift: .83, durability: 1.72, offroadDrag: .16,
    scale: [1,1,1], suspension: offroad.fennec },
  { id: 'mantis', mode: 'car', name: 'MANTIS RC', type: '岩地攀爬 UTV', drive: 'AWD', body: 'raid',
    description: '短轴宽轮距、深齿大胎和前绞盘。低速挡下转向灵活，适合乱石坡和窄弯。', power: 238, weight: 1045, ...motors.mantis,
    acceleration: 9.8, braking: 16.8, steering: 1.36, grip: 1.36, drift: .49, durability: 2.08, offroadDrag: .14,
    scale: [1,1,1], suspension: offroad.mantis },
  { id: 'viper', mode: 'car', name: 'VIPER SX', type: '短道竞速 UTV', drive: 'AWD', body: 'raid',
    description: '低顶防滚架、上翘尾唇和偏硬悬挂，适合短直道加速和连续变向。', power: 315, weight: 793, ...motors.viper,
    acceleration: 13.6, braking: 19.5, steering: 1.29, grip: 1.22, drift: .99, durability: 1.22, offroadDrag: .27,
    scale: [1,1,1], suspension: offroad.viper },
  { id: 'scorpion', mode: 'car', name: 'SCORPION X', type: '极限岩石攀爬车', drive: 'AWD', body: 'raid',
    description: '宽跨管架和大直径软胎，前后轮反打，适合横跨岩缝。', power: 421, weight: 1230, ...motors.scorpion,
    acceleration: 11.5, braking: 18, steering: 1.12, grip: 1.39, drift: 0.54, durability: 2.5, offroadDrag: 0.12,
    scale: [1,1,1], suspension: offroad.scorpion },
  { id: 'raptor', mode: 'car', name: 'RAPTOR V8', type: 'V8 暴力爬坡车', drive: 'AWD', body: 'raid',
    description: '外露八缸机、侧排气和强化长避震，适合冲陡坡。', power: 780, weight: 1490, ...motors.raptor,
    acceleration: 15.4, braking: 17, steering: 1.04, grip: 1.25, drift: 0.86, durability: 2.19, offroadDrag: 0.15,
    scale: [1,1,1], suspension: offroad.raptor },
  { id: 'gecko', mode: 'car', name: 'GECKO 4X4', type: '单座轻型攀岩车', drive: 'AWD', body: 'raid',
    description: '中置单座、短轴距和低重心，擅长在巨石之间找线。', power: 204, weight: 669, ...motors.gecko,
    acceleration: 10.85, braking: 18.3, steering: 1.44, grip: 1.36, drift: 0.61, durability: 1.48, offroadDrag: 0.12,
    scale: [1,1,1], suspension: offroad.gecko },
  { id: 'behemoth', mode: 'car', name: 'BEHEMOTH 6X6', type: '三轴六驱攀爬车', drive: 'AWD', body: 'raid',
    description: '六轮独立悬挂，中轴提供额外支撑，适合长台阶和深沟。', power: 602, weight: 2760, ...motors.behemoth,
    acceleration: 9.62, braking: 16.3, steering: 0.88, grip: 1.41, drift: 0.49, durability: 2.85, offroadDrag: 0.115,
    scale: [1,1,1], suspension: offroad.behemoth },
  { id: 'cobra', mode: 'car', name: 'COBRA RC', type: '竞技攀爬车', drive: 'AWD', body: 'raid',
    description: '超长悬挂行程和大角度后轮转向，适合交叉轴和急弯。', power: 390, weight: 1115, ...motors.cobra,
    acceleration: 12.56, braking: 19.2, steering: 1.23, grip: 1.34, drift: 0.63, durability: 1.96, offroadDrag: 0.145,
    scale: [1,1,1], suspension: offroad.cobra },
  { id: 'wpld14', mode: 'car', name: 'WPL D14 铃木 Carry', type: '1:10 四驱轻型货车', drive: 'AWD', body: 'truck',
    description: '奶白色平头小货车，后面是开放式货斗。车身窄、轴距短，适合穿小路，过大石头要留意离地间隙。', power: 92, weight: 782, ...motors.wpld14,
    acceleration: 8.9, braking: 19, steering: 1.31, grip: 1.39, drift: .52, durability: 1.47, offroadDrag: .21,
    scale: [1,1,1], suspension: offroad.wpld14, electric: offroad.wpld14 },
  { id: 'traxxasudr', mode: 'car', name: 'Traxxas UDR Unlimited Desert Racer', type: 'FOX · 1:7 四驱沙漠赛车', drive: 'AWD', body: 'raid',
    description: '橙黑宽体、外露防滚架和双备胎。长行程悬挂吸收连续颠簸，适合高速穿越沙地。', power: 585, weight: 1985, ...motors.traxxasudr,
    acceleration: 15.6, braking: 26, steering: 1.08, grip: 1.51, drift: .81, durability: 2.26, offroadDrag: .09,
    scale: [1,1,1], suspension: offroad.traxxasudr, electric: offroad.traxxasudr },
  { id: 'fmsfj45', mode: 'car', name: 'FMS 丰田 FJ45', type: '1:12 四驱攀爬皮卡', drive: 'AWD', body: 'truck',
    description: '绿车身、白顶和开放式长货斗。窄车身便于穿过石缝，长轴距翻越坡顶时要留意底盘。', power: 164, weight: 1850, ...motors.fmsfj45,
    acceleration: 7.7, braking: 18, steering: 1.14, grip: 1.72, drift: .27, durability: 1.96, offroadDrag: .14,
    scale: [1,1,1], suspension: offroad.fmsfj45, electric: offroad.fmsfj45 },
  { id: 'mjxh12y', mode: 'car', name: '美嘉欣 MJX H12Y+', type: '1:12 有感无刷攀爬车', drive: 'AWD', body: 'raid',
    description: '银色车壳、外露管架与大颗粒越野胎。低速扭矩大，长行程悬挂能让轮胎贴住起伏的岩面。', power: 268, weight: 1680, ...motors.mjxh12y,
    acceleration: 10.4, braking: 18.8, steering: 1.17, grip: 1.68, drift: .36, durability: 2.14, offroadDrag: .12,
    scale: [1,1,1], suspension: offroad.mjxh12y, electric: offroad.mjxh12y },
  { id: 'wildcat', mode: 'car', name: 'WILDCAT XT', type: '探险双座 UTV', drive: 'AWD', body: 'raid',
    description: '高顶防滚架、开放货斗和前置绞盘，适合穿溪和长途探险。', power: 329, weight: 1175, ...motors.wildcat,
    acceleration: 11.32, braking: 18, steering: 1.16, grip: 1.32, drift: 0.71, durability: 2.01, offroadDrag: 0.145,
    scale: [1,1,1], suspension: offroad.wildcat },
  { id: 'atlas', mode: 'car', name: 'ATLAS 110', type: '长轴远征车', drive: 'AWD', body: 'suv',
    description: '带涉水喉、车顶帐篷和尾梯。悬挂回弹慢，适合低速穿越碎石和长坡。', power: 292, weight: 2470, ...motors.atlas,
    acceleration: 8.1, braking: 14.3, steering: .93, grip: 1.28, drift: .49, durability: 2.3, offroadDrag: .19,
    scale: [1,1,1], suspension: offroad.atlas },
  { id: 'strata', mode: 'car', name: 'STRATA S', type: '低顶运动 SUV', drive: 'AWD', body: 'suv',
    description: '低顶溜背、宽体轮拱和短行程悬挂。转向利落，在平整山道上加速最快。', power: 558, weight: 2060, ...motors.strata,
    acceleration: 13, braking: 20, steering: 1.08, grip: 1.24, drift: .8, durability: 1.52, offroadDrag: .36,
    scale: [1,1,1], suspension: offroad.strata },
];
export const getOffroader = (id: unknown) => OFFROAD_VEHICLES.find(v => v.id === id) ?? OFFROAD_VEHICLES.find(v => v.id === 'ibex')!;

export const LONGBOARD_SPEED_SCALE = 1.1;
const LONGBOARD_TOP_SPEED = 270 * LONGBOARD_SPEED_SCALE;

export const LONGBOARD: VehicleDefinition = {
  id: 'longboard', mode: 'longboard', name: 'RIDGELINE DH', type: '速降长板', drive: 'GRAVITY', body: 'longboard',
  description: '低重心落差板，软质大轮。蹬地起步，压低身体减少风阻，入弯前脚刹或横板减速。',
  power: 0, weight: 4.8, topSpeed: LONGBOARD_TOP_SPEED, acceleration: 3.2, braking: 5.2, steering: 1.35,
  grip: 1.3, drift: 1.1, durability: 0.8, offroadDrag: 2.2, scale: [1, 1, 1],
  board: { shape: 'drop-through', length: 1.3, width: 0.4, wheelbase: 0.92, wheelRadius: 0.055, deckColor: '#c08c52', wheelColor: '#e4b565' },
};
export const LONGBOARDS: readonly VehicleDefinition[] = [
  LONGBOARD,
  { id: 'breeze', mode: 'longboard', name: 'BREEZE CR42', type: '巡航尖尾板', drive: 'GRAVITY', body: 'longboard',
    description: '修长尖尾板面，转向温和、抓地充足。蹬地轻快，适合宽路缓坡和初次速降。',
    power: 0, weight: 4.1, topSpeed: LONGBOARD_TOP_SPEED, acceleration: 3.8, braking: 5.8, steering: 1.22,
    grip: 1.48, drift: 0.86, durability: 0.9, offroadDrag: 2.1, scale: [0.96, 1, 1.06],
    board: { shape: 'pintail', length: 1.38, width: 0.38, wheelbase: 0.96, wheelRadius: 0.058, deckColor: '#569b88', wheelColor: '#edc98b' } },
  { id: 'needle', mode: 'longboard', name: 'NEEDLE DH36', type: '短轴竞速板', drive: 'GRAVITY', body: 'longboard',
    description: '紧凑切角板面与短轴距，转向反应最快。连续 S 弯更灵活，高速时需要细调方向。',
    power: 0, weight: 3.9, topSpeed: LONGBOARD_TOP_SPEED, acceleration: 4, braking: 5.4, steering: 1.62,
    grip: 1.24, drift: 1.18, durability: 0.72, offroadDrag: 2.35, scale: [0.9, 1, 0.91],
    board: { shape: 'cutaway', length: 1.18, width: 0.36, wheelbase: 0.8, wheelRadius: 0.052, deckColor: '#649bc6', wheelColor: '#9fdccc' } },
  { id: 'switchblade', mode: 'longboard', name: 'SWITCHBLADE FR', type: '双向自由滑板', drive: 'GRAVITY', body: 'longboard',
    description: '对称双向板面，滑动减速更强、转向灵活。适合低位刹滑、站滑与 Switch 技巧衔接。',
    power: 0, weight: 4.4, topSpeed: LONGBOARD_TOP_SPEED, acceleration: 3.5, braking: 5.5, steering: 1.48,
    grip: 1.14, drift: 1.42, durability: 0.84, offroadDrag: 2.2, scale: [1.05, 1, 0.97],
    board: { shape: 'drop-through', length: 1.26, width: 0.42, wheelbase: 0.86, wheelRadius: 0.053, deckColor: '#a178b2', wheelColor: '#dc9bab' } },
  { id: 'carbon', mode: 'longboard', name: 'CARBON AERO', type: '碳纤维竞速板', drive: 'GRAVITY', body: 'longboard',
    description: '硬朗竞速板面，长轴距让转向更沉稳。适合长直道冲刺，急弯前需要提早制动。',
    power: 0, weight: 4.2, topSpeed: LONGBOARD_TOP_SPEED, acceleration: 3.1, braking: 4.9, steering: 1.16,
    grip: 1.38, drift: 0.98, durability: 0.76, offroadDrag: 2.3, scale: [1, 1, 1.03],
    board: { shape: 'race', length: 1.34, width: 0.4, wheelbase: 1, wheelRadius: 0.061, deckColor: '#34434f', wheelColor: '#de744f' } },
  { id: 'endurance', mode: 'longboard', name: 'ATLAS ENDURANCE', type: '长途稳定板', drive: 'GRAVITY', body: 'longboard',
    description: '加宽落差板面、强抓地大轮与更高耐损。制动扎实，转向较慢，适合长距离山路。',
    power: 0, weight: 5.2, topSpeed: LONGBOARD_TOP_SPEED, acceleration: 2.9, braking: 6.2, steering: 1.12,
    grip: 1.52, drift: 0.94, durability: 1.15, offroadDrag: 1.9, scale: [1.15, 1, 1.08],
    board: { shape: 'cutaway', length: 1.4, width: 0.46, wheelbase: 1.02, wheelRadius: 0.06, deckColor: '#c49458', wheelColor: '#729c83' } },
];
export const MTB: VehicleDefinition = {
  id: 'mtb', mode: 'bicycle', body: 'bicycle', name: 'RIDGE DH 29', type: '全避震山地车', drive: 'GRAVITY',
  description: '29 英寸越野轮胎、双肩前叉与弹簧后胆。低速踩踏出弯，高速收身滑行，入弯前用双轮制动。',
  weight: 16.8, power: 0, topSpeed: 200, acceleration: 3.5, braking: 8.6, steering: 1.32,
  grip: 1.35, drift: .52, durability: 1, offroadDrag: .85, scale: [1,1,1],
  bike: { category: 'DH', hardtail: false, rollingResistance: .19 },
};
const classicWheels = { wheelLabel: '26 英寸', geometry: { halfBase: .54, wheelRadius: .33 } };
export const MOUNTAIN_BIKES: readonly VehicleDefinition[] = [
  MTB,
  { ...MTB, id: 'mtb-xc', name: 'SWIFT XC 29', type: '硬尾越野车',
    description: '轻量车架配窄胎，起步和连续转弯最灵活。刹车偏软，进急弯要早些减速。',
    weight: 11.2, acceleration: 4.5, braking: 7.4, steering: 1.54,
    grip: 1.22, drift: .62, durability: .82, offroadDrag: 1.05,
    bike: { category: 'XC', hardtail: true, rollingResistance: .15 } },
  { ...MTB, id: 'mtb-enduro', name: 'BLAZE EN 29', type: '耐力林道车',
    description: '低上管搭配气压后胆，双轮制动最强。适合在陡坡末端减速，贴着弯心出弯。',
    weight: 14.9, acceleration: 3.9, braking: 9.8, steering: 1.4,
    grip: 1.46, drift: .47, durability: 1.08, offroadDrag: .79,
    bike: { category: 'EN', hardtail: false, rollingResistance: .21 } },
  { ...MTB, id: 'mtb-fat', name: 'TUNDRA FAT', type: '宽胎山地车',
    description: '加宽轮胎和后叉，抓地强，压到路肩也不易掉速。滚阻较大，转向要留足空间。',
    weight: 18.6, acceleration: 3.2, braking: 9, steering: 1.19,
    grip: 1.62, drift: .36, durability: 1.28, offroadDrag: .48,
    bike: { category: 'FAT', hardtail: true, rollingResistance: .32 } },
  { ...MTB, id: 'mtb-truss', name: 'FORGE TRUSS', type: '桁架速降车',
    description: '外露三角桁架、倒置双肩前叉和横置弹簧。车架耐冲击，适合高速过坡，压弯需要提早转向。',
    weight: 17.7, acceleration: 3.4, braking: 9.4, steering: 1.23,
    grip: 1.5, drift: .42, durability: 1.46, offroadDrag: .71,
    bike: { category: 'TRUSS', hardtail: false, rollingResistance: .23 } },
  { ...MTB, id: 'mtb-beam', name: 'MANTA Y', type: 'Y 形悬臂车',
    description: '悬空座梁、单边前叉和三叶轮。滚阻低，连续弯道变向快，进弯前要留出制动距离。',
    weight: 12.6, acceleration: 4.15, braking: 7.8, steering: 1.49,
    grip: 1.26, drift: .59, durability: .89, offroadDrag: 1.12,
    bike: { category: 'BEAM', hardtail: false, rollingResistance: .13 } },
  { ...MTB, id: 'mtb-arc', name: 'CEDAR ARC', type: '弧梁硬尾车',
    description: '荧光黄绿上管顺着后叉延伸到后轴，搭配金色前叉和黑色宽轮圈。起步轻快，转向平稳，适合走林间小弯。',
    weight: 15.2, acceleration: 4.05, braking: 8.3, steering: 1.34,
    grip: 1.44, drift: .5, durability: 1.16, offroadDrag: .67,
    bike: { category: 'ARC', hardtail: true, rollingResistance: .25 } },
  { ...MTB, id: 'mtb-reign', name: 'GIANT REIGN ADVANCED', type: '捷安特全避震林道车',
    description: '湖蓝车架搭配双连杆、竖置气压后胆和长行程前叉。高速下坡抓地稳，适合连续起伏和急弯。',
    weight: 15.6, acceleration: 3.8, braking: 9.3, steering: 1.36,
    grip: 1.51, drift: .45, durability: 1.18, offroadDrag: .73,
    bike: { category: 'EN', hardtail: false, rollingResistance: .2 } },
  { ...MTB, id: 'mtb-big-nine', name: 'MERIDA BIG.NINE 10K', type: '美利达越野竞赛硬尾车',
    description: '铜金渐变车架，斜上管直连纤细后上叉。轻快的硬尾适合连续踩踏和快速换线，过碎石弯前要提早减速。',
    weight: 9.2, acceleration: 4.4, braking: 7.9, steering: 1.5,
    grip: 1.29, drift: .56, durability: .86, offroadDrag: .98,
    bike: { category: 'XC', hardtail: true, rollingResistance: .14 } },
  { ...MTB, id: 'mtb-p8', name: 'DAHON SPEED P8', type: '大行折叠自行车',
    description: '20 英寸小轮、低跨折叠梁和八速飞轮。短轴距让换线更灵活，硬叉在碎石路上颠簸明显，过弯前记得减速。',
    weight: 12.1, acceleration: 4.32, braking: 7.6, steering: 1.53,
    grip: 1.18, drift: .64, durability: .83, offroadDrag: 1.16,
    bike: { category: 'P8', hardtail: true, rigidFork: true, rollingResistance: .17,
      wheelLabel: '20 英寸', geometry: { halfBase: .52, wheelRadius: .254 } } },
  { ...MTB, id: 'mtb-k3', name: 'DAHON K3', type: '大行迷你折叠车',
    description: '亮黄短梁、14 英寸小轮和三速飞轮。起步快，小弯变向灵敏，遇到连续碎石要提前收速。',
    weight: 8.2, acceleration: 4.45, braking: 7.2, steering: 1.58,
    grip: 1.1, drift: .68, durability: .79, offroadDrag: 1.25,
    bike: { category: 'K3', hardtail: true, rigidFork: true, rollingResistance: .21,
      wheelLabel: '14 英寸', geometry: { halfBase: .46, wheelRadius: .178 } } },
  { ...MTB, id: 'mtb-mu-p9', name: 'DAHON MU P9', type: '大行小海豚折叠车',
    description: '薄荷绿小海豚，低跨弧梁配 349 深框轮组和九速飞轮。轴距短，适合连续换线和急弯。',
    weight: 11, acceleration: 4.39, braking: 8.2, steering: 1.55,
    grip: 1.2, drift: .6, durability: .84, offroadDrag: 1.1,
    bike: { category: 'P9', hardtail: true, rigidFork: true, rollingResistance: .17,
      wheelLabel: '349 轮组', geometry: { halfBase: .495, wheelRadius: .21 } } },
  { ...MTB, id: 'mtb-mu-p10', name: 'DAHON MU P10', type: '大行海豚架折叠车',
    description: '紫色渐变 P 型海豚架，半弧后叉顺接主梁，下方用拉索加强。大行折叠车中轴距最长，高速入弯更稳。',
    weight: 11.35, acceleration: 4.22, braking: 8, steering: 1.48,
    grip: 1.25, drift: .56, durability: .91, offroadDrag: 1.02,
    bike: { category: 'P10', hardtail: true, rigidFork: true, rollingResistance: .15,
      wheelLabel: '20 英寸', geometry: { halfBase: .535, wheelRadius: .254 } } },
  { ...MTB, id: 'mtb-stumpjumper', name: 'SPECIALIZED STUMPJUMPER', type: '闪电经典钢架山地车',
    description: '参照 1982 年款，酒红水平上管、双桥硬叉和棕边齿胎。转向平稳，遇到大起伏要提前调整路线。',
    weight: 14.2, acceleration: 3.75, braking: 7.5, steering: 1.34,
    grip: 1.3, drift: .56, durability: 1.16, offroadDrag: .88,
    bike: { category: 'XC', hardtail: true, rigidFork: true, rollingResistance: .22,
      ...classicWheels } },
  { ...MTB, id: 'mtb-zaskar', name: 'GT ZASKAR', type: 'GT 三重三角硬尾车',
    description: '参照 1995 年款，银色后上叉从座管两侧延伸到上管，形成第三个三角。前叉吸收小颠簸，出弯加速快。',
    weight: 11.8, acceleration: 4.27, braking: 8.1, steering: 1.47,
    grip: 1.34, drift: .51, durability: 1.03, offroadDrag: .89,
    bike: { category: 'XC', hardtail: true, rollingResistance: .16,
      ...classicWheels } },
  { ...MTB, id: 'mtb-super-v', name: 'CANNONDALE SUPER V 1000', type: '佳能戴尔 V 形全避震车',
    description: '橙黄 V 形主梁取消了水平上管。黑色后摇臂和头管避震搭配，适合连续颠簸的下坡。',
    weight: 13.8, acceleration: 3.84, braking: 8.7, steering: 1.37,
    grip: 1.45, drift: .46, durability: 1.19, offroadDrag: .75,
    bike: { category: 'EN', hardtail: false, rollingResistance: .2,
      ...classicWheels } },
  { ...MTB, id: 'mtb-attitude', name: 'KLEIN ATTITUDE', type: '克莱因经典铝架山地车',
    description: '粉、白、绿渐变粗管车架配方肩硬叉。起步直接，连续碎石路上需要提早选线。',
    weight: 11.5, acceleration: 4.31, braking: 7.7, steering: 1.48,
    grip: 1.27, drift: .59, durability: .98, offroadDrag: .95,
    bike: { ...classicWheels, category: 'XC', hardtail: true, rigidFork: true, rollingResistance: .15 } },
  { ...MTB, id: 'mtb-y33', name: 'TREK Y33', type: '崔克 Y 形全避震车',
    description: '蓝色 Y 形碳纤维主梁悬在银色后三角上方，中间由气压后胆连接。适合起伏路面上的快速变向。',
    weight: 12.3, acceleration: 4.13, braking: 8.2, steering: 1.44,
    grip: 1.36, drift: .52, durability: .97, offroadDrag: .85,
    bike: { ...classicWheels, category: 'XC', hardtail: false, rollingResistance: .16 } },
  { ...MTB, id: 'mtb-857', name: 'PROFLEX 857', type: '连杆前叉全避震车',
    description: '车头的 Girvin 连杆和座管后方各有一支外露弹簧。抓地稳，适合接连不断的小土坡。',
    weight: 12.9, acceleration: 3.99, braking: 8.5, steering: 1.39,
    grip: 1.43, drift: .48, durability: 1.08, offroadDrag: .78,
    bike: { ...classicWheels, category: 'XC', hardtail: false, rollingResistance: .19 } },
  { ...MTB, id: 'mtb-san-andreas', name: 'MOUNTAIN CYCLE SAN ANDREAS', type: '单壳车架全避震车',
    description: '宽大的银色铝制单壳主梁，配红色后弹簧和双肩前叉。落地稳，急弯要比轻量车更早转向。',
    weight: 16.2, acceleration: 3.62, braking: 9.3, steering: 1.27,
    grip: 1.48, drift: .42, durability: 1.34, offroadDrag: .69,
    bike: { ...classicWheels, category: 'DH', hardtail: false, rollingResistance: .22 } },
  { ...MTB, id: 'mtb-atx770', name: 'GIANT ATX 770', type: '捷安特经典硬尾车',
    description: '黑红涂装、低斜上管和加宽头管。起步轻快，连续弯道中容易调整路线。',
    weight: 13.5, acceleration: 4.15, braking: 8.3, steering: 1.45,
    grip: 1.35, drift: .51, durability: 1.06, offroadDrag: .87,
    bike: { ...classicWheels, category: 'XC', hardtail: true, rollingResistance: .17 } },
  { ...MTB, id: 'mtb-duke600', name: 'MERIDA DUKE 600', type: '美利达公爵 600',
    description: '白绿铝合金车架、平直上管和短副把。制动扎实，适合长下坡接发夹弯。',
    weight: 13.9, acceleration: 4.01, braking: 8.8, steering: 1.4,
    grip: 1.39, drift: .49, durability: 1.1, offroadDrag: .84,
    bike: { ...classicWheels, category: 'XC', hardtail: true, rollingResistance: .18 } },
];
const trailGeometry = { halfBase: .62, wheelRadius: .37 };
export const bikeGeometry = (vehicle: VehicleDefinition) => vehicle.bike?.geometry ?? trailGeometry;
export function bikeHalfLength(vehicle: VehicleDefinition) {
  const { halfBase, wheelRadius } = bikeGeometry(vehicle);
  return halfBase + wheelRadius + .01;
}
export const getMountainBike = (id: unknown) => MOUNTAIN_BIKES.find(v => v.id === id) ?? MTB;
// A retired ground selection must still resolve to a playable car.
export const DEFAULT_CAR = 'm4' as const;
export const getVehicle = (id: unknown): VehicleDefinition => MOUNTAIN_BIKES.find(v => v.id === id) ?? OFFROAD_VEHICLES.find(v => v.id === id) ?? LONGBOARDS.find(vehicle => vehicle.id === id) ?? VEHICLES.find(vehicle => vehicle.id === id) ?? SPORTS_VEHICLES.find(v => v.id === DEFAULT_CAR)!;

/** Conservative footprint for course barriers and venue walls at any heading. */
export function vehicleClearance(vehicle: VehicleDefinition) {
  if (vehicle.mode === 'bicycle') return Math.hypot(.4, bikeHalfLength(vehicle));
  const spec = roadSpec(vehicle);
  if (spec) return Math.hypot(spec.bodyWidth / 2 + .18, Math.max(spec.nose, spec.tail));
  return Math.hypot(
    (vehicle.mode === 'longboard' ? 0.32 : vehicle.mode === 'motorcycle' ? 0.58 : 1.25) * vehicle.scale[0],
    (vehicle.mode === 'longboard' ? 0.7 : vehicle.mode === 'motorcycle' ? 1.55 : 2.35) * vehicle.scale[2],
  );
}
export const roadMargin = (vehicle: VehicleDefinition) => vehicle.mode !== 'car' ? 0.3 : 0.95;
