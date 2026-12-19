import * as THREE from 'three';
import airframes from './generated/airframes.json';
import parts from './generated/parts.json';
import bikeParts from './generated/bikes.json';
import sports from './generated/sports.json';
import classics from './generated/classics.json';
import utility from './generated/utility.json';
import hatchbacks from './generated/hatchbacks.json';

type Part = keyof typeof parts;

/** Own the buffers per build: placement, bumper bending and wing sweep all mutate them. */
export function blenderPart(name: Part, mirror = false) {
  return indexedPart(parts[name], mirror);
}

export function bikePart(name: keyof typeof bikeParts, mirror = false) {
  return indexedPart(bikeParts[name], mirror);
}

function indexedPart({ p, n, i }: { p: number[]; n: number[]; i: number[] }, mirror: boolean) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  geometry.normalizeNormals();
  // The material batches require UVs. These inserts use solid paint/metal finishes.
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  geometry.setIndex(i);
  if (mirror) {
    geometry.scale(-1, 1, 1);
    const index = geometry.index!.array;
    for (let k = 0; k < index.length; k += 3) [index[k], index[k + 1]] = [index[k + 1], index[k]];
  }
  return geometry;
}

export function cockpitPart(part: 'seat' | 'helmet' | 'helmet-accent' | 'coaming') {
  return indexedPart(airframes[part], false);
}

export function flatNozzle(interior: boolean) {
  return indexedPart(airframes[interior ? 'flat-nozzle-accent' : 'flat-nozzle'], false);
}

export function jetPart(id: string, part: 'body' | 'nose' | 'duct' | 'throat' | 'root' | 'fin', mirror = false) {
  const key = part === 'nose' ? `body-${id}-accent` : part === 'throat' ? `duct-${id}-accent` : `${part}-${id}`;
  if (!Object.hasOwn(airframes, key)) throw new Error(`Rebuild Blender airframes for ${key}`);
  return indexedPart(airframes[key as keyof typeof airframes], mirror);
}

export function mainWing(id: string, side: number) {
  return wingPart(id, 'wing', side);
}

export function wingPart(id: string, kind: string, side: number) {
  const key = `${kind}-${id}`;
  if (!Object.hasOwn(parts, key)) throw new Error(`Rebuild Blender parts for aircraft ${id}`);
  return blenderPart(key as Part, side < 0);
}

/** Paired, directly mounted front clips. The second finish is the duct lining and floor. */
export function sportsNose(body: 'coupe' | 'supercar' | 'prototype', mirror: boolean) {
  return {
    band: body === 'prototype' ? indexedPart(sports['nose-band'],mirror) : null,
    paint: indexedPart(sports[body],mirror),
    trim: indexedPart(sports[`${body}-accent`],mirror),
    light: indexedPart(sports[`${body}-lamp`],mirror),
  };
}

export function utilityCab(body: 'truck' | 'suv' | 'van' | 'raid', detailed: boolean) {
  const key = detailed ? body : `${body}-low` as const;
  return {
    paint: indexedPart(utility[`${key}-paint`], false),
    trim: indexedPart(utility[`${key}-trim`], false),
    glass: indexedPart(utility[`${key}-glass`], false),
  };
}

export function hatchback(model: 'swift' | 'falcon' | 'coast', detailed: boolean) {
  const key = detailed ? model : `${model}-low` as const;
  return {
    paint: indexedPart(hatchbacks[`${key}-paint`], false),
    trim: indexedPart(hatchbacks[`${key}-trim`], false),
    glass: indexedPart(hatchbacks[`${key}-glass`], false),
  };
}

export function classicCab(model: 'muscle' | 'retro' | 'roadster', detailed: boolean) {
  const key = detailed ? model : `${model}-low` as const;
  return {
    paint: indexedPart(classics[`${key}-paint`],false),
    trim: indexedPart(classics[`${key}-trim`],false),
    glass: indexedPart(classics[`${key}-glass`],false),
    stripe: model === 'muscle' ? indexedPart(classics[detailed ? 'muscle-accent' : 'muscle-low-accent'],false) : null,
  };
}
