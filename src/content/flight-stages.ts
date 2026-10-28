import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** Low-altitude routes follow open river corridors; all heights are world-space metres. */
export const FLIGHT_STAGES: readonly StageDefinition[] = [
  {
    id: 'cloud-gates', number: 'FL01', name: '云海空门', english: 'CLOUD GATES', level: '入门',
    description: '沿碧绿河谷低空掠过浅滩、树林和草坡，穿过十座青色空门。航线离地约 34–44 米，舒展的 S 弯适合练习贴近河面的升降与转向。',
    roadWidth: 80, grip: 1, goldSpeed: 43, surface: '低空河谷', surfaceCode: 'AIR', weather: '晴空 · 河谷薄雾',
    flight: { gates: 10, radius: 20, floor: 0, ceiling: 90, accent: '#73e5e5', landscape: 'river' },
    theme: { sky: '#739fb2', horizon: '#e1e4cc', fog: '#b5cbbd', road: '#73e5e5', shoulder: '#d8caaa', ground: '#7e9662', rock: '#a2ac88', trees: '#456f55', density: 0 },
    points: points([[0,34,300],[0,34,0],[0,36,-350],[140,38,-700],[300,41,-1050],[170,44,-1400],[-100,42,-1750],[-260,38,-2100],[-120,34,-2450],[100,36,-2800],[160,40,-3150],[160,40,-3500]]),
  },
  {
    id: 'canyon-wings', number: 'FL02', name: '峡湾穿梭', english: 'CANYON WINGS', level: '进阶',
    description: '贴着峡湾河道，在赭金色岩壁之间低空连续换向。十四座门环沿离地约 32–48 米的航线起伏，两侧层叠台地提供清晰的速度与高度参照。',
    roadWidth: 72, grip: 1, goldSpeed: 40, surface: '低空峡湾', surfaceCode: 'AIR', weather: '夕照 · 砂岩峡谷',
    flight: { gates: 14, radius: 18, floor: 0, ceiling: 96, accent: '#ffc56f', landscape: 'canyon' },
    theme: { sky: '#a9a8b6', horizon: '#f0d2a9', fog: '#d6bfa9', road: '#ffc56f', shoulder: '#d8b586', ground: '#ad926d', rock: '#b77f59', trees: '#7a8257', density: 0 },
    points: points([[0,33,300],[0,33,0],[80,36,-400],[400,40,-800],[580,45,-1200],[320,48,-1580],[-100,44,-1940],[-420,38,-2340],[-480,32,-2740],[-150,32,-3130],[280,36,-3480],[510,42,-3890],[320,46,-4320],[-80,42,-4700],[-250,36,-5110],[-100,34,-5510],[0,34,-5870]]),
  },
  {
    id: 'sunset-skyway', number: 'FL03', name: '落日天环', english: 'SUNSET SKYWAY', level: '专家', closed: true,
    description: '沿落日湿地低空绕行一圈，掠过开阔水道、金色浅滩与成簇树林。十六座空门串起离地约 33–46 米的长弧，最后回到共用起终点。',
    roadWidth: 76, grip: 1, goldSpeed: 42, surface: '低空湿地环线', surfaceCode: 'AIR', weather: '落日 · 水岸霞光',
    flight: { gates: 16, radius: 20, floor: 0, ceiling: 92, accent: '#d9a9ff', landscape: 'wetland' },
    theme: { sky: '#949fbb', horizon: '#f1cbbb', fog: '#d1bfc0', road: '#d9a9ff', shoulder: '#d5bc94', ground: '#8f9b79', rock: '#9f9b8e', trees: '#65795d', density: 0 },
    points: points([[-700,34,400],[-700,34,0],[-700,36,-400],[-600,40,-800],[-300,44,-1100],[100,46,-1150],[500,42,-950],[750,38,-600],[820,34,-200],[690,33,200],[410,35,540],[490,40,940],[260,44,1270],[-130,44,1400],[-500,40,1180],[-700,36,800]]),
  },
];
