import type { StageDefinition } from './stages';

// Window light in desk coordinates, also used for the baked window shadows.
export const DESK_SUN = { x: 100, y: 54, z: -31 };

// Keep the driving units unchanged. A 4.5 m car represents a roughly 16 mm toy
// on a desk roughly 1.15 m wide. The two book tunnels sit on straight sections.
export const DESK_VEHICLE_SCALE = 2;
export const MINI_STAGE: StageDefinition = {
  id: 'desktop', number: 'M1', name: '书桌大环线', english: 'DESKTOP GP', level: '标准',
  description: '冲上直尺跳台，跨过书堆立交桥，再从桥下穿回。按 C 可切换俯视角和斜上方视角。',
  roadWidth: 21.78, grip: 1.25, goldSpeed: 25, surface: '木纹桌面', surfaceCode: 'WOOD', weather: '午后 · 室内',
  theme: {
    sky: '#afdfff', horizon: '#fff3cd', fog: '#e3ded5', road: '#195677', shoulder: '#f6683b',
    ground: '#bb906a', rock: '#a66440', trees: '#5fa697', density: 0
  },
  venue: { kind: 'desk', margin: 44, height: 435, wall: '#aab7b4', structure: '#efe7d8', accent: '#db713b', light: '#ffebc9' },
  closed: true,
  overpass: { distance: 692, under: 1309, halfSpan: 26, ramp: 108, height: 13 },
  // A shorter downslope lets the toys lift off at the crest.
  jumps: [
    { distance: 174, approach: 38, landing: 22, height: 3.45 },
    { distance: 468, approach: 36, landing: 22, height: 3.6 },
    { distance: 1998, approach: 44, landing: 26, height: 4.9 },
  ],
  points: [
    [0, 0], [0, -65], [0, -135], [0, -196], [0, -239], [20, -274], [78, -300], [136, -277],
    [170, -213], [197, -160], [240, -140], [290, -140], [342, -140], [395, -140], [455, -140],
    [514, -167], [535, -228], [509, -292], [449, -314], [378, -290], [346, -239], [342, -192], [342, -140], [342, -85], [342, -30],
    [375, 14], [446, 42], [480, 102], [431, 164],
    [365, 164], [290, 164], [220, 164], [160, 154], [95, 108], [35, 93], [0, 54],
  ].map(([x, z]) => ({ x, y: 0, z })),
};

export const BOOK_TUNNELS = [
  { x: 0, z: -100, heading: 0, volumes: 2 },
  { x: 302, z: 164, heading: Math.PI / 2, volumes: 3 },
];
