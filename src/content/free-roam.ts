import { CITY_STAGES } from './city-maps';
import type { StageDefinition } from './stages';

// Only the spawn and initial bearing are needed by Track. Neither point bounds the world.
const spawn = (y: number) => [{ x: 0, y, z: 0 }, { x: 0, y, z: -100 }];
const range: StageDefinition = {
  id: 'open-range', freeRoam: true, number: '∞', name: '风吹旷野', english: 'OPEN RANGE', level: '自由',
  description: '砂石路两侧没有围栏，随时可以转入草原。加速冲上坡顶就能飞跃，低速时可贴地过坡。',
  roadWidth: 24, grip: 1, goldSpeed: 1, surface: '草原砂石', surfaceCode: 'GRAVEL', weather: '晴 · 草原暖阳',
  theme: { sky: '#739aa9', horizon: '#e3d7b6', fog: '#e3d7b6', road: '#ddbb88', shoulder: '#ba9c6b',
    ground: '#889257', rock: '#b68f65', trees: '#647042', density: 1 },
  points: spawn(0),
};
export const MOUNTAIN: StageDefinition = {
  id: 'granite-pass', offroad: 'granite', freeRoam: true, number: '4×4', name: '苍岩山口', english: 'GRANITE PASS', level: '攀登',
  description: '沿橙旗向北登上雪岭，或自由探索巨石阵、红泥陡坡和花岗岩壁。',
  roadWidth: 10, grip: .87, goldSpeed: 1, surface: '山地碎石', surfaceCode: 'TRAIL', weather: '晴 · 高山薄雾',
  theme: { sky: '#5689aa', horizon: '#f5e4c7', fog: '#d2dbd6', road: '#ffca89', shoulder: '#b5936d',
    ground: '#86995b', rock: '#998f84', trees: '#265445', density: 1 },
  points: spawn(0),
};
export const MUD_FLATS: StageDefinition = {
  id: 'mud-flats', offroad: 'mud', freeRoam: true, number: '4×4', name: '芦湾泥地', english: 'REED MARSH', level: '穿越',
  description: '沿青旗穿过芦苇滩和连片泥潭。浅色土埂和深色泥沟之间分布着三条泥地试车道。',
  roadWidth: 12, grip: .74, goldSpeed: 1, surface: '湿黏泥地', surfaceCode: 'MUD', weather: '阴 · 湿地薄雾',
  theme: { sky: '#82999d', horizon: '#f0dfc4', fog: '#bcc6ba', road: '#ad7850', shoulder: '#ce9e6e',
    ground: '#888d51', rock: '#593722', trees: '#a49b52', density: 1 },
  points: spawn(0),
};
export const OFFROAD_STAGES = [MOUNTAIN, MUD_FLATS];
export const offroadStage = (id: unknown) => OFFROAD_STAGES.find(stage => stage.id === id) ?? MOUNTAIN;

const sky: StageDefinition = {
  id: 'open-sky', freeRoam: true, number: '∞', name: '云岭群岛', english: 'SKY ISLANDS', level: '自由',
  description: '从岛上的山坡出发，穿越群岛和海面，也可以从空中俯瞰海岸线。',
  roadWidth: 80, grip: 1, goldSpeed: 1, surface: '群岛海域', surfaceCode: 'AIR', weather: '晴 · 海上薄雾',
  flight: { gates: 0, radius: 0, floor: 0, ceiling: 900, accent: '#73e5e5' },
  theme: { sky: '#639fc1', horizon: '#c3dadb', fog: '#c3dadb', road: '#4c959b', shoulder: '#e5d3a2',
    ground: '#779659', rock: '#87887d', trees: '#345943', density: 1 },
  points: spawn(130),
};
export const FREE_STAGES = [range, ...OFFROAD_STAGES, sky, ...CITY_STAGES];
export const FREE_FLIGHT_CEILING = sky.flight!.ceiling;
export const freeStage = (flying: boolean) => flying ? sky : range;
export const freeName = (flying: boolean) => flying ? '自由飞行' : '自由驰骋';
