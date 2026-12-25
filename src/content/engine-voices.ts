import { motors, velocityMotors, type EngineSound } from './powertrains';

// Audio targets only. Idle, shift point, exhaust resonance and brightness are
// estimates where no specification is available. See docs/driving-feedback.md.
export interface EngineVoice {
  idle: number;
  limit: number;
  induction: 'na' | 'turbo' | 'blower';
  resonance: number;
  brightness: number;
  pattern: 'even' | 'cross' | 'odd' | 'unequal' | 'quad' | 'rotary';
  pulses: number;
}

const events: Record<EngineSound['name'], number> = {
  '单缸': 1, '双缸': 2, V2: 2, '直三': 3, '直四': 4, '直五': 5, '直六': 6,
  '水平对置四缸': 4, '水平对置六缸': 6, V6: 6, V8: 8, '高转 V8': 8,
  V10: 10, V12: 12, W16: 16, '柴油直六': 6, '双转子': 4, '电机': 0,
};

// Key by the shared chassis tune. A Velocity car can borrow a different car's
// body, and liveries need not have the same ID as their engine.
const catalogue = { ...motors, ...velocityMotors };
const voices = new Map<EngineSound, EngineVoice>();
function tune(id: keyof typeof catalogue, idle: number, limit: number, induction: EngineVoice['induction'],
  resonance: number, brightness: number, pattern: EngineVoice['pattern'] = 'even') {
  const { engineSound } = catalogue[id];
  voices.set(engineSound, { idle, limit, induction, resonance, brightness, pattern, pulses: events[engineSound.name] });
}

export function engineVoice(sound: EngineSound) {
  const voice = voices.get(sound);
  if (!voice) throw new Error('Missing combustion car voice: ' + sound.name);
  return voice;
}

// Road cars. RPM at idle and at the top of each gear, induction, exhaust
// resonance in Hz, upper harmonic strength (0–1), optional pulse pattern.
tune('a6l', 680, 6500, 'turbo', 155, .19);
tune('a7', 720, 6500, 'turbo', 185, .27);
tune('rxvision', 740, 9150, 'turbo', 286, 0.47, 'rotary');
tune('tz3', 750, 6100, 'na', 200, 0.489, 'odd');
tune('z8coupe', 760, 7000, 'na', 237, 0.508, 'cross');
tune('f12cilindri', 770, 9500, 'na', 324, 0.527);
tune('bristolfighter', 780, 6100, 'na', 227, 0.546, 'odd');
tune('supraa90', 790, 7000, 'turbo', 264, 0.565);
tune('f12berlinetta', 800, 8700, 'na', 326, 0.584);
tune('vipergts', 810, 6400, 'na', 263, 0.603, 'odd');
tune('peugeot907', 820, 7300, 'na', 300, 0.622);
tune('sagaris', 830, 7800, 'na', 325, 0.641);
tune('ferrariroma', 840, 7500, 'turbo', 324, 0.66, 'cross');
tune('db7zagato', 850, 7000, 'na', 318, 0.679);
tune('devongtx', 860, 6600, 'na', 314, 0.698, 'odd');
tune('one77', 870, 7500, 'na', 351, 0.717);
tune('z4e86', 880, 8000, 'na', 376, 0.736);
tune('alfa8c', 890, 7500, 'na', 369, 0.755);
tune('slrmclaren', 900, 7000, 'blower', 363, 0.774, 'cross');
tune('corvettec7', 910, 6600, 'na', 359, 0.793, 'cross');
tune('m4', 750, 7200, 'turbo', 270, .57);
tune('amggt', 740, 7000, 'turbo', 145, .51, 'cross');
tune('p911', 750, 7500, 'turbo', 315, .55);
tune('gtr', 780, 7100, 'turbo', 205, .54);
tune('f458', 1000, 9000, 'na', 640, .94);
tune('aventador', 950, 8500, 'na', 540, .85);
tune('p1', 950, 8500, 'turbo', 430, .73);
tune('veyron', 700, 6500, 'turbo', 135, .29, 'quad');
tune('jeskoabsolut', 950, 8500, 'turbo', 345, .76);
tune('jesko', 980, 8500, 'turbo', 390, .81);
tune('chiron', 750, 6700, 'turbo', 155, .35, 'quad');
tune('huayra', 800, 6500, 'turbo', 215, .43);
tune('p918', 1050, 9150, 'na', 585, .93);
tune('f40', 1000, 7750, 'turbo', 335, .77);
tune('rx7fd', 850, 8000, 'turbo', 425, .86, 'rotary');
tune('gallardo', 900, 8200, 'na', 440, .79);
tune('sesto', 1050, 8500, 'na', 565, .94, 'odd');
tune('agera', 900, 8250, 'turbo', 230, .64, 'cross');
tune('nsx90', 800, 8000, 'na', 470, .75);
tune('sl300', 700, 6500, 'na', 205, .53);
tune('zproto', 780, 7000, 'turbo', 235, .46);
tune('rx7fc', 800, 7500, 'turbo', 360, .8, 'rotary');
tune('centenario', 1000, 8600, 'na', 595, .9);
tune('amgone', 1600, 11000, 'turbo', 620, .88);
tune('one1', 920, 8250, 'turbo', 245, .69, 'cross');
tune('cayman', 850, 8000, 'na', 410, .74);
tune('turbo930', 900, 6800, 'turbo', 215, .58);
tune('vulcan', 1100, 8000, 'na', 465, .98);
tune('veneno', 1050, 8500, 'na', 625, .96);
tune('r8', 850, 8700, 'na', 495, .82, 'odd');
tune('m570s', 850, 8500, 'turbo', 405, .67);

// Track, special editions and concepts. Race shift targets vary with setup.
tune('amggt3', 1250, 7500, 'na', 165, .86, 'cross');
tune('gt3rs', 900, 9000, 'na', 555, .95);
tune('gt3r', 1500, 9250, 'na', 685, 1);
tune('ae86', 1450, 9500, 'na', 545, .97);
tune('m4clubsport', 900, 7200, 'turbo', 315, .72);
tune('huracan', 950, 8500, 'na', 550, .88, 'odd');
tune('f296', 1350, 8000, 'turbo', 585, .94);
tune('r35zero', 850, 7100, 'turbo', 245, .68);
tune('z4gt3', 1300, 8500, 'na', 255, .89, 'cross');
tune('senna', 1000, 8250, 'turbo', 455, .84);
tune('a3sport', 850, 6800, 'turbo', 265, .49);
tune('mustanggt3', 1250, 8000, 'na', 195, .91, 'cross');
tune('r8lms', 1350, 8500, 'na', 595, .97, 'odd');
tune('m4gt3', 1200, 7500, 'turbo', 375, .84);
voices.set(motors.m4gaha.engineSound, engineVoice(motors.m4gt3.engineSound));
tune('hevo2', 1400, 8500, 'na', 650, .99, 'odd');
tune('nismogt3', 1150, 7200, 'turbo', 295, .78);
tune('fvision75', 1350, 9000, 'turbo', 585, .9);
tune('fvision', 1450, 9000, 'turbo', 645, .97);
tune('z06gt3', 1350, 8500, 'na', 510, .95);
tune('rcfgt3', 1150, 7700, 'na', 250, .83, 'cross');
tune('m720gt3', 1200, 8000, 'turbo', 475, .83);
tune('bentleygt3', 1050, 7000, 'turbo', 160, .69, 'cross');
tune('vantagegt3', 1150, 7250, 'turbo', 190, .79, 'cross');
tune('grgt3', 1200, 8000, 'turbo', 275, .81);
tune('kz1r', 1150, 7500, 'na', 235, .79, 'cross');
tune('exigegt3', 1250, 8500, 'blower', 480, .84);
tune('xkrgt3', 1050, 7000, 'blower', 175, .72, 'cross');
tune('c7gt3r', 1100, 7000, 'na', 155, .88, 'cross');
tune('scg003c', 1300, 7750, 'turbo', 355, .83);
tune('venturigt3', 1100, 7400, 'turbo', 290, .76);
tune('tlxgt', 1150, 7400, 'turbo', 310, .74);
tune('b6gt3', 1050, 7000, 'blower', 205, .72, 'cross');
tune('mcgt3', 1300, 8200, 'na', 335, .85, 'cross');
tune('slsgt3', 1200, 7500, 'na', 185, .82, 'cross');
tune('vipergt3r', 1050, 6500, 'na', 175, .76, 'odd');
tune('rs01', 1250, 7300, 'turbo', 320, .81);
tune('f488gt3', 1250, 8000, 'turbo', 505, .89);
tune('morgangt3', 1100, 7200, 'na', 225, .78, 'cross');

// Velocity imports and off-road vehicles.
tune('f12022', 4000, 12500, 'turbo', 790, .98);
tune('jetv8', 950, 6800, 'blower', 145, .71, 'cross');
tune('r35nismo', 800, 7100, 'turbo', 225, .62);
tune('laferrari', 1000, 9250, 'na', 675, .92);
tune('countach', 950, 8700, 'na', 575, .87);
tune('svj', 1000, 8700, 'na', 650, .96);
tune('rs992', 900, 9000, 'na', 555, .95);
tune('g63', 680, 6500, 'turbo', 125, .52, 'cross');
tune('defender', 700, 6500, 'turbo', 180, .31);
tune('landcruiser', 650, 6000, 'turbo', 150, .24);
tune('wrangler', 700, 6600, 'na', 170, .36);
tune('wrangler318', 740, 6600, 'na', 185, .41);
tune('bronco', 720, 6200, 'turbo', 165, .38);
tune('broncor', 1000, 6500, 'turbo', 230, .68);
tune('jimny', 800, 6500, 'na', 255, .43);

// Fictional cars follow the in-game engine and intended use.
tune('swift', 800, 7100, 'na', 290, .48);
tune('falcon', 950, 7500, 'turbo', 285, .68);
tune('comet', 900, 7600, 'turbo', 265, .64);
tune('nomad', 700, 6200, 'turbo', 165, .33);
tune('thunder', 760, 6500, 'na', 135, .62, 'cross');
tune('vortex', 950, 8600, 'na', 465, .79);
tune('summit', 720, 4400, 'turbo', 125, .36);
tune('neon', 850, 7600, 'turbo', 310, .58);
tune('coast', 750, 6900, 'turbo', 205, .38);
tune('relay', 800, 6700, 'turbo', 235, .44);
tune('pulse', 1250, 8900, 'na', 525, .93);
tune('kite', 3000, 12000, 'turbo', 710, .95);
tune('chisel', 1250, 8200, 'na', 435, .87);
tune('quartz', 1000, 7400, 'turbo', 215, .73, 'unequal');
tune('anvil', 950, 7200, 'blower', 180, .7, 'cross');
tune('laurel', 850, 7200, 'na', 255, .62);
tune('clipper', 1200, 8750, 'na', 625, .93);
tune('spire', 1300, 8700, 'turbo', 445, .94);
tune('mammoth', 650, 3200, 'turbo', 95, .5);
tune('oryx', 850, 7200, 'na', 345, .59);
tune('aero', 750, 6600, 'turbo', 150, .37, 'cross');
tune('ridge', 730, 4600, 'turbo', 130, .4);
tune('titan', 1150, 8000, 'blower', 155, .89, 'cross');
tune('ibex', 850, 6600, 'turbo', 230, .47);
tune('bison', 780, 6800, 'na', 165, .58, 'cross');
tune('lynx', 1200, 8500, 'turbo', 325, .65);
tune('fennec', 1250, 8800, 'turbo', 375, .72);
tune('mantis', 1100, 8000, 'turbo', 270, .57);
tune('viper', 1350, 9100, 'turbo', 420, .79);
tune('scorpion', 900, 6500, 'na', 205, .55);
tune('raptor', 950, 7600, 'blower', 185, .75, 'cross');
tune('gecko', 1150, 8450, 'na', 310, .63);
tune('behemoth', 700, 4000, 'turbo', 105, .42);
tune('cobra', 850, 6400, 'turbo', 190, .51);
tune('wildcat', 1300, 8900, 'turbo', 395, .74);
tune('atlas', 680, 4200, 'turbo', 115, .31);
tune('strata', 740, 6800, 'turbo', 160, .47, 'cross');
