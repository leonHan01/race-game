import { mountainRoad } from './road-curve';
import type { StageDefinition } from './stages';

// Original point-to-point layout inspired by the Haruna–Ikaho road in Gunma.
// Keep short, evenly spaced controls around each apex to round the inside rail.
export const AKINA: StageDefinition = {
  id: 'akina', number: '23', name: '秋名山下坡', english: 'MT. AKINA', level: '专家',
  description: '日本群马，沿县道 33 号穿过红枫林。山腰五连发夹弯左右交替，出弯别急着踩满油门，把车留在下一弯的外侧。',
  roadWidth: 13.2, grip: 1.24, goldSpeed: 25, surface: '山道沥青', surfaceCode: 'ASPHALT', weather: '14°C 秋晴',
  mountainPass: { route: '33', signs: [
    [155, '秋名峠', 'Akina Pass'],
    [2110, '連続急カーブ', 'Hairpins ahead'],
    [5360, '伊香保温泉', 'Ikaho Onsen'],
  ] },
  scenery: { trees: 'broadleaf', mountains: 'peak' },
  theme: { sky: '#6387a7', horizon: '#ffe0b6', fog: '#ccc0ad', road: '#62646a', shoulder: '#89847b',
    ground: '#867b4e', rock: '#80786e', trees: '#af4c28', density: .78 },
  points: mountainRoad([
    // Summit straight, braking right, then across the ravine.
    [0,360],[0,180],[0,25],[32,-62],[114,-106],[238,-119],[326,-153],[358,-223],
    [326,-298],[227,-341],[65,-360],[-97,-395],[-175,-462],[-176,-553],[-113,-646],
    [-108,-748],[-185,-847],[-321,-904],[-400,-963],[-397,-1041],[-319,-1086],
    [-188,-1115],[-65,-1150],[36,-1184],[117,-1200],
    // Five alternating switchbacks, each with a different radius and run-up.
    [171,-1218],[192,-1262],[172,-1305],[122,-1324],[44,-1330],[-31,-1336],[-84,-1343],
    [-125,-1361],[-141,-1400],[-123,-1439],[-78,-1454],[-8,-1455],[89,-1465],[165,-1476],
    [215,-1499],[234,-1542],[211,-1588],[161,-1606],[90,-1609],[13,-1614],[-36,-1621],
    [-72,-1638],[-87,-1673],[-72,-1708],[-33,-1725],[23,-1731],[99,-1737],[158,-1746],
    [200,-1766],[215,-1805],[195,-1846],[148,-1863],[77,-1866],
    // Accelerate out of the final hairpin, then two linked S bends into Ikaho.
    [-42,-1881],[-196,-1904],[-291,-1962],[-314,-2058],[-255,-2156],[-145,-2197],
    [-52,-2263],[-54,-2363],[-144,-2467],[-174,-2570],[-123,-2681],[7,-2770],
    [103,-2870],[119,-3013],[119,-3190],
  ], 360, 5600),
};
