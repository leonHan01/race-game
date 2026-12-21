import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** A snowy keyhole and a mountain descent. */
export const FESTIVAL_STAGES: readonly StageDefinition[] = [
  {
    id: 'aurora-ring', number: '29', name: '极光冰湾环', english: 'AURORA KEYHOLE', level: '专家', closed: true,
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
    id: 'cloudfall-run', number: '30', name: '云瀑速降', english: 'CLOUDFALL RUN', level: '进阶',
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
