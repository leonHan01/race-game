import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';

// Keep the same mineral surface from the parent rock down to loose scree.
// Damp gullies support more moss than exposed ridges.
export function passStone(material: THREE.Material, stage: StageDefinition) {
  if (!stage.mountainPass || stage.scenery?.landscape) return;
  material.userData.mossyStone = true;
  material.userData.stoneWet = stage.id === 'usui' ? 1 : stage.id === 'akagi' ? .7 : stage.id === 'akina' ? .51 : .36;
}

type TileName = 'asphalt_02_disp' | 'mossy_rock_disp' | 'asphalt_02_diff' | 'forest_floor_diff' | 'mossy_rock_diff' | 'brick_wall_09_diff' | 'brick_wall_09_nor_gl';

// Shader inputs use the scan as a variation around an existing colour.
// Only the bridge uses absolute sRGB albedo. All assets ship with the game.
export function passTile(name: TileName, onLoad?: (texture: THREE.Texture) => void) {
  const ready = { value: false };
  const url = (import.meta.env?.BASE_URL ?? '/') + 'scenery/gunma/' + name + '.webp';
  const map = typeof Image === 'undefined' ? new THREE.Texture() : new THREE.TextureLoader().load(url, texture => {
    ready.value = true;
    onLoad?.(texture);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  if (name === 'brick_wall_09_diff') map.colorSpace = THREE.SRGBColorSpace;
  return { map, ready };
}
