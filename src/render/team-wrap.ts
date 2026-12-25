import { sharedById, type PaintChoice } from '../content/shared-wraps';
import { sharedEditionTexture, teamPanels } from './shared-wrap';
import { isSprayPattern } from '../content/spray-patterns';
import { applySpray, sprayTexture, gt3Prints, sprayHalfHeight } from './vehicle-spray';
import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { fittedTeamWrap, type TeamWrap } from '../content/team-wraps';
import { cobraGraphics } from './spray-markings';

const white = '#fafaff', ink = '#111622', red = '#d81a2b', gold = '#ffcf29';
const printRegions = Object.values(gt3Prints);
const doorInsets: Record<string,number> = {
  scg003c:.12, missionx:.12, fvision75:.27, morgangt3:.19,
};

// Like the club editions, lay out the car nose to tail in 1000 units.
// y=0 is the bonnet centre, 200 the shoulder and 416 the rocker panel.
function artwork(ctx: CanvasRenderingContext2D, design: TeamWrap, vehicle: VehicleDefinition, shared: boolean) {
  const { inks: [base, rear, trim, type], layout, number, team } = design;
  const moto = vehicle.mode === 'motorcycle';
  const light = type.startsWith('#f');
  type Ink = string | CanvasGradient;
  function poly(color: Ink, ...xy: number[]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(xy[0], xy[1]);
    for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i+1]);
    ctx.fill();
  }
  function rect(color: Ink, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color; ctx.fillRect(x,y,w,h);
  }
  function disc(color: string, x: number, y: number, radius: number) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x,y,radius,0,Math.PI*2); ctx.fill();
  }
  function fade(start: number, end: number) {
    const shade = ctx.createLinearGradient(start,0,end,0);
    shade.addColorStop(0,base); shade.addColorStop(1,rear);
    return shade;
  }
  function text(value: string, color: string, size: number, width: number, outline?: string) {
    ctx.font = `italic 900 ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (outline) {
      ctx.lineWidth = size*.085; ctx.strokeStyle = outline;
      ctx.strokeText(value,0,0,width);
    }
    ctx.fillStyle = color;
    ctx.fillText(value,0,0,width);
  }

  if (vehicle.id === 'titan' && !shared) {
    rect(base,0,-416,1000,832);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(1,side);
      // Carry the hood flashes around the front shoulder. Keep the lettering
      // on the tall delivery panel, clear of the door seam and wheel cut.
      poly(trim,0,12,338,62,189,58,289,87,0,61);
      poly(rear,0,18,239,52,144,51,243,81,0,54);
      poly(rear,0,97,229,153,162,121,487,244,348,228,570,301,0,240);
      poly(trim,0,126,235,179,191,153,429,240,260,200,306,231,0,195);
      poly(base,0,132,276,202,0,168);
      poly(rear,510,269,642,198,614,228,858,100,829,140,1000,83,1000,416,33,416);
      poly(trim,354,376,721,262,675,290,1000,194,1000,215,553,353,632,313);
      for (let i=0; i<6; i++) {
        const x = 573+63*i;
        poly(base,x,358,x+77,293,x+43,337,x+61,329,x+10,405);
      }
      ctx.save();
      ctx.translate(746,174); ctx.scale(-side,1);
      ctx.rotate(side*.082);
      text(team,trim,102,348,base);
      ctx.restore();
      ctx.translate(434,297); ctx.scale(-side,1);
      text(number,type,103,146,base);
      ctx.restore();
    }
    return;
  }
  if (vehicle.id === 'scorpion' && !shared) {
    rect(base,0,-416,1000,832);
    function scratches(x: number, y: number, scale: number) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(scale,scale);
      for (let i=0;i<3;i++) {
        ctx.save();
        ctx.translate(i*27,-i*7);
        ctx.beginPath();
        ctx.moveTo(0,0);
        for (const [u,v] of [[13,3],[17,11],[14,16],[23,28],[23,37],[32,52],[30,57],
          [41,78],[39,83],[49,108],[39,101],[24,77],[23,68],[11,51],[12,44],[3,30],
          [3,24],[-6,12],[1,14],[-3,4]]) ctx.lineTo(u,v);
        ctx.closePath();
        ctx.lineJoin = 'round';
        ctx.lineWidth = 6; ctx.strokeStyle = type; ctx.stroke();
        ctx.fillStyle = trim; ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    // The nose has its own top projection, with a single centred claw.
    ctx.save();
    ctx.translate(35,0);
    ctx.rotate(-Math.PI/2);
    scratches(-30,12,.65);
    ctx.restore();
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(1,side);
      function mark(x: number, y: number, label: string, size: number, width: number, color: string, edge?: string) {
        ctx.save();
        ctx.translate(x,y); ctx.scale(-side,1);
        text(label,color,size,width,edge);
        ctx.restore();
      }
      // Keep all lettering on the physical skin, including the sloped
      // trailing edge of the sail and the narrowing panel below it.
      rect(fade(245,720),186,205,620,211);
      poly(rear,480,12,850,12,850,156,596,224,480,224);
      poly('#c1c5ca',489,221,570,219,787,137,570,224,489,225);
      poly(type,277,307,470,307,492,226,518,226,490,324,285,324);
      poly(white,279,324,489,324,482,327,282,327);
      poly(rear,260,383,541,383,586,359,563,396,260,396);
      mark(414,265,'MONSTER',28,139,white,type);
      mark(414,288,'E N E R G Y',14,119,trim,type);
      mark(428,347,'NITTO',35,119,type,white);
      mark(428,372,'CURRIE',17,92,white,type);
      scratches(257,255,.961);
      mark(624,163,number,117,96,type,'#d0d4d7');
      mark(668,163,'AZ',27,45,type,white);
      mark(539,119,'FOX',30,68,'#ff7724',type);
      mark(538,156,'ULTRA4',15,69,white,type);
      mark(536,186,'RACING',12,57,trim,type);
      for (const [j,column] of [
        ['WARN','ARB','KING','KC','PCI','FOX'],
        ['METHOD','NITTO','ATLAS','K&N','RIGID'],
        ['CAMPBELL','CURRIE','RCV'],
      ].entries()) {
        const x = 535+j*61;
        column.forEach((word,i) => {
          const y = 242+i*24;
          rect('#26282f',x-26,y-9,53,18);
          mark(x,y,word,13,47,i%2 ? '#f0ede7' : '#c7c9cb');
        });
      }
      mark(113,116,'NITTO',26,98,white,type);
      ctx.restore();
    }
    return;
  }
  if (vehicle.id === 'cobra' && !shared) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(1,side);
      cobraGraphics(ctx,side,rear,base,trim);
      ctx.restore();
    }
    return;
  }
  if (vehicle.id === 'broncor' && !shared) {
    // The horse, numbers and camouflage are part of the shell. Only the
    // red panels receive the team print, with pinstripes above the arches.
    rect(base,0,-416,1000,832);
    for (const side of [-1,1]) {
      rect(trim,741,side*203,136,side*2);
      rect(rear,741,side*206,136,side*3);
    }
    return;
  }
  if (vehicle.mode === 'bicycle') {
    // Only the enamel is printable. Keep original frame logos, forks and welds.
    rect(fade(260,810),0,-416,1000,832);
    for (const [x,w,color] of [[115,90,rear],[215,16,trim],[670,54,trim],[736,13,white],[766,13,white]] as const) {
      poly(color,x,0,x+w,0,x+w-124,416,x-124,416);
    }
    return;
  }

  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(1,side);
    rect(base,0,0,1000,416);
    switch (layout) {
      case 'works':
        // GT500-style painted fenders with a clean door and rising lower quarter.
        poly(rear, 0,328, 262,373, 553,359, 648,325, 788,207, 1000,210, 1000,416, 0,416);
        poly(trim, 0,318, 265,363, 553,350, 644,317, 784,202, 1000,201,
          1000,210, 788,209, 648,325, 553,359, 262,373, 0,328);
        poly(light ? white : trim, 0,170, 128,120, 308,174, 706,183, 955,130, 900,193,
          601,214, 351,210, 253,244, 29,222);
        if (light) {
          poly(white, 293,354, 432,228, 754,211, 628,328, 513,344);
          for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) {
            rect((i+j)%2 ? ink : white, 430+i*7, 335+j*7, 7,7);
          }
        }
        break;
      case 'fade':
        rect(fade(343,809),0,0,1000,416);
        poly(base, 0,366, 374,370, 708,337, 960,319, 1000,325, 1000,416, 0,416);
        poly(trim, 108,365, 420,366, 687,340, 466,373);
        poly(ink, 0,19, 320,35, 0,52);
        break;
      case 'pearl':
        rect(fade(530,970),0,0,1000,416);
        poly(rear, 0,357, 261,375, 572,361, 805,184, 1000,129, 1000,416, 0,416);
        poly(trim, 289,355, 551,351, 784,194, 570,358);
        rect(rear,125,0,105,107);
        break;
      case 'pro':
        poly(rear, 0,372, 557,342, 731,141, 833,41, 1000,0, 1000,416, 0,416);
        poly(trim, 0,367, 557,334, 734,137, 578,348, 0,389);
        poly(trim, 321,387, 574,358, 627,302, 588,366);
        rect(rear,0,0,1000,36);
        rect(trim,0,36,1000,4);
        rect(rear,788,0,212,179);
        rect(trim,788,0,212,7);
        break;
      case 'heritage':
        rect(rear,0,0,1000,52);
        rect(trim,0,0,1000,46);
        rect(rear,0,57,1000,3);
        poly(rear, 0,332, 280,333, 542,331, 787,233, 1000,232,
          1000,254, 794,259, 547,362, 277,363, 0,351);
        poly(trim, 0,355, 547,366, 791,263, 581,367, 529,375);
        break;
      case 'stars':
        rect(fade(220,550),0,0,1000,416);
        poly('#0d2440', 243,364, 392,239, 704,218, 1000,242, 1000,364, 496,386);
        poly(trim, 280,363, 517,361, 849,306, 507,377);
        ctx.strokeStyle = white; ctx.lineWidth = 3; ctx.beginPath();
        ctx.ellipse(760,275,177,69,-.14,1.6,4.65); ctx.stroke();
        for (const [x,y,r] of [[715,245,31],[674,247,13],[638,274,12],[680,296,14],[725,289,12]]) {
          poly(white,x-r*1.36,y,x-r*.22,y-r*.21,x,y-r,x+r*.22,y-r*.21,x+r*1.36,y,x+r*.22,y+r*.21,x,y+r,x-r*.22,y+r*.21);
        }
        break;
      case 'raid':
        // Three parallel stripes turn up over the rear wheel, leaving room for the plate.
        for (const [i,color] of [rear,trim,light ? white : type].entries()) {
          const y = 342+i*19;
          poly(color, 0,y-26, 310,y, 570+i*14,y, 767+i*14,y-158, 1000,y-158,
            1000,y-142, 773+i*14,y-142, 576+i*14,y+16, 310,y+16, 0,y-10);
          rect(color,0,109+i*17,1000,14);
        }
        break;
      case 'hex':
        rect(rear,0,0,1000,416);
        poly(base, 0,0, 316,0, 501,147, 1000,148, 1000,284, 734,248, 585,348,
          295,355, 0,294);
        poly(trim, 0,296, 295,355, 585,348, 732,249, 594,354, 297,364);
        for (let i = 0; i < 13; i++) {
          const x = 610+i*20, y = 214+(i%2)*19;
          for (let j = 0; j < (i<6 ? 2 : 1); j++) {
            const cy = y+38*j;
            const hex = (r: number) => [x-r,cy,x-r/2,cy-r*.86,x+r/2,cy-r*.86,x+r,cy,x+r/2,cy+r*.86,x-r/2,cy+r*.86];
            poly(white,...hex(21)); poly([rear,'#5186ca',red,rear,'#8ac9ff',gold][(i+2*j)%6],...hex(19));
          }
        }
        break;
      case 'club':
        // Preserve the modelled door numbers, stripes and safety car lettering.
        rect(fade(538,932),0,0,1000,416);
        poly(rear, 0,358, 558,359, 905,168, 1000,194, 1000,416, 0,416);
        poly(trim, 251,371, 554,355, 820,214, 566,365);
        poly(trim, 0,98, 305,167, 391,170, 192,155);
        break;
    }

    // Keep the two wordmarks upright and independent of the mirrored body lines.
    const decal = (x: number,y: number,draw: () => void) => {
      ctx.save(); ctx.translate(x,y); ctx.scale(-side,1); draw(); ctx.restore();
    };
    const mark = (x: number,y: number,label: string,c: string,h: number,w: number,edge?: string) =>
      decal(x,y,() => text(label,c,h,w,edge));
    const italia = vehicle.id === 'f458';
    const y = moto ? 280 : vehicle.id === 'p1' ? 269 : italia ? 289 : 294;
    const center = moto ? 434 : vehicle.id === 'p1' ? 447 : 489;
    if (layout === 'heritage' && number) {
      decal(center,y,() => {
        if (vehicle.id === 'p1') ctx.scale(.79,.79);
        disc(ink,0,0,56); disc(white,0,0,53);
        text(number,ink,68,89);
      });
      if (vehicle.id !== 'p1') mark(707,226,team,type,17,119,base);
    } else if (layout === 'pro') {
      mark(450,y,number || team,light ? trim : '#949da7',99,139);
      mark(497,352,team,type,16,129);
      mark(763,217,'PRO',trim,19,62);
    } else if (layout === 'fade') {
      mark(center-10,y-20,team,trim,51,210,base);
      mark(center+6,y+21,'RACING',base,47,201,trim);
      mark(748,225,'HANKOOK',ink,14,85);
    } else if (layout === 'pearl') {
      mark(center,y,team,type,68,244);
      mark(758,219,'MOTORSPORT',white,13,103,rear);
    } else if (layout !== 'club' || shared) {
      const raceRed = layout === 'works';
      // The Italia's door spans 347–590 on the side atlas at decal height.
      const x = moto ? 459 : italia ? 509 : vehicle.id === 'ibex' || vehicle.id === 'gtr' ? 535 : 523;
      const plateX = moto ? 311 : italia ? 389 : vehicle.id === 'ibex' ? 406 : vehicle.id === 'gtr' ? 390 : 371;
      const main = layout === 'stars' ? white : raceRed ? red : type;
      if (number) decal(plateX,y,() => {
        rect(ink,-36,-42,72,84); rect(white,-34,-40,68,80);
        rect(raceRed ? red : ink,-34,-40,68,15);
        ctx.translate(0,-32); text(layout === 'raid' ? 'RALLY' : 'GT WORLD',white,10,59);
        ctx.translate(0,36); text(number,ink,50,60);
        rect(gold,-34,25,68,11); ctx.translate(0,31); text('PIRELLI',red,10,54);
      });
      mark(x,y-4,team,main,layout === 'stars' ? 40 : 47,italia ? 154 : vehicle.id === 'ibex' ? 160 : 191,raceRed && light ? ink : undefined);
      mark(x,y+28,layout === 'raid' ? 'ALL TERRAIN' : 'RACING   TEAM',raceRed ? ink : main,12,137);
    }
    if (!moto && !vehicle.suspension?.crawler && vehicle.id !== 'amggt' && vehicle.id !== 'amggtcc' && vehicle.id !== 'm4') {
      const sponsorX = italia ? 947 : 916;
      mark(sponsorX,300,'MOTUL',white,13,italia ? 43 : 55,ink);
      mark(sponsorX,317,'BBS',white,12,30,ink);
      if (layout !== 'club') mark(480,385,'BILSTEIN    ·    RAYS    ·    NGK',white,10,149,ink);
    }
    ctx.restore();
  }

  if (moto || vehicle.id === 'amggt' || vehicle.id === 'amggtcc' || vehicle.id === 'm4' || vehicle.id === 'kite') return;
  // Bonnet reads from the front, deck from the chase camera.
  function deck(x: number, front: boolean, draw: () => void) {
    ctx.save(); ctx.translate(x,0);
    const dir = front ? -1 : 1;
    ctx.transform(0,dir,dir,0,0,0); draw(); ctx.restore();
  }
  if (layout !== 'club' || vehicle.suspension) {
    deck(layout === 'pearl' ? 177 : vehicle.id === 'p1' ? 99 : vehicle.id === 'g6' ? 130 : 163,true,() => {
      if (vehicle.id === 'p1') {
        text(team,ink,25,89);
      } else if (layout === 'heritage' && number) {
        disc(ink,0,0,58); disc(white,0,0,55); text(number,ink,69,92);
      } else {
        const darkHood = layout === 'pearl';
        text(team,layout === 'pro' ? trim : darkHood ? white : type,35,layout === 'pro' ? 155 : 174,
          layout === 'pro' ? ink : undefined);
      }
    });
  }
  if (number && (layout !== 'club' || vehicle.suspension)) {
    deck(536,false,() => {
      if (layout === 'heritage' && number) { disc(white,0,0,71); text(number,ink,87,116); }
      else text(number,layout === 'pro' ? trim : white,72,132,ink);
    });
  }
  deck(886,false,() => text(team,white,18,157,ink));
}

function wrapTexture(design: TeamWrap, vehicle: VehicleDefinition, compact: boolean, shared = false) {
  const canvas = document.createElement('canvas');
  const scale = compact || vehicle.mode === 'bicycle' ? .25 : vehicle.mode === 'motorcycle' || vehicle.id === 'broncor' ? 1 : 1.5;
  const half = shared ? sprayHalfHeight(vehicle) : 416;
  canvas.width = 1000*scale; canvas.height = 2*half*scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale,scale); ctx.translate(0,half);
  artwork(ctx,design,vehicle,shared);
  if (half > 416) teamPanels(ctx,design);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'team-wrap';
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = compact ? 1 : 4;
  return texture;
}

// Roll the sides down from the shoulders without cutting seams or duplicating
// the paint triangles. Imported bodies are centred on the axle, generated
// bodies on the road. Keep the longitudinal stripes running down the bumpers.
export function projectWrap(geometry: THREE.BufferGeometry, vehicle: VehicleDefinition, attribute = 'uv') {
  const half = attribute === 'sprayUv' ? sprayHalfHeight(vehicle) : 416;
  const atlas = half > 416 ? geometry.getAttribute('uv') : undefined;
  const shell = attribute === 'sprayUv' ? vehicle.edition ?? vehicle.id : undefined;
  const singleSeater = shell === 'kite';
  // Deep undercuts fold the shoulder projection back over the printed
  // numbers. Start the side projection further inboard on those bodies.
  const inset = shell ? doorInsets[shell] ?? 0 : 0;
  const pos = geometry.getAttribute('position');
  const uv = new THREE.Uint16BufferAttribute(new Uint16Array(pos.count*2), 2, true);
  const road = roadSpec(vehicle), trail = vehicle.suspension;
  const spec = road ?? trail;
  const nose = spec?.nose ?? 2.16, length = nose + (spec?.tail ?? 2.12);
  const width = road ? road.bodyWidth/2 : trail
    ? trail.crawler ? .66*trail.halfTrack : vehicle.id === 'titan' ? 1.1 : trail.halfTrack+.08
    : 1.03;
  const shoulder = road ? road.height*.66 - road.radius : trail ? .85 : 1.12;
  const sill = road ? .14 - road.radius : trail ? .04 : .3;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u: number, v: number;
    if (vehicle.mode === 'bicycle') {
      // Some frames expose a whole down tube, others just an enamel collar.
      u = (z-min.z)/Math.max(.001, max.z-min.z);
      v = .96 - .39*(y-min.y)/Math.max(.001, max.y-min.y);
    } else if (vehicle.mode === 'motorcycle') {
      u = (z+1.45)/2.9;
      v = .5 + Math.sign(x)*THREE.MathUtils.smoothstep(Math.abs(x),0,.115)*(.34-(y-1.11)*.57);
    } else if (vehicle.id === 'titan' && attribute === 'uv') {
      u = (z+nose)/length;
      const side = THREE.MathUtils.smoothstep(Math.abs(x),.62,.79);
      v = .5 + Math.sign(x)*THREE.MathUtils.lerp(.11*Math.abs(x)/1.05,(392-198*y)/832,side);
    } else if (vehicle.id === 'scorpion' && attribute === 'uv') {
      // Project the whole flank from one plane so the print stays aligned
      // across the inward fold at the belt. Park seat piping off the print.
      const hood = z < -1 && Math.abs(x) < .73;
      const flank = Math.abs(x) > .61 && !hood;
      u = hood || flank ? (z+nose)/length : .96;
      v = .5 + (hood ? x*214 : flank ? Math.sign(x)*(410-268*y) : 0)/832;
    } else if (vehicle.id === 'cobra') {
      // The sail above the door is printable all the way to the roof.
      // Keep the seat piping and reservoir caps off the sponsor artwork.
      const panel = Math.abs(x) > .61 && z > -.9 && z < .9;
      u = panel ? (z+nose)/length : .05;
      v = .5 + Math.sign(x)*(panel ? 411-270*y : 240)/832;
    } else if (singleSeater) {
      // The exposed flanks are narrow sidepods, dropping from 0.69 m
      // to the undercut at 0.24 m. Keep the nose on the centre stripe.
      u = (z+nose)/length;
      const side = THREE.MathUtils.smoothstep(Math.abs(x),.22,.52);
      // Ease the print over the airbox instead of stretching a single
      // row of petals across the whole engine cover.
      const flank = y > .55 ? Math.max(.025,.1185-.21*(y-.55)) : Math.min(.49,.377-.47*y);
      v = .5 + Math.sign(x)*THREE.MathUtils.lerp(.49*Math.abs(x),flank,side);
    } else {
      u = (z+nose)/length;
      const offset = inset && inset * (1-THREE.MathUtils.smoothstep(Math.abs(u-.51),.18,.29));
      const side = THREE.MathUtils.smoothstep(Math.abs(x)/width, .58-offset, .9-offset);
      const drop = THREE.MathUtils.clamp((shoulder-y)/(shoulder-sill), 0, 1);
      v = .5 + Math.sign(x)*THREE.MathUtils.lerp(.24*Math.abs(x)/width, .24 + drop*.25, side);
    }
    if (half > 416) {
      v = .5 + (v - .5) * 416 / half;
      // Only the dedicated decal islands occupy the bottom of the atlas.
      if (atlas && atlas.getY(i) > 1538/1664) {
        const px = atlas.getX(i)*1536, py = atlas.getY(i)*1664;
        for (const [left,top,right,bottom,cx,cy,w] of printRegions) {
          if (px < left-1 || px > right+1 || py < top-1 || py > bottom+1) continue;
          u = (cx + ((px-left)/(right-left)-.5)*w)/1000;
          v = .5 + (cy + ((py-top)/(bottom-top)-.5)*40)/(2*half);
          break;
        }
      }
    }
    uv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
  }
  geometry.setAttribute(attribute, uv);
}

/** Run after the stock colour is set, including after a GLB or a rider swap.
 * Resolve the live material because mud shading can clone it during a race. */
export function applyTeamWrap(root: THREE.Group, vehicle: VehicleDefinition, finish: 'team' | 'rival' | 'stock',
  spray: PaintChoice = 'none', photo = true, onReady?: (failed: boolean) => void) {
  const design = fittedTeamWrap(vehicle.id);
  if (typeof document === 'undefined' || vehicle.mode === 'longboard') return;
  const id = vehicle.edition ?? vehicle.id;
  const body = root.getObjectByName(id + '_body');
  const paint = body ? body.children.find(part => part instanceof THREE.Mesh && part.material.name === 'Paint_' + id)
    : root.getObjectByName(vehicle.mode === 'bicycle' ? 'Paint' : vehicle.mode === 'motorcycle' ? 'motorcycle-paint' : 'vehicle-paint');
  if (!(paint instanceof THREE.Mesh) || !(paint.material instanceof THREE.MeshStandardMaterial)) return;
  const generated = paint.name === 'vehicle-paint';
  if (generated || vehicle.racer) {
    const showNumber = generated ? finish === 'stock' && spray === 'none' : isSprayPattern(spray);
    for (const part of root.getObjectsByProperty('name', 'vehicle-number')) part.visible = showNumber;
  }
  const material = paint.material;
  // The stock No. 65 atlas already has the photo-aligned door artwork.
  // Avoid laying a second, generic horse and number over the original.
  if (vehicle.id === 'mustanggt3' && material.map && photo &&
      (spray === 'endurance' || spray === 'edition:mustanggt3')) spray = 'none';
  if (spray !== 'none' && !paint.geometry.hasAttribute('sprayUv')) {
    // Edition UVs belong to an authored atlas. Never overwrite them. Doors
    // opened before the first spray share the body's expanded vertex buffer.
    projectWrap(paint.geometry, vehicle, 'sprayUv');
    const uv = paint.geometry.getAttribute('sprayUv');
    root.traverse(part => {
      if (part instanceof THREE.Mesh && part.material === material &&
        part.geometry.attributes.position === paint.geometry.attributes.position) part.geometry.setAttribute('sprayUv', uv);
    });
  }
  if (vehicle.id === 'amggt' || vehicle.id === 'amggtcc' || vehicle.id === 'kite' || vehicle.id === 'gt3rpinky') {
    body?.traverse(part => {
      if (part instanceof THREE.Mesh && ['Safety car vinyl','Stock 09','Pinky teeth'].includes(part.material.name)) {
        part.visible = spray === 'none';
      }
    });
  }
  applySpray(material, spray, photo, () => {
    if (spray === 'none') return null;
    if (isSprayPattern(spray)) return sprayTexture(spray, vehicle, photo);
    const wrap = sharedById.get(spray)!;
    return wrap.team ? wrapTexture(wrap.team, vehicle, false, true)
      : sharedEditionTexture(wrap, vehicle, paint.geometry.hasAttribute('uv'));
  }, onReady);
  if (!design || vehicle.edition) return;
  if (finish === 'stock') {
    if (material.map?.name === 'team-wrap') {
      material.map.dispose();
      material.map = null;
      material.needsUpdate = true;
    }
    return;
  }
  if (material.map && material.map.name !== 'team-wrap') return;
  if (!material.map) {
    if (!paint.geometry.hasAttribute('uv')) projectWrap(paint.geometry, vehicle);
    material.map = wrapTexture(design, vehicle, finish === 'rival');
    material.needsUpdate = true;
  }
  material.color.set(0xffffff);
  const accent = root.getObjectByName('vehicle-accent');
  if (accent instanceof THREE.Mesh) accent.material.color.set(design.inks[2]);
}
