import { hoodMarkings, sideMarkings } from './spray-markings';
import * as THREE from 'three';
import { sprayPatterns, type SprayPattern } from '../content/spray-patterns';
import type { VehicleDefinition } from '../content/vehicles';

// Reserve a separate strip for the GT3 endplates and timing panel. Body UVs
// run directly through the rear hatching and would squash type into a line.
export function sprayHalfHeight(vehicle: VehicleDefinition) {
  return (vehicle.edition ?? vehicle.id) === 'mustanggt3' ? 464 : 416;
}

function sprayTexture(id: Exclude<SprayPattern, 'none'>, vehicle: VehicleDefinition, photo: boolean) {
  const { mode } = vehicle;
  const shell = vehicle.edition ?? vehicle.id;
  const fixedNumbers = ['clipper','chisel','quartz','anvil','spire'].includes(shell);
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
    if (mode === 'bicycle') {
      // Frame enamel spans 58..383 in this projection. Fill it with the flank.
      ctx.translate(0, -215);
      ctx.scale(1, 1.5);
    }
    for (const { fill, shape } of layers) {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    if (mode !== 'bicycle') sideMarkings(ctx, id, side, mode === 'car', fixedNumbers);
    if (half > 416) {
      ctx.save();
      ctx.translate(250,441);
      ctx.scale(-side,1);
      ctx.fillStyle = '#0e1421';
      ctx.fillRect(-53,-23,106,46);
      ctx.fillStyle = '#ff5361';
      ctx.font = 'bold 38px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sprayPatterns[id].number,0,14,80);
      ctx.restore();
    }
    if (half > 416 && id === 'endurance') {
      ctx.fillStyle = '#d50024';
      ctx.fillRect(418,418,164,46);
      ctx.translate(500,441);
      ctx.scale(-side,1);
      ctx.fillStyle = '#fff';
      ctx.font = 'italic 900 31px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FORD',0,11,98);
    }
    ctx.restore();
  }
  if (mode === 'car' && !fixedNumbers) hoodMarkings(ctx, id);
  const map = new THREE.CanvasTexture(canvas);
  map.name = id;
  map.userData.photo = photo;
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

type Paint = THREE.MeshStandardMaterial;
const sprays = new WeakMap<Paint, { value: THREE.Texture | null }>();

// Keep the original colour, team / edition atlas and gloss. Blend before the
// baked vertex shading and mud, in the existing opaque paint draw call.
export function applySpray(material: Paint, vehicle: VehicleDefinition, id: SprayPattern, photo: boolean) {
  // Three caches compiled programs on each material. Keep one uniform across
  // all switches. Its null sampler resolves to Three's transparent 1px texture.
  const active = sprays.get(material);
  if (active) {
    if (active.value?.name === id && active.value.userData.photo === photo) return;
    active.value?.dispose();
    active.value = id === 'none' ? null : sprayTexture(id, vehicle, photo);
    return;
  }
  if (id === 'none') return;
  const map = { value: sprayTexture(id, vehicle, photo) };
  sprays.set(material, map);
  material.addEventListener('dispose', () => map.value?.dispose());
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey() + '-vehicle-spray';
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.sprayMap = map;
    shader.vertexShader = 'attribute vec2 sprayUv; varying vec2 vSprayUv;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSprayUv = sprayUv;');
    shader.fragmentShader = 'uniform sampler2D sprayMap; varying vec2 vSprayUv;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec4 sprayInk = texture2D(sprayMap, vSprayUv);
        diffuseColor.rgb = mix(diffuseColor.rgb, sprayInk.rgb, sprayInk.a);`);
  };
  material.needsUpdate = true;
}
