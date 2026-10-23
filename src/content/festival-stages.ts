import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** Shorter challenges: alternating chicanes, a snowy keyhole, linked jumps and a mountain descent. */
export const FESTIVAL_STAGES: readonly StageDefinition[] = [
  {
    id: 'pinball-ring', number: '35', name: '弹珠回廊环', english: 'PINBALL GALLERY', level: '标准', closed: true,
    description: '像弹珠穿过回廊一样连续左右换向，前半圈密集折线，后半圈长弧接短 S 弯。宽阔柏油路留出反打和并排超车空间，适合练习连弯漂移。',
    roadWidth: 26.4, grip: 1.22, goldSpeed: 30, surface: '平整柏油', surfaceCode: 'ASPHALT', weather: '22°C 午后晴',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#90bbc5', horizon: '#efe5c7', fog: '#c6d3b7', road: '#727b7e', shoulder: '#b5b384', ground: '#90a96b', rock: '#a2a18b', trees: '#69884e', density: 0.22 },
    points: points([
      [-650,40,700],[-650,40,400],[-650,40,100],[-825,43,-180],[-560,46,-440],
      [-840,49,-700],[-560,52,-960],[-825,55,-1220],[-575,58,-1480],[-735,60,-1760],
      [-600,62,-1980],[-260,64,-2100],[100,64,-2000],[270,62,-1760],[470,59,-1480],
      [300,56,-1210],[650,53,-940],[390,50,-660],[720,47,-380],[900,44,-80],
      [940,42,260],[820,40,600],[620,40,930],[300,40,1200],[-100,40,1220],
      [-430,40,1130],[-650,40,1000],
    ]),
  },
  {
    id: 'aurora-ring', number: '36', name: '极光冰湾环', english: 'AURORA KEYHOLE', level: '专家', closed: true,
    description: '冷紫色暮光下先绕开阔雪湾，再钻入钥匙孔形回旋弯，最后从外侧长弧冲回终点。低抓地雪面上，提前制动与温柔反打比一味加速更重要。',
    roadWidth: 24, grip: 0.76, goldSpeed: 26, surface: '压实冰雪', surfaceCode: 'SNOW', weather: '−6°C 暮光',
    scenery: { trees: 'conifer', mountains: 'peak' },
    theme: { sky: '#8799bc', horizon: '#d4cbe1', fog: '#b8c9dd', road: '#e0e6ed', shoulder: '#bccfdd', ground: '#c9d8e2', rock: '#92a2b9', trees: '#819fa5', density: 0.18 },
    points: points([
      [-950,100,450],[-950,100,150],[-950,104,-160],[-1100,110,-440],[-1120,115,-760],
      [-950,122,-1060],[-650,132,-1260],[-270,140,-1370],[140,144,-1320],[470,140,-1120],
      [650,132,-820],[680,124,-460],[560,116,-160],[300,110,40],[40,106,110],
      [-130,104,-20],[-140,104,-210],[-20,106,-350],[160,108,-410],[230,108,-600],
      [140,112,-790],[-80,116,-860],[-340,120,-770],[-520,121,-530],[-520,118,-220],
      [-420,112,80],[-180,106,360],[160,101,530],[470,98,680],[610,98,940],
      [500,98,1190],[170,98,1300],[-170,98,1260],[-490,98,1120],[-780,100,930],[-950,100,750],
    ]),
  },
  {
    id: 'comet-ring', number: '37', name: '彗星连跳环', english: 'COMET HOP', level: '进阶', closed: true,
    description: '一条宽直道串起四座逐渐增高的跳台，落稳后再加速迎接下一跃。飞跃区结束后爬上观景山脊，沿高低相间的连弯绕回青金色乐园起终点。',
    roadWidth: 28.8, grip: 1.2, goldSpeed: 33, surface: '乐园柏油', surfaceCode: 'ASPHALT', weather: '18°C 晚霞',
    scenery: { trees: 'broadleaf', mountains: 'peak' },
    coaster: { rail: '#4bbaae', accent: '#efbd66' },
    theme: { sky: '#969fbb', horizon: '#efd6bc', fog: '#c8c7b9', road: '#747b84', shoulder: '#b1ac8c', ground: '#8f9d77', rock: '#9a9a93', trees: '#608075', density: 0.12 },
    points: points([
      [-700,42,600],[-700,42,300],[-700,42,0],[-700,42,-350],[-700,42,-700],
      [-700,42,-1050],[-700,42,-1400],[-700,42,-1750],[-700,42,-2100],[-700,42,-2450],
      [-700,42,-2800],[-700,42,-3100],[-570,48,-3380],[-280,62,-3500],[80,82,-3470],
      [350,112,-3260],[450,132,-2970],[330,142,-2670],[520,146,-2420],[840,140,-2270],
      [1020,126,-1980],[900,110,-1660],[620,94,-1430],[780,78,-1170],[1000,62,-930],
      [1100,50,-610],[1000,44,-300],[820,42,0],[850,42,350],[680,42,700],
      [370,42,1000],[0,42,1180],[-350,42,1160],[-620,42,1000],[-700,42,900],
    ]),
    jumps: [
      { distance: 650, height: 6.5, approach: 46, landing: 58 },
      { distance: 1420, height: 7, approach: 48, landing: 60 },
      { distance: 2190, height: 7.5, approach: 50, landing: 62 },
      { distance: 2960, height: 8, approach: 52, landing: 64 },
    ],
  },
  {
    id: 'cloudfall-run', number: '38', name: '云瀑速降', english: 'CLOUDFALL RUN', level: '进阶',
    description: '汽车与摩托从高处平台出发，沿长直坡一口气俯冲至山腰，经过缓冲平台和一处跳台，再用连续山弯消化速度。起终点落差 412 米，谷底入弯前记得提前制动。',
    roadWidth: 28.8, grip: 1.16, goldSpeed: 32, surface: '山路柏油', surfaceCode: 'ASPHALT', weather: '13°C 山间薄云',
    scenery: { trees: 'conifer', mountains: 'peak' },
    theme: { sky: '#86adbf', horizon: '#e0e6d9', fog: '#bbd0ce', road: '#727d84', shoulder: '#a8b4a0', ground: '#819a87', rock: '#9baaa4', trees: '#547b71', density: 0.2 },
    points: points([
      [0,450,300],[0,450,0],[0,450,-300],[0,430,-650],[0,365,-1000],
      [0,275,-1350],[0,190,-1700],[0,150,-2050],[0,145,-2400],[0,145,-2750],[0,145,-3100],[0,145,-3450],
      [170,142,-3750],[450,136,-3940],[690,128,-4160],[610,118,-4410],[300,112,-4500],
      [-50,108,-4530],[-360,104,-4680],[-480,96,-4950],[-320,90,-5200],[-40,84,-5310],
      [270,78,-5460],[460,72,-5730],[370,66,-6020],[100,60,-6200],[-160,52,-6420],
      [-190,46,-6700],[0,40,-6950],[100,38,-7250],[100,38,-7600],
    ]),
    jumps: [{ distance: 2700, height: 7, approach: 46, landing: 60 }],
  },
];
