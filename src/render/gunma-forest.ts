import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import { terrainNoise as noise } from '../simulation/ground';
import type { Track } from '../simulation/track';

const { smoothstep } = THREE.MathUtils;

// Linear interpolation between stands, with the same colours on both sides
// of the transition from detailed branch sprays to distant tree profiles.
function grove(spread: number, height: number, lift: number, lean: number, colours: string[]) {
  return { spread, height, lift, lean, palette: colours.map(s => new THREE.Color(s)) };
}

const profiles = {
  akina: grove(1.12, 1, .65, .13, ['#8d3025', '#c64d1d', '#df8324', '#e7b83f', '#758340']),
  akagi: grove(.76, 1.21, 1.45, .04, ['#284f3a', '#3d703c', '#638e43', '#84a94c', '#a3ba60']),
  myogi: grove(.95, .93, .32, .06, ['#183e34', '#255035', '#396334', '#64793c', '#909341']),
  usui: grove(1.05, 1.18, .94, .17, ['#164435', '#2e603b', '#46773e', '#759744', '#afad48']),
};

export function gunmaProfile(stage: StageDefinition) {
  if (!stage.mountainPass || stage.scenery?.landscape) return;
  switch (stage.id) {
    case 'akina': case 'akagi': case 'myogi': case 'usui': return profiles[stage.id];
  }
}

type Profile = NonNullable<ReturnType<typeof gunmaProfile>>;
export type RidgeShade = (x: number, y: number, z: number) => number;

// One soft-edged clearing drives the ground, the nearest birches and
// the distant treeline on the valley side of the Shinzakadaira straight.
export function akagiPasture(track: Track) {
  const summit = track.sample(153);
  return (x: number, z: number) => {
    const dx = x - summit.x, dz = z - summit.z;
    const along = dx * summit.tx + dz * summit.tz;
    const across = dx * summit.rx + dz * summit.rz;
    const radius = (along / 168) ** 2 + ((across + 61) / 66) ** 2;
    return radius > 2 ? 0 : 1 - smoothstep(radius - .19 * noise(x, z), .52, 1.48);
  };
}

export function gunmaForest(profile: Profile, shade: RidgeShade, clearing?: ReturnType<typeof akagiPasture>) {
  function pasture(x: number, z: number) {
    return clearing && clearing(x, z) > .52;
  }
  function tint(out: THREE.Color, x: number, y: number, z: number, variation: number) {
    const stand = noise(.61 * x + 39, .73 * z - 27);
    const patch = noise(1.9 * x + 17 * stand, 1.8 * z);
    const t = 4 * smoothstep(.74 * stand + .34 * patch + .15 * variation, -.95, .95);
    const i = Math.min(3, Math.floor(t));
    const shadow = shade(x, y, z);
    out.copy(profile.palette[i]).lerp(profile.palette[i + 1], t - i);
    out.r *= (1 + .15 * variation) * (1 - .44 * shadow);
    out.g *= (1 + .12 * variation) * (1 - .36 * shadow);
    out.b *= (1 + .07 * variation) * (1 - .19 * shadow);
    return out;
  }
  return { ...profile, pasture, tint };
}

// Intersect the tilted crown's bounding cylinder with the clearance plane.
// The atlas reaches 5 m from the stem, plus 15 cm of wind. Limit its width
// at driving height independently of the upper branches and the trunk height.
export function fitCrown(tree: THREE.Object3D, setback: number, roadY: number) {
  const { rotation, scale } = tree;
  const vertical = Math.cos(rotation.x) * Math.cos(rotation.z);
  const tilt = Math.sqrt(Math.max(0, 1 - vertical * vertical));
  const below = Math.max(0, roadY + 5.5 - tree.position.y);
  // Keep a further 0.6 m clear inside the 1.35 m shoulder.
  const width = ((setback + .75) * vertical - below * tilt) / 5.15;
  const shrink = Math.min(1, Math.max(0, width) / Math.max(scale.x, scale.z));
  scale.x *= shrink;
  scale.z *= shrink;
  scale.y = Math.min(scale.y, 1.95 * Math.max(scale.x, scale.z));
}

// Relief is added inside the existing terrain fade, outside the road apron.
// Broad volcanic shoulders, narrow rock fins and incised ravines need
// different wavelengths even when they share the same heightfield grid.
export function gunmaRelief(profile: Profile, x: number, z: number, side: number, base: number) {
  const high = Math.max(0, side);
  const fold = noise(.29 * x + 53, .36 * z - 69);
  if (profile === profiles.akagi) return .38 * base + high * (27 * fold - 16);
  if (profile === profiles.akina) return .69 * base + high * (17 + 29 * fold);
  const seam = noise(.88 * x + 33 * fold, .43 * z - 8 * fold);
  if (profile === profiles.myogi) {
    const fin = 1 - smoothstep(Math.abs(seam), .02, .47);
    return base + high * fin * (62 + 48 * fold);
  }
  const gully = 1 - smoothstep(Math.abs(seam - .27 * fold), .04, .42);
  return base + high * (34 + 23 * fold - 49 * gully);
}
