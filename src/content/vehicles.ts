import legends from './legends.json';
import racers from './racers.json';
import audi from './audi.json';
import sports from './sports.json';
import electric from './electric.json';
import offroad from './offroad.json';

export type OffroadSpec = typeof offroad.ibex & { crawler?: boolean; axles?: number; sideExhaust?: typeof offroad.g63.sideExhaust };
export type VehicleMode = 'bicycle' | 'car' | 'motorcycle' | 'longboard';
export type VehicleId = 'mtb' | keyof typeof legends | keyof typeof racers | keyof typeof audi | keyof typeof sports | keyof typeof electric | keyof typeof offroad | 'falcon' | 'swift' | 'comet' | 'nomad' | 'thunder' | 'vortex' | 'summit'
  | 'neon' | 'coast' | 'dune' | 'solar' | 'relay' | 'pulse'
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
  acceleration: number; braking: number; steering: number; grip: number; drift: number; durability: number; offroadDrag: number;
  scale: readonly [number, number, number];
  board?: BoardDefinition;
  suspension?: OffroadSpec;
  electric?: typeof electric.model3;
  racer?: typeof racers.kite & {
    roofHeight?: number;
    driver?: { x: number; y: number; z: number; scale?: number };
  };
  audi?: typeof audi.a6l;
  sports?: typeof sports.m4 & { driver?: typeof sports.amggt.driver };
}
export const fuelRoadSpec = (vehicle: VehicleDefinition) => vehicle.racer ?? vehicle.audi ?? vehicle.sports;
export const roadSpec = (vehicle: VehicleDefinition) => fuelRoadSpec(vehicle) ?? vehicle.electric;
export const roadAssetPath = (vehicle: VehicleDefinition) => `/${vehicle.racer ? 'racers' : vehicle.audi ? 'audi' : vehicle.sports ? 'sports' : 'electric'}/${vehicle.id}`;

export const PROCEDURAL_VEHICLES: readonly VehicleDefinition[] = [
  { id: 'swift', mode: 'car', name: 'SWIFT F2', type: '前驱小钢炮', drive: 'FWD', body: 'hatch',
    description: '轻巧、抓地力强、甩尾温和。适合入门与狭窄弯道。', power: 210, weight: 1050, topSpeed: 220,
    acceleration: 13, braking: 36, steering: 1.1, grip: 1.22, drift: 0.64, durability: 0.9, offroadDrag: 1.12, scale: [0.8,0.816,0.9] },
  { id: 'falcon', mode: 'car', name: 'FALCON R4', type: '四驱拉力车', drive: 'AWD', body: 'hatch',
    description: '加速、转向与漂移均衡。能适应所有赛段的全能赛车。', power: 300, weight: 1230, topSpeed: 250,
    acceleration: 14, braking: 34, steering: 1, grip: 1, drift: 1, durability: 1, offroadDrag: 1, scale: [0.858,0.851,1] },
  { id: 'comet', mode: 'car', name: 'COMET RS', type: '后驱拉力跑车', drive: 'RWD', body: 'coupe',
    description: '加速迅猛、车尾活跃、反应敏捷。大角度漂移需要及时反打。', power: 380, weight: 1180, topSpeed: 250,
    acceleration: 17, braking: 35, steering: 1.08, grip: 0.8, drift: 1.25, durability: 0.82, offroadDrag: 1.18, scale: [0.906,0.799,1.13] },
  { id: 'nomad', mode: 'car', name: 'NOMAD T4', type: '四驱越野皮卡', drive: 'AWD', body: 'truck',
    description: '耐损、擅长路肩行驶。车身较重，转向较慢，需要提前减速。', power: 340, weight: 1780, topSpeed: 210,
    acceleration: 11.5, braking: 29, steering: 0.78, grip: 1.1, drift: 0.8, durability: 1.8, offroadDrag: 0.65, scale: [0.925,0.98,1.17] },
  { id: 'thunder', mode: 'car', name: 'THUNDER V8', type: '复古后驱肌肉车', drive: 'RWD', body: 'muscle',
    description: '长车头、四圆灯与双赛车条纹。直线加速强劲，甩尾幅度大，重车身需要提前制动与反打。', power: 460, weight: 1560, topSpeed: 245,
    acceleration: 16, braking: 30, steering: 0.88, grip: 0.76, drift: 1.48, durability: 1.18, offroadDrag: 1.28, scale: [0.916,0.854,1.16] },
  { id: 'vortex', mode: 'car', name: 'VORTEX GT', type: '中置后驱赛道超跑', drive: 'RWD', body: 'supercar',
    description: '低伏座舱、侧进气与高尾翼。加速和制动出色，铺装路面抓地强；驶入路肩会明显减速。', power: 540, weight: 1120, topSpeed: 250,
    acceleration: 19.2, braking: 41, steering: 1.16, grip: 1.28, drift: 0.82, durability: 0.68, offroadDrag: 1.55, scale: [0.926,0.722,1.14] },
  { id: 'summit', mode: 'car', name: 'SUMMIT X4', type: '四驱远征 SUV', drive: 'AWD', body: 'suv',
    description: '方正高顶、车顶行李架与越野护板。耐损、抓地稳定，路肩速度损失小，急弯需要更早收油。', power: 320, weight: 1960, topSpeed: 200,
    acceleration: 10.8, braking: 28, steering: 0.74, grip: 1.18, drift: 0.68, durability: 2.05, offroadDrag: 0.46, scale: [0.91,0.969,1.09] },
  { id: 'neon', mode: 'car', name: 'NEON RX', type: '后驱翻灯跑车', drive: 'RWD', body: 'retro',
    description: '翻起式方灯、低矮车顶和后窗百叶。车身轻，收油入弯时车尾灵活，适合连续漂移。', power: 275, weight: 1080, topSpeed: 235,
    acceleration: 15.6, braking: 35, steering: 1.19, grip: 0.86, drift: 1.37, durability: 0.84, offroadDrag: 1.23, scale: [0.849,0.788,1.04] },
  { id: 'coast', mode: 'car', name: 'COAST W6', type: '四驱性能旅行车', drive: 'AWD', body: 'wagon',
    description: '长车顶、独立后侧窗和车顶冲浪板。高速弯抓地稳定，出弯加速有力，发卡弯需提前减速。', power: 395, weight: 1650, topSpeed: 240,
    acceleration: 15.2, braking: 37, steering: 0.94, grip: 1.24, drift: 0.75, durability: 1.28, offroadDrag: 0.93, scale: [0.884,0.86,1.15] },
  { id: 'dune', mode: 'car', name: 'DUNE XR', type: '四驱沙漠赛车', drive: 'AWD', body: 'raid',
    description: '短座舱、外露防滚架和车顶辅助灯。粗胎能应付松软路肩，低速转向比重型越野车灵活。', power: 430, weight: 1470, topSpeed: 215,
    acceleration: 16.2, braking: 32, steering: 0.99, grip: 1.03, drift: 1.12, durability: 1.66, offroadDrag: 0.38, scale: [0.977,1.015,1.11] },
  { id: 'solar', mode: 'car', name: 'SOLAR S2', type: '后驱双座敞篷车', drive: 'RWD', body: 'roadster',
    description: '开放式座舱、双防滚环与短车尾。车身轻巧，连续变向快，弯中大油门容易甩尾。', power: 235, weight: 985, topSpeed: 225,
    acceleration: 14.8, braking: 38, steering: 1.24, grip: 0.98, drift: 1.18, durability: 0.79, offroadDrag: 1.17, scale: [0.807,0.756,0.96] },
  { id: 'relay', mode: 'car', name: 'RELAY V5', type: '前驱高顶厢式赛车', drive: 'FWD', body: 'van',
    description: '前移驾驶舱、高顶货厢与对开尾门。直线稳定、车身耐撞，急弯前要留足制动距离。', power: 310, weight: 1890, topSpeed: 195,
    acceleration: 11.9, braking: 29, steering: 0.81, grip: 1.09, drift: 0.62, durability: 1.74, offroadDrag: 0.87, scale: [0.908,0.921,1.19] },
  { id: 'pulse', mode: 'car', name: 'PULSE P1', type: '后驱耐力赛原型车', drive: 'RWD', body: 'prototype',
    description: '窄座舱、中央背鳍与宽幅尾翼。铺装高速弯抓地力强，制动灵敏，压上路肩时容易失速。', power: 620, weight: 960, topSpeed: 250,
    acceleration: 20.2, braking: 43, steering: 1.11, grip: 1.38, drift: 0.71, durability: 0.57, offroadDrag: 1.82, scale: [0.952,0.735,1.18] },
  { id: 'apex', mode: 'motorcycle', name: 'APEX R600', type: '赛道运动摩托', drive: 'RWD', body: 'motorcycle',
    description: '低伏骑姿、迅猛加速、灵敏压弯。适合场馆与快弯，注意提前制动。', power: 128, weight: 190, topSpeed: 250,
    acceleration: 21.5, braking: 39, steering: 1.25, grip: 1.12, drift: 0.5, durability: 0.62, offroadDrag: 1.05, scale: [1,1,1] },
  { id: 'trail', mode: 'motorcycle', name: 'TRAIL X450', type: '越野拉力摩托', drive: 'RWD', body: 'motorcycle',
    description: '高车把、越野轮胎、轻盈车身。路肩损耗更低，擅长山野与连续弯道。', power: 62, weight: 155, topSpeed: 215,
    acceleration: 18.8, braking: 36, steering: 1.38, grip: 1.2, drift: 0.64, durability: 0.95, offroadDrag: 0.5, scale: [1,1.06,1.02] },
  { id: 'ember', mode: 'motorcycle', name: 'EMBER 750', type: '复古咖啡赛车', drive: 'RWD', body: 'motorcycle',
    description: '单圆灯、低把和驼峰短尾。车身轻巧，连续换向快，适合多弯铺装路。', power: 94, weight: 177, topSpeed: 232,
    acceleration: 20.4, braking: 40, steering: 1.43, grip: 1.16, drift: 0.58, durability: 0.71, offroadDrag: 1.18, scale: [0.98,0.98,0.98] },
  { id: 'iron', mode: 'motorcycle', name: 'IRON V1200', type: '低座巡航摩托', drive: 'RWD', body: 'motorcycle',
    description: '低座高把、宽后胎与外露双缸。起步有力，长轴距让转向更舒缓，入弯要早刹。', power: 108, weight: 282, topSpeed: 220,
    acceleration: 21, braking: 33, steering: 1.01, grip: 1.04, drift: 0.74, durability: 1.22, offroadDrag: 1.22, scale: [1.04,0.96,1.08] },
  { id: 'north', mode: 'motorcycle', name: 'NORTH GT', type: '公路旅行摩托', drive: 'RWD', body: 'motorcycle',
    description: '高风挡、双边箱和直立骑姿。高速抓地稳，车身耐损，适合长距离山路。', power: 141, weight: 258, topSpeed: 242,
    acceleration: 18.9, braking: 38, steering: 1.13, grip: 1.28, drift: 0.43, durability: 1.1, offroadDrag: 0.89, scale: [1.02,1.02,1.05] },
];
// Physics and garage ratings are balanced for the game. Keep the exported
// meshes in metres and derive collision bounds from their actual overhangs.
export const ELECTRIC_VEHICLES: readonly VehicleDefinition[] = [
  { id: 'model3', mode: 'car', name: '特斯拉 Model 3', type: '纯电运动轿车', drive: 'RWD', body: 'hatch',
    description: '后驱轻快，出弯给电时容易带出车尾。适合短直道和连续弯。', power: 283, weight: 1765, topSpeed: 200,
    acceleration: 15.6, braking: 36, steering: 1.16, grip: 1.12, drift: 1.12, durability: 1, offroadDrag: 1.17,
    scale: [1,1,1], electric: electric.model3 },
  { id: 'su7', mode: 'car', name: '小米 SU7', type: '纯电性能轿跑', drive: 'AWD', body: 'coupe',
    description: '宽轮距、低重心和双电机四驱。起步迅速，高速弯前留足刹车距离。', power: 673, weight: 2205, topSpeed: 250,
    acceleration: 20.5, braking: 40, steering: 1.04, grip: 1.22, drift: .89, durability: 1.11, offroadDrag: 1.36,
    scale: [1,1,1], electric: electric.su7 },
  { id: 'g6', mode: 'car', name: '小鹏 G6', type: '纯电轿跑 SUV', drive: 'AWD', body: 'suv',
    description: '四驱抓地稳定，较高的离地间隙适合铺装路与碎石混合赛段。', power: 487, weight: 2120, topSpeed: 202,
    acceleration: 17.1, braking: 34, steering: 1.01, grip: 1.24, drift: .72, durability: 1.41, offroadDrag: .74,
    scale: [1,1,1], electric: electric.g6 },
  { id: 'mega', mode: 'car', name: '理想 MEGA', type: '纯电旗舰 MPV', drive: 'AWD', body: 'van',
    description: '长轴距、三排大座舱。直线稳健，发夹弯前要提早减速并放宽入弯路线。', power: 544, weight: 2785, topSpeed: 180,
    acceleration: 13.6, braking: 29, steering: .79, grip: 1.09, drift: .59, durability: 1.85, offroadDrag: .99,
    scale: [1,1,1], electric: electric.mega },
];
export const AUDI_VEHICLES: readonly VehicleDefinition[] = [
  { id: 'a6l', mode: 'car', name: '奥迪 A6L', type: '55 TFSI quattro · 长轴轿车', drive: 'AWD', body: 'sedan',
    description: '长轴距让高速弯更稳，车尾不易滑出。入弯前提早减速，适合高速巡航。', power: 340, weight: 1980, topSpeed: 250,
    acceleration: 16.1, braking: 36, steering: .98, grip: 1.2, drift: .79, durability: 1.35, offroadDrag: 1.04,
    scale: [1,1,1], audi: audi.a6l },
  { id: 'a7', mode: 'car', name: '奥迪 A7 Sportback', type: '55 TFSI quattro · 溜背轿跑', drive: 'AWD', body: 'coupe',
    description: '低矮溜背，转向灵敏，制动有力。适合连续变向，急弯可以轻拉手刹带动车尾。', power: 340, weight: 1890, topSpeed: 250,
    acceleration: 17.6, braking: 39, steering: 1.1, grip: 1.25, drift: .92, durability: 1.13, offroadDrag: 1.22,
    scale: [1,1,1], audi: audi.a7 },
];
export const SPORTS_VEHICLES: readonly VehicleDefinition[] = [
  { id: 'm4', mode: 'car', name: '宝马 M4', type: '直六后驱轿跑', drive: 'RWD', body: 'coupe',
    description: '双肾格栅和四出排气。轻点手刹就能带出车尾，适合用油门控制长弯漂移。', power: 510, weight: 1725, topSpeed: 250,
    acceleration: 18.1, braking: 37, steering: 1.12, grip: .96, drift: 1.34, durability: 1.07, offroadDrag: 1.21,
    scale: [1,1,1], sports: sports.m4 },
  { id: 'amggt', mode: 'car', name: '奔驰 AMG GT', type: '前中置 V8 跑车', drive: 'RWD', body: 'coupe',
    description: '长车头、后移座舱和竖条格栅。直道提速快，高速弯沉稳，出弯时逐渐加大油门。', power: 557, weight: 1640, topSpeed: 250,
    acceleration: 19.6, braking: 39, steering: 1.01, grip: 1.12, drift: 1.13, durability: 1.04, offroadDrag: 1.39,
    scale: [1,1,1], sports: sports.amggt },
  { id: 'p911', mode: 'car', name: '保时捷 911 Carrera S', type: '后置后驱跑车', drive: 'RWD', body: 'coupe',
    description: '圆形头灯和贯穿尾灯。短轴距让车头响应更快，制动有力，适合多弯山路。', power: 450, weight: 1515, topSpeed: 250,
    acceleration: 18.8, braking: 42, steering: 1.23, grip: 1.29, drift: .97, durability: .91, offroadDrag: 1.41,
    scale: [1,1,1], sports: sports.p911 },
  { id: 'gtr', mode: 'car', name: '日产 GT-R R35', type: '双涡轮四驱跑车', drive: 'AWD', body: 'coupe',
    description: '四圆尾灯和固定尾翼。四驱起步抓地强，出弯可以较早加速，入弯前记得给重车身留足刹车距离。', power: 570, weight: 1765, topSpeed: 250,
    acceleration: 20.1, braking: 36, steering: 1.03, grip: 1.33, drift: .78, durability: 1.19, offroadDrag: 1.14,
    scale: [1,1,1], sports: sports.gtr },
  { id: 'f458', mode: 'car', name: '法拉利 458 Italia', type: '中置 V8 后驱超跑', drive: 'RWD', body: 'supercar',
    description: '纵向头灯和中置三出排气。转向轻快，收油入弯后轻踩油门，容易带动车尾滑出。', power: 570, weight: 1485, topSpeed: 250,
    acceleration: 19.9, braking: 41, steering: 1.25, grip: 1.14, drift: 1.21, durability: .82, offroadDrag: 1.54,
    scale: [1,1,1], sports: sports.f458 },
  { id: 'aventador', mode: 'car', name: '兰博基尼 Aventador', type: '中置 V12 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '楔形车鼻、折线风道和 Y 形灯组。四驱出弯抓地稳，车身宽，贴墙过弯要留出余量。', power: 700, weight: 1690, topSpeed: 250,
    acceleration: 21, braking: 39, steering: 1.07, grip: 1.36, drift: .75, durability: .97, offroadDrag: 1.61,
    scale: [1,1,1], sports: sports.aventador },
  { id: 'p1', mode: 'car', name: '迈凯伦 P1', type: '混动后驱超跑', drive: 'RWD', body: 'supercar',
    description: '弧形侧风道和高位尾翼。制动有力，连续变向灵敏，尽量让四轮都留在铺装路面。', power: 916, weight: 1490, topSpeed: 250,
    acceleration: 21.4, braking: 44, steering: 1.19, grip: 1.32, drift: .93, durability: .69, offroadDrag: 1.82,
    scale: [1,1,1], sports: sports.p1 },
  { id: 'veyron', mode: 'car', name: '布加迪 威龙', type: 'W16 四驱超跑', drive: 'AWD', body: 'supercar',
    description: '马蹄形格栅和双色车身。直线加速最强，车重让变向偏慢，发夹弯前要提早刹车。', power: 1001, weight: 1888, topSpeed: 250,
    acceleration: 22.1, braking: 36, steering: .94, grip: 1.24, drift: .7, durability: 1.23, offroadDrag: 1.49,
    scale: [1,1,1], sports: sports.veyron },
];
export const RACING_VEHICLES: readonly VehicleDefinition[] = [
  { id: 'kite', mode: 'car', name: 'KITE F9', type: '单座方程式赛车', drive: 'RWD', body: 'prototype',
    description: '开放式车轮、多层前翼与座舱保护环。制动和变向很快，压上路肩容易失速，尽量避免碰撞。', power: 718, weight: 805, topSpeed: 250,
    acceleration: 21.2, braking: 45, steering: 1.28, grip: 1.42, drift: .63, durability: .48, offroadDrag: 1.96,
    scale: [1,1,1], racer: racers.kite },
  { id: 'chisel', mode: 'car', name: 'CHISEL GT3', type: '中置宽体 GT 赛车', drive: 'RWD', body: 'supercar',
    description: '低车头、宽轮拱与高位尾翼。高速弯抓地稳定，直道末端可以晚刹，出弯时逐步给油。', power: 585, weight: 1270, topSpeed: 250,
    acceleration: 18.7, braking: 42, steering: 1.05, grip: 1.34, drift: .88, durability: .91, offroadDrag: 1.52,
    scale: [1,1,1], racer: racers.chisel },
  { id: 'quartz', mode: 'car', name: 'QUARTZ 4R', type: '短轴四驱拉力车', drive: 'AWD', body: 'hatch',
    description: '四盏辅助灯、车顶进气口与短后悬。发夹弯转向轻快，驶过碎石路肩仍能有力加速。', power: 325, weight: 1165, topSpeed: 218,
    acceleration: 15.9, braking: 35, steering: 1.23, grip: 1.13, drift: .97, durability: 1.22, offroadDrag: .59,
    scale: [1,1,1], racer: racers.quartz },
  { id: 'anvil', mode: 'car', name: 'ANVIL 88', type: '后驱漂移皮卡', drive: 'RWD', body: 'truck',
    description: '低趴车身和货斗斜撑，后桥负载轻。大油门容易甩尾，适合用反打维持长弯漂移。', power: 528, weight: 1430, topSpeed: 238,
    acceleration: 17.4, braking: 32, steering: 1.02, grip: .72, drift: 1.55, durability: 1.19, offroadDrag: 1.31,
    scale: [1,1,1], racer: racers.anvil },
  { id: 'laurel', mode: 'car', name: 'LAUREL 62', type: '复古双座敞篷赛车', drive: 'RWD', body: 'roadster',
    description: '圆灯、低风挡和双防滚环。车身轻，转向灵活，适合收油入弯、轻点油门带出车尾。', power: 254, weight: 914, topSpeed: 222,
    acceleration: 15.3, braking: 34, steering: 1.26, grip: .91, drift: 1.29, durability: .76, offroadDrag: 1.12,
    scale: [1,1,1], racer: legends.laurel },
  { id: 'clipper', mode: 'car', name: 'CLIPPER LM', type: '长尾耐力赛车', drive: 'RWD', body: 'prototype',
    description: '水滴形座舱和长尾车身。加速强劲，高速弯转向平稳，窄弯要给车尾多留空间。', power: 598, weight: 1038, topSpeed: 250,
    acceleration: 19.7, braking: 39, steering: .96, grip: 1.29, drift: .86, durability: .81, offroadDrag: 1.62,
    scale: [1,1,1], racer: legends.clipper },
  { id: 'spire', mode: 'car', name: 'SPIRE HX', type: '四驱爬山赛特改车', drive: 'AWD', body: 'hatch',
    description: '宽体短轴、前分流板和双层尾翼。发夹弯出弯加速快，适合铺装山路，压上路肩容易损速。', power: 661, weight: 1095, topSpeed: 232,
    acceleration: 21.8, braking: 43, steering: 1.31, grip: 1.32, drift: .81, durability: .73, offroadDrag: 1.46,
    scale: [1,1,1], racer: legends.spire },
  { id: 'mammoth', mode: 'car', name: 'MAMMOTH T16', type: '平头赛道卡车', drive: 'RWD', body: 'truck',
    description: '高位驾驶室、外露车架和大直径轮胎。车重耐撞，出弯提速有力，急弯前要提前制动。', power: 1120, weight: 5160, topSpeed: 176,
    acceleration: 12.9, braking: 26, steering: .69, grip: 1.08, drift: .73, durability: 2.38, offroadDrag: 1.03,
    scale: [1,1,1], racer: legends.mammoth },
];
export const VEHICLES: readonly VehicleDefinition[] = [...PROCEDURAL_VEHICLES, ...ELECTRIC_VEHICLES, ...AUDI_VEHICLES, ...SPORTS_VEHICLES, ...RACING_VEHICLES];
export const OFFROAD_VEHICLES: readonly VehicleDefinition[] = [
  { id: 'g63', mode: 'car', name: '奔驰大 G', type: 'AMG G 63 · 高性能越野车', drive: 'AWD', body: 'suv',
    description: '圆灯、直瀑格栅和硬壳备胎罩。加速快，悬挂偏硬，适合在碎石直道上冲坡。', power: 585, weight: 2560, topSpeed: 175,
    acceleration: 12.6, braking: 19.1, steering: 1.07, grip: 1.23, drift: .79, durability: 2.21, offroadDrag: .24,
    scale: [1,1,1], suspension: offroad.g63 },
  { id: 'defender', mode: 'car', name: '路虎卫士 110', type: '长轴探险越野车', drive: 'AWD', body: 'suv',
    description: '白色车顶、涉水喉和外挂装备箱。长轴距配合长行程悬挂，擅长跨沟和攀越倒木。', power: 400, weight: 2360, topSpeed: 148,
    acceleration: 9.7, braking: 16.9, steering: 1.01, grip: 1.35, drift: .51, durability: 2.44, offroadDrag: .135,
    scale: [1,1,1], suspension: offroad.defender },
  { id: 'landcruiser', mode: 'car', name: '丰田兰德酷路泽', type: 'LC 300 · 全地形越野车', drive: 'AWD', body: 'suv',
    description: '宽幅横条格栅、双层灯组和高位尾翼。悬挂回弹沉稳，适合长坡和连续起伏的山路。', power: 415, weight: 2510, topSpeed: 160,
    acceleration: 10.2, braking: 17.8, steering: .98, grip: 1.31, drift: .54, durability: 2.55, offroadDrag: .155,
    scale: [1,1,1], suspension: offroad.landcruiser },
  { id: 'wrangler', mode: 'car', name: 'Jeep 牧马人', type: '四门岩石越野车', drive: 'AWD', body: 'suv',
    description: 'Rubicon 风格机盖、七孔格栅和外扩前翼子板。长行程悬挂适合挂低速挡爬岩坡。', power: 285, weight: 2110, topSpeed: 134,
    acceleration: 8.9, braking: 16.2, steering: 1.09, grip: 1.37, drift: .48, durability: 2.38, offroadDrag: .13,
    scale: [1,1,1], suspension: offroad.wrangler },
  { id: 'bronco', mode: 'car', name: '福特烈马', type: '双门沙地越野车', drive: 'AWD', body: 'suv',
    description: 'Heritage 风格白顶、白色中网和红色 FORD 字标。加速有力，适合在起伏的碎石路上快速穿行。', power: 330, weight: 1990, topSpeed: 156,
    acceleration: 10.8, braking: 17.6, steering: 1.17, grip: 1.23, drift: .74, durability: 2.08, offroadDrag: .18,
    scale: [1,1,1], suspension: offroad.bronco },
  { id: 'jimny', mode: 'car', name: '铃木吉姆尼', type: '轻型短轴越野车', drive: 'AWD', body: 'suv',
    description: '车身窄、轴距短，方便绕开大石和连续掉头。轮胎较小，过深沟时要放慢车速。', power: 102, weight: 1135, topSpeed: 116,
    acceleration: 7.7, braking: 15.8, steering: 1.43, grip: 1.24, drift: .61, durability: 1.54, offroadDrag: .21,
    scale: [1,1,1], suspension: offroad.jimny },
  { id: 'oryx', mode: 'car', name: 'ORYX RS', type: '复古越野轿跑', drive: 'AWD', body: 'retro',
    description: '圆灯宽翼子板、短轴距和轻量车身。擅长碎石发夹弯，遇到深沟要减速。', power: 352, weight: 1320, topSpeed: 171,
    acceleration: 11.5, braking: 19, steering: 1.26, grip: 1.17, drift: .86, durability: 1.45, offroadDrag: .29,
    scale: [1,1,1], suspension: offroad.oryx },
  { id: 'aero', mode: 'car', name: 'AERO X', type: '溜背全地形 SUV', drive: 'AWD', body: 'suv',
    description: '弧形车顶和宽肩车身。回弹阻尼较强，适合连续起伏的快速山路。', power: 453, weight: 1980, topSpeed: 178,
    acceleration: 12.1, braking: 19.7, steering: 1.05, grip: 1.25, drift: .68, durability: 1.67, offroadDrag: .3,
    scale: [1,1,1], suspension: offroad.aero },
  { id: 'ridge', mode: 'car', name: 'RIDGE D4', type: '双排穿越皮卡', drive: 'AWD', body: 'truck',
    description: '双排座舱、货斗斜撑和加长轴距。悬挂行程充足，适合低速跨越沟坎。', power: 368, weight: 2290, topSpeed: 141,
    acceleration: 9.2, braking: 15.6, steering: .94, grip: 1.26, drift: .57, durability: 2.4, offroadDrag: .16,
    scale: [1,1,1], suspension: offroad.ridge },
  { id: 'titan', mode: 'car', name: 'TITAN MT', type: '四轮转向大脚车', drive: 'AWD', body: 'truck',
    description: '巨型人字胎、前后整体桥和高架管阵底盘。低速时后轮反打，坡顶要提前收油。', power: 1480, weight: 4750, topSpeed: 124,
    acceleration: 9.6, braking: 12.5, steering: .81, grip: 1.18, drift: .52, durability: 3, offroadDrag: .13,
    scale: [1,1,1], suspension: offroad.titan },
  { id: 'ibex', mode: 'car', name: 'IBEX 4X4', type: '短轴攀爬车', drive: 'AWD', body: 'suv',
    description: '短轴距、快速转向，适合低速攀爬和狭窄回头弯。', power: 265, weight: 1640, topSpeed: 112,
    acceleration: 8.8, braking: 15, steering: 1.34, grip: 1.32, drift: .55, durability: 2, offroadDrag: .18,
    scale: [1,1,1], suspension: offroad.ibex },
  { id: 'bison', mode: 'car', name: 'BISON TT', type: '长行程越野皮卡', drive: 'AWD', body: 'truck',
    description: '长轴距、柔软悬挂，擅长连续起伏和高速穿越。', power: 485, weight: 2140, topSpeed: 158,
    acceleration: 10.4, braking: 16, steering: .91, grip: 1.11, drift: .78, durability: 2, offroadDrag: .22,
    scale: [1,1,1], suspension: offroad.bison },
  { id: 'lynx', mode: 'car', name: 'LYNX XR', type: '轻型管架越野车', drive: 'AWD', body: 'raid',
    description: '低重心、宽轮距，侧倾小，适合快速变向和斜坡横切。', power: 286, weight: 865, topSpeed: 139,
    acceleration: 12.1, braking: 18, steering: 1.17, grip: 1.19, drift: .91, durability: 1.3, offroadDrag: .24,
    scale: [1,1,1], suspension: offroad.lynx },
  { id: 'fennec', mode: 'car', name: 'FENNEC RX', type: '沙漠长途 UTV', drive: 'AWD', body: 'raid',
    description: '长轴管架、后置备胎和长行程避震，适合高速穿过连绵沙丘和起伏碎石路。', power: 348, weight: 982, topSpeed: 164,
    acceleration: 12.4, braking: 17.6, steering: 1.01, grip: 1.17, drift: .83, durability: 1.72, offroadDrag: .16,
    scale: [1,1,1], suspension: offroad.fennec },
  { id: 'mantis', mode: 'car', name: 'MANTIS RC', type: '岩地攀爬 UTV', drive: 'AWD', body: 'raid',
    description: '短轴宽轮距、深齿大胎和前绞盘。低速挡下转向灵活，适合乱石坡和窄弯。', power: 238, weight: 1045, topSpeed: 108,
    acceleration: 9.8, braking: 16.8, steering: 1.36, grip: 1.36, drift: .49, durability: 2.08, offroadDrag: .14,
    scale: [1,1,1], suspension: offroad.mantis },
  { id: 'viper', mode: 'car', name: 'VIPER SX', type: '短道竞速 UTV', drive: 'AWD', body: 'raid',
    description: '低顶防滚架、双层尾翼和偏硬悬挂，适合短直道加速和连续变向。', power: 315, weight: 793, topSpeed: 151,
    acceleration: 13.6, braking: 19.5, steering: 1.29, grip: 1.22, drift: .99, durability: 1.22, offroadDrag: .27,
    scale: [1,1,1], suspension: offroad.viper },
  { id: 'scorpion', mode: 'car', name: 'SCORPION X', type: '极限岩石攀爬车', drive: 'AWD', body: 'raid',
    description: '宽跨管架和大直径软胎，前后轮反打，适合横跨岩缝。', power: 421, weight: 1230, topSpeed: 116,
    acceleration: 11.5, braking: 18, steering: 1.12, grip: 1.39, drift: 0.54, durability: 2.5, offroadDrag: 0.12,
    scale: [1,1,1], suspension: offroad.scorpion },
  { id: 'raptor', mode: 'car', name: 'RAPTOR V8', type: 'V8 暴力爬坡车', drive: 'AWD', body: 'raid',
    description: '外露八缸机、侧排气和强化长避震，适合冲陡坡。', power: 780, weight: 1490, topSpeed: 166,
    acceleration: 15.4, braking: 17, steering: 1.04, grip: 1.25, drift: 0.86, durability: 2.19, offroadDrag: 0.15,
    scale: [1,1,1], suspension: offroad.raptor },
  { id: 'gecko', mode: 'car', name: 'GECKO 4X4', type: '单座轻型攀岩车', drive: 'AWD', body: 'raid',
    description: '中置单座、短轴距和低重心，擅长在巨石之间找线。', power: 204, weight: 669, topSpeed: 114,
    acceleration: 10.85, braking: 18.3, steering: 1.44, grip: 1.36, drift: 0.61, durability: 1.48, offroadDrag: 0.12,
    scale: [1,1,1], suspension: offroad.gecko },
  { id: 'behemoth', mode: 'car', name: 'BEHEMOTH 6X6', type: '三轴六驱攀爬车', drive: 'AWD', body: 'raid',
    description: '六轮独立悬挂，中轴提供额外支撑，适合长台阶和深沟。', power: 602, weight: 2760, topSpeed: 122,
    acceleration: 9.62, braking: 16.3, steering: 0.88, grip: 1.41, drift: 0.49, durability: 2.85, offroadDrag: 0.115,
    scale: [1,1,1], suspension: offroad.behemoth },
  { id: 'cobra', mode: 'car', name: 'COBRA RC', type: '竞技攀爬车', drive: 'AWD', body: 'raid',
    description: '超长悬挂行程和大角度后轮转向，适合交叉轴和急弯。', power: 390, weight: 1115, topSpeed: 129,
    acceleration: 12.56, braking: 19.2, steering: 1.23, grip: 1.34, drift: 0.63, durability: 1.96, offroadDrag: 0.145,
    scale: [1,1,1], suspension: offroad.cobra },
  { id: 'wildcat', mode: 'car', name: 'WILDCAT XT', type: '探险双座 UTV', drive: 'AWD', body: 'raid',
    description: '顶灯、备胎和前置绞盘，适合穿溪和长途探险。', power: 329, weight: 1175, topSpeed: 143,
    acceleration: 11.32, braking: 18, steering: 1.16, grip: 1.32, drift: 0.71, durability: 2.01, offroadDrag: 0.145,
    scale: [1,1,1], suspension: offroad.wildcat },
  { id: 'atlas', mode: 'car', name: 'ATLAS 110', type: '长轴远征车', drive: 'AWD', body: 'suv',
    description: '带涉水喉、车顶帐篷和尾梯。悬挂回弹慢，适合低速穿越碎石和长坡。', power: 292, weight: 2470, topSpeed: 120,
    acceleration: 8.1, braking: 14.3, steering: .93, grip: 1.28, drift: .49, durability: 2.3, offroadDrag: .19,
    scale: [1,1,1], suspension: offroad.atlas },
  { id: 'strata', mode: 'car', name: 'STRATA S', type: '低顶运动 SUV', drive: 'AWD', body: 'suv',
    description: '低顶溜背、宽体轮拱和短行程悬挂。转向利落，在平整山道上加速最快。', power: 558, weight: 2060, topSpeed: 182,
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
  weight: 16.8, power: 0, topSpeed: 90, acceleration: 3.5, braking: 8.6, steering: 1.32,
  grip: 1.35, drift: .52, durability: 1, offroadDrag: .85, scale: [1,1,1],
};
export const getVehicle = (id: unknown): VehicleDefinition => id === MTB.id ? MTB : OFFROAD_VEHICLES.find(v => v.id === id) ?? LONGBOARDS.find(vehicle => vehicle.id === id) ?? VEHICLES.find(vehicle => vehicle.id === id) ?? VEHICLES[1];

/** Conservative footprint for course barriers and venue walls at any heading. */
export function vehicleClearance(vehicle: VehicleDefinition) {
  if (vehicle.mode === 'bicycle') return Math.hypot(.4, 1);
  const spec = roadSpec(vehicle);
  if (spec) return Math.hypot(spec.bodyWidth / 2 + .18, Math.max(spec.nose, spec.tail));
  return Math.hypot(
    (vehicle.mode === 'longboard' ? 0.32 : vehicle.mode === 'motorcycle' ? 0.58 : 1.25) * vehicle.scale[0],
    (vehicle.mode === 'longboard' ? 0.7 : vehicle.mode === 'motorcycle' ? 1.55 : 2.35) * vehicle.scale[2],
  );
}
export const roadMargin = (vehicle: VehicleDefinition) => vehicle.mode !== 'car' ? 0.3 : 0.95;
