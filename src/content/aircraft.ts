import type { StageDefinition } from './stages';
import { VEHICLES, type VehicleDefinition } from './vehicles';

// Keep the saved selection IDs and handling profiles while giving flight its own fleet.
const aircraft = {
  swift: [220, 'SWIFT F2', '轻型战斗机', '单发、单垂尾与紧凑机身，轻巧敏捷，适合河谷低空穿行。'],
  falcon: [250, 'FALCON F4', '多用途战斗机', '双发后掠翼与外倾双垂尾，推力、转向与极速均衡。'],
  comet: [250, 'COMET F6', '鸭翼截击机', '大三角翼、前置鸭翼和单发喷口，推力强劲，转向灵敏。'],
  nomad: [210, 'NOMAD F9', '前掠翼战斗机', '向前展开的主翼搭配鸭翼和双发，机体坚固，转向沉稳。'],
  thunder: [245, 'THUNDER F8', '远程截击机', '长机鼻、加长座舱与大后掠角机翼，直线推力强，高速需提前入弯。'],
  vortex: [250, 'VORTEX F22', '隐身战斗机', '折面机身、菱形机翼和矩形喷口，加速、制动与转向出色。'],
  summit: [200, 'SUMMIT F15', '重型战斗机', '宽直机翼、粗壮双发与分离双垂尾，飞行沉稳，适合平顺巡航。'],
} as const;

const legacyAircraft: readonly VehicleDefinition[] = Object.entries(aircraft).map(([id, [topSpeed, name, type, description]]) => {
  const vehicle = VEHICLES.find(v => v.id === id);
  if (!vehicle) throw new Error(`Missing legacy profile for ${id}`);
  // Keep the original airspeed ratings independent of road engine upgrades.
  const { engineSound, torque, ...profile } = vehicle;
  return { ...profile, topSpeed, name, type, description, scale: [1, 1, 1] };
});
// Flight consumes speed, thrust, braking and steering from the shared vehicle contract.
// These extra profiles live only in the hangar, never in the ground vehicle catalog.
const flightBase = legacyAircraft[1];
export const AIRCRAFT: readonly VehicleDefinition[] = [
  ...legacyAircraft,
  { ...flightBase, id: 'manta', name: 'MANTA X48', type: '飞翼战斗机',
    description: '无垂尾飞翼、折线后缘与双矩形喷口。宽翼沉稳、减速有力，适合平顺低空巡航。',
    topSpeed: 230, acceleration: 15.5, braking: 38, steering: 0.94 },
  { ...flightBase, id: 'kestrel', name: 'KESTREL F7', type: '双三角翼战斗机',
    description: '两段前缘的双三角翼，单垂尾、单发大喷口。转向最灵敏，适合连续弯道与穿门。',
    topSpeed: 225, acceleration: 17.5, braking: 39, steering: 1.3 },
  { ...flightBase, id: 'specter', name: 'SPECTER F23', type: 'V 尾战斗机',
    description: '大幅外倾的 V 形尾翼、菱形主翼与双发扁喷口。高速与灵活转向兼顾。',
    topSpeed: 250, acceleration: 18, braking: 35, steering: 1.18 },
  { ...flightBase, id: 'lancer', name: 'LANCER F104', type: '短翼高速截击机',
    description: '细长机身、刀锋短翼和高单垂尾。极速与加速最强，急弯前需要提早减速。',
    topSpeed: 275, acceleration: 20.5, braking: 31, steering: 0.86 },
  { ...flightBase, id: 'tomcat', name: 'F-14 TOMCAT · 雄猫', type: '美国可变翼战斗机',
    description: '串列双座、宽间距双发与双垂尾。主翼随空速在 20°–68° 间自动收放，低速展开，高速后掠。',
    topSpeed: 265, acceleration: 18.5, braking: 36, steering: 1.12 },
  { ...flightBase, id: 'j20', name: 'J-20 · 歼-20 威龙', type: '鸭翼隐身战斗机',
    description: '棱角分明的机身、前置鸭翼和外倾双垂尾。加速快，适合长直线接高速弯。',
    topSpeed: 270, acceleration: 19.5, braking: 34, steering: 1.06 },
  { ...flightBase, id: 'su35', name: 'SU-35 · 苏-35 侧卫', type: '重型双发战斗机',
    description: '宽翼根沿机身向前延伸，双发之间伸出长尾锥。转向灵敏、减速有力，适合连续穿门。',
    topSpeed: 255, acceleration: 17, braking: 40, steering: 1.24 },
  { ...flightBase, id: 'rafale', name: 'RAFALE · 阵风', type: '双发鸭翼战斗机',
    description: '银灰色三角翼与前置鸭翼相接，单垂尾配深蓝尾标。转向轻快，适合连续变向穿门。',
    topSpeed: 245, acceleration: 18, braking: 38, steering: 1.27 },
  { ...flightBase, id: 'f35a', name: 'F-35A · 闪电 II', type: '单发隐身战斗机',
    description: '宽肩机身配外倾双尾，烟金座舱与石墨灰折线涂装。出弯提速快，适合长弯接直线。',
    topSpeed: 260, acceleration: 19, braking: 35, steering: 1.09 },
  { ...flightBase, id: 'skyboard', name: 'SKYBOARD · 飞行滑板', type: '站立式飞行滑板',
    description: '双喷气推进，沿用速降长板动作。压弯抓板、收身加速，按空格刹滑，Q 换脚，E / Z 升降，F 翻滚。',
    topSpeed: 220, acceleration: 18, braking: 40, steering: 1.28 },
  { ...flightBase, id: 'carpet', name: 'ZEPHYR · 飞毯', type: '织锦飞毯',
    description: '金线星纹，四角流苏随风摆动。转向平顺，脚刹有力，适合贴水穿门。',
    topSpeed: 215, acceleration: 17, braking: 42, steering: 1.16 },
  { ...flightBase, id: 'cloud', name: 'AUREUS · 筋斗云', type: '白色筋斗云',
    description: '飞行时小白云不断飘落，按住 Shift 喷出蓝白云气。起步轻快，适合连续压弯。',
    topSpeed: 240, acceleration: 20, braking: 36, steering: 1.29 },
  { ...flightBase, id: 'sword', name: '青霄 · 御剑飞行', type: '青霄飞剑',
    description: '剑穗随风飘动，按住 Shift 从护手两侧迸发青色剑气。直线速度高，入弯前记得减速。',
    topSpeed: 260, acceleration: 19, braking: 33, steering: 1.21 },
];
// Cars and aircraft share several IDs. Free maps describe terrain only.
export function usesFlight(stage: StageDefinition, vehicle: VehicleDefinition) {
  return stage.freeRoam ? AIRCRAFT.includes(vehicle) : Boolean(stage.flight);
}
export const getAircraft = (id: unknown) => AIRCRAFT.find(vehicle => vehicle.id === id) ?? AIRCRAFT[1];
