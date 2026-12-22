import { roadCurve } from './road-curve';
import { SegmentIndex } from '../simulation/segment-index';
import type { StageDefinition } from './stages';

export type CityId = 'hikari' | 'gotham';
export const STREET_HALF = 12;
export const CITY_CLEARANCE = 120;
export const PASS_HALF = 10;

// The western coastal road reconnects to the first and last harbour avenues.
export function cityHeight(id: CityId, x: number) {
  if (id !== 'hikari' || x >= -675) return 0;
  const t = Math.min(1, (-675 - x) / 565);
  return 54 * t * t * (3 - 2 * t);
}

export const HIKARI_PASS = roadCurve([
  [-632,-550],[-711,-550],[-831,-550],[-949,-472],[-959,-357],[-871,-258],
  [-899,-169],[-1065,-136],[-1217,-64],[-1230,77],[-1117,157],[-933,184],
  [-897,280],[-971,388],[-935,496],[-815,550],[-709,550],[-632,550],
].map(([x, z]) => ({ x, y: 0, z })), false).points.filter((_, i) => i % 5 === 0);
const pass = new SegmentIndex(HIKARI_PASS);
const hit = { index: 0, fraction: 0, distanceSquared: Infinity };

export const BLOCK_INSET = 17;
export interface Street { x: number; z: number; length: number; eastWest: boolean; bridge: boolean }
type District = [name: string, column: number, row: number];

function districtGrid(columns: number[], rows: number[], districts: District[], river?: number) {
  const west = columns[0], east = columns[columns.length - 1], north = rows[0], south = rows[rows.length - 1];
  const streets: Street[] = columns.map(x => ({ x, z: (north + south) / 2, length: south - north, eastWest: false, bridge: false }));
  const blocks = [];
  for (const [j, z] of rows.entries()) {
    for (let i = 0; i < columns.length - 1; i++) {
      const length = columns[i + 1] - columns[i], x = columns[i] + length / 2;
      const bridge = i === river;
      if (!bridge || j % 2 === 1) streets.push({ x, z, length, eastWest: true, bridge });
      if (bridge || j === rows.length - 1) continue;
      const depth = rows[j + 1] - z;
      blocks.push({ x, z: z + depth / 2, width: length - 2 * BLOCK_INSET, depth: depth - 2 * BLOCK_INSET,
        park: (i * 7 + j * 3) % 13 === 3, seed: i * 17 + j * 29 });
    }
  }
  const starts = districts.map(([name, i, j]) => ({ name, x: columns[i] + (river === undefined ? -5 : 5), z: rows[j] + (j === 0 ? 116 : 42) }));
  return { columns, rows, west, east, north, south, streets, blocks, starts, river };
}

export const CITIES = {
  hikari: districtGrid([-620,-450,-310,-145,0,155,310,480,620], [-700,-550,-380,-215,-80,80,230,395,550,700], [
    ['中央通',4,4],['樱花堤',0,1],['北站',4,0],['青空塔',8,1],['东港',8,6],['渔市',7,8],
    ['大学町',2,2],['西公园',1,5],['风铃街',3,7],['灯台前',0,8],['新町',6,3],
  ]),
  gotham: districtGrid([-900,-710,-545,-380,-195,0,280,465,625,815,980], [-850,-680,-500,-325,-160,0,170,335,490,670,850], [
    ['西岸中桥',5,5],['老码头',5,0],['石拱街',2,1],['钟楼广场',4,3],['西北角',0,0],['铁路街',0,3],
    ['旧市政厅',3,4],['西市集',1,5],['剧院街',3,6],['南站',2,9],['造船厂',0,8],['西堤',5,9],
    ['东岸中桥',6,5],['北码头',6,0],['报社大街',8,1],['灯塔角',10,0],['中央车站',7,3],['东山街',10,3],
    ['金融街',8,4],['博物馆',9,5],['河畔公园',6,6],['商务区',8,7],['旧仓库',10,8],['东南角',9,9],['南桥',6,9],
  ], 5),
};

export const CITY_STAGES: readonly StageDefinition[] = (['hikari', 'gotham'] as const).map(id => {
  const night = id === 'gotham', start = CITIES[id].starts[0];
  return {
    id, city: id, velocity: true, freeRoam: true, number: night ? 'V10' : 'V09', level: '自由',
    name: night ? '哥谭市' : '光之城', english: night ? 'GOTHAM CITY' : 'HIKARI CITY',
    description: night ? '沿夜色中的两岸大道穿过摩天楼群，选择五座跨河大桥之一前往对岸。' : '从樱花大道驶入滨海街区，向西驶上盘山公路，向东探索港口和观景塔。',
    roadWidth: STREET_HALF * 2, grip: 1.2, goldSpeed: 1, surface: '城市沥青', surfaceCode: 'ASPHALT',
    weather: night ? '夜景 · 25 个出发点' : '海晴 · 11 个出发点',
    theme: { sky: '#609fc9', horizon: '#ffefcd', fog: '#bed6dd', road: '#464f5a', shoulder: '#bac1c2',
      ground: '#829d79', rock: '#8a99a6', trees: '#547959', density: 0 },
    points: [0, -100].map(offset => ({ x: start.x, y: 0, z: start.z + offset })),
  };
});

// Streets include the sidewalks. The river is only traversable on the narrower bridge decks.
export function onCityStreet(id: CityId, x: number, z: number, radius = 0) {
  const { west, east, north, south, columns, rows, river } = CITIES[id];
  const edge = BLOCK_INSET - radius;
  if (x < west - edge && id === 'hikari') {
    return pass.nearest(x, z, hit).distanceSquared <= (PASS_HALF - radius) ** 2;
  }
  if (x < west - edge || x > east + edge || z < north - edge || z > south + edge) return false;
  if (river !== undefined && x > columns[river] + edge && x < columns[river + 1] - edge) {
    return rows.some((row, j) => j % 2 === 1 && Math.abs(z - row) <= STREET_HALF - radius);
  }
  return columns.some(col => Math.abs(x - col) <= edge) || rows.some(row => Math.abs(z - row) <= edge);
}

export function nearestCityStreet(id: CityId, x: number, z: number) {
  let best = Infinity, result = { x, z, heading: 0 };
  if (id === 'hikari' && x < CITIES.hikari.west) {
    const { index, fraction, distanceSquared } = pass.nearest(x, z, hit);
    const a = HIKARI_PASS[index], b = HIKARI_PASS[index + 1];
    result = { x: a.x + (b.x - a.x) * fraction, z: a.z + (b.z - a.z) * fraction,
      heading: Math.atan2(a.x - b.x, a.z - b.z) };
    best = distanceSquared;
  }
  for (const street of CITIES[id].streets) {
    const half = street.length / 2;
    const px = street.eastWest ? Math.max(street.x - half, Math.min(x, street.x + half)) : street.x;
    const pz = street.eastWest ? street.z : Math.max(street.z - half, Math.min(z, street.z + half));
    const distance = (px - x) ** 2 + (pz - z) ** 2;
    if (distance < best) { result = { x: px, z: pz, heading: street.eastWest ? -Math.PI / 2 : 0 }; best = distance; }
  }
  return result;
}
