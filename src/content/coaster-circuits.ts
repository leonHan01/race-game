import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

function cyclone() {
  const route: number[][] = [];
  const rise = (t: number) => 44 + 296 * t * t * (3 - 2 * t);
  // Interleaved inward/outward spirals have 160 m of radial separation.
  // Both ends turn around in open space, without an overpass or crossing.
  for (let i = 0; i <= 40; i++) {
    const angle = i * Math.PI / 16; const radius = 1000 - 570 * i / 40;
    route.push([radius * Math.cos(angle), rise(Math.max(0, i - 2) / 38), radius * Math.sin(angle)]);
  }
  route.push([-66,340,414],[-100,340,350],[-66,340,286]);
  for (let i = 40; i >= 0; i--) {
    const angle = i * Math.PI / 16; const radius = 840 - 570 * i / 40;
    route.push([radius * Math.cos(angle), rise(i / 40), radius * Math.sin(angle)]);
  }
  route.push(
    [840,44,-300],[840,44,-640],[840,44,-980],[840,44,-1260],
    [990,44,-1450],[1290,44,-1420],[1490,44,-1200],[1460,44,-880],
    [1250,44,-620],[1120,44,-300],[1030,44,-120],
  );
  return points(route);
}

/** Roller-coaster rhythm on driveable roads: tall climbs, dives, helices and airtime hills. */
export const COASTER_CIRCUITS: readonly StageDefinition[] = [
  {
    id: 'sky-plunge', number: '32', name: '云霄俯冲环', english: 'SKY PLUNGE', level: '进阶', closed: true,
    description: '从乐园发车区一路爬上云霄，绕过高处大回旋后沿长直坡俯冲近三百米。谷底飞跃接起伏回程，彩色护栏引导你回到起终点。',
    roadWidth: 28.8, grip: 1.22, goldSpeed: 32, surface: '乐园柏油', surfaceCode: 'ASPHALT', weather: '21°C 晴空',
    coaster: { rail: '#28a6ba', accent: '#ffb449' },
    scenery: { trees: 'broadleaf', mountains: 'peak' },
    theme: { sky: '#86bed4', horizon: '#eff0d5', fog: '#c7dfd6', road: '#758d9b', shoulder: '#b6c5ab', ground: '#8daa73', rock: '#9daca2', trees: '#66895d', density: 0.24 },
    points: points([
      [-900,40,800],[-900,40,500],[-900,40,200],[-900,65,-100],[-900,115,-450],
      [-900,180,-850],[-900,260,-1250],[-900,315,-1650],[-760,335,-1990],[-420,340,-2150],
      [-80,335,-2090],[180,324,-1880],[300,315,-1530],[300,300,-1180],[300,210,-850],
      [300,85,-520],[300,44,-180],[300,42,140],[300,42,480],[300,42,820],
      [460,47,1080],[790,80,1300],[770,116,1650],[460,124,1870],[90,110,1880],
      [-210,82,1720],[-440,58,1520],[-660,43,1390],[-840,40,1110],
    ]),
    jumps: [{ distance: 5800, height: 8, approach: 52, landing: 60 }],
  },
  {
    id: 'cyclone-ring', number: '33', name: '龙卷盘旋环', english: 'CYCLONE HELIX', level: '专家', closed: true,
    description: '像游乐设施一样向内盘旋爬高，再沿错开的外返路线旋转下行。两条螺旋始终分开，回到低处后迎接直线飞跃与大回头弯，绕回乐园入口。',
    roadWidth: 24, grip: 1.18, goldSpeed: 30, surface: '乐园柏油', surfaceCode: 'ASPHALT', weather: '18°C 晴',
    coaster: { rail: '#9574d5', accent: '#f3ad66' },
    scenery: { trees: 'broadleaf', mountains: 'peak' },
    theme: { sky: '#adb9d5', horizon: '#efe0d7', fog: '#d2ccd8', road: '#878398', shoulder: '#c2b5b0', ground: '#8caa82', rock: '#a4a0ad', trees: '#6e8c6d', density: 0.18 },
    points: cyclone(),
    jumps: [{ distance: 10900, height: 8.5, approach: 54, landing: 62 }],
  },
  {
    id: 'candy-wave', number: '34', name: '糖果波浪环', english: 'CANDY WAVEWAY', level: '进阶', closed: true,
    description: '先越过两座高低不同的大波浪坡，再沿另一侧长直路连续飞过三座圆顶跳台。粉金护栏、乐园拱门与连绵起伏组成轻快的过山车节奏，连弯后回到发车区。',
    roadWidth: 28.8, grip: 1.24, goldSpeed: 33, surface: '乐园柏油', surfaceCode: 'ASPHALT', weather: '24°C 晴',
    coaster: { rail: '#df7198', accent: '#f8c45c' },
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#a8c8dd', horizon: '#f5e7d4', fog: '#e1d7ce', road: '#9a859b', shoulder: '#d1bfaa', ground: '#a6b978', rock: '#b8ac9f', trees: '#759763', density: 0.2 },
    points: points([
      [-720,40,600],[-720,40,360],[-720,40,40],[-720,72,-280],[-720,106,-620],
      [-720,70,-960],[-720,40,-1300],[-720,80,-1640],[-720,135,-1980],[-720,85,-2320],
      [-720,42,-2660],[-720,42,-3000],[-620,46,-3300],[-320,60,-3470],[0,78,-3410],
      [150,88,-3170],[370,78,-3090],[630,62,-3240],[910,52,-3170],[1060,42,-2930],
      [1100,42,-2600],[1100,42,-2280],[1100,42,-1940],[1100,42,-1600],[1100,42,-1260],
      [1100,42,-920],[1100,42,-580],[1100,42,-240],[1100,42,100],[1100,42,440],
      [980,47,720],[730,60,850],[440,82,820],[310,105,630],[90,114,650],
      [-80,103,870],[-340,72,970],[-620,46,880],
    ]),
    jumps: [
      { distance: 6800, height: 8, approach: 52, landing: 60 },
      { distance: 7480, height: 9, approach: 56, landing: 64 },
      { distance: 8160, height: 10, approach: 60, landing: 68 },
    ],
  },
];
