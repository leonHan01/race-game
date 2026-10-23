import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** Gate centres in world space. These courses have open air beneath them, not a road ribbon. */
export const FLIGHT_STAGES: readonly StageDefinition[] = [
  {
    id: 'cloud-gates', number: 'FL01', name: '云海空门', english: 'CLOUD GATES', level: '入门',
    description: '沿云海上方的宽阔航线练习升降，穿过十座青色空门。舒展的 S 弯与缓慢高度变化，适合第一次驾驶飞行汽车。',
    roadWidth: 80, grip: 1, goldSpeed: 43, surface: '开放空域', surfaceCode: 'AIR', weather: '晴空 · 云海',
    flight: { gates: 10, radius: 38, floor: 0, ceiling: 300, accent: '#73e5e5' },
    theme: { sky: '#679cc4', horizon: '#e9ebdf', fog: '#bad5df', road: '#73e5e5', shoulder: '#dae6d2', ground: '#7daba6', rock: '#b7cbc5', trees: '#709384', density: 0 },
    points: points([[0,100,300],[0,100,0],[0,110,-350],[140,135,-700],[300,155,-1050],[170,180,-1400],[-100,165,-1750],[-260,125,-2100],[-120,100,-2450],[100,115,-2800],[160,140,-3150],[160,140,-3500]]),
  },
  {
    id: 'canyon-wings', number: 'FL02', name: '峡湾穿梭', english: 'CANYON WINGS', level: '进阶',
    description: '在赭金色台地上空连续换向，爬升越过高门，再俯冲对准低门。十四座门环交替改变方向与高度，减速能留出更多修正时间。',
    roadWidth: 72, grip: 1, goldSpeed: 40, surface: '山间空域', surfaceCode: 'AIR', weather: '夕照 · 金色台地',
    flight: { gates: 14, radius: 34, floor: 0, ceiling: 360, accent: '#ffc56f' },
    theme: { sky: '#ac9cae', horizon: '#f0d2a9', fog: '#d4bbb0', road: '#ffc56f', shoulder: '#caab87', ground: '#ac8b71', rock: '#c19470', trees: '#827d64', density: 0 },
    points: points([[0,120,300],[0,120,0],[80,145,-400],[400,180,-800],[580,220,-1200],[320,240,-1580],[-100,215,-1940],[-420,165,-2340],[-480,110,-2740],[-150,100,-3130],[280,140,-3480],[510,185,-3890],[320,220,-4320],[-80,190,-4700],[-250,135,-5110],[-100,115,-5510],[0,115,-5870]]),
  },
  {
    id: 'sunset-skyway', number: 'FL03', name: '落日天环', english: 'SUNSET SKYWAY', level: '专家', closed: true,
    description: '绕落日云台完成一圈，十六座空门串联高空长弧、下潜低门与再次爬升。所有门环必须依次通过，最后回到空中起终点。',
    roadWidth: 76, grip: 1, goldSpeed: 42, surface: '高空环线', surfaceCode: 'AIR', weather: '落日 · 紫霞',
    flight: { gates: 16, radius: 36, floor: 0, ceiling: 370, accent: '#d9a9ff' },
    theme: { sky: '#858bb4', horizon: '#f0c8bc', fog: '#c6b8d1', road: '#d9a9ff', shoulder: '#d9c0b0', ground: '#8590a7', rock: '#b1b1c2', trees: '#777e99', density: 0 },
    points: points([[-700,120,400],[-700,120,0],[-700,150,-400],[-600,190,-800],[-300,230,-1100],[100,245,-1150],[500,210,-950],[750,165,-600],[820,120,-200],[690,95,200],[410,115,540],[490,165,940],[260,215,1270],[-130,220,1400],[-500,180,1180],[-700,135,800]]),
  },
];
