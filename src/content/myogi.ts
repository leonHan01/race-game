import { mountainRoad } from './road-curve';
import type { StageDefinition } from './stages';

// Original downhill layout inspired by the southern cliffs along Gunma Route 196.
export const MYOGI: StageDefinition = {
  id: 'myogi', number: '25', name: '妙义山下坡', english: 'MT. MYOGI', level: '进阶',
  description: '从日本群马的中之岳神社出发，沿县道 196 号穿过锯齿岩峰下的密林。山腰向右折返，出隧道后减速准备左发夹弯。',
  roadWidth: 12.6, grip: 1.23, goldSpeed: 26, surface: '山道沥青', surfaceCode: 'ASPHALT', weather: '21°C 晴',
  mountainPass: { route: '196', signs: [
    [140, '中之嶽神社', 'Nakanotake Shrine'],
    [685, 'さくらの里', 'Sakura no Sato'],
    [1390, '妙義山', 'Mt. Myogi'],
    [2090, 'この先 急カーブ', 'Hairpin ahead'],
    [3430, '出口先 左急カーブ', 'Sharp left after tunnel'],
    [5010, '道の駅みょうぎ', 'Michi-no-Eki Myogi'],
  ] },
  scenery: { trees: 'broadleaf', mountains: 'peak' },
  theme: { sky: '#478bc2', horizon: '#f1eedb', fog: '#aec7d4', road: '#73767a', shoulder: '#90918a',
    ground: '#688149', rock: '#84837c', trees: '#386a39', density: .84 },
  points: mountainRoad([
    // Contour the cliff in a series of short linked bends.
    [0,360],[0,202],[0,59],[49,-53],[161,-116],[205,-215],[160,-310],
    [52,-368],[14,-461],[69,-562],[199,-610],[332,-636],[406,-722],
    [387,-827],[286,-893],[146,-910],[19,-931],[-81,-983],[-122,-1085],
    [-77,-1182],[52,-1235],[215,-1224],[324,-1259],[381,-1356],[350,-1465],
    // Wrap around the west spur and open into the traverse.
    [233,-1526],[77,-1535],[-52,-1543],[-108,-1567],[-130,-1616],[-108,-1665],
    [-55,-1684],[53,-1691],[186,-1694],[301,-1739],[339,-1842],[296,-1948],
    [171,-2014],[68,-2101],[54,-2231],[136,-2336],[275,-2372],[425,-2369],[645.5,-2369],
    // A late left hairpin and a narrowing S lead to the final view of the cliffs.
    [745,-2371],[855,-2374],[908,-2397],[927,-2440],[907,-2485],[856,-2504],
    [746,-2506],[643.5,-2507],[423,-2513],
    [307,-2540],[245,-2647],[256,-2772],[338,-2861],[352,-2956],[291,-3033],
    [173,-3084],[113,-3182],[113,-3310],[113,-3480],
  ], 280, 5200),
};
