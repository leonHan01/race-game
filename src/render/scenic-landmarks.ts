import { ScenicModel } from './scenic-model';
import type { ScenicRoute } from './stage-moods';

const ivory = '#fff0cc', iron = '#394955', timber = '#794533', brass = '#e4ac4c', red = '#c4412a';
const ice = '#c4eaf9', teal = '#277c80', glass = '#315b72', stone = '#87766a', sand = '#d9874d';
const sides = [-1, 1], tau = Math.PI * 2;

function flag(m: ScenicModel, x: number, y: number, z: number, color: string, size = 1) {
  m.drum(iron, x, y + 2.5 * size, z, .09 * size, 5 * size);
  m.sail(color, [x, y + 5 * size, z], [x + 3.8 * size, y + 4.36 * size, z], [x, y + 3.37 * size, z]);
}

function windows(m: ScenicModel, x: number, y: number, z: number, count: number, pitch: number, c = '#ffbc61') {
  m.glow(.76);
  for (let i = 0; i < count; i++) {
    const a = x + (i - (count - 1) / 2) * pitch;
    m.box(c, a, y, z, pitch * .58, pitch * .65, .16);
    m.box(iron, a, y, z + .1, .1, pitch * .68, .12);
  }
  m.glow(0);
}

function fir(m: ScenicModel, x: number, z: number, h: number, c = '#244e41') {
  m.drum(timber, x, 0, z, h * .063, h);
  for (let i = 0; i < 3; i++) m.drum(c, x, h * (.35 + i * .21), z, h * (.27 - .05 * i), h * .55, 0, 7);
}

function house(m: ScenicModel, x: number, y: number, z: number, w: number, h: number, wall: string, roof: string) {
  m.box(wall, x, y + h / 2 - 2, z, w, h + 4, w * .7);
  m.sail(wall, [x - w / 2, y + h, z + w * .35], [x + w / 2, y + h, z + w * .35], [x, y + h + w * .29, z + w * .35], w * .7);
  for (const s of sides) m.box(roof, x + s * w * .27, y + h + w * .137, z, w * .65, .063 * w, w * .85, -s * .52);
  windows(m, x, y + h * .6, z + w * .35, 3, w * .265);
}

function clock(m: ScenicModel, y: number, z: number, r: number) {
  m.glow(.62);
  m.ball(ivory, 0, y, z, r, r, .21);
  m.glow(0);
  m.hoop(iron, 0, y, z + .14, r, .09 * r);
  m.beam(iron, [0, y, z + .3], [-.6 * r, y + .42 * r, z + .3], r * .062);
  m.beam(iron, [0, y, z + .3], [.37 * r, y + .68 * r, z + .3], r * .052);
}

function wheel(m: ScenicModel, x: number, y: number, z: number, r: number, spokes: number, c: string) {
  m.hoop(c, x, y, z, r, r * .055);
  m.hoop(c, x, y, z, r * .84, r * .036);
  for (let i = 0; i < spokes; i++) {
    const a = i * tau / spokes;
    m.beam(c, [x, y, z], [x + r * Math.cos(a), y + r * Math.sin(a), z], r * .026);
  }
}

function lookout(m: ScenicModel, w: number, h: number) {
  for (const s of sides) for (const q of sides) {
    m.beam(timber, [s * w * .64, -6, q * w * .5], [s * w * .4, h, q * w * .38], .36);
    m.beam(timber, [s * w * .52, 0, q * w * .45], [-s * w * .41, h, q * w * .38], .19);
  }
  m.box(timber, 0, h, 0, w + 3, .82, w + 2);
  for (const z of [-w / 2, w / 2]) {
    m.box(iron, 0, h + 2, z, w + 2, .14, .15);
    for (let i = -4; i <= 4; i++) m.box(iron, i * w / 8, h + 1, z, .13, 2, .13);
  }
}

function arch(m: ScenicModel, x: number, y: number, z: number, r: number, color: string, depth: number) {
  for (let j = 0; j < 13; j++) {
    const angle = Math.PI * (j + .5) / 13;
    m.box(j === 6 ? ivory : color, x + Math.cos(angle) * r, y + Math.sin(angle) * r, z, .3 * r, .32 * r, depth, angle + Math.PI / 2);
  }
}

// Each route builds just its own silhouette. Keep the same visual language
// across roadside, mountain, air and indoor courses, with no per-part draws.
export function scenicLandmark(id: ScenicRoute) {
  const m = new ScenicModel();
  switch (id) {
    case 'open-range':
      for (const [i, x] of [-67, 0, 56].entries()) {
        const y = [65, 92, 54][i], z = -i * 27, c = [red, teal, brass][i];
        m.float(3, i * 2);
        m.ball(c, x, y, z, 14, 17, 14);
        for (const dy of [-6, 2]) m.drum(ivory, x, y + dy, z, 14.1 - Math.abs(dy) * .14, 1.96, 14.1 - Math.abs(dy) * .14);
        m.drum(c, x, y - 15, z, 3.2, 11, 12);
        for (const s of sides) m.beam(timber, [x + s * 3, y - 20, z], [x + s * 2, y - 26, z], .18);
        m.box('#875030', x, y - 27, z, 5, 3.4, 5);
        m.glow(2); m.ball('#ff9a41', x, y - 22, z, .93, 1.94, .93); m.glow(0);
      }
      break;
    case 'granite-pass':
      for (let j = 0; j < 6; j++) m.ball(j % 2 ? '#858786' : '#5c666e', 0, .84 * j - 1, 0, 4 - j * .53, 1.1, 3 - j * .37);
      for (const x of [-2, 2]) m.beam(brass, [x, 2, 1], [0, 8, 0], .2);
      m.beam(brass, [0, 2, -2], [0, 8, 0], .2);
      m.box('#fa672b', 0, 8.4, 0, 1.65, 1.5, 1.3);
      m.ball(glass, 0, 8.55, .72, .5, .5, .2);
      flag(m, 2, 1, -2, '#ff6025', 2.4);
      break;
    case 'mud-flats':
      for (const x of [-6, -3, 0, 3, 6]) for (const z of [-3, 5]) m.drum(timber, x, 0, z, .25, 10);
      m.box('#865839', 0, 4.2, 0, 14, .51, 12);
      house(m, -1, 7.9, -1, 10, 2.5, '#8d6646', '#397674');
      for (let i = 0; i < 8; i++) m.box(timber, 5, 4.2 - .51 * i, 6 + .62 * i, 2.2, .26, .7);
      for (const x of [-6, -1]) m.drum(iron, x, 7, 5, .09, 6);
      for (let i = 0; i <= 10; i++) {
        const h = 9 - 1.5 * Math.sin(i * Math.PI / 10);
        m.beam(iron, [-6 + i * .5, h, 5], [-6 + i * .5, h - 2, 5], .042);
        m.ball(i % 2 ? ivory : red, -6 + i * .5, h, 5, .2, .2, .2);
      }
      break;
    case 'open-sky':
      for (let i = 0; i < 9; i++) m.ball('#536872', 22 * Math.cos(i * 2.4), -3, 18 * Math.sin(i * 2.4), 26, 16 + i % 3 * 4, 20);
      for (let i = 0; i < 5; i++) m.drum(i % 2 ? red : ivory, 0, 17 + i * 11, 0, 11 - i, 11, 10 - i, 16);
      m.drum(iron, 0, 67, 0, 9, 2);
      m.glow(3); m.drum('#ffdc7b', 0, 72, 0, 5.2, 9); m.glow(0);
      m.drum(red, 0, 79, 0, 8, 7, 1); m.drum(iron, 0, 85, 0, .4, 7);
      break;
    case 'hikari':
      m.box('#576978', 0, -.8, 0, 59, 3, 17);
      m.box('#b1977a', 0, .6, 43, 7, 1, 77);
      for (const x of [-24, 0, 24]) for (const z of [-6, 6]) m.drum(iron, x, -3, z, 1.2, 7);
      m.glow(.9);
      for (let j = -5; j <= 5; j++) m.box(ivory, 5 * j, 1, 8, .82, .92, .82);
      m.glow(0);
      for (const s of sides) m.beam(ivory, [s * 20, -4, 0], [0, 44, 0], 1.1);
      m.spin(0, 44, .085);
      m.glow(.55); wheel(m, 0, 44, 1, 36, 20, '#91def8');
      for (let i = 0; i < 20; i++) {
        const a = i * tau / 20;
        m.ball([red, brass, teal, '#f990b8'][i % 4], 36 * Math.cos(a), 44 + 36 * Math.sin(a), 1, 2.7, 2.7, 3.2, 6);
      }
      break;
    case 'tsukuba':
      for (const s of sides) {
        m.drum('#ca392b', s * 4.9, 4, 0, .57, 16);
        m.drum(iron, s * 4.9, .8, 0, .69, 3);
        m.drum(timber, s * 10, 3, -2, .7, 12);
        for (let j = 0; j < 7; j++) m.ball(j % 2 ? '#ffb6c4' : '#ffe2d7', s * 11 + 3.7 * Math.sin(j * 2), 9 + 2 * Math.sin(j), -2 + 3 * Math.cos(j * 2), 3.5, 2.6, 3.3);
      }
      m.box(red, 0, 9, 0, 14, .7, .86); m.box(red, 0, 11.7, 0, 16, 1.1, 1.3);
      m.box(iron, 0, 12.5, 0, 18, .62, 1.6);
      m.box('#75412c', 0, 10.2, .5, 1.8, 2.5, .35);
      break;
    case 'monza':
      for (let i = -2; i <= 2; i++) {
        const x = 12 * i;
        m.box('#b67650', x, 3, 0, 3.8, 16, 5);
        if (i < 2) arch(m, x + 6, 9, 0, 6, '#d49a66', 5);
        if (Math.abs(i) <= 1) m.box(['#167851', ivory, red][i + 1], x, 10, 2.61, 2.9, 9, .24);
      }
      m.box('#c68a61', 0, 16, 0, 53, 3, 5.6);
      m.box(ivory, 0, 17.8, 0, 54, .74, 6);
      break;
    case 'eifelring':
      m.box('#81796b', 0, 10, 0, 14, 30, 13);
      m.box(ivory, 0, 26, 0, 15, 9, 14);
      for (const s of sides) {
        m.drum(stone, s * 7, 9, 3, 2.6, 29);
        m.drum(iron, s * 7, 27, 3, 3.2, 9, 0);
      }
      clock(m, 26, 7.14, 3.1);
      m.drum('#354557', 0, 37, 0, 13, 14, 1, 4);
      flag(m, 0, 44, 0, red, 1.3);
      break;
    case 'red-mesa':
      for (const s of sides) {
        m.drum('#a44025', s * 17, 9, 0, 12, 37, 7, 7, s * .09);
        m.drum(sand, s * 17, 19, 0, 8.8, 3.5, 9.4, 7);
      }
      arch(m, 0, 20, 0, 16, '#bf5832', 13);
      m.box('#ce6731', 0, 37, 0, 33, 4, 14, -.05);
      break;
    case 'silverstone':
      m.box(iron, 0, 4, 0, 51, 17, 17);
      for (const s of sides) {
        m.box('#4784aa', s * 13, 14, 0, 26, 7, 19, s * .16);
        m.box('#d9e6f1', s * 14, 19, 0, 32, 1.6, 24, s * .19);
        m.box('#395aca', s * 14, 18, 12, 32, .8, .62, s * .19);
      }
      for (let j = -5; j <= 5; j++) m.box(ivory, j * 4.7, 10, 9.8, .38, 14, .45, .18);
      windows(m, 0, 6, 8.6, 13, 3.6, ice);
      break;
    case 'spa':
      house(m, 0, 0, 0, 21, 11, '#efe8cc', '#65382f');
      for (const s of sides) {
        fir(m, 15 * s, -4, 24);
        m.box(timber, 5 * s, 5, 7.6, .62, 13, .44);
        m.box(timber, 3.9 * s, 10, 7.6, .51, 12, .44, -.63 * s);
      }
      m.box(timber, 0, 8, 7.7, 21, .68, .5);
      for (let i = -4; i <= 4; i++) m.box(i % 2 ? ivory : red, i * 2, 3.9, 8, 2, 1, 3, .0, .18);
      break;
    case 'fuji-lake':
      m.box(stone, 0, -1, 0, 13, 5, 13);
      for (let i = 0; i < 5; i++) {
        const y = 1.5 + i * 5, width = 10 - i * 1.05;
        m.box(ivory, 0, y + 2, 0, width, 4, width);
        for (const s of sides) for (let j = -2; j <= 2; j++) {
          m.box(red, s * width / 2, y + 2, j * width / 4, .45, 4, .45);
          if (Math.abs(j) < 2) m.box(red, j * width / 4, y + 2, s * width / 2, .45, 4, .45);
        }
        for (const s of sides) {
          m.box(timber, 0, y + 1.65, s * width / 2, width * .45, 3.3, .16);
          m.box(timber, s * width / 2, y + 1.65, 0, .16, 3.3, width * .45);
          m.glow(.82);
          for (const q of sides) m.drum('#ff9952', s * (width * .5 + .62), y + 2.88,
            q * (width * .5 + .62), .32, 1.28, .32, 6);
          m.glow(0);
        }
        m.box(red, 0, y + 3.8, 0, width + 2, .6, width + 2);
        const eave = (width + 5) / Math.SQRT2, mid = (width + 1.8) / Math.SQRT2;
        m.drum('#172b3a', 0, y + 3.94, 0, eave, .22, eave, 4);
        m.drum('#3c5461', 0, y + 4.31, 0, eave, .52, mid, 4);
        m.drum('#293d4d', 0, y + 5.34, 0, mid, 1.54, (width - 2) / Math.SQRT2, 4);
      }
      m.drum(brass, 0, 31, 0, .36, 9, .08);
      for (let i = 0; i < 7; i++) m.drum(brass, 0, 28 + .8 * i, 0, 1.1 - .1 * i, .32);
      for (const s of sides) {
        m.drum(timber, s * 11, 2, 1, .6, 10);
        for (let j = 0; j < 5; j++) m.ball(j % 2 ? '#ffb8c4' : '#ffdfdf',
          s * 11 + 3 * Math.sin(j * 2.5), 7 + 1.6 * Math.sin(j), 1 + 3 * Math.cos(j * 2.5), 3.7, 2.6, 3.7, 7);
      }
      break;
    case 'fuji':
      // A broken snowline wraps the volcanic cone. The flat summit retains
      // a narrow dark rim even in the pale morning mist.
      for (const [y, h, r, t, c] of [[-12, 138, 185, 101, '#536d86'], [75, 37, 103, 62, '#8297ad'], [108, 31, 65, 29, '#fff3ed']] as const)
        m.drum(c, 0, y, 0, r, h, t, 28);
      for (let i = 0; i < 22; i++) {
        const a = i * tau / 22;
        m.beam(ice, [60 * Math.cos(a), 95, 60 * Math.sin(a)], [85 * Math.cos(a), 73 + 7 * Math.sin(i * 4), 85 * Math.sin(a)], 3 + i % 5);
      }
      m.drum('#b5c9d9', 0, 124, 0, 31, 2, 27, 28);
      break;
    case 'valley':
      house(m, -4, 0, 0, 13, 8, '#ebce94', '#ac4c2b');
      m.spin(5, 5, .42); wheel(m, 5, 5, 5, 5.8, 12, timber);
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12;
        m.box('#be7540', 5 + 5.7 * Math.cos(a), 5 + 5.7 * Math.sin(a), 5, .36, 1.65, 2, a);
      }
      break;
    case 'canyon':
      for (let i = -3; i <= 3; i++) {
        m.box(timber, i * 8, 6, 0, 1, 31, 5);
        if (i < 3) for (const s of sides) m.beam('#934729', [8 * i, 10 + s * 9, 2.8], [8 * i + 8, 10 - s * 9, 2.8], .34);
      }
      m.box(iron, 0, 21, 0, 58, 2, 7);
      for (const i of [-1, 0, 1]) {
        m.box(i ? '#9f4121' : brass, i * 14, 25, 0, 13, 6, 5.5);
        for (const s of sides) m.ball(iron, i * 14 + s * 4, 22, 2.7, 1, 1, .42);
      }
      break;
    case 'alpine':
      for (const s of sides) {
        m.drum(iron, s * 22, 12, 0, .72, 43 + s * 8);
        m.box(iron, s * 22, 33 + s * 4, 0, 5, .84, 4);
        m.beam(iron, [-22, 29, s], [22, 37, s], .12);
      }
      for (const x of [-10, 9]) {
        const y = 33 + x * 8 / 44;
        m.box(iron, x, y - 2, 0, .33, 4, .42);
        m.box(red, x, y - 6, 0, 6, 5, 5);
        m.box(glass, x, y - 5, 0, 6.2, 2.3, 5.2);
        m.box(ice, x, y - 3.55, 0, 6.5, .62, 5.3);
      }
      break;
    case 'meadow':
      house(m, -5, 0, -3, 20, 11, '#ae412b', iron);
      m.drum('#ded9be', 10, 6, -3, 4.5, 21);
      m.drum('#a64530', 10, 18.5, -3, 4.9, 4, .6);
      for (const x of [-11, -1, 9]) {
        m.ball(ivory, x, 1.8, 9, 2.5, 1.24, 1.12);
        m.ball('#362e2a', x + .8, 1.83, 9.6, 1, 1, .71);
        m.ball('#463534', x - 2.3, 2, 9, .83, .93, .93);
        for (const s of sides) for (const q of sides) m.box(timber, x + s * 1.4, .41, 9 + q * .59, .37, 1.8, .33);
      }
      break;
    case 'quarry':
      for (const s of sides) {
        m.box(iron, 13 + s * 5, 8, 0, 1.3, 28, 9);
        m.box(iron, s * 16, 3, 0, 1, 15, 4);
      }
      m.drum('#c67a22', 13, 21, 0, 4, 11, 12, 6);
      m.box(iron, -4, 11, 0, 40, 2, 6, .42);
      m.box(brass, -4, 11, 3.2, 40, 1, .54, .42);
      for (let i = -5; i <= 5; i++) m.ball('#574d47', -4 + i * 3.3, 13 + i * 1.48, 0, 1.55, 1.43, 2);
      break;
    case 'jade-serpent':
      for (let i = -4; i <= 4; i++) {
        const x = i * 3, height = 17 + 3 * Math.sin(i * 4) + Math.abs(i) * 2;
        m.drum('#526557', x, height / 2 - 3, 0, 5, height + 7, 3.5, 6);
        m.ball('#508641', x, height, 0, 3.8, 2.4, 3.9);
        if (Math.abs(i) < 3) {
          m.box(i % 2 ? '#87d9cf' : '#b2ece4', x, height / 2, 5, 3.13, height + 1, 1.6, 0, -.16);
          m.float(.32, i * 2);
          m.ball('#dafff5', x, 1, 7, 4, 1.5, 3);
          m.still();
        }
      }
      break;
    case 'frost-trail':
      for (const s of sides) {
        m.drum('#5a7792', s * 11, 5, 0, 6, 22, 4, 7, s * .15);
        m.drum(ice, s * 10, 16, 0, 4.8, 2, 3.8, 7);
        fir(m, s * 15, -4, 18 + 5 * s, '#42657a');
      }
      arch(m, 0, 9, 0, 10, '#829eae', 8);
      for (let i = -9; i <= 9; i++) {
        const top = 9 + Math.sqrt(100 - i * i), length = 4 + 5 * Math.cos(i * 4) ** 2;
        m.drum('#e1f5ff', i, top + 1.5, 0, 4.3, 1.7, 3.8, 7);
        m.drum(i % 2 ? '#86bfd6' : ice, i, top - length / 2, 4, .06, length, .76, 6);
      }
      break;
    case 'crescent-dunes':
      m.box('#dfae73', 0, 4, 0, 18, 14, 13);
      m.ball(brass, 0, 11, 0, 8.3, 8.3, 8.3);
      m.drum(brass, 0, 21, 0, .4, 6, 0);
      windows(m, 0, 6, 6.6, 4, 3.7);
      for (const s of sides) {
        m.drum(timber, s * 13, 6, 4, .75, 20, .46, 8, s * .12);
        for (let j = 0; j < 7; j++) {
          const a = j * tau / 7;
          m.beam('#548044', [s * 12, 16, 4], [s * 12 + 8 * Math.cos(a), 14 + 2 * Math.sin(j), 4 + 8 * Math.sin(a)], .92);
        }
      }
      break;
    case 'aurora-ring':
      for (const [i, x] of [-13, 0, 13].entries()) {
        const h = i === 1 ? 14 : 8;
        m.drum('#6f8fa8', x, h / 2 - 2, 0, 2, h + 4, 1.2);
        m.drum('#d5e9ef', x, h, 0, 1.2, 4, h * .57, 14, .56);
        m.beam(iron, [x, h, 0], [x - 5, h + 7, 0], .26);
        m.glow(1.6); m.ball('#60f9d4', x - 5, h + 7, 0, .73, .73, .73); m.glow(0);
      }
      break;
    case 'hangar':
      for (const s of sides) {
        m.box(brass, 0, 20, s * 1.8, 26, 1, 1);
        for (let i = -6; i <= 6; i++) {
          m.box(iron, i * 2, 20, s * 2.32, .62, 1.1, .08, .46);
          m.beam(brass, [i * 2 - 1, 20, s * 1.8], [i * 2, 23, s * 1.8], .15);
          m.beam(brass, [i * 2 + 1, 20, s * 1.8], [i * 2, 23, s * 1.8], .15);
        }
        m.box(iron, 0, 23, s * 1.8, 27, .65, 1);
        m.beam(iron, [2 + s * 1.3, 19, 0], [2 + s * .6, 14, 0], .12);
      }
      m.box('#bf6423', 2, 19, 0, 5, 2.5, 5);
      m.box(brass, 2, 14, 0, 2, 1.6, 1.4);
      m.hoop(iron, 2, 12.2, 0, 1, .26);
      m.glow(1.7);
      for (const s of sides) m.box('#ffae48', 2, 19, s * 2.54, 3, .38, .14);
      break;
    case 'dome':
      m.box(iron, 0, 16, 0, 12, 6, 7);
      for (const s of sides) {
        for (const q of sides) {
          m.box(iron, s * 4, 20, q * 3, .3, 4, .3);
          m.glow(1.4);
          m.box('#5cdfff', 0, 16 + q * 3, s * 3.55, 12.3, .35, .25);
          m.glow(0);
        }
        m.glow(.85);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++)
          if ((i + j) % 2) m.box(ivory, (i - 4.5) * 1.2, 16 + (j - 1.5) * 1.2, s * 3.52, 1.2, 1.2, .12);
        m.glow(0);
      }
      break;
    case 'fir-trail':
      for (let i = 0; i < 4; i++) for (let j = 0; j < 6 - i; j++) {
        const x = (j + i * .5 - 2.5) * 1.63, y = .48 + i * 1.39;
        m.beam(timber, [x, y, -6], [x, y, 6], .84);
        m.beam('#ecb471', [x, y, 6], [x, y, 6.15], .71);
        m.beam('#b97748', [x, y, 6.15], [x, y, 6.2], .39);
      }
      for (const s of sides) {
        m.beam(iron, [s * 7, -4, 2], [s * 4, 10, 2], .42);
        m.beam(iron, [s * 7, -4, -3], [s * 4, 10, 2], .42);
      }
      m.box(brass, 0, 10, 2, 14, 1, 1);
      m.beam(iron, [1, 10, 2], [1, 8, 2], .11);
      m.hoop(brass, 1, 7.3, 2, .7, .18);
      break;
    case 'prairie-trail':
      m.drum(ivory, 0, 5, 0, 5.2, 20, 3.3);
      m.drum(red, 0, 17, 0, 4.6, 5, 0);
      m.drum(timber, 0, 6, 0, 5.7, .48);
      windows(m, 0, 4, 4.46, 2, 1.55);
      m.ball(brass, 0, 13, 4.4, 1, 1, 1);
      m.spin(0, 13, .42);
      for (let i = 0; i < 4; i++) {
        const a = .64 + i * tau / 4, c = Math.cos(a), s = Math.sin(a);
        m.beam(timber, [0, 13, 4.6], [11 * c, 13 + 11 * s, 4.6], .25);
        m.box(ivory, 7 * c - s, 13 + 7 * s + c, 4.6, 8, 1.88, .22, a);
        for (let j = 3; j <= 11; j += 2) m.box(timber, j * c - s, 13 + j * s + c, 4.8, .12, 2, .15, a);
      }
      break;
    case 'mesa-trail':
      for (const [x, k] of [[0, 1], [-9, .53], [8, .38]]) {
        m.drum('#a7472c', x, 2 * k, 0, 6 * k, 14 * k, 1.8 * k, 7);
        m.drum('#fdaf6f', x, 9 * k, 0, 2 * k, 1.1 * k, 2.3 * k, 7);
        m.drum('#c4512a', x, 12 * k, 0, 2 * k, 5 * k, 6 * k, 7, .16);
        m.drum('#fa9953', x, 15 * k, 0, 6 * k, 1.4 * k, 4.9 * k, 7, .16);
      }
      for (const x of [-6, 10]) {
        m.drum('#406c4e', x, 2, 5, .52, 9);
        for (const s of sides) {
          m.beam('#406c4e', [x, 2, 5], [x + 1.5 * s, 3, 5], .36);
          m.drum('#406c4e', x + 1.5 * s, 4 + s * .4, 5, .38, 2 + s * .8);
        }
      }
      break;
    case 'dune-trail':
      for (const [i, x] of [-9, 1, 10].entries()) {
        const y = [21, 32, 25][i], color = [red, teal, brass][i];
        m.beam(timber, [x * .6, -3, 5], [x, y, 0], .06);
        m.float(.55, i * 2);
        for (const s of sides) {
          m.sail(s < 0 ? color : ivory, [x, y + 4, 0], [x + 3 * s, y + 1, -1], [x, y - 5, 0]);
          m.sail(s > 0 ? color : ivory, [x, y - 5, 0], [x + s * 1.6, y - 9, -1], [x + s * 1.9, y - 12, -2]);
        }
        m.still();
      }
      break;
    case 'harvest-trail':
      for (const [x, y] of [[-6, 1], [-2, 1], [-4, 4.3], [6, 1]]) {
        m.beam('#d4922e', [x, y, -3], [x, y, 2], 2.18);
        m.beam('#ffcf60', [x, y, 2], [x, y, 2.1], 1.72);
        m.hoop('#bd7129', x, y, 2.12, 1, .12);
      }
      m.box(timber, 1, 2.7, 0, .4, 11, .4);
      m.box(red, 1, 6.4, 0, 8, .98, 1, .1);
      m.drum(red, 1, 5.3, 0, 1.8, 3, 1.1);
      m.ball('#eeb768', 1, 8, 0, 1.25, 1.24, 1.25);
      for (const s of sides) m.ball(iron, 1 + s * .47, 8.1, 1.12, .16, .16, .16);
      m.drum(brass, 1, 8.92, 0, 2.3, .27);
      m.drum('#b17732', 1, 9.52, 0, 1.32, 1.2, .77);
      break;
    case 'ridge-descent':
      lookout(m, 11, 7);
      m.drum(iron, 0, 9, 0, .5, 4);
      m.beam(brass, [-3, 10, 0], [4, 13, 0], .95);
      m.beam(glass, [4, 13, 0], [4.6, 13.26, 0], 1.3);
      flag(m, -5, 7, 0, red, 1.7);
      break;
    case 'bamboo-descent':
      m.box(stone, 0, -1, 0, 11, 5, 9);
      for (const s of sides) {
        for (const z of [-3, 3]) m.drum(timber, s * 4, 4.3, z, .36, 6);
        m.box(teal, s * 2.7, 8, 0, 6, .65, 10, -s * .36);
        m.box('#275459', s * 6, 7.3, 0, 2.3, .62, 10, s * .34);
        for (let i = 0; i < 6; i++) {
          const x = s * (7 + i * .72), h = 10 + Math.sin(i * 4) * 4;
          m.drum('#6f913e', x, h / 2 - 2, -3, .24, h + 4, .16, 6, s * .09);
          m.ball('#729d47', x - s * .6, h - 1, -3, 2, 1, 1.8);
        }
      }
      m.box(brass, 0, 9.2, 0, .7, .7, 11);
      m.glow(1.3);
      for (const s of sides) m.ball('#ffac43', s * 3, 5.6, 3, .65, 1, .65);
      break;
    case 'sunset-descent':
      house(m, -4, 0, -3, 11, 7, ivory, red);
      m.box('#ffc992', 3, 4, 0, 6, 17, 5);
      for (const s of sides) m.box(ivory, 3 + s * 2.5, 15, 0, 1.1, 6, 5);
      m.drum(red, 3, 21, 0, 5, 7, 0, 4);
      m.beam(iron, [3, 18, 0], [3, 15, 0], .18);
      m.drum(brass, 3, 14.7, 0, 1.55, 2.3, .78);
      m.ball(iron, 3, 13.45, 0, .36, .44, .36);
      for (const x of [-13, -10, 9]) m.ball('#284338', x, 4, 1, 1.66, x === -10 ? 7 : 10, 1.66);
      break;
    case 'maple-descent':
      for (let i = -8; i <= 8; i++) {
        const x = i * 1.6, y = 6 - .027 * x * x;
        m.box(timber, x, y, 0, 1.85, .64, 5.5, -.054 * x);
        for (const s of sides) {
          m.box(red, x, y + 1, s * 2.6, .24, 2.25, .26);
          m.box(red, x, y + 2, s * 2.6, 2, .32, .36, -.054 * x);
          m.box('#aa2f1d', x, y - .48, s * 2.6, 1.9, .82, .4, -.054 * x);
        }
      }
      for (const s of sides) {
        m.box(stone, 12 * s, -2, 0, 4, 8, 6);
        m.box(red, 10 * s, 6, 2.5, .36, 7, .36);
        m.glow(1.4); m.ball('#ff9228', 10 * s, 9, 2.5, .88, 1.25, .88); m.glow(0);
        m.drum(iron, 10 * s, 10.3, 2.5, 1.2, .6, .34);
      }
      break;
    case 'canyon-descent':
      for (let i = -2; i <= 2; i++) {
        const x = i * 7, y = 18 - Math.abs(i) * 5, z = i % 2 * 3;
        m.box(i % 2 ? sand : '#e8a965', x, y / 2 - 4, z, 7.3, y + 8, 9);
        m.box('#833b24', x, y, z, 7.6, .56, 9.6);
        for (let j = 4; j < y; j += 5) windows(m, x, j, z + 4.53, 3, 2, teal);
        for (const s of sides) m.box('#ffbf7d', x + s * 3, y + 1, z, .84, 2, 9);
      }
      flag(m, 0, 18, 0, teal, 1.5);
      break;
    case 'mist-descent':
      m.drum(iron, 0, 3, 0, 3.6, 16, 1.85);
      for (let i = 0; i < 3; i++) m.drum('#f58931', 0, 3 + i * 3, 0, 2.85 - i * .32, 1.2);
      m.drum(iron, 0, 11, 0, 3.6, .63);
      m.drum(iron, 0, 16, 0, 3.3, 2, 1);
      m.glow(2.4);
      m.drum('#ffba4d', 0, 13, 0, 2.2, 3.5);
      for (const s of sides) for (let i = 0; i < 3; i++)
        m.box('#ffab43', s * (5 + i * 2), 4 - i, 0, 1, 1, 1);
      m.glow(0);
      for (const s of sides) for (let i = 0; i < 3; i++) m.box(iron, s * (5 + i * 2), -i, 0, .24, 8, .24);
      break;
    case 'cedar-descent':
      lookout(m, 9, 17);
      house(m, 0, 17, -.35, 8, 4, '#b77341', '#214941');
      m.beam(iron, [0, 23, 0], [0, 30, 0], .14);
      m.glow(2); m.ball(red, 0, 30, 0, .54, .54, .54); m.glow(0);
      for (const s of sides) fir(m, s * 8, -4, 15 + s * 4);
      break;
    case 'terrace-descent':
      for (let i = 0; i < 6; i++) {
        const r = 20 - i * 2.5, y = i * 2.4;
        m.drum('#87603b', 0, y / 2 - 3, -i * 1.45, r, y + 7, r, 18);
        m.drum(i % 2 ? '#a4bf41' : '#789a37', 0, y + .55, -i * 1.45, r, .76, r, 18);
        m.drum('#78b8ab', 0, y + .98, -i * 1.45, r - .9, .18, r - .9, 18);
      }
      house(m, 0, 13, -7, 6, 3, ivory, timber);
      break;
    case 'cloud-gates':
      for (const [x, z, h] of [[-24, 20, 45], [26, -32, 60]]) {
        m.drum(ivory, x, h / 2 - 4, z, 3, h + 8, 1.6);
        m.box(ivory, x, h, z, 5, 5, 10);
        m.ball(red, x, h, z + 6, 3, 3, 3);
        m.spin(x, h, x > 0 ? .66 : .81);
        for (let i = 0; i < 3; i++) {
          const a = i * tau / 3, c = Math.cos(a), s = Math.sin(a);
          m.sail(ivory, [x - 2 * s, h + 2 * c, z + 6], [x + 2 * s, h - 2 * c, z + 6], [x + c * 25, h + s * 25, z + 6], 1);
          m.box(red, x + 22 * c, h + 22 * s, z + 6, 3, .85, 1.2, a);
        }
        m.still();
      }
      break;
    case 'canyon-wings':
      for (const s of sides) {
        m.drum('#963f2c', s * 19, 12, 0, 26, 42, 13, 9);
        for (let i = 0; i < 5; i++)
          m.drum(i % 2 ? '#ffb568' : '#be5035', s * (19 + 3 * i), 34 + i * 6, 0, 15 - i * 1.6, 7, 14 - i * 1.6, 8, s * .22);
        m.sail('#df7238', [s * 21, 36, 10], [s * 49, 79, 10], [s * 33, 45, 10], 20);
        m.sail('#ffb45b', [s * 31, 52, 10.1], [s * 49, 79, 10.1], [s * 43, 57, 10.1], 20.2);
      }
      break;
    case 'sunset-skyway':
      for (const [x, z] of [[0, 0], [-3, -31], [3, 28]]) {
        m.float(.23, z);
        m.ball(iron, x, .16, z, 2.25, 1.32, 7);
        m.box(ivory, x, .86, z, 3.8, .72, 10);
        m.beam(timber, [x, 1, z], [x, 14, z], .13);
        m.sail(ivory, [x, 13.8, z], [x, 2, z], [x + 3, 2, z - 5], .22);
        m.sail(z === 0 ? red : brass, [x, 11, z + .4], [x, 2, z + .4], [x - 2.3, 2, z + 5], .22);
        flag(m, x, 12, z, red, .5);
      }
      break;
  }
  return m.geometry();
}
