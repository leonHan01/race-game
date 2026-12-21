import { mountainRoad } from './road-curve';
import type { StageDefinition } from './stages';

export const MTB_STAGE: StageDefinition = {
  id: 'fir-trail', bikeTrail: true, trailRoughness: 1, number: 'MTB01', name: '杉岭林道', english: 'FIR RIDGE', level: '进阶',
  description: '沿橙色赛道带穿过松林。树根从路边斜伸进弯道，找准空隙绕过石群，再越过三处土坡。',
  roadWidth: 5.6, grip: 1.04, goldSpeed: 16, surface: '林间土路', surfaceCode: 'LOOSE DIRT', weather: '15°C 晴',
  scenery: { trees: 'conifer' },
  theme: { sky: '#6593ab', horizon: '#ffebce', fog: '#becfc1', road: '#be8c60', shoulder: '#93774e',
    ground: '#708153', rock: '#76796d', trees: '#365849', density: .62 },
  points: mountainRoad([
    [0,0],[0,-95],[12,-175],[65,-246],[155,-281],[196,-339],[174,-402],
    [79,-451],[-30,-465],[-112,-503],[-136,-565],[-88,-614],[24,-633],[142,-661],
    [180,-720],[142,-783],[37,-827],[-58,-887],[-95,-961],[-61,-1020],[40,-1061],
    [139,-1112],[154,-1175],[99,-1230],[0,-1275],[-61,-1335],[-66,-1415],[-66,-1525]
  ], 360, 2400),
  jumps: [
    { distance: 135, height: 1.55, approach: 10, landing: 13 },
    { distance: 635, height: 1.4, approach: 11, landing: 14 },
    { distance: 1790, height: 1.65, approach: 12, landing: 15 },
  ],
};

export const MTB_STAGES: readonly StageDefinition[] = [
  MTB_STAGE,
  {
    id: 'prairie-trail', bikeTrail: true, trailRoughness: .48, number: 'MTB02', name: '风车草坡', english: 'WINDMILL RUN', level: '入门',
    description: '宽阔的压实土路穿过草坡，两组缓弯之间留有长直道。先练习收身加速，再试着从小土坡平稳落地。',
    roadWidth: 7.2, grip: 1.22, goldSpeed: 17, surface: '压实土路', surfaceCode: 'HARDPACK', weather: '21°C 晴',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#70b3da', horizon: '#fff1ba', fog: '#c3dbcd', road: '#d3b071', shoulder: '#af995e',
      ground: '#85a956', rock: '#898c71', trees: '#497845', density: .18 },
    points: mountainRoad([
      [0,0],[0,-125],[14,-252],[75,-380],[143,-504],[162,-640],[133,-758],
      [58,-862],[-33,-953],[-92,-1070],[-104,-1200],[-61,-1323],[-8,-1440],[0,-1560],[0,-1680],
    ], 165, 1650),
    jumps: [{ distance: 545, height: 1.05, approach: 11, landing: 15 }],
  },
  {
    id: 'mesa-trail', bikeTrail: true, trailRoughness: 1.16, number: 'MTB03', name: '红崖折返', english: 'RED BLUFF', level: '技术',
    description: '狭窄的红土路沿岩壁连续折返。弯前先减速，在碎石堆之间找出弯路线，等车身摆正再蹬车。',
    roadWidth: 5.2, grip: .94, goldSpeed: 14, surface: '红土碎石', surfaceCode: 'LOOSE DIRT', weather: '32°C 干燥',
    scenery: { mountains: 'mesa' },
    theme: { sky: '#77a7be', horizon: '#ffc483', fog: '#dfac8a', road: '#c76f43', shoulder: '#9f5436',
      ground: '#aa7354', rock: '#904330', trees: '#86723e', density: .045 },
    points: mountainRoad([
      [0,0],[0,-100],[22,-180],[95,-225],[195,-235],[257,-260],[275,-310],[249,-358],
      [171,-381],[65,-384],[-35,-383],[-105,-410],[-121,-462],[-89,-509],[-8,-528],
      [92,-530],[187,-544],[242,-581],[242,-638],[187,-673],[86,-681],[-18,-679],
      [-92,-700],[-128,-750],[-120,-811],[-70,-864],[24,-910],[108,-948],[144,-1015],[144,-1110],
    ], 335, 2150),
    jumps: [{ distance: 625, height: 1.15, approach: 11, landing: 14 }],
  },
  {
    id: 'dune-trail', bikeTrail: true, trailRoughness: .92, number: 'MTB04', name: '金沙飞坡', english: 'DUNE AIR', level: '飞跃',
    description: '沙丘之间串起七座跳台，后半程连续两跳。看准橙色赛道带的方向，起跳前摆正车头，落地再加速。',
    roadWidth: 6.6, grip: .98, goldSpeed: 18, surface: '沙丘浮土', surfaceCode: 'LOOSE DIRT', weather: '29°C 晴',
    scenery: { mountains: 'mesa' },
    theme: { sky: '#398ac7', horizon: '#ffe3a9', fog: '#e7be8c', road: '#c78849', shoulder: '#e3a861',
      ground: '#e6b066', rock: '#b66538', trees: '#758545', density: .01 },
    points: mountainRoad([
      [0,0],[0,-120],[0,-235],[37,-346],[132,-429],[244,-495],[329,-586],[348,-699],
      [320,-814],[252,-921],[184,-1028],[127,-1130],[125,-1241],[178,-1347],[266,-1439],
      [350,-1532],[392,-1640],[392,-1760],[392,-1880],[392,-2000],[392,-2120],
    ], 310, 2300),
    jumps: [
      { distance: 155, height: 1.25, approach: 10, landing: 14 },
      { distance: 400, height: 1.45, approach: 11, landing: 15 },
      { distance: 860, height: 1.65, approach: 12, landing: 16 },
      { distance: 1080, height: 1.9, approach: 13, landing: 17 },
      { distance: 1565, height: 1.5, approach: 11, landing: 15 },
      { distance: 1995, height: 1.4, approach: 11, landing: 14 },
      { distance: 2110, height: 1.85, approach: 12, landing: 17 },
    ],
  },
  {
    id: 'harvest-trail', bikeTrail: true, trailRoughness: .76, number: 'MTB05', name: '麦田越野', english: 'HARVEST XC', level: '越野',
    description: '田埂路穿过三段短上坡。绕过深色坑洼，下坡积攒速度，上坡按住 F 站起来蹬车。',
    roadWidth: 5.9, grip: 1.12, goldSpeed: 15, surface: '田间黏土', surfaceCode: 'CLAY', weather: '23°C 晴',
    scenery: { trees: 'broadleaf' },
    theme: { sky: '#88acc8', horizon: '#ffdb95', fog: '#dabe90', road: '#a5673d', shoulder: '#c98c51',
      ground: '#ca973b', rock: '#b38962', trees: '#77833b', density: .12 },
    // Three short climbs break up the descent. Heights are absolute metres.
    points: [
      [0,204,0],[0,189,-103],[34,171,-210],[109,156,-276],[197,161,-330],[250,167,-421],
      [252,154,-525],[206,138,-615],[119,122,-676],[24,111,-714],[-39,116,-795],
      [-53,123,-897],[-18,109,-990],[66,95,-1055],[151,81,-1111],[191,77,-1205],
      [165,83,-1303],[82,89,-1369],[-17,78,-1396],[-111,61,-1445],[-159,47,-1532],[-159,36,-1640],
    ].map(([x,y,z]) => ({ x,y,z })),
    jumps: [{ distance: 140, height: 1.2, approach: 11, landing: 14 }],
  },
  {
    id: 'frost-trail', bikeTrail: true, trailRoughness: .88, number: 'MTB06', name: '霜松长降', english: 'FROST PINES', level: '耐力',
    description: '从覆雪的松林一路降到山谷。雪面抓地弱，长弯后紧接反向弯，尽量在直道上完成减速。',
    roadWidth: 6.1, grip: .82, goldSpeed: 16, surface: '压实积雪', surfaceCode: 'SNOW', weather: '−6°C 晴',
    scenery: { trees: 'conifer' },
    theme: { sky: '#7195bc', horizon: '#f5e6dc', fog: '#d0deed', road: '#cedde6', shoulder: '#9bafc4',
      ground: '#e6eff5', rock: '#8191a4', trees: '#304e5c', density: .43 },
    points: mountainRoad([
      [0,0],[0,-124],[-17,-242],[-74,-361],[-166,-444],[-289,-495],[-399,-558],[-456,-659],
      [-431,-756],[-337,-813],[-208,-829],[-84,-868],[16,-947],[46,-1065],[11,-1178],
      [-77,-1274],[-189,-1345],[-242,-1442],[-205,-1531],[-101,-1579],[25,-1591],
      [143,-1630],[218,-1719],[222,-1828],[150,-1926],[42,-1982],[-79,-2032],
      [-165,-2118],[-182,-2228],[-121,-2334],[-16,-2406],[47,-2501],[52,-2625],[52,-2750],
    ], 525, 3800, 135),
    jumps: [
      { distance: 415, height: 1.25, approach: 12, landing: 15 },
      { distance: 1190, height: 1.4, approach: 12, landing: 16 },
      { distance: 1695, height: 1.5, approach: 12, landing: 15 },
      { distance: 2910, height: 1.35, approach: 11, landing: 15 },
    ],
  },
];

export const getMountainBikeStage = (id: unknown) => MTB_STAGES.find(stage => stage.id === id) ?? MTB_STAGE;
