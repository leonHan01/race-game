import { mountainRoad } from './road-curve';
import type { StageDefinition } from './stages';

// Original descent inspired by the southern approach to Mt. Akagi on Gunma Route 4.
export const AKAGI: StageDefinition = {
  id: 'akagi', number: '24', name: '赤城山下坡', english: 'MT. AKAGI', level: '进阶',
  description: '从日本群马的新坂平沿县道 4 号下山。两个发夹弯先右后左，过桥后是林间高速 S 弯。出隧道就减速，准备向左折返。',
  roadWidth: 14.4, grip: 1.26, goldSpeed: 28, surface: '细粒沥青', surfaceCode: 'ASPHALT', weather: '17°C 初夏薄云',
  mountainPass: { route: '4', signs: [
    [155, '赤城山', 'Mt. Akagi'],
    [365, '連続急カーブ', 'Hairpins ahead'],
    [1390, '赤城白樺ライン', 'Akagi Shirakaba Line'],
    [4320, '出口先 左急カーブ', 'Sharp left after tunnel'],
    [5990, '前橋方面', 'Maebashi'],
  ] },
  scenery: { trees: 'broadleaf', mountains: 'peak' },
  theme: { sky: '#6195be', horizon: '#ffedce', fog: '#b1c8c7', road: '#60656d', shoulder: '#8a8982',
    ground: '#779056', rock: '#757e7a', trees: '#448351', density: .72 },
  points: mountainRoad([
    // A summit straight feeds the first pair of opposite hairpins.
    [0,360],[0,200],[0,40],[-28,-62],[-114,-122],[-244,-151],[-320,-168],
    [-371,-192],[-391,-236],[-371,-280],[-319,-300],[-232,-310],[-106,-323],[0,-333],
    [66,-357],[93,-409],[70,-464],[7,-494],[-101,-512],[-275,-536],[-420,-572],
    // Longer, faster transitions along the wooded ridge.
    [-515,-656],[-530,-778],[-452,-878],[-293,-931],[-127,-948],[38,-1005],
    [121,-1120],[119,-1252],[27,-1366],[-120,-1444],[-194,-1559],[-162,-1689],
    [-48,-1761],[125,-1786],[301,-1773],[443,-1817],[513,-1938],[485,-2075],
    [353,-2177],[186,-2213],[22,-2276],[-64,-2400],[-44,-2539],[76,-2622],
    // Tunnel exit, late braking into a left hairpin, then the valley runout.
    [238,-2662],[389,-2685],[483,-2698],[542,-2723],[563,-2774],[540,-2824],
    [481,-2844],[378,-2859],[244,-2890],[141,-2969],[122,-3083],[190,-3190],
    [331,-3272],[402,-3397],[385,-3532],[282,-3650],[170,-3795],[150,-3970],[150,-4190],
  ], 420, 6200),
};
