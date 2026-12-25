import { MINI_STAGE } from './mini';
import type { StageDefinition } from './stages';

// Floor plan in metres, with the balcony to the north. The original GLB
// uses +Y up and -Z north. One 4.5 m car becomes a 52 mm scale model.
export const HOME_SCALE = 130;
const route = [
  // Study, outbound leg of the double passage through the hall.
  [-4.24,-2.24],[-4.24,-1.82],[-4.18,-1.43],[-3.91,-1.01],[-3.79,-.64],
  [-3.79,-.32],[-3.98,0],[-4.20,.30],[-4.24,.65],[-4.27,1.07],
  // Sweep under the main bed and exit between its foot and the fan.
  [-4.47,1.44],[-4.99,1.65],[-5.35,1.98],[-5.50,2.50],[-5.49,3.14],
  [-5.32,3.54],[-4.92,3.70],[-4.48,3.64],[-4.17,3.37],[-4.05,2.87],
  [-4.00,2.28],[-3.88,1.73],[-3.82,1.20],[-3.81,.73],[-3.65,.39],
  // Hall, second bedroom, through the bed frame to the balcony doors.
  [-3.24,.25],[-2.59,.25],[-1.89,.25],[-1.43,.34],[-1.25,.66],[-1.33,1.04],
  [-1.76,1.29],[-2.17,1.59],[-2.27,2.04],[-2.27,2.67],[-2.24,3.17],[-2.07,3.57],
  // Balcony, children's table, dining room and entrance.
  [-1.78,3.85],[-1.16,3.99],[-.48,3.94],[.07,3.78],[.56,3.74],[.96,4.05],
  [1.30,4.26],[1.73,4.17],[1.99,3.83],[2.02,3.31],[1.94,2.79],
  [1.79,2.24],[1.38,1.90],[1.34,1.53],[1.92,1.20],[2.39,.85],[2.52,.28],
  [2.48,-.54],[2.35,-1.25],[2.48,-2.09],[2.61,-2.84],[2.59,-3.59],
  // Kitchen hairpin and the return lane along the south wall of the hall.
  [2.42,-4.26],[2.08,-4.56],[1.48,-4.65],[.72,-4.65],[.03,-4.65],
  [-.30,-4.65],[-.55,-4.57],[-.64,-4.36],[-.55,-4.15],[-.30,-4.08],[.08,-4.09],[.78,-4.09],
  [1.44,-4.08],[1.79,-3.85],[1.89,-3.33],[1.78,-2.49],[1.76,-1.79],
  [1.49,-.99],[1.06,-.48],[.49,-.30],[-.17,-.24],[-.99,-.24],[-1.87,-.24],
  [-2.61,-.24],[-3.08,-.34],[-3.28,-.65],[-3.19,-1.02],[-3.00,-1.36],
  // Pass beneath the computer desk, then wrap behind the office chair.
  [-2.71,-1.83],[-2.60,-2.32],[-2.91,-2.62],[-3.35,-2.81],[-3.83,-2.90],[-4.12,-2.71],
];

export const HOME_STAGE: StageDefinition = {
  ...MINI_STAGE, id: 'mini-home', number: 'M2', name: '全屋穿梭', english: 'HOME GP',
  description: '从书房发车，钻过两张床，穿越阳台与餐桌，在厨房折返，沿过道回到电脑桌下。',
  surface: '木地板与地砖', jumps: undefined, overpass: undefined,
  points: route.map(([x, north]) => ({ x: x * HOME_SCALE, y: 0, z: -north * HOME_SCALE })),
};
