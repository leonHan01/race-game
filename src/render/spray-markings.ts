import { pony, sprayPatterns, type SprayPattern } from '../content/spray-patterns';
import { chargingBull, isCollectionSpray, pony64, type CollectionSpray } from '../content/collection-sprays';
import { collectionDetails } from './collection-markings';
import { classicDetails } from './classic-markings';

const ink = '#101420', white = '#ffffff', red = '#cb0925', yellow = '#ffca18';
type Brush = CanvasRenderingContext2D;

function mustang(ctx: Brush) {
  // The bright blue on the front quarter breaks into very fine hatch marks
  // behind the 65. The opposite transition runs from white into the red tail.
  const blue = ctx.createLinearGradient(176, 218, 442, 282);
  blue.addColorStop(0, '#0069c6');
  blue.addColorStop(.43, '#00bcff');
  blue.addColorStop(1, '#092859');
  ctx.fillStyle = blue;
  ctx.fill(new Path2D('M89 178Q257 145 478 221L393 348L336 333L291 269L229 210L118 211Z'));
  ctx.fillStyle = '#09356c';
  for (let i=0; i<32; i++) {
    const x = 365+i*4;
    ctx.fill(new Path2D(`M${x} 210l-67 147h${.45+i*.095}l67 -147Z`));
  }
  ctx.fillStyle = '#00aeeb';
  for (let i=0; i<10; i++) {
    ctx.fill(new Path2D(`M${110+i*13} 74l-4 7l17 48l3 -8Z`));
  }
  const fade = ctx.createLinearGradient(600, 0, 960, 0);
  fade.addColorStop(0, '#577eac');
  fade.addColorStop(.62, white);
  fade.addColorStop(1, '#f2f5fa');
  ctx.fillStyle = fade;
  for (let i=0; i<47; i++) {
    const x = 731+i*6;
    const y = 206 - Math.min(139,i*4);
    ctx.fill(new Path2D(`M${x} ${y}l${1+i*.07} 0l-84 141Z`));
  }
  ctx.fillStyle = '#09234d';
  for (let i=0; i<20; i++) {
    const x = 752+i*7;
    ctx.fill(new Path2D(`M${x} 199l${6-i*.25} 0l-40 68Z`));
  }
  ctx.fillStyle = red;
  for (let i=0; i<19; i++) {
    const x = 920+i*4;
    ctx.fill(new Path2D(`M${x} 166l${1+i*.18} 0l-94 175Z`));
  }
  ctx.fillStyle = white;
  for (let i=0; i<12; i++) {
    ctx.fill(new Path2D(`M${462+i*8} 362l44 -54l-39 54Z`));
  }
  ctx.fillRect(343, 351, 228, 24);
  ctx.strokeStyle = white;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 5.2;
  ctx.stroke(new Path2D(pony));
  ctx.fillStyle = '#11274d';
  ctx.fill(new Path2D('M598 353L601 345L608 351Z'));
  ctx.fillStyle = white;
  ctx.fill(new Path2D('M505 259L518 251L511 259Z M482 289L491 284L487 291Z'));
}

function stars(ctx: Brush, side: number, compact: boolean) {
  ctx.save();
  ctx.translate(compact ? 542 : 659, 284);
  ctx.scale(-side*(compact ? .76 : 1), compact ? .82 : 1);
  ctx.fillStyle = '#0b2c67';
  ctx.fillRect(-59,-62,120,125);
  for (const [color,width] of [[white,6],[red,2]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D('M-59 -62L2 -28M-59 -28L2 -62'));
    ctx.lineWidth = width*1.6;
    ctx.stroke(new Path2D('M-59 -45H2M-28 -62V-28'));
  }
  ctx.fillStyle = white;
  for (const [x,y,r] of [[-28,21,16],[20,-47,7],[4,-20,6],[33,-9,6],[6,40,8],[12,1,4]]) {
    ctx.beginPath();
    for (let i=0; i<14; i++) {
      const radius = i%2 ? r*.44 : r;
      ctx.lineTo(x+radius*Math.sin(i*Math.PI/7),y-radius*Math.cos(i*Math.PI/7));
    }
    ctx.fill();
  }
  ctx.restore();
}

function bubbles(ctx: Brush) {
  ctx.save();
  ctx.clip(new Path2D('M287 399L359 360L889 254L978 238L940 365Z'));
  for (let i = 0; i < 70; i++) {
    const x = 320 + (i*73)%646;
    const y = 392 - (x-320)*.18 + Math.sin(i*2.6)*29;
    const r = 3 + (i * 7) % 13;
    ctx.fillStyle='#20a9e944';
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#31bafb94';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2*Math.PI); ctx.stroke();
    ctx.strokeStyle = '#e5faffbb';
    ctx.beginPath(); ctx.arc(x, y, r*.7, 3.6, 4.7); ctx.stroke();
  }
  ctx.restore();
}

function jaguar(ctx: Brush) {
  ctx.save();
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = white;
  ctx.stroke(new Path2D('M698 275Q676 261 657 278L637 308Q624 321 614 302L626 283C635 265 610 252 605 278Q598 288 587 277L576 267Q578 259 594 245Q598 231 620 228Q648 207 693 217L659 228Q679 234 698 275Z'));
  ctx.fillStyle = white;
  ctx.fill(new Path2D('M598 249L618 243L606 254Z M577 266L588 264L582 272Z M638 232Q683 254 678 269L661 265Z M638 231Q712 171 803 245Q707 198 657 242Z M593 278L601 290L604 276Z M618 296L613 285L625 289Z'));
  ctx.restore();
}

function bull(ctx: Brush) {
  const shape = new Path2D(chargingBull);
  ctx.lineJoin='round';
  ctx.strokeStyle=white;ctx.lineWidth=7;ctx.stroke(shape);
  ctx.fillStyle='#db0f2c';ctx.fill(shape);
  ctx.fillStyle=white;
  ctx.fill(new Path2D('M525 298Q506 305 500 280Q498 309 518 309Z M513 320L521 315L517 322Z M531 302Q539 289 533 268L542 282Z M557 261L572 265L563 248L566 260Z M605 252Q604 275 594 282L590 306L600 306L600 286Q617 273 605 252Z M656 241Q659 267 686 274L672 265Z'));
}

function clawMarks(ctx: Brush) {
  const acid = ctx.createLinearGradient(0,208,0,372);
  acid.addColorStop(0,'#8bac07');
  acid.addColorStop(.3,'#e3ff14');
  acid.addColorStop(1,'#82bf00');
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(549+i*32,211+i*3);
    ctx.transform(1,0,-.203,1,0,0);
    const end = [139,165,122][i];
    const slash = new Path2D(`M-9 0L6 3L8 0L29 9L23 14L26 24L19 35L21 48L16 54L19 59L16 89L11 84L9 ${end-10}L3 ${end}L5 105L1 91L6 68L2 64L6 46L2 28L6 20Z`);
    ctx.strokeStyle = '#050709';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.stroke(slash);
    ctx.fillStyle = acid;
    ctx.fill(slash);
    ctx.restore();
  }
}

function ringFade(ctx: Brush) {
  const fade = ctx.createLinearGradient(283,0,594,0);
  fade.addColorStop(0, '#f7fcff');
  fade.addColorStop(.43, '#8fb6dc');
  fade.addColorStop(.85, '#243f75');
  fade.addColorStop(1, '#12264d');
  ctx.fillStyle = fade;
  ctx.fill(new Path2D('M283 222L593 166L594 343L287 366Z'));
  ctx.save();
  ctx.clip(new Path2D('M247 204L510 155L775 101L988 181V363L287 351Z'));
  for (let i=0; i<48; i++) {
    const x=261+i*131%439, y=137+i*43%237;
    ctx.lineWidth = 1.7;
    ctx.strokeStyle=x<424?'#43679a88':'#91bae875';
    ctx.beginPath();ctx.arc(x,y,4+(i*19)%13,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 3;
  for (const [x,y,r] of [[305,253,24],[350,271,13],[390,339,13],[456,271,28],[478,251,22],
    [462,307,15],[494,310,25],[522,269,21],[556,213,23],[585,201,12],[639,320,23],
    [722,209,21],[766,190,17],[843,222,28],[867,250,15],[900,310,25],[936,273,36]]) {
    ctx.strokeStyle = x < 470 ? '#2c538a' : '#ef4f43';
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.stroke();
  }
}

function racingChecks(ctx: Brush) {
  // Lengthen the checks towards the rear as the bands split into colour.
  ctx.save();
  ctx.transform(1,-.064,-.95,1,0,0);
  for (const [x,y,w,colour] of [
    [335,202,34,'#505157'], [399,202,39,'#262831'], [407,222,47,'#81838b'],
    [454,241,47,'#a4a5a8'], [503,220,43,'#434449'], [536,258,29,'#51545a'],
    [563,283,39,'#53565b'], [591,257,44,'#30333b'], [612,299,24,'#72757c'],
    [728,282,76,'#363941'], [737,321,81,'#292b33'], [800,302,72,'#555660'],
    [823,241,57,'#ffdc3d'], [866,221,60,'#f9f5c4'], [853,279,95,'#34363c'],
    [917,251,68,'#fbf9ee'], [911,300,83,'#252733'], [946,226,93,'#a3102a'],
    [987,269,80,'#dc142c'], [1040,246,57,'#800921'], [1015,215,85,'#fa4b64'],
    [923,251,58,'#19191dbf'], [977,223,78,'#19191d'], [861,268,49,'#eeeeed'],
    [1079,241,58,'#981529'], [1042,269,71,'#fa4855'], [823,330,58,'#74767e'],
    [989,383,95,'#102881'], [935,402,76,'#003daa'], [776,394,75,'#f78821'],
    [851,362,74,'#b2570f'], [869,401,42,'#e1effe'],
  ] as const) {
    ctx.fillStyle = colour;
    ctx.fillRect(x,y,w,17);
  }
  ctx.restore();
}

function desertRings(ctx: Brush) {
  ctx.save();
  ctx.clip(new Path2D('M210 339L740 306L684 401L219 409Z'));
  ctx.fillStyle = '#711620';
  for (let x=222; x<804; x+=7) ctx.fill(new Path2D(`M${x} 302l-63 109h2.8l63 -109Z`));
  ctx.restore();
  ctx.fillStyle = '#26394b91';
  ctx.fill(new Path2D('M305 237L528 212L501 318L330 323Z'));
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = white;
  for (let i=0; i<4; i++) {
    ctx.beginPath();
    ctx.arc(374+i*30,275,29,0,2*Math.PI);
    ctx.stroke();
  }
}

function hexCamouflage(ctx: Brush) {
  ctx.save();
  ctx.clip(new Path2D('M317 258L617 233L551 349L326 365Z'));
  const cell = new Path2D('M0 -15L13 -7.5V7.5L0 15L-13 7.5V-7.5Z');
  ctx.strokeStyle='#848b94';
  ctx.lineWidth=1;
  for (let row=0; row<7; row++) {
    for (let col=0; col<13; col++) {
      ctx.save();
      ctx.translate(308 + col*26 + row%2*13,232+row*22.5);
      ctx.fillStyle = ['#b4b8bc','#d8dadd','#e5e7eb','#a9afb5'][(col*row+col+row*3)%4];
      ctx.fill(cell);
      ctx.stroke(cell);
      ctx.restore();
    }
  }
  ctx.restore();
}

// COBRA's door runs from row 220 to 362, with a separate tapered sail
// at 90–213. Leave the two physical number boards clear of the print.
export function cobraGraphics(ctx: Brush, side: number, band: string, title: string, accent: string) {
  function bar(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function mark(x: number, y: number, word: string, size: number, width: number, color = white) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(-side,1);
    ctx.font = `italic 900 ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(word,0,0,width);
    ctx.restore();
  }
  bar('#171d29',0,0,1000,416);
  bar(band,0,218,1000,45);
  bar(white,280,224,443,2);
  bar(accent,280,263,443,3);
  bar(band,300,352,330,12);
  mark(436,244,'NITTO',44,219);
  mark(595,244,'KMC',33,84);
  mark(662,244,'RC',23,37);
  mark(433,299,'MBRP',76,202,title);
  mark(433,340,'PERFORMANCE  EXHAUST',13,201);
  mark(589,282,'COBRA',19,74);
  bar(band,553,295,70,21);
  mark(588,306,'KING',20,58);
  mark(581,333,'RACING',12,52);
  // The staggered stacks follow the rearward widening at the belt line.
  bar(accent,580,103,61,17);
  mark(610,112,'WARN',14,53);
  mark(611,135,'KMC',19,62);
  mark(583,157,'NITTO',11,40);
  mark(637,157,'FOX',19,42);
  bar(white,613,173,53,22);
  mark(639,185,'ARB',19,44,red);
  mark(578,186,'KING',13,39);
  bar(band,549,202,177,4);
}

// Layout stays nose to tail on both sides, but type and numbers must read
// from outside. The hood plate is oriented toward the approaching viewer.
export function sideMarkings(ctx: Brush, id: Exclude<SprayPattern,'none'>, side: number, car: boolean, fixedNumbers: boolean, shell: string) {
  const { number } = sprayPatterns[id];
  if (isCollectionSpray(id)) collectionDetails(ctx,id);
  else classicDetails(ctx,id);
  function label(x: number, y: number, text: string, color: string, height: number, width: number, tilt = 0,
    font = 'italic 900', outlines: [string,number][] = []) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(-side, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `${font} ${height}px Arial, sans-serif`;
    ctx.lineJoin = 'round';
    for (const [stroke,thickness] of outlines) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = thickness;
      ctx.strokeText(text,0,0,width);
    }
    ctx.fillText(text, 0, 0, width);
    ctx.restore();
  }
  function plate(x: number, y: number, bg: string, color: string, sponsor: string, footer: string) {
    if (fixedNumbers) return;
    const scale = car ? 1 : .75;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.strokeStyle = '#111625a8';
    ctx.lineWidth = 2;
    ctx.strokeRect(-39,-53,78,106);
    ctx.fillStyle = white;
    ctx.fillRect(-39,-53,78,106);
    ctx.fillStyle = bg;
    ctx.fillRect(-37,-40,74,72);
    ctx.fillStyle = ink;
    ctx.fillRect(-37,34,74,16);
    if (sponsor === 'AUTOBACS' || sponsor === 'ROWE' || sponsor === 'PIRELLI') {
      ctx.fillStyle = sponsor === 'AUTOBACS' ? '#ff680d' : '#ffe134';
      ctx.fillRect(-37,-52,74,13);
    }
    label(0,-46,sponsor,sponsor === 'ROWE' || sponsor === 'PIRELLI' ? red : ink,11,68);
    label(0,-2,number,color,62,70,0,'900');
    label(0,43,footer,white,11,64);
    ctx.restore();
  }
  function dtmPlate(x: number, y: number) {
    if (fixedNumbers) return;
    ctx.fillStyle = white;
    ctx.fillRect(x-43, y-53, 86, 106);
    ctx.fillStyle = '#00815a';
    ctx.fillRect(x-42, y-52, 84, 38);
    ctx.fillStyle = yellow;
    ctx.fillRect(x-42, y+22, 84, 30);
    label(x,y-32,'DEKRA',white,23,78,0,'bold');
    label(x,y+5,number,ink,38,70,0,'900');
    label(x,y+38,'ADAC',ink,22,66,0,'900');
  }
  switch (id) {
    case 'daytona': {
      ctx.save();
      ctx.translate(14,31);
      ctx.scale(1,.91);
      bull(ctx);
      ctx.restore();
      plate(461,276,'#c21624',white,'WeatherTech','IMSA GTD');
      label(307,222,'AMG',white,17,57);
      label(589,349,'IMSA GTD',white,15,76);
      label(909,288,'VP','#133b8c',26,46);
      break;
    }
    case 'dex':
      plate(369,282,'#27964a',white,'WeatherTech','IMSA GTD');
      label(523,273,'DEX',white,89,202,-.14,'italic 900',[['#ab1121',5]]);
      label(736,236,'LAMBORGHINI','#d0a765',14,98);
      label(697,363,'IMSA','#008744',15,59);
      label(96,341,'SHARP',red,16,67);
      break;
    case 'grello':
      ctx.fillStyle=white;
      ctx.fillRect(363,250,106,86);
      label(416,275,'Mobil 1','#171e36',28,94,0,'900');
      label(416,322,'PORSCHE',ink,12,87);
      ctx.fillStyle=red;ctx.fillRect(364,346,71,25);
      label(400,359,'MOTUL',white,16,65);
      label(490,353,'TotalEnergies','#035699',13,92);
      label(903,338,'MOTUL',white,14,61);
      break;
    case 'blueprint':
      label(504,228,'GT41',white,29,81);
      break;
    case 'heart':
      if (!fixedNumbers) {
        ctx.fillStyle = '#c4111f';
        ctx.fillRect(473,253,76,72);
        label(511,290,number,white,50,70,0,'900');
      }
      label(659,228,'THE HEART',white,14,79);
      label(659,244,'OF RACING',white,13,74);
      ctx.fillStyle = '#164281';ctx.fillRect(395,227,76,21);
      ctx.fillStyle = yellow;ctx.fillRect(395,245,76,3);
      label(433,237,'MICHELIN',white,13,70);
      label(508,234,'PIRELLI',yellow,13,60);
      break;
    case 'mclhy':
      if (!fixedNumbers) {
        ctx.fillStyle='#fffdf1';
        ctx.beginPath();ctx.ellipse(517,292,45,56,0,0,2*Math.PI);ctx.fill();
        label(517,293,number,'#224832',84,64,0,'500');
      }
      label(318,213,'Deloitte.',ink,16,88);
      label(920,355,'BankPro',white,15,68);
      break;
    case 'pony64':
      ctx.save();
      ctx.strokeStyle=white;ctx.lineWidth=4;ctx.lineJoin=ctx.lineCap='round';ctx.stroke(new Path2D(pony64));
      ctx.restore();
      plate(420,278,'#c92c27',white,'WeatherTech','RTR');
      break;
    case 'mwork':
      label(556,378,'/// M   Motorsport',white,17,159);
      break;
    case 'stock16':
      if (!fixedNumbers) {
        label(429,281,number,white,138,145,-.035,'italic 900',[['#080811',23],['#d50e20',15],['#080811',9]]);
      }
      label(653,224,'DODGE',white,40,256,-.07,'900');
      label(310,223,'NASCAR',white,12,62);
      break;
    case 'sakura':
      label(524,291,'NISSAN',white,52,202,-.07,'italic 700');
      label(542,201,'e-POWER',white,20,96);
      label(346,367,'nismo',white,18,70);
      if (!fixedNumbers) label(646,284,number,white,32,45);
      break;
    case 'itype':
      label(460,300,'TATA',white,20,59);
      label(548,276,'tcs',white,84,107,0,'500');
      label(620,207,'JAGUAR',white,15,105,0,'500');
      ctx.fillStyle=white;ctx.fillRect(384,290,44,21);
      label(406,301,'Castrol','#db2433',15,43);
      break;
    case 'hybrid919':
      plate(425,277,'#dc1421',white,'Le Mans','LMP1');
      label(491,313,'P1',red,21,34);
      for (const [i,word] of ['PORSCHE','INTELLIGENT','PERFORMANCE'].entries()) {
        label(560,238+i*23,word,ink,21,172,-.015,'italic 600');
      }
      label(789,185,'Mobil',ink,18,66);
      break;
    case 'xtreme':
      if (!fixedNumbers) {
        ctx.fillStyle=ink;ctx.fillRect(391,221,75,116);
        label(429,232,'THIC',white,14,56);
        label(429,284,number,white,65,69);
      }
      break;
    case 'mkiv':
      label(455+side*79,235,'FORD',white,22,66);
      label(455-side*36,235,'PERFORMANCE','#ff2539',19,142);
      label(326,340,'Michelin',white,14,67);
      break;
    case 'weissach':
      label(483,316,'GT2 RS MR','#18181f',43,215,-.093);
      break;
    case 'touring':
      label(512,254,'YOU DREAMED IT.',white,18,176,-.47);
      label(556,283,'WE BUILT IT.',white,45,257,-.47);
      label(606,393,'M Motorsport',white,14,132);
      break;
    case 'endurance':
      mustang(ctx);
      plate(421,286,'#ca0021',white,'WeatherTech','IMSA     GTD PRO');
      label(442+side*65,363,'FORD','#162c50',18,67);
      label(442-side*33,363,'PERFORMANCE',red,16,122);
      label(636,364,'MULTIMATIC',white,11,81,0,'italic 900',[[ink,2]]);
      label(318,350,'sparco',white,14,47);
      label(924,355,'VP',white,20,30);
      ctx.fillStyle='#0a3475';ctx.fillRect(56,370,72,19);
      label(92,380,'MICHELIN',white,13,63);
      break;
    case 'glacier':
      plate(385,288,white,ink,'AUTOBACS','PONOS');
      label(509,253,'KOBELCO','#098bec',37,162,0,'900');
      label(508,300,'DENSO','#c80423',44,160);
      label(503,365,'BRIDGESTONE',white,13,96);
      label(642,317,'HKS',white,14,45);
      label(314,253,'AISIN','#0955bc',12,40);
      label(314,274,'ADVICS','#24242c',11,40);
      label(314,296,'ENEOS',red,12,40);
      label(916,307,'WAKO’S',white,15,68);
      break;
    case 'acid':
      plate(391,284,white,ink,'ROWE','MOTORSPORT');
      label(512,267,'T E N',ink,30,113,0,'600');
      label(512,312,'HSR',ink,47,117,0,'italic 900');
      ctx.fillStyle = ink; ctx.fillRect(454,285,116,3);
      label(475,380,'COFRA',ink,16,66);
      label(569,380,'MOTUL',ink,17,69);
      label(653,234,'PORSCHE',ink,13,69);
      for (let i=0; i<6; i++) {
        ctx.fillStyle = '#123934';
        ctx.fillRect(313+i*3,238+i*13,22,9);
      }
      break;
    case 'heritage':
      if (!fixedNumbers) {
        ctx.fillStyle = white;
        ctx.beginPath(); ctx.ellipse(405,287,64,69,0,0,Math.PI*2); ctx.fill();
        label(405,289,number,ink,92,114,0,'bold');
      }
      ctx.save();
      ctx.translate(shell === 'clipper' ? 690 : 541, shell === 'clipper' ? 259 : 279);
      ctx.fillStyle = '#043879';
      ctx.beginPath(); ctx.ellipse(0,0,49,52,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = red;
      ctx.beginPath(); ctx.arc(0,0,36,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = white; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ink; ctx.fillRect(-47,-12,94,24);
      label(0,1,'MARTINI',white,19,88,0,'900');
      ctx.restore();
      label(915,211,'MARTINI',white,23,109,0,'900');
      label(915,236,'RACING TEAM',white,13,107);
      label(570,366,'BILSTEIN    BOSCH    SHELL',ink,14,191);
      break;
    case 'sunset':
      ctx.fillStyle = yellow;
      for (const start of [26,330,600]) for (let i=0; i<10; i++) for (let j=0; j<7; j++) {
        const size = 3.6-i*.27;
        ctx.beginPath(); ctx.arc(start+i*10+j*1.5,264+j*11-i*2,size,0,Math.PI*2); ctx.fill();
      }
      plate(461,295,'#00ae72',white,'WeatherTech','IMSA      GTD');
      ctx.fillStyle = yellow;
      ctx.beginPath(); ctx.ellipse(549,291,40,50,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = ink;
      ctx.fill(new Path2D('M509 291L549 264L589 291L549 275Z M509 291L549 318L589 291L549 307Z M509 291L549 286L589 291L549 296Z'));
      label(604,217,'ORLANDOCORP.COM',yellow,18,154,-.035,'900');
      label(668,374,'OMP',ink,17,43);
      label(449,369,'Mobil 1',white,13,55);
      label(72,325,'IMSA',white,14,59);
      break;
    case 'prism': {
      const compact = shell === 'r8lms';
      stars(ctx,side,compact);
      plate(compact ? 372 : 389,291,white,ink,'GT WORLD','PIRELLI');
      const cx=compact ? 454 : 511, width=compact ? 75 : 150;
      label(cx,261,'Shaw and','#272b32',31,width,0,'500');
      label(cx,299,'Partners','#272b32',34,width,0,'500');
      label(cx,333,'Financial Services',ink,15,width,0,'500');
      label(457,393,'KELSO ELECTRICAL',white,13,142);
      label(730,182,'ASF XE',white,13,52);
      label(932,329,'LIQUI MOLY',white,16,65);
      break;
    }
    case 'bubble':
      bubbles(ctx);
      dtmPlate(435,279);
      label(571,258,'BWT','#0042b4',71,165,-.09,'900',[[white,5]]);
      label(571,300,'BEST WATER TECHNOLOGY','#193b70',13,165,-.09,'bold');
      label(364,298,'ADAC','#034db5',14,46);
      label(773,183,'DRAGO',white,18,96);
      label(849,361,'BILSTEIN',white,13,72);
      label(79,349,'PIRELLI',red,13,48);
      break;
    case 'mosaic':
      plate(384,286,ink,white,'bmw-m.com','M Motorsport');
      for (const [i,color] of ['#00b8f6','#1350af','#ee1a2e'].entries()) {
        ctx.fillStyle = color;
        ctx.fill(new Path2D(`M${583+i*9} 375l10 -17h8l-10 17Z`));
      }
      label(648,367,'Motorsport',white,14,64,0,'bold');
      label(473,370,'BMW M  PERFORMANCE',white,12,146);
      break;
    case 'panther':
      jaguar(ctx);
      plate(417,279,white,'#163177','GBR','JAGUAR');
      label(518,271,'ASPEN CAPITAL',white,16,99,0,'500');
      label(543,334,'RACING  •  GT3',white,12,92);
      label(244,226,'GROUP ME WATCHES',white,14,134);
      label(513,382,'EATON       RECARO       YOKOHAMA',white,13,246);
      break;
    case 'tricolore':
      plate(378,296,white,ink,'GT OPEN','PIRELLI');
      label(458,217,'MARCO RIO',ink,14,95,-.16);
      label(502,256,'RACING TEAM',white,16,137,-.105);
      label(497,318,'ROSSO CORSA',white,17,115);
      label(586,288,'CN',red,36,53,0,'italic 900',[[white,4]]);
      label(595,326,'MECCANICA',white,13,72);
      label(519,387,'PIRELLI     AMCO',ink,13,140);
      label(833,222,'OMP',yellow,15,48);
      break;
    case 'orchid':
      plate(404,281,white,'#26236a','LMT','MICHELIN');
      label(755,223,'DHL','#e12a27',24,77,-.16);
      label(468,373,'OMP    performance',white,15,156);
      label(511,260,'ASCARI',white,15,72,.28);
      label(90,356,'MICHELIN',white,13,64);
      break;
    case 'champagne': {
      const foil = ctx.createLinearGradient(0,162,28,336);
      foil.addColorStop(0,'#fff8cc');
      foil.addColorStop(.36,'#b49a4e');
      foil.addColorStop(.43,'#ffe79a');
      foil.addColorStop(.48,'#a47324');
      foil.addColorStop(.61,'#5b3613');
      foil.addColorStop(.98,'#211915');
      ctx.fillStyle = foil;
      ctx.fill(new Path2D('M0 278L726 185L601 288L311 349L0 369Z M659 284Q746 123 1000 183V298Q819 170 659 284Z'));
      ctx.fillStyle = '#f8e3a0';
      ctx.fill(new Path2D('M337 343L625 268L603 288Z'));
      plate(381,295,'#087543',white,'WeatherTech','IMSA     GTD');
      label(516,255,'unit',white,23,58,-.17,'500');
      label(520,278,'nutrition',white,23,116,-.17,'500');
      label(529+side*23,369,'NSX GT3',white,23,135);
      label(529-side*72,369,'EVO',white,15,44);
      label(87,364,'MICHELIN',white,12,65);
      break;
    }
    case 'ember':
      dtmPlate(413,291);
      label(553,227,'reifenA.de',white,36,186,-.33);
      label(570,258,'Wir machen’s einfach.',white,15,177,-.335);
      label(334,255,'PIRELLI',red,13,52);
      label(70,331,'PIRELLI',red,13,48);
      label(286,204,'precote',white,17,86);
      label(912,321,'BOSCH',white,15,59);
      break;
    case 'summit':
      ctx.save();
      ctx.translate(45,shell === 'spire' ? 126 : 99);
      ctx.scale(.69,shell === 'spire' ? .54 : .72);
      bull(ctx);
      ctx.restore();
      if (!fixedNumbers) label(359,284,number,white,23,53,-.15);
      label(641,252,'Red Bull','#d10423',37,145,-.1,'900',[[white,5]]);
      label(89,346,'MICHELIN',white,13,62);
      label(shell === 'spire' ? 643 : 525,370,'PEUGEOT SPORT',white,14,130,-.036);
      break;
    case 'claw':
      clawMarks(ctx);
      if (fixedNumbers) {
        label(432,247,'TOYO TIRES',white,25,168);
      } else {
        ctx.fillStyle = white;
        ctx.fillRect(445,222,55,37);
        label(472,242,number,ink,39,50);
        label(400,237,'GYMKHANA',red,16,84);
        label(404,293,'TOYO',white,41,145);
        label(431,332,'TIRES',white,42,149);
      }
      label(889,231,'MONSTER',white,18,105);
      label(892,250,'E N E R G Y','#bbeb0c',10,76);
      label(919,298,'[HOONIGAN]',white,15,109);
      break;
    case 'papaya':
      if (!fixedNumbers) {
        label(431,317,number,'#0a214a',48,65,-.1,'italic 900',[[white,4]]);
      }
      label(490,201,'RICHARD MILLE',ink,15,134,0,'bold');
      label(587+side*21,242-side*1.5,'720S',white,14,41,-.07);
      label(587-side*21,242+side*1.5,'GT3','#ffb31e',14,32,-.07);
      label(697,355,'RP01',ink,19,53);
      label(829,181,'PIRELLI',ink,15,67);
      break;
    case 'alpina':
      dtmPlate(384,289);
      label(526,282,'A L P I N A',white,28,149,0,'bold');
      label(503,212,'CHAMPION DTM','#003693',16,147);
      label(657,308,'MICHELIN',white,13,69);
      label(315,322,'BBS',white,19,43);
      break;
    case 'orbit':
      ringFade(ctx);
      plate(389,282,white,ink,'PIRELLI','WORLD CHALLENGE');
      label(636,269,'ACURA','#e5f0fc',55,265,-.405,'500',[['#102553',3]]);
      label(492,385,'REALTIME      HONDA      MOTUL',white,15,230);
      label(917,342,'Sparco',white,13,71);
      break;
    case 'viper':
      plate(476,295,'#163e7c',white,'GT CHAMPIONSHIP','PIRELLI');
      label(571,258,'VIPER','#81132a',31,98,-.42);
      label(609,285,'EXCHANGE','#81132a',30,164,-.42);
      label(630,316,'.COM',ink,19,68,-.42);
      label(405,228,'CLIENT COMMAND',ink,16,155);
      label(716,218,'Continental','#a2650a',15,84);
      label(890,335,'VP','#bf1633',20,39);
      break;
    case 'aureate':
      if (!fixedNumbers) label(417,270,number,white,64,89,-.03,'italic 900',[[ink,4]]);
      label(395,374,'elf    MICHELIN',white,15,119);
      label(810,189,'RENAULT SPORT',ink,12,103);
      break;
    case 'brooklands':
      ctx.save();
      ctx.translate(403,248);
      ctx.rotate(.24);
      ctx.scale(.87,.72);
      plate(0,0,white,'#16529a','FIA GT','MICHELIN');
      ctx.restore();
      ctx.fillStyle = '#e5e2cd';
      ctx.fill(new Path2D('M546 240L536 232L514 229L502 214L544 222L549 229L554 222L596 214L584 229L562 232L552 240V251H546Z'));
      label(550,274,'BANQUE BARING','#f5f1df',17,177,0,'500');
      label(550,299,'STURDZA','#f5f1df',20,111,0,'500');
      label(367,376,'MOTUL',white,15,66);
      label(923,341,'MICHELIN',white,15,83);
      break;
    case 'spectrum':
      racingChecks(ctx);
      break;
    case 'corsa':
      plate(532,277,white,ink,'GT WORLD','FANATEC');
      label(481,207,'Francorchamps Motors',ink,15,151,0,'bold');
      label(425,282,'Ray-Ban',white,37,121,-.25,'italic bold',[['#981f18',3]]);
      label(407,332,'CATERPILLAR','#594b1c',11,72);
      label(530,383,'PIRELLI',white,14,71);
      ctx.fillStyle=yellow;ctx.fillRect(774,207,74,21);
      label(811,218,'PIRELLI',red,14,65);
      label(892,248,'rotiform',white,15,68);
      break;
    case 'hex':
      hexCamouflage(ctx);
      ctx.strokeStyle = '#1b2026';
      ctx.lineWidth = 3;
      ctx.stroke(new Path2D('M435 301H477L495 284L532 315H603M466 313L511 272H594'));
      if (!fixedNumbers) {
        ctx.fillStyle = '#e2e4e5';
        const badge = new Path2D('M345 303L370 275H425L451 301L426 327H369Z');
        ctx.fill(badge); ctx.stroke(badge);
        label(398,304,number,ink,41,69);
      }
      label(532,210,'macron',ink,22,97,-.08,'bold');
      label(751,204,'PERTAMINA',white,10,74);
      label(751,223,'Fastron',white,23,78);
      label(680,320,'YACCO',white,14,53);
      break;
    case 'dakar':
      desertRings(ctx);
      label(887,190,'e-tron',white,18,68);
      break;
    case 'slipstream':
      if (!fixedNumbers) label(626,287,number,'#ff492f',41,35,0,'italic 900',[[ink,3]]);
      label(524,293,'VISA',white,62,139,.085,'italic 900',[['#141931',3]]);
      label(375,222,'HUGO','#a51224',20,65,0,'900');
      label(511,222,'Cash App',white,14,82);
      label(714,246,'HONDA','#a71823',13,67);
      label(368,353,'ORLEN',white,12,54);
      label(958,157,'Cash App',white,11,38);
      break;
    case 'lagoon': {
      const glint = ctx.createLinearGradient(0,155,0,345);
      glint.addColorStop(0,'#18fff400');
      glint.addColorStop(.22,'#00f3f673');
      glint.addColorStop(.5,'#022b368a');
      glint.addColorStop(.86,'#03999c4a');
      glint.addColorStop(1,'#009c9f00');
      ctx.fillStyle = glint;
      ctx.fill(new Path2D('M327 133L1000 84L1000 350L505 310L363 324L441 217Z'));
      ctx.strokeStyle='#ccff27';
      ctx.lineWidth=4;
      ctx.stroke(new Path2D('M273 215L393 224Q412 225 398 241L324 314M312 367L654 369L715 355'));
      break;
    }
    case 'outback':
      if (shell === 'cobra') {
        cobraGraphics(ctx,side,red,'#ff4f40',red);
        break;
      }
      label(453,234,'NITTO',white,36,154,-.04);
      label(580,226,'KMC',white,27,87,-.04);
      label(475,306,'MBRP','#ff493e',65,178,-.11);
      label(475,353,'PERFORMANCE EXHAUST',white,12,177,-.04);
      label(600,277,'ARB',white,17,46);
      label(600,299,'KING','#85caff',15,47);
      label(600,320,'RACING',white,12,46);
      if (!fixedNumbers) {
        ctx.fillStyle = white;
        ctx.fillRect(699,184,67,51);
        label(733,212,number,ink,44,60);
      }
      break;
  }
}

export function hoodMarkings(ctx: Brush, id: Exclude<SprayPattern,'none'>, singleSeater: boolean) {
  const { number } = sprayPatterns[id];
  if (isCollectionSpray(id) && !singleSeater) {
    collectionHood(ctx,id,number);
    return;
  }
  // Keep the tricolour and stepped chevrons continuous across the nose.
  if (!number || (!singleSeater && ['tricolore','mosaic','summit','aureate','papaya','viper','slipstream'].includes(id))) return;
  ctx.save();
  const forward = id === 'champagne' || id === 'orchid' || id === 'ember';
  ctx.translate(singleSeater ? 263 : id === 'heritage' ? 89 : forward ? 107 : 173,0);
  ctx.transform(0,-1,-1,0,0,0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px Arial, sans-serif';
  if (singleSeater) {
    ctx.font = 'italic 900 63px Arial, sans-serif';
    ctx.strokeStyle = id === 'sakura' ? '#bf0a21' : white;
    ctx.lineWidth = 6;
    ctx.strokeText(number,0,0,85);
    ctx.fillStyle = id === 'slipstream' ? '#ff402c' : id === 'sakura' ? white : ink;
    ctx.fillText(number,0,0,85);
  } else if (id === 'heritage') {
    ctx.font = '900 17px Arial, sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText('P O R S C H E',0,76,144);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side*82,0);
      ctx.rotate(side*Math.PI/2);
      ctx.fillText('S H E L L',0,0,116);
      ctx.restore();
    }
    ctx.fillStyle = white;
    ctx.beginPath(); ctx.arc(0,0,68,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.font = 'bold 97px Arial, sans-serif';
    ctx.fillText(number,0,4,114);
  } else if (id === 'claw') {
    ctx.fillStyle = white; ctx.font = 'italic 900 25px Arial, sans-serif';
    ctx.fillText('[HOONIGAN]',0,0,157);
    ctx.font = 'italic 900 88px Arial, sans-serif';
    ctx.fillText(number,0,-357,162);
  } else if (id === 'orbit' || id === 'brooklands') {
    ctx.fillStyle = '#132751'; ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(id === 'orbit' ? 'ACURA' : 'MORGAN',0,0,136);
    if (id === 'orbit') {
      ctx.font = 'italic 900 20px Arial, sans-serif';
      ctx.fillText('REALTIME',0,93,112);
    }
  } else if (id === 'glacier') {
    ctx.fillStyle = ink; ctx.font = 'italic 900 23px Arial, sans-serif';
    ctx.fillText('BRIDGESTONE',0,-32,124);
    ctx.fillStyle = red; ctx.font = 'italic 900 34px Arial, sans-serif';
    ctx.fillText('DENSO',0,-3,129);
    ctx.fillStyle = '#0959ad';ctx.font = '900 17px Arial, sans-serif';
    ctx.fillText('KOBELCO',0,24,99);
  } else if (id === 'hex') {
    const plate = new Path2D('M-72 0L-45 -32H45L72 0L45 32H-45Z');
    ctx.fillStyle='#edf0f3';ctx.fill(plate);
    ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke(plate);
    ctx.fillStyle=ink;ctx.font='italic 900 54px Arial, sans-serif';
    ctx.fillText(number,0,1,89);
  } else if (id === 'corsa' || id === 'sunset' || id === 'acid' || id === 'prism') {
    ctx.fillStyle=white;ctx.fillRect(-46,-37,92,74);
    ctx.fillStyle=id === 'sunset' ? '#008860' : ink;
    ctx.fillRect(-44,-35,88,70);
    ctx.fillStyle=white;
    ctx.font='italic 900 59px Arial, sans-serif';
    ctx.fillText(number,0,2,76);
    ctx.fillStyle=id === 'corsa' ? white : ink;
    ctx.font='italic 900 16px Arial, sans-serif';
    ctx.fillText({corsa:'FANATEC',sunset:'CORVETTE',acid:'HSR',prism:'Audi Sport'}[id],0,57,113);
  } else if (id === 'bubble' || id === 'panther') {
    ctx.fillStyle = id === 'bubble' ? '#0042b4' : ink;
    ctx.font = 'italic 900 39px Arial, sans-serif';
    ctx.fillText(id === 'bubble' ? 'BWT' : number,0,0,98);
  } else if (forward) {
    ctx.fillStyle = id === 'champagne' ? '#087543' : white;
    ctx.fillText(number,0,0,68);
  } else {
    ctx.fillStyle = white; ctx.fillRect(-35,-28,70,56);
    ctx.fillStyle = id === 'endurance' ? red : ink;
    ctx.fillRect(-33,-26,66,52); ctx.fillStyle = white;
    ctx.fillText(number,0,2,60);
  }
  ctx.restore();
  if (id === 'endurance') {
    ctx.save(); ctx.translate(537,0); ctx.transform(0,-1,-1,0,0,0);
    ctx.textAlign = 'center'; ctx.fillStyle = white; ctx.font = 'italic 900 59px Arial, sans-serif';
    ctx.fillText('FORD',0,10,168);
    ctx.fillStyle = '#ff243e'; ctx.font = 'italic 800 18px Arial, sans-serif';
    ctx.fillText('PERFORMANCE',0,38,168);
    ctx.restore();
  }
}

function collectionHood(ctx: Brush, id: CollectionSpray, number: string) {
  ctx.save();
  ctx.translate(153,0);ctx.transform(0,-1,-1,0,0,0);
  ctx.textAlign='center';ctx.textBaseline='middle';
  function text(word: string, colour: string, size: number, y: number, width: number) {
    ctx.font=`italic 900 ${size}px Arial, sans-serif`;
    ctx.fillStyle=colour;ctx.fillText(word,0,y,width);
  }
  switch (id) {
    case 'daytona':
      text('Red Bull','#e52420',38,-15,161); text('AMG',white,29,79,118);
      break;
    case 'dex': text('SHARP',red,22,45,102);break;
    case 'grello': text('PORSCHE',white,16,-27,105);text('IMSA',ink,19,55,79);break;
    case 'blueprint': text('Ford',white,24,75,67);break;
    case 'heart':
    case 'hybrid919':
    case 'pony64':
      ctx.fillStyle=id==='pony64'?white:red;ctx.fillRect(-47,-35,94,70);
      text(number,id==='pony64'?ink:white,56,3,83);
      if(id==='heart') text('THE HEART OF RACING',white,12,65,133);
      break;
    case 'mclhy':
      ctx.beginPath();ctx.arc(0,0,65,0,Math.PI*2);ctx.fillStyle=white;ctx.fill();
      text(number,'#25482d',91,0,89);break;
    case 'stock16':
      text('DODGE',white,32,86,236);
      ctx.strokeStyle=white;ctx.lineWidth=7;
      ctx.stroke(new Path2D('M-93 -30L0 -7L93 -30L47 54L0 18L-47 54Z'));
      text(number,white,112,-366,177);break;
    case 'sakura': text(number,white,53,0,94);break;
    case 'itype': text('tcs',white,46,0,97);break;
    case 'silverstar': text('/// AMG',white,21,-33,94);break;
  }
  ctx.restore();
}
