import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** Snow circuit with aurora lighting and a keyhole bend. */
export const FESTIVAL_STAGES: readonly StageDefinition[] = [
  {
    id: 'aurora-ring', number: '22', name: '极光冰湾环', english: 'AURORA KEYHOLE', level: '专家', closed: true,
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
];
