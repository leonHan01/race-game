import { velocityMotors } from './powertrains';
import type { MotorVehicle } from './vehicles';
import racers from './racers.json';
import sports from './sports.json';
import exotics from './exotics.json';
import editions from './editions.json';

// Specifications from https://github.com/HOPE028/driving-game/blob/main/cars.js.
// A donor identifies local geometry only. Save keys, engine and handling belong to the new car.
export type VelocityId = keyof typeof velocityMotors;
export type VelocityShell = 'kite' | 'anvil' | 'r35nismo' | 'f458' | 'svj' | 'countach' | 'gt3rs' | 's13drift' | 'wrxsti' | 'mustanggt3';
export type VelocitySetup = { gears: number; folder: 'racers' | 'sports' | 'editions' };
type Tune = Pick<MotorVehicle, 'name' | 'type' | 'body' | 'drive' | 'power' | 'weight' | 'description' |
  'acceleration' | 'braking' | 'grip' | 'steering' | 'drift' | 'offroadDrag' | 'durability'>;

export const pickupScale = { x: 1.08, y: 1.28, z: 3.409 / (racers.anvil.halfBase * 2), lift: .119 };

function pickupSpec() {
  const { x, y, z, lift } = pickupScale;
  const b = racers.anvil;
  const radius = b.radius * z;
  return {
    halfBase: b.halfBase * z, halfTrack: b.halfTrack * x, width: b.width * x, radius,
    bodyWidth: b.bodyWidth * x, height: (b.height - b.radius) * y + lift + radius,
    nose: b.nose * z, tail: b.tail * z, exhaustInset: b.exhaustInset * z,
    exhaustX: b.exhaustX * x, exhaustY: (b.exhaustY - b.radius) * y + lift + radius,
  };
}

function car(id: VelocityId, edition: VelocityShell, color: string, gears: number, tune: Tune): MotorVehicle {
  const base = { ...tune, id, edition, ...velocityMotors[id], name: tune.name + ' · Velocity',
    mode: 'car' as const, scale: [1, 1, 1] as const };
  if (edition === 'kite' || edition === 'anvil') {
    return { ...base, velocity: { gears, folder: 'racers' }, racer: { ...(edition === 'anvil' ? pickupSpec() : racers.kite), color } };
  }
  if (edition === 'svj' || edition === 'countach' || edition === 's13drift' || edition === 'r35nismo' || edition === 'wrxsti') {
    return { ...base, velocity: { gears, folder: 'sports' },
      sports: { ...exotics[edition], color, exhaustLayout: edition === 's13drift' ? 'left' : undefined } };
  }
  const stock = edition === 'f458';
  if (edition === 'mustanggt3') {
    return { ...base, velocity: { gears, folder: 'editions' }, sports: { ...editions.mustanggt3.spec,
      sideExhaust: undefined, exhaustX: 0, exhaustY: .545, exhaustInset: -.125, color } };
  }
  const spec = stock ? sports[edition] : editions[edition].spec;
  return { ...base, velocity: { gears, folder: stock ? 'sports' : 'editions' }, sports: { ...spec, color } };
}

// Braking, response and slip use Dustline's arcade scale. 4WD maps to the shared AWD drivetrain.
export const VELOCITY_VEHICLES: readonly MotorVehicle[] = [
  car('f12022', 'kite', '00c9ba', 8, {
    name: 'Formula 1 2022', type: '2022 · 单座方程式', body: 'prototype', drive: 'RWD', power: 975, weight: 798,
    description: '1.6 L 混动 V6 搭配八挡变速箱。制动强，入弯反应快，尽量让光头胎留在柏油路上。',
    acceleration: 25, braking: 52, steering: 1.32, grip: 1.61, drift: .54, durability: .48, offroadDrag: 2.1 }),
  car('jetv8', 'mustanggt3', '323b50', 4, {
    name: 'DUSTLINE Jet V8 · Batmobile', type: '2022 · 喷气概念车', body: 'muscle', drive: 'AWD', power: 900, weight: 2100,
    description: '采用蝙蝠战车的四挡机械增压 V8 参数。起步扭矩充沛，先摆正车头再喷氮。',
    acceleration: 21.5, braking: 35, steering: .95, grip: 1.18, drift: 1.01, durability: 1.62, offroadDrag: 1.03 }),
  car('r35nismo', 'r35nismo', 'edf1f5', 6, {
    name: '日产 GT-R NISMO R35', type: '2024 · 双涡轮四驱', body: 'coupe', drive: 'AWD', power: 600, weight: 1754,
    description: '3.8 L 双涡轮 V6，六挡双离合。四驱起步有力，入弯前留好减速距离。',
    acceleration: 20.7, braking: 39, steering: 1.09, grip: 1.35, drift: .8, durability: 1.17, offroadDrag: 1.14 }),
  car('laferrari', 'f458', 'e41421', 7, {
    name: '法拉利 LaFerrari', type: '2013 · 混动超跑', body: 'supercar', drive: 'RWD', power: 950, weight: 1585,
    description: '6.3 L V12 混动，后轮输出强劲。高速再加速快，出弯时逐渐加大油门。',
    acceleration: 23.2, braking: 45, steering: 1.2, grip: 1.37, drift: 1.07, durability: .8, offroadDrag: 1.69 }),
  car('countach', 'countach', 'eee9d7', 7, {
    name: '兰博基尼 Countach LPI 800-4', type: '2021 · 混动四驱', body: 'supercar', drive: 'AWD', power: 803, weight: 1810,
    description: '6.5 L 混动 V12 配七挡变速箱，直道尾速高。连续急弯前记得提早收油。',
    acceleration: 21.7, braking: 40, steering: 1.04, grip: 1.25, drift: .84, durability: 1, offroadDrag: 1.53 }),
  car('svj', 'svj', 'f26318', 7, {
    name: '兰博基尼 Aventador SVJ', type: '2019 · 四驱超跑', body: 'supercar', drive: 'AWD', power: 759, weight: 1770,
    description: '自然吸气 V12，七挡 ISR。高速弯抓地稳，适合连续扫过大半径弯道。',
    acceleration: 21.4, braking: 44, steering: 1.14, grip: 1.4, drift: .73, durability: .94, offroadDrag: 1.6 }),
  car('rs992', 'gt3rs', 'ffe129', 7, {
    name: '保时捷 911 GT3 RS 992', type: '2023 · 后置后驱', body: 'coupe', drive: 'RWD', power: 518, weight: 1450,
    description: '4.0 L 水平对置六缸，七挡 PDK。短轴距配强制动，适合多弯赛道。',
    acceleration: 19.5, braking: 47, steering: 1.29, grip: 1.43, drift: .9, durability: .88, offroadDrag: 1.48 }),
  car('s13drift', 's13drift', 'a055e4', 5, {
    name: '日产 Silvia S13 Drift', type: '1992 · 漂移改装', body: 'coupe', drive: 'RWD', power: 400, weight: 1220,
    description: '2.0 L 涡轮直四，短齿比五挡。后轮容易滑出，反打方向维持长距离漂移。',
    acceleration: 17.7, braking: 36, steering: 1.3, grip: .84, drift: 1.65, durability: .96, offroadDrag: 1.13 }),
  car('wrxsti', 'wrxsti', '154eda', 6, {
    name: '斯巴鲁 Impreza WRX STI', type: '2006 · 四驱拉力', body: 'sedan', drive: 'AWD', power: 300, weight: 1520,
    description: '2.5 L 涡轮水平对置四缸，六挡四驱。碎石路肩损失小，适合山路和砂石赛段。',
    acceleration: 15.6, braking: 35, steering: 1.18, grip: 1.21, drift: .95, durability: 1.29, offroadDrag: .54 }),
  car('f150raptor', 'anvil', 'e37724', 10, {
    name: '福特 F-150 Raptor SuperCab', type: '2017 · 四驱皮卡', body: 'truck', drive: 'AWD', power: 450, weight: 2584,
    description: '3.5 L 双涡轮 V6 搭配十挡自动变速箱。耐撞且不怕砂石，车重让入弯需要早刹车。',
    acceleration: 12.5, braking: 29, steering: .83, grip: 1.06, drift: .82, durability: 1.92, offroadDrag: .36 }),
];
