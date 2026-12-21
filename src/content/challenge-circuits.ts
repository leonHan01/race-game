import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** Compact outdoor circuits with distinct corner rhythms and a shared start/finish. */
export const CHALLENGE_CIRCUITS: readonly StageDefinition[] = [
  {
    id: 'redstone-ring', number: '27', name: '赤岩折返环', english: 'REDSTONE SWITCHBACKS', level: '进阶', closed: true,
    description: '沿红岩台地连续折返爬升，跨过高处长弯，再从外围下坡绕回发车区。内侧发卡弯需要提前刹车，外侧快速弯留出超车与反击空间。',
    roadWidth: 21.6, grip: 0.94, goldSpeed: 28, surface: '红岩碎石', surfaceCode: 'QUARRY GRAVEL', weather: '27°C 干燥',
    scenery: { mountains: 'mesa' },
    theme: { sky: '#9aaeb9', horizon: '#f0d7b7', fog: '#d0b69b', road: '#c09165', shoulder: '#ae805b', ground: '#a37f60', rock: '#b97955', trees: '#818058', density: 0.08 },
    points: points([
      [-850,38,720],[-850,38,420],[-850,42,100],[-800,52,-210],[-650,65,-430],
      [-400,80,-540],[0,95,-540],[370,108,-540],[560,116,-600],[620,122,-740],
      [560,128,-880],[350,134,-930],[0,146,-930],[-370,158,-930],[-560,164,-1010],
      [-620,170,-1150],[-550,176,-1290],[-320,181,-1340],[40,185,-1340],[410,188,-1360],
      [660,190,-1500],[760,182,-1710],[660,168,-1930],[390,148,-2070],[10,128,-2120],
      [-350,108,-2100],[-690,91,-1940],[-1080,75,-1740],[-1220,61,-1410],[-1230,51,-970],
      [-1290,44,-520],[-1390,40,-90],[-1330,38,310],[-1160,38,620],[-990,38,800],
    ]),
  },
  {
    id: 'frostwood-ring', number: '28', name: '霜林回旋环', english: 'FROSTWOOD LOOP', level: '专家', closed: true,
    description: '两组雪地回旋弯以狭腰 S 弯相接，连续爬坡和下坡改变入弯节奏。低抓地路面要求轻柔反打，绕过两侧林地后回到同一起终点。',
    roadWidth: 21.6, grip: 0.72, goldSpeed: 25, surface: '压实积雪', surfaceCode: 'SNOW', weather: '−5°C 薄云',
    scenery: { trees: 'conifer', mountains: 'peak' },
    theme: { sky: '#9eb9ce', horizon: '#e8edf0', fog: '#cbdce2', road: '#d9e2e4', shoulder: '#bdcfd8', ground: '#c7d8db', rock: '#9cabbc', trees: '#90aaa6', density: 0.5 },
    points: points([
      [-600,82,100],[-600,82,-120],[-520,88,-360],[-660,96,-570],[-640,108,-800],
      [-430,122,-980],[-120,132,-1090],[170,139,-1070],[360,141,-880],[390,138,-630],
      [220,128,-400],[170,116,-140],[310,104,60],[570,97,140],[810,94,330],
      [880,96,580],[780,104,830],[540,116,1010],[250,126,1070],[-40,129,980],
      [-230,124,790],[-210,115,570],[-80,105,400],[-110,94,200],[-330,85,180],
      [-480,82,330],[-610,82,330],
    ]),
  },
];
