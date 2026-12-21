import * as THREE from 'three';
import { LIVERIES, type PaintFinish } from '../settings';

type Paint = THREE.MeshStandardMaterial;
interface Finish {
  roughness: number;
  metalness: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  specularColor?: THREE.Color;
}
// Sage has a muted, nearly solid base. Burgundy gets a stronger cherry
// reflection under the neutral clearcoat so shaded panels stay wine red.
const finishes: Partial<Record<PaintFinish, Finish>> = {
  matte: { roughness: .84, metalness: .04, clearcoat: 0 },
  metallic: { roughness: .29, metalness: .72 },
  sage: { roughness: .31, metalness: .12, clearcoat: 1, clearcoatRoughness: .095,
    specularColor: new THREE.Color('#edf2ef') },
  burgundy: { roughness: .215, metalness: .58, clearcoat: 1, clearcoatRoughness: .075,
    specularColor: new THREE.Color('#ff5282') },
};
function snapshot(source: Paint) {
  const physical = source instanceof THREE.MeshPhysicalMaterial ? source : undefined;
  return {
    roughness: source.roughness, metalness: source.metalness,
    clearcoat: physical?.clearcoat ?? 0, clearcoatRoughness: physical?.clearcoatRoughness ?? 0,
    specularColor: physical?.specularColor.clone(),
  };
}
const originals = new WeakMap<Paint, ReturnType<typeof snapshot>>();
const bodyPaint = new WeakMap<Paint, Paint>();

// Mud shaders isolate the body from other meshes using the same material.
export function bindBodyPaint(source: Paint, panel: Paint) {
  bodyPaint.set(source, panel);
}

export function applyVehiclePaint(source: Paint, index: number, stock?: string, wrap?: THREE.Texture) {
  const material = bodyPaint.get(source) ?? source;
  let original = originals.get(source);
  if (!original) {
    original = snapshot(source);
    originals.set(source, original);
  }
  const { color, finish } = LIVERIES[index];
  const profile = finish && finishes[finish];
  material.color.set(index === 0 && stock ? '#' + stock : color);
  material.roughness = profile?.roughness ?? original.roughness;
  material.metalness = profile?.metalness ?? original.metalness;
  if (material instanceof THREE.MeshPhysicalMaterial && original.specularColor) {
    material.clearcoat = profile?.clearcoat ?? original.clearcoat;
    material.clearcoatRoughness = profile?.clearcoatRoughness ?? original.clearcoatRoughness;
    material.specularColor.copy(profile?.specularColor ?? original.specularColor);
  }
  // The original edition atlas can be restored without another download.
  if (wrap) {
    const map = finish ? null : wrap;
    if (material.map !== map) {
      material.map?.dispose();
      material.map = map;
      material.needsUpdate = true;
    }
  }
}
