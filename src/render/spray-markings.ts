import { pony, sprayPatterns, type SprayPattern } from '../content/spray-patterns';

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
}

function stars(ctx: Brush, side: number) {
  ctx.save();
  ctx.translate(659, 284);
  ctx.scale(-side, 1);
  ctx.fillStyle = '#0b2c67';
  ctx.fillRect(-59,-62,61,34);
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

// Layout stays nose to tail on both sides, but type and numbers must read
// from outside. The hood plate is oriented toward the approaching viewer.
export function sideMarkings(ctx: Brush, id: Exclude<SprayPattern,'none'>, side: number, car: boolean, fixedNumbers: boolean) {
  const { number } = sprayPatterns[id];
  function label(x: number, y: number, text: string, color: string, height: number, width: number, tilt = 0,
    font = 'italic 900') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(-side, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `${font} ${height}px Arial, sans-serif`;
    ctx.fillText(text, 0, 0, width);
    ctx.restore();
  }
  function plate(x: number, y: number, bg: string, color: string, sponsor: string, footer: string) {
    if (fixedNumbers) return;
    const scale = car ? 1 : .75;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.fillStyle = white;
    ctx.fillRect(-39,-53,78,106);
    ctx.fillStyle = bg;
    ctx.fillRect(-37,-40,74,72);
    ctx.fillStyle = ink;
    ctx.fillRect(-37,34,74,16);
    label(0,-46,sponsor,ink,10,69);
    label(0,-2,number,color,62,70,0,'900');
    label(0,43,footer,white,11,64);
    ctx.restore();
  }
  switch (id) {
    case 'endurance':
      mustang(ctx);
      plate(412,286,'#ca0021',white,'WeatherTech','IMSA     GTD PRO');
      label(393,363,'FORD','#162c50',18,67);
      label(491,363,'PERFORMANCE',red,16,122);
      label(676,371,'MULTIMATIC',white,12,78);
      label(318,350,'sparco',white,14,47);
      label(924,355,'VP',white,20,30);
      label(86,377,'MICHELIN',white,13,63);
      break;
    case 'glacier':
      plate(381,293,white,ink,'AUTOBACS','PONOS');
      label(509,253,'KOBELCO','#098bec',37,162,0,'900');
      label(508,300,'DENSO','#c80423',44,160);
      label(503,396,'BRIDGESTONE',white,12,96);
      label(668,310,'HKS',white,13,46);
      label(298,267,'AISIN','#0955bc',12,46);
      label(916,307,'WAKO’S',white,15,68);
      break;
    case 'acid':
      plate(391,284,white,ink,'ROWE','MOTORSPORT');
      label(530,277,'T E N',ink,33,117,0,'600');
      label(530,321,'HSR',ink,39,119,0,'900');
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
      ctx.fillStyle = '#043879';
      ctx.beginPath(); ctx.ellipse(698,264,49,52,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = red;
      ctx.beginPath(); ctx.arc(698,264,36,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = white; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ink; ctx.fillRect(651,252,94,24);
      label(698,265,'MARTINI',white,19,88,0,'900');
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
      label(738,215,'ORLANDOCORP.COM',yellow,24,239,-.147,'900');
      label(668,374,'OMP',ink,17,43);
      label(391,391,'Mobil 1',ink,13,55);
      break;
    case 'prism':
      stars(ctx,side);
      plate(389,297,white,ink,'GT WORLD','PIRELLI');
      label(511,262,'Shawand','#272b32',34,157,0,'500');
      label(511,303,'Partners','#272b32',38,157,0,'500');
      label(511,342,'Financial Services',ink,16,156,0,'500');
      label(457,399,'KELSO ELECTRICAL',white,13,142);
      label(730,182,'ASF XE',white,13,52);
      label(932,329,'LIQUI MOLY',white,16,65);
      break;
  }
}

export function hoodMarkings(ctx: Brush, id: Exclude<SprayPattern,'none'>) {
  const { number } = sprayPatterns[id];
  ctx.save();
  ctx.translate(id === 'heritage' ? 89 : 173,0);
  ctx.transform(0,-1,-1,0,0,0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px Arial, sans-serif';
  if (id === 'heritage') {
    ctx.fillStyle = white;
    ctx.beginPath(); ctx.arc(0,0,68,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.font = 'bold 97px Arial, sans-serif';
    ctx.fillText(number,0,4,114);
  } else if (id === 'glacier') {
    ctx.fillStyle = red; ctx.font = 'italic 900 32px Arial, sans-serif';
    ctx.fillText('BOSCH',0,0,123);
  } else {
    ctx.fillStyle = white; ctx.fillRect(-35,-28,70,56);
    ctx.fillStyle = id === 'endurance' ? red : id === 'sunset' ? '#00ae72' : ink;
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
