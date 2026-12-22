import type { PaintChoice } from '../content/shared-wraps';
import { hoodMarkings, sideMarkings } from './spray-markings';
import { wheelStripes } from './collection-markings';
import { collectionSprays, isCollectionSpray, type CollectionSpray } from '../content/collection-sprays';
import * as THREE from 'three';
import { sprayPatterns, type SprayPattern } from '../content/spray-patterns';
import type { VehicleDefinition } from '../content/vehicles';

// Reserve two strips for the GT3 decals. Body projection would squash the
// lettering on the vertical panels and stretch it across the glass.
export function sprayHalfHeight(vehicle: VehicleDefinition) {
  return vehicle.type === 'GT3' || vehicle.edition === 'mustanggt3' || vehicle.edition === 'tlxgt' ||
    vehicle.edition === 'm4clubsport' || vehicle.edition === 'supragt500' ? 464 : 416;
}

// Source rectangles in blender_gt3.py's 1536 x 1664 atlas, followed by the
// centre and width of each print on the spray texture. Leave bleed for mips.
export const gt3Prints = {
  timing: [6,1540,250,1611,250,-440,94],
  end: [1244,1542,1490,1607,500,-440,120],
  bumper: [1242,1619,1491,1659,720,-440,126],
  plate: [963,1542,1226,1658,900,-440,116],
  banner: [266,1542,945,1658,250,440,420],
  wing: [6,1622,250,1659,750,440,330],
} as const;

const endplates: Record<Exclude<SprayPattern, 'none' | CollectionSpray>, [string, string]> = {
  endurance: ['FORD', '#d50024'], glacier: ['DENSO', '#c80423'],
  acid: ['HSR', '#153732'], heritage: ['MARTINI', '#062c77'],
  sunset: ['OMP', '#121017'], prism: ['GT', '#151c2c'],
  bubble: ['BWT', '#0042b4'], mosaic: ['M', '#1043bc'],
  panther: ['apex', '#181d21'], tricolore: ['OMP', '#101420'],
  orchid: ['ASCARI', '#73428e'], champagne: ['ACURA', '#087644'],
  ember: ['RACING', '#e03a00'], summit: ['TOTAL', '#c50021'],
  claw: ['43', '#17181c'], papaya: ['03', '#ee7300'],
  alpina: ['ALPINA', '#003693'], orbit: ['ACURA', '#17213c'],
  viper: ['SRT', '#113065'], aureate: ['SPORT', '#cf0024'],
  brooklands: ['MORGAN', '#24322e'],
  spectrum: ['V', '#181b20'], corsa: ['aws', '#101116'],
  hex: ['GT3', '#151621'], dakar: ['Audi', '#c90923'],
  slipstream: ['VISA', '#113fc9'], lagoon: ['AMR', '#005159'],
  outback: ['NITTO', '#b91d20'],
};

const banners: Partial<Record<SprayPattern,string>> = {
  daytona:'AMG', dex:'LAMBORGHINI', grello:'PORSCHE', heart:'ASTON MARTIN',
  pony64:'64', mwork:'M  Motorsport', hybrid919:'PORSCHE',
  mkiv:'FORD PERFORMANCE', endurance:'FORD PERFORMANCE', touring:'M  Motorsport', weissach:'PORSCHE',
  acid:'PORSCHE', heritage:'MARTINI RACING', sunset:'CORVETTE',
  prism:'Audi Sport', mosaic:'M  Motorsport', panther:'JAGUAR',
  tricolore:'GT OPEN', ember:'CORVETTE',
  summit:'PEUGEOT SPORT', claw:'[HOONIGAN]', papaya:'McLaren',
  viper:'SRT  VIPER', aureate:'RENAULT SPORT',
  spectrum:'V  RACING', corsa:'FANATEC', hex:'LAMBORGHINI', dakar:'Audi Sport',
  lagoon:'ASTON MARTIN',
};

const accents: Partial<Record<SprayPattern,string>> = {
  dex:'#23a252', heart:'#ffdf38', acid:'#a4ff0f', sunset:'#ffce17', bubble:'#ff83cf',
  mosaic:'#098aff', panther:'#9fa7b4', prism:'#ef3526', lagoon:'#c4ff39', orbit:'#ff5518',
  alpina:'#74f047', aureate:'#f5c620', claw:'#b9ed18', heritage:'#16ace9',
};

function gt3Panels(ctx: CanvasRenderingContext2D, id: Exclude<SprayPattern, 'none'>) {
  const [word, background] = isCollectionSpray(id) ? collectionSprays[id].wing : endplates[id];
  const { number } = sprayPatterns[id];
  const dark = '#10131b', light = '#fafaff', red = '#d71325';
  const banner = banners[id] ?? word;
  const pale = ['daytona','dex','grello','pony64','hybrid919','glacier','heritage','bubble','orbit','viper','prism'].includes(id);
  function panel(key: keyof typeof gt3Prints, bg: string, fg: string, title: string, font: string) {
    const [,,,,x,y,w] = gt3Prints[key];
    ctx.fillStyle = bg;
    ctx.fillRect(x-w/2-6,y-24,w+12,48);
    ctx.fillStyle = fg;
    ctx.font = font;
    ctx.save();
    ctx.translate(x,y+1);
    const stretch = (key === 'banner' || key === 'wing') && title.length <= 5 ? 2.1 : 1;
    ctx.scale(stretch,1);
    ctx.fillText(title,0,0,(key === 'banner' ? w-120 : w-10)/stretch);
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bold = 'italic 900 31px Arial, sans-serif';
  if (number) panel('timing',dark,'#ff5361',number,'bold 37px monospace');
  else panel('timing','#273039','#dce1eb',word,'italic 900 21px Arial, sans-serif');
  panel('end',background,light,word,bold);
  panel('banner',pale ? light : dark,pale ? dark : light,banner,'italic 900 34px Arial, sans-serif');
  const wing = id === 'pony64' ? 'FORD PERFORMANCE' : banner;
  panel('wing',dark,light,wing,bold);
  const [,,,,x,y,w] = gt3Prints.banner;
  ctx.fillStyle = accents[id] ?? background;
  for (const side of [-1,1]) {
    ctx.save();
    ctx.translate(x+side*w/2,y);
    ctx.scale(-side,1);
    ctx.fill(new Path2D('M-5 -23H51L29 23H-5Z M58 -23H64L42 23H36Z'));
    if (id === 'pony64') ctx.fill(new Path2D('M135 -13L138 -4H148L140 2L143 12L135 6L127 12L130 2L122 -4H132Z'));
    ctx.restore();
  }
  if (['daytona','grello','dex','acid','brooklands'].includes(id)) panel('bumper',red,light,'MOTUL',bold);
  else if (['tricolore','bubble','ember','papaya','corsa','prism','orbit','hex'].includes(id)) {
    panel('bumper','#ffcd10',red,'PIRELLI',bold);
  } else panel('bumper','#104191',light,'MICHELIN',bold);
  panel('plate',dark,light,number ? 'GT  '+number : word,bold);
  ctx.restore();
}

export function sprayTexture(id: Exclude<SprayPattern, 'none'>, vehicle: VehicleDefinition, photo: boolean) {
  const { mode } = vehicle;
  const shell = vehicle.edition ?? vehicle.id;
  const fixedNumbers = vehicle.suspension?.crawler === true || ['clipper','chisel','quartz','anvil','spire'].includes(shell);
  const half = sprayHalfHeight(vehicle);
  const canvas = document.createElement('canvas');
  const scale = mode === 'bicycle' ? .5 : mode === 'car' ? 1.5 : 1;
  canvas.width = 1000 * scale;
  canvas.height = 2 * half * scale;
  const ctx = canvas.getContext('2d')!;
  if (photo) {
    ctx.fillStyle = sprayPatterns[id].base;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.scale(scale, scale);
  ctx.translate(0, half);
  const layers = sprayPatterns[id].layers.map(({ fill, path }) => ({ fill, shape: new Path2D(path) }));

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.beginPath();
    ctx.rect(0,0,1000,416);
    ctx.clip();
    if (mode === 'bicycle') {
      // Frame enamel spans 58..383 in this projection. Fill it with the flank.
      ctx.translate(0, -215);
      ctx.scale(1, 1.5);
    }
    for (const { fill, shape } of layers) {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    if (mode === 'car') wheelStripes(ctx,vehicle,id);
    if (mode !== 'bicycle') sideMarkings(ctx, id, side, mode === 'car', fixedNumbers, shell);
    ctx.restore();
  }
  if (half > 416) gt3Panels(ctx, id);
  if (mode === 'car' && !fixedNumbers) hoodMarkings(ctx, id, shell === 'kite');
  const map = new THREE.CanvasTexture(canvas);
  return map;
}

type Paint = THREE.MeshStandardMaterial;
const sprays = new WeakMap<Paint, ReturnType<typeof installSpray>>();

// Keep one set of uniforms for all switches. The native atlas uses the
// original UVs, leaving both the underlying finish and mud shading intact.
function installSpray(material: Paint) {
  const map = { value: null as THREE.Texture | null };
  const native = { value: false };
  const state = { map, native, id: 'none' as PaintChoice, photo: true, generation: 0 };
  sprays.set(material,state);
  material.addEventListener('dispose', () => {
    state.generation++;
    map.value?.dispose();
    map.value = null;
    state.id = 'none';
  });
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey() + '-vehicle-spray';
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.sprayMap = map;
    shader.uniforms.sprayNative = native;
    shader.vertexShader = 'uniform bool sprayNative; attribute vec2 sprayUv; varying vec2 vSprayUv;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSprayUv = sprayNative ? uv : sprayUv;');
    shader.fragmentShader = 'uniform sampler2D sprayMap; varying vec2 vSprayUv;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec4 sprayInk = texture2D(sprayMap, vSprayUv);
        diffuseColor.rgb = mix(diffuseColor.rgb, sprayInk.rgb, sprayInk.a);`);
  };
  material.needsUpdate = true;
  return state;
}

// A pending donor can finish after another selection or after car disposal.
// Only the current request can publish its map or wake an idle renderer.
export function applySpray(material: Paint, id: PaintChoice, photo: boolean,
  create: () => THREE.Texture | Promise<THREE.Texture> | null, onReady?: (failed: boolean) => void) {
  if (id === 'none' && !sprays.has(material)) return;
  const state = sprays.get(material) ?? installSpray(material);
  if (state.id === id && state.photo === photo) return;
  const generation = ++state.generation;
  state.id = id;
  state.photo = photo;
  state.map.value?.dispose();
  state.map.value = null;
  state.native.value = false;
  function commit(texture: THREE.Texture) {
    if (generation !== state.generation) {
      texture.dispose();
      return;
    }
    texture.name = id;
    texture.userData.photo = photo;
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    state.native.value = texture.userData.nativeAtlas === true;
    state.map.value = texture;
  }
  const result = create();
  if (result instanceof Promise) {
    result.then(texture => {
      commit(texture);
      if (generation === state.generation) onReady?.(false);
    }, error => {
      if (generation !== state.generation) return;
      state.id = 'none';
      console.warn('Could not load livery', id, error);
      onReady?.(true);
    });
  } else if (result) commit(result);
}
