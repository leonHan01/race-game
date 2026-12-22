import type { TeamWrap } from '../content/team-wraps';
import * as THREE from 'three';
import editions from '../content/editions.json';
import type { SharedWrap } from '../content/shared-wraps';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { gt3Prints, sprayHalfHeight } from './vehicle-spray';

function rearPanel(vehicle: VehicleDefinition) {
  const model = vehicle.edition;
  if (!model || !Object.hasOwn(editions,model)) return false;
  const entry = editions[model as keyof typeof editions];
  return 'rearPrint' in entry && entry.rearPrint;
}

// The three 1536 x 512 islands in edition-wraps.py are left, right and
// deck. Preserve the native atlas on authored shells, including the small
// print panels. A street donor may lack the race car's dedicated panels.
function fitAtlas(image: HTMLImageElement, source: VehicleDefinition, target: VehicleDefinition) {
  if (source.edition === target.edition) return image;
  const fillRear = rearPanel(target) && !rearPanel(source);
  const formula = target.edition === 'kite';
  const fillTabs = !formula && (sprayHalfHeight(target)>416 || target.edition==='brz' || target.edition==='grsupra')
    && source.type!=='GT3' && source.type!=='GT500';
  if (!fillRear && !formula && !fillTabs) return image;

  const canvas = document.createElement('canvas');
  canvas.width=1536; canvas.height=1664;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image,0,0);
  if (fillRear) {
    // Extend the last transverse section of the deck down the rear bumper.
    ctx.save();
    ctx.transform(0,-1,1,0,0,132);
    ctx.drawImage(image,1498,1024,8,512,0,0,132,400);
    ctx.restore();
    ctx.fillStyle='#13171e';
    ctx.fillRect(1136,512,400,76);
  }
  if (formula) {
    // The formula flap spans the entire width of the bottom print strip.
    if (source.type==='GT3' || source.type==='GT500') {
      ctx.drawImage(image,266,1542,679,116,0,1536,1536,128);
    } else {
      ctx.drawImage(image,0,1256,1536,48,0,1536,1536,128);
    }
  } else if (fillTabs) {
    // Keep blank sponsor panels neutral. Never borrow another car's
    // numbers, or stretch a single-seater wing across the windscreen.
    ctx.fillStyle='#111824';
    ctx.fillRect(0,1536,1536,128);
    ctx.fillStyle='#fff';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='italic 900 76px Arial, sans-serif';
    ctx.fillText(source.name.split(' · ')[0],605,1600,620);
  }
  return canvas;
}

// Roll the deck and two flanks onto the continuous projection used by
// ordinary cars, off-road vehicles and bikes. Right-side lettering already
// reads outward in the donor, so reverse its longitudinal coordinate.
function rollAtlas(image: HTMLImageElement, vehicle: VehicleDefinition) {
  const canvas = document.createElement('canvas');
  const scale = vehicle.mode==='car' ? 1.5 : vehicle.mode==='bicycle' ? .5 : 1;
  canvas.width=1000*scale; canvas.height=832*scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale,scale);
  ctx.translate(0,416);
  const height = roadSpec(vehicle)?.height ?? 1.4;
  const shoulder = 174; // 66% above the ground, as in projectWrap.
  const sill = Math.round(512*(1-.14/height));
  if (vehicle.mode==='bicycle') {
    ctx.drawImage(image,0,shoulder,1536,sill-shoulder,0,-416,1000,832);
  } else {
    ctx.drawImage(image,0,1024,1536,512,0,-201,1000,402);
    ctx.save();
    ctx.scale(1,-1);
    ctx.drawImage(image,0,shoulder,1536,sill-shoulder,0,200,1000,216);
    ctx.restore();
    ctx.translate(1000,0);
    ctx.scale(-1,1);
    ctx.drawImage(image,0,512+shoulder,1536,sill-shoulder,0,200,1000,216);
  }
  return canvas;
}

export async function sharedEditionTexture(wrap: SharedWrap, target: VehicleDefinition, hasUV: boolean) {
  const image = await new THREE.ImageLoader().loadAsync(`/editions/${wrap.source.id}.webp`);
  const native = !!target.edition && hasUV && (!target.velocity || target.velocity.folder==='editions');
  const surface = native ? fitAtlas(image,wrap.source,target) : rollAtlas(image,target);
  const texture = new THREE.Texture(surface);
  texture.userData.nativeAtlas = native;
  texture.needsUpdate = true;
  return texture;
}

// Team designs are vector artwork, so draw their extra panels at the
// recipient's resolution instead of stretching the top edge of the body.
export function teamPanels(ctx: CanvasRenderingContext2D, design: TeamWrap) {
  const { team, number, inks } = design;
  ctx.textBaseline='middle'; ctx.textAlign='center';
  for (const [key,[,,,,x,y,w]] of Object.entries(gt3Prints)) {
    const timing = key==='timing' || key==='plate';
    ctx.fillStyle=timing ? '#10141a' : inks[1];
    ctx.fillRect(x-w/2-6,y-24,w+12,48);
    ctx.font='italic 900 31px Arial, sans-serif';
    ctx.fillStyle=timing ? '#fff' : inks[3];
    ctx.fillText(timing && number ? number : team,x,y,w-8);
  }
}
