import { mountainRoad } from './road-curve';
import type { StageDefinition } from './stages';

const points = (values: number[][]) => values.map(([x, y, z]) => ({ x, y, z }));

/** Individually authored long courses. Coordinates are metres, without runtime scaling. */
export const ENDURANCE_STAGES: readonly StageDefinition[] = [
  {
    id: 'jade-serpent', number: '20', name: '雨林蛇行', english: 'JADE SERPENT', level: '进阶',
    description: '潮湿雨林里的长距离柏油山路。密集 S 弯、收紧弯和双弯交替，短暂加速后立即准备换向。',
    roadWidth: 21.6, grip: 1.08, goldSpeed: 27, surface: '湿润柏油', surfaceCode: 'ASPHALT', weather: '23°C 雨后',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#719a97', horizon: '#d0dec1', fog: '#a7c2af', road: '#64716d', shoulder: '#9aa17c', ground: '#537a57', rock: '#7b8c79', trees: '#32674b', density: 0.95 },
    points: points([
      [0,32,360],[0,32,60],[190,40,-220],[-170,47,-460],[-260,56,-680],[210,64,-860],[340,71,-1090],
      [-70,76,-1290],[-370,82,-1540],[-190,87,-1770],[290,91,-1950],[370,88,-2210],[-150,83,-2400],
      [-330,75,-2650],[100,66,-2850],[310,59,-3100],[-240,54,-3310],[-400,49,-3570],[30,45,-3780],
      [350,43,-4020],[200,48,-4250],[-300,56,-4440],[-390,64,-4700],[120,72,-4900],[390,79,-5120],
      [210,84,-5380],[-270,88,-5570],[-340,83,-5810],[170,75,-6020],[290,65,-6260],[-200,57,-6470],
      [-330,48,-6720],[130,40,-6940],[240,35,-7180],[-90,31,-7430],[0,30,-7710],[0,30,-8020],
    ]),
  },
];

export const ENDURANCE_DOWNHILL_STAGES: readonly StageDefinition[] = [
  {
    id: 'cedar-descent', number: 'DH07', name: '苍杉长降', english: 'CEDAR DESCENT', level: '耐力', downhill: true,
    description: '苍翠杉林中的超长柏油速降，落差 540 米。宽幅长弯与密集 S 弯交错，沿途不断换向，收身加速后及时站起控速。',
    roadWidth: 12, grip: 1.28, goldSpeed: 18, surface: '细粒柏油', surfaceCode: 'ASPHALT', weather: '15°C 山风',
    theme: { sky: '#789ca7', horizon: '#dce1c7', fog: '#b1c6b8', road: '#657471', shoulder: '#83817a', ground: '#627f63', rock: '#839385', trees: '#3c6150', density: 0.72 },
    points: mountainRoad([
      [0,360],[0,40],[230,-210],[-120,-440],[-330,-650],[80,-860],[360,-1080],[-70,-1300],
      [-390,-1530],[-230,-1770],[270,-1970],[430,-2210],[20,-2420],[-350,-2640],[-440,-2900],
      [30,-3100],[380,-3330],[180,-3570],[-280,-3780],[-420,-4030],[-10,-4250],[420,-4460],
      [500,-4720],[40,-4930],[-340,-5150],[-210,-5410],[280,-5620],[400,-5870],[-50,-6090],
      [-400,-6320],[-260,-6570],[190,-6780],[390,-7020],[70,-7260],[-260,-7490],[0,-7780],[0,-8110],
    ], 540),
  },
  {
    id: 'terrace-descent', number: 'DH08', name: '天梯十八折', english: 'TERRACE SWITCHBACKS', level: '专家', downhill: true,
    description: '沿山体台阶盘旋而下的技术长降，落差 640 米。成组回头弯之间插入反向连接弯，窄路全程考验脚刹和低位刹滑。',
    roadWidth: 11.4, grip: 1.2, goldSpeed: 17, surface: '山路柏油', surfaceCode: 'ASPHALT', weather: '13°C 薄云',
    theme: { sky: '#8cabb5', horizon: '#e7ddc1', fog: '#bdc8b6', road: '#6c7272', shoulder: '#83817a', ground: '#84926b', rock: '#969b88', trees: '#577559', density: 0.42 },
    points: mountainRoad([
      [0,360],[0,40],[260,-210],[590,-380],[650,-590],[230,-720],[-350,-860],[-590,-1080],
      [-400,-1290],[160,-1420],[560,-1600],[630,-1830],[120,-1970],[-440,-2120],[-610,-2360],
      [-180,-2520],[340,-2680],[490,-2900],[180,-3120],[-320,-3300],[-570,-3530],[-350,-3760],
      [190,-3910],[560,-4080],[620,-4330],[80,-4490],[-470,-4660],[-610,-4900],[-90,-5070],
      [450,-5250],[550,-5500],[80,-5670],[-390,-5870],[-480,-6120],[-100,-6340],[210,-6590],[0,-6870],[0,-7210],
    ], 640),
  },
];
