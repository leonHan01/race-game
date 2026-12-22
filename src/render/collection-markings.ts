import type { CollectionSpray } from '../content/collection-sprays';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';

type Brush = CanvasRenderingContext2D;
const white = '#ffffff';

function star(ctx: Brush, x: number, y: number, r: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points*2; i++) {
    const a = i*Math.PI/points;
    const radius = i%2 ? r*.38 : r;
    ctx.lineTo(x+Math.sin(a)*radius,y-Math.cos(a)*radius);
  }
  ctx.closePath();
  ctx.fill();
}

function blossom(ctx: Brush, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size,size);
  ctx.rotate(x*.23);
  const petal = new Path2D('M0 0C-.23 -.1 -.6 -.96 -.13 -1.06L0 -.88L.13 -1.06C.56 -.94 .25 -.06 0 0Z');
  for (let i=0; i<5; i++) {
    ctx.rotate(2*Math.PI/5);
    ctx.fillStyle = i%2 ? '#e96590' : '#ffabc7';
    ctx.fill(petal);
    ctx.fillStyle='#b92256';
    ctx.fillRect(-.04,-.53,.08,.53);
  }
  ctx.fillStyle = '#fff1ac';
  star(ctx,0,0,.32);
  ctx.restore();
}

// Mirror the road-body projection in projectWrap. A fixed arc would miss
// the wheel openings as soon as the design is applied to a longer car.
export function wheelStripes(ctx: Brush, vehicle: VehicleDefinition, id: string) {
  if (id !== 'rsq' && id !== 'grello') return;
  const road = roadSpec(vehicle);
  if (!road || (vehicle.edition ?? vehicle.id) === 'kite') return;
  const { radius, nose, tail, halfBase, height } = road;
  const sx = 1000/(nose+tail), sy = 208/(height*.66-.14);
  const y = 199.68 + (height*.66-radius)*sy;
  for (const axle of [-halfBase,halfBase]) {
    const x = (nose+axle)*sx;
    const copper = id === 'rsq';
    const r = radius + (copper ? .06 : .085);
    ctx.beginPath();
    ctx.ellipse(x,y,r*sx,r*sy,0,Math.PI-.55,2*Math.PI+.55);
    ctx.strokeStyle = copper ? '#fa5e32' : '#18b53a';
    ctx.lineWidth = copper ? 9 : 15;
    ctx.stroke();
  }
}

// Repeated marks stay out of the small SVG swatches. Paint once when the
// texture is selected, using a stable sequence for both sides and reloads.
export function collectionDetails(ctx: Brush, id: CollectionSpray) {
  ctx.save();
  function line(path: string, color: string, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  }
  switch (id) {
    case 'daytona':
      ctx.clip(new Path2D('M0 222L330 105L204 197L0 331Z M656 360L721 266L967 352L860 389Z M575 125L761 95L939 203L733 158Z M0 347L181 371L0 409Z'));
      ctx.fillStyle = '#164684';
      ctx.fillRect(0,0,1000,416);
      for (let i=-8; i<36; i++) {
        const x = i*31;
        line(`M${x} 0v405M${x} 0l230 405M${x} 0l-230 405`, '#eaf7ff',1.6);
      }
      break;
    case 'dex':
      ctx.fillStyle = white;
      ctx.clip(new Path2D('M0 0H257L179 103L0 86Z M0 333L149 311L77 397H0Z M261 339L395 331L474 416H267Z'));
      for (const y of [17,51,85,336,368,400]) {
        for (let x=15+y%3*12;x<480;x+=39) star(ctx,x,y,11.5);
      }
      break;
    case 'blueprint': {
      const glyphs = [
        'M-28 -21H-8L14 10V-24H23V23H7L-17 -7V21H-27Z',
        'M-23 23L-29 -13L19 -24V-8L-9 -3L-8 7L23 4L12 19Z',
        'M-26 -11L4 -20L29 9L-17 18L-4 -2L7 8',
        'M-22 21L-10 -21L20 6L-5 13L9 24M-26 -26L2 -26',
      ];
      const marks = glyphs.map(path => new Path2D(path));
      const rails = new Path2D('M-37 -26V25M33 -24V18M-20 32H18M-29 -31H16M-30 33H-26');
      ctx.clip(new Path2D('M0 0H1000V354L366 372L0 365Z'));
      for (let row=0; row<10; row++) for (let col=0; col<20; col++) {
        ctx.save();
        ctx.translate(col*53+row%2*24,row*43);
        ctx.rotate(((row*13+col*7+col*row)%11-5)*.33);
        ctx.scale(.65,.65);
        ctx.strokeStyle = (row+col)%4 ? '#092e72' : '#4585d0';
        ctx.lineWidth = 7;
        ctx.stroke(marks[(row*3+col+row*col)%4]);
        ctx.stroke(rails);
        ctx.restore();
      }
      break;
    }
    case 'heart':
      line('M599 253C575 235 577 205 599 221C621 205 623 235 599 253Z',white,3);
      line('M120 116L202 90L354 175M0 71L108 92L243 49','#478580',2);
      break;
    case 'mclhy':
      ctx.fillStyle = white;
      for (const [x,y,r] of [[380,311,9],[405,316,15]]) {
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      }
      break;
    case 'pony64':
      for (let i=0; i<22; i++) {
        const x = 702+i*11;
        line(`M${x} ${192-i*2}l24 57`,i<10?'#c6273a':'#f5f6fc',7);
      }
      for (let i=0; i<9; i++) line(`M${679+i*10} 292l-21 47`,'#bc2137',5);
      for (let i=0; i<3; i++) line(`M${158+27*i} 155l47 38`,white,17);
      break;
    case 'mwork':
      ctx.clip(new Path2D('M0 196L277 166L357 197L421 151L788 155L1000 225V361L443 382H0Z'));
      ctx.fillStyle='#08499d';
      ctx.fill(new Path2D('M575 223H623V193H670V162H759V188H720V205H702V235H638V267H610V294H575Z M710 266H756V239H792V219H838V242H815V270H784V290H710Z'));
      ctx.fillStyle='#1383e2';
      ctx.fill(new Path2D('M618 242H652V221H686V195H710V219H700V249H667V267H618Z M29 216H78V240H108V262H46V246H29Z'));
      for (let i=0; i<8; i++) {
        const x = 400+Math.min(i,7-i)*22;
        for (const [at,colors] of [[-368,['#105ad1','#09234d']],[-75,['#ff2543','#e9e6ed']],
          [-31,['#b00226','#ff1a3e']],[18,['#145aba','#093882']],[65,['#0f77d9','#071c45']],
          [121,['#052452','#044991']],[170,['#1484e5','#075eb6']]] as const) {
          ctx.fillStyle = colors[(i+at)&1];
          ctx.fillRect(x+at,154+i*28,52,29);
        }
      }
      ctx.fillStyle='#071c3b';
      ctx.fill(new Path2D('M479 307H500V281H530V291H553V312H532V301H512V325H479Z M561 253H582V232H599V266H561Z M83 268H114V294H135V319H107V304H83Z'));
      break;
    case 'stock16':
      for (let i=0; i<19; i++) line(`M0 ${261+5*i}l${754-i*8} -28`,'#77757b',2);
      line('M643 320L693 239L725 281L746 298L683 294Z','#99979e',5);
      break;
    case 'sakura':
      ctx.fillStyle=white;
      ctx.fill(new Path2D('M0 207L118 248L95 295L0 269Z M550 33L687 23L798 74L669 94Z M360 286L418 269L401 332L358 340Z M880 211L1000 94V145L903 231Z'));
      line('M562 37Q640 46 712 77M614 45L633 32M899 211L947 172L966 139L1000 132','#572d46',3);
      line('M20 181L81 155L118 119L180 112M102 134L97 120M707 257L788 195L845 160L916 159M778 201L817 175M456 12L569 62L629 60M0 237L74 270L111 256M575 57L704 53L774 70M361 327L399 291L423 279','#572d46',3);
      for (const [x,y,r] of [[44,171,10],[74,152,14],[96,124,8],[119,122,11],[154,116,14],
        [22,250,11],[45,251,10],[78,265,14],[397,291,16],[380,309,11],[402,313,8],
        [627,61,12],[652,56,15],[679,47,7],[695,62,11],[733,64,12],
        [733,235,10],[772,206,15],[791,193,8],[818,173,12],[851,156,14],[878,161,9],
        [479,23,10],[527,40,12],[569,60,14],[595,57,8],[613,45,11],[636,33,10],[679,70,10],
        [911,202,12],[932,177,10],[952,166,14],[966,141,8],[981,138,12]]) blossom(ctx,x,y,r);
      break;
    case 'itype': {
      const fade = ctx.createLinearGradient(274,203,720,310);
      fade.addColorStop(0,'#1083ef'); fade.addColorStop(.75,'#102047'); fade.addColorStop(1,'#101632');
      ctx.fillStyle = fade;
      ctx.fill(new Path2D('M278 182L726 230L665 353L306 375Z'));
      line('M0 344L92 315L130 316M532 217L684 223Q709 223 701 250L677 301M900 100L978 92L937 213','#62d9ff',6);
      ctx.fillStyle = '#0e326a';
      ctx.fill(new Path2D('M360 245L484 248L473 272L381 268Z'));
      break;
    }
    case 'fusion': {
      line('M628 219L715 221L682 304M898 98L978 102L937 205',white,7);
      const grain = ctx.createLinearGradient(390,212,410,307);
      grain.addColorStop(0,'#10121c');
      grain.addColorStop(.56,'#9cae0a');
      grain.addColorStop(1,'#e5ff00');
      ctx.clip(new Path2D('M283 225L486 216L526 273L391 342L288 359Z M732 299L979 165L1000 306Z'));
      ctx.fillStyle=grain;
      ctx.fillRect(280,160,720,206);
      for (let y=198; y<318; y+=4) {
        const r = Math.max(.35,(315-y)*.029);
        ctx.fillStyle = '#0c101b';
        ctx.beginPath();
        for (let x=280; x<1000; x+=5) {
          if (x>561 && x<755) continue;
          const px=x+2*Math.sin(x*y), py=y+1.5*Math.cos(x+y);
          ctx.moveTo(px+r,py);ctx.arc(px,py,r,0,2*Math.PI);
        }
        ctx.fill();
      }
      break;
    }
    case 'hybrid919':
      line('M0 57L192 47L265 68M304 230L577 205L671 189M342 359L720 345','#d9b576',2);
      for (let j=0; j<3; j++) line(`M${310+j*12} 180l3 42`,'#b98a56',5);
      break;
    case 'xtreme':
      line('M286 377Q598 361 671 157','#671328',4);
      line('M322 360Q555 337 614 211','#ff7890',2);
      break;
    case 'mkiv':
      for (let i=0; i<18; i++) {
        const x = 360+i*15;
        line(`M${x} ${306-i*3}l-53 72`,'#081c50',3+i*.38);
        line(`M${705+i*12} ${134-i*2}l-20 86`,'#0b2455',4);
        line(`M${81+i*9} 79l36 44`,'#2fe4fd',3);
      }
      for (let i=0; i<9; i++) line(`M${45+i*9} 318l-38 62`,'#101017',4);
      break;
    case 'rsq':
      for (let i=0; i<115; i++) line(`M${170+i*7} ${185-i*.23}l7 14`,'#e5512c',3.5);
      ctx.clip(new Path2D('M347 237L749 218L697 314L334 347Z M0 0H208L273 62L0 24Z'));
      for (let i=-35; i<100; i++) line(`M${i*8} 0l157 352M${i*8} 0l-139 352`,'#ff6736',1.5);
      break;
    case 'weissach':
      line('M55 87L270 104L301 46M306 379L630 348','#65101f',3);
      for (let i=0; i<5; i++) line(`M${622+i*13} 277l-21 34`,'#1b1c24',7);
      break;
    case 'silverstar': {
      const fade = ctx.createLinearGradient(495,198,954,298);
      fade.addColorStop(0,'#8f93aa00');
      fade.addColorStop(.4,'#8589a38a');
      fade.addColorStop(.83,'#464c66eb');
      fade.addColorStop(1,'#262a39');
      ctx.clip(new Path2D('M450 0H1000V305L777 349L696 323L450 346Z'));
      ctx.fillStyle=fade;
      ctx.fillRect(450,0,550,350);
      const emblem = new Path2D('M0 -1L.155 -.088L.866 .5L0 .18L-.866 .5L-.155 -.088Z');
      ctx.fillStyle=white;
      for (let i=0; i<18; i++) for (let j=0; j<9; j++) {
        const x=563+i*24+j%2*12, y=306-i*6+(j-4)*23;
        const r=Math.min(11,2+i*.84)*Math.max(.24,1-.036*(j-4)**2);
        ctx.save();
        ctx.globalAlpha = Math.min(.97,(i+1)*.105);
        ctx.translate(x,y);
        ctx.scale(r,r*1.2);
        ctx.fill(emblem);
        ctx.restore();
      }
      break;
    }
    case 'project8':
      ctx.fillStyle='#101c40';
      ctx.fill(new Path2D('M582 238L602 226Q619 201 655 210Q672 197 683 201L675 215Q703 222 715 242L745 260L703 251Q681 271 671 294L635 315L620 308L638 297Q655 277 639 258L624 254L613 271L611 256L598 253L588 247Z'));
      ctx.fillStyle='#3455ae';
      ctx.fill(new Path2D('M589 239L605 234L600 245Z M608 227L635 219L621 231Z M649 223L670 208L663 222Z M609 246Q641 225 660 252Q676 276 647 297Q673 255 609 246Z M671 230L703 244L684 244Z'));
      line('M598 259L606 280L615 268M627 307Q645 284 629 272L625 279','#111c42',4);
      line('M684 220Q727 193 794 223L758 221L805 244','#101c40',7);
      break;
    case 'touring': {
      ctx.lineCap='round';
      for (let i=0; i<36; i++) {
        const x = (i*113)%305, y=(i*77)%343;
        const dx=19+i%5*10, dy=(i%7-3)*15;
        line(`M${x} ${y}l${dx} ${dy}`,white,7+i%5*2);
        line(`M${x-4} ${y+4}l${dx+13} ${dy+3}`,white,2);
      }
      // Both directions of the mesh follow the same undulating surface.
      const mesh = new Path2D();
      function vertex(i: number, j: number, start: boolean) {
        const x = 453+i*12+j*2;
        const rise = 165/(1+Math.exp((713-x)/46));
        const y = 345-rise+j*6 + Math.sin(i*.54+j*.23)*(3+rise*.065);
        if (start) mesh.moveTo(x,y);
        else mesh.lineTo(x,y);
      }
      for (let i=0; i<=46; i++) for (let j=0; j<=9; j++) vertex(i,j,j===0);
      for (let j=0; j<=9; j++) for (let i=0; i<=46; i++) vertex(i,j,i===0);
      ctx.lineWidth=1.45;ctx.strokeStyle='#d1d7e5';ctx.stroke(mesh);
      break;
    }
    case 'obsidian':
      line('M288 365L498 352L683 322M0 387L131 353','#555761',2);
      line('M310 373L608 345','#232633',5);
      break;
  }
  ctx.restore();
}
