import * as THREE from 'three';

export type LegPanel = 'shorts' | 'thigh' | 'shin';
const smooth = THREE.MathUtils.smoothstep;

// An inset with a raised lip on either side. Distances are in metres.
function crease(distance: number, width: number) {
  const t = distance / width;
  return (2 * t * t - 1) * Math.exp(-t * t);
}

// Compute the change in lighting from the fold alone. The base normals may
// already include the leather panel seams or the current wind deformation.
function normalDelta(geometry: THREE.BufferGeometry, delta: THREE.BufferAttribute) {
  const surface = new THREE.BufferGeometry().setIndex(geometry.index);
  const p = geometry.attributes.position.clone() as THREE.BufferAttribute;
  surface.setAttribute('position', p);
  surface.computeVertexNormals();
  const rest = surface.attributes.normal.array.slice();
  for (let i = 0; i < p.array.length; i++) p.array[i] += delta.array[i];
  surface.computeVertexNormals();
  const normal = surface.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < rest.length; i++) normal.array[i] -= rest[i];
  return normal;
}

/** Bake folds in leg space, before wind moves the cloth. +Y runs down the
 * leg and +Z faces the back of the knee. Exclude skin and rigid knee caps. */
export function bakeLegFolds(leg: THREE.Mesh, panel: LegPanel, right: boolean,
  { count = leg.geometry.attributes.position.count, hem = 0, compact = false, leather = false }:
  { count?: number; hem?: number; compact?: boolean; leather?: boolean }) {
  const g = leg.geometry, p = g.attributes.position;
  const target = (name: string) => {
    const delta = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    delta.name = name;
    return delta;
  };
  const short = panel === 'shorts', shin = panel === 'shin';
  const centre = short ? hem - .051 : shin ? .11 : .303;
  const hip = shin ? undefined : target('hip');
  const knee = target('knee');
  const scale = leather ? .52 : 1;
  for (let i = 0; i < count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y <= .065 || y >= (shin ? .19 : .38)) continue;
    const radius = Math.hypot(x, z);
    if (radius < .055) continue;
    const nx = x / radius, nz = z / radius, outer = right ? -nx : nx;
    const front = (1 - nz) * .5;
    if (hip) {
      // Diagonal drag lines across the hip, easing off over the stretched back.
      const grip = smooth(y, .065, .103) * (1 - smooth(y, .17, .222)) * (.32 + .68 * front);
      const fold = grip * scale * (.011 * crease(y - .123 - .032 * outer, .019)
        + .006 * crease(y - .172 - .014 * outer, .016));
      hip.setXYZ(i, nx * fold, -.006 * grip * scale, nz * fold);
    }
    // Gather behind the knee, leaving the front of the joint taut. The
    // shorter cut rides up at the back instead of folding around the shin.
    const line = y - centre + (shin ? -.017 : .022) * outer;
    const back = smooth(nz, -.67, .76);
    const gather = back * smooth(y, .065, .095) * scale;
    const fold = .011 * gather * crease(line, .019);
    const lift = short ? -.012 * gather * smooth(y, hem - .095, hem) : 0;
    knee.setXYZ(i, nx * fold, lift, nz * fold);
  }
  const folds = hip ? [hip, knee] : [knee];
  g.morphTargetsRelative = true;
  (g.morphAttributes.position ??= []).push(...folds);
  if (!compact) g.morphAttributes.normal = folds.map(fold => normalDelta(g, fold));
  leg.updateMorphTargets();
}

const up = new THREE.Vector3(), thigh = new THREE.Vector3();

export function fitLegFolds(torso: THREE.Mesh, legs: THREE.Mesh[], strength: number) {
  up.set(0, 1, 0).applyQuaternion(torso.quaternion);
  for (let i = 0; i < 4; i += 2) {
    const upper = legs[i], lower = legs[i + 1];
    thigh.set(0, 1, 0).applyQuaternion(upper.quaternion);
    const hip = strength * smooth(thigh.dot(up), -.38, .66);
    // Both segments share the bend plane, so this is sin²(half the knee angle).
    const knee = strength * smooth(1 - upper.quaternion.dot(lower.quaternion) ** 2, .21, .8);
    const slots = upper.morphTargetDictionary!;
    upper.morphTargetInfluences![slots.hip] = hip;
    upper.morphTargetInfluences![slots.knee] = knee;
    if (lower.morphTargetDictionary) lower.morphTargetInfluences![lower.morphTargetDictionary.knee] = knee;
  }
}
