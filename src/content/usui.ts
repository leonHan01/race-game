import { mountainRoad } from './road-curve';
import type { StageDefinition } from './stages';

// A compressed descent of the old Route 18 corridor from Karuizawa to Yokokawa.
export const USUI: StageDefinition = {
  id: 'usui', number: '26', name: '碓冰峠下坡', english: 'USUI PASS', level: '专家',
  description: '从轻井泽一侧沿旧国道 18 号下山。跟着递减的蓝白弯号牌穿过密林，出隧道后留意眼镜桥前的弯道，最后沿碓冰湖冲线。',
  roadWidth: 12.2, grip: 1.24, goldSpeed: 25, surface: '山道沥青', surfaceCode: 'ASPHALT', weather: '19°C 初秋薄云',
  mountainPass: { route: '18', signs: [
    [140, '碓氷峠', 'Usui Pass'],
    [1930, 'この先 急カーブ', 'Hairpins ahead'],
    [4160, '熊ノ平', 'Kumanotaira'],
    [4860, 'めがね橋', 'Megane Bridge'],
    [5980, '碓氷湖', 'Lake Usui'],
    [6380, '横川方面', 'Yokokawa'],
  ] },
  scenery: { trees: 'broadleaf', mountains: 'peak' },
  theme: { sky: '#689bc0', horizon: '#fff1d5', fog: '#b2c7c1', road: '#707375', shoulder: '#817d71',
    ground: '#749154', rock: '#777a6d', trees: '#46723b', density: .84 },
  points: mountainRoad([
    // Close, alternating bends under the upper canopy.
    [0,360],[0,190],[0,45],[-50,-49],[-141,-104],[-163,-187],[-97,-259],
    [16,-294],[73,-363],[46,-449],[-56,-508],[-111,-578],[-80,-673],
    [21,-717],[142,-705],[223,-738],[242,-823],[185,-893],[60,-931],
    [-99,-941],[-240,-957],[-321,-1010],[-350,-1093],[-309,-1189],[-202,-1245],
    // Switch back between two wooded spurs.
    [-66,-1263],[68,-1261],[154,-1265],[210,-1289],[232,-1336],[211,-1383],
    [159,-1405],[63,-1413],[-55,-1424],[-156,-1468],[-181,-1556],[-120,-1635],
    [-20,-1660],[96,-1651],[166,-1708],[155,-1804],[71,-1866],[-62,-1873],
    [-179,-1868],[-275,-1872],[-327,-1896],[-346,-1941],[-325,-1985],[-273,-2007],
    [-167,-2013],[-16,-2025],[109,-2078],[162,-2189],[113,-2306],[-10,-2369],
    // Cross the ridge, then turn into the old railway valley.
    [-137,-2392],[-248,-2440],[-279,-2535],[-220,-2619],[-100,-2644],[24,-2639],
    [119,-2708],[127,-2811],[57,-2899],[-59,-2938],[-132,-3004],[-145,-3115],
    [-145,-3255],[-145,-3410],[-91,-3515],[21,-3573],[112,-3641],[124,-3731],
    // The last pair of bends opens out beside the lake.
    [61,-3813],[-53,-3864],[-107,-3950],[-78,-4056],[14,-4120],[128,-4164],
    [181,-4252],[181,-4382],[181,-4525],[181,-4680],
  ], 370, 6600),
};

// Selected markers from the descending sequence, spaced to suit the shorter course.
export const USUI_CURVES = [
  [185, 184], [570, 166], [1100, 149], [1620, 131], [2555, 112], [2890, 93],
  [3770, 69], [4260, 58], [4610, 47], [5330, 32], [5820, 16], [6180, 1],
] as const;
