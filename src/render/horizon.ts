import * as THREE from 'three';
import type { Landscape } from '../content/landscapes';
import { isMountainPass, type StageDefinition } from '../content/stages';
import type { Weather } from '../settings';

export function isMesa(stage: StageDefinition) {
  if (stage.scenery?.landscape) return stage.scenery.landscape === 'wasteland';
  return stage.scenery?.mountains === 'mesa' || stage.id.includes('canyon');
}

export type Panorama = Landscape | 'woods' | 'autumn' | 'coast' | 'fuji';
export type Valley = 'valley-pine' | 'valley-amber' | 'valley-gold' | 'valley-rock';

export function valleyFor(stage: StageDefinition, range = panoramaFor(stage)): Valley | undefined {
  if (!isMountainPass(stage) || !range) return undefined;
  if (range === 'desert' || range === 'wasteland') return 'valley-rock';
  if (range === 'fields') return 'valley-gold';
  if (range === 'autumn') return 'valley-amber';
  return 'valley-pine';
}

// Original routes keep their own terrain, objects and lighting. Only share
// the distant skyline, including on routes without a landscape selector.
export function panoramaFor(stage: StageDefinition): Panorama | undefined {
  if (stage.venue) return undefined;
  if (stage.scenery?.landscape) return stage.scenery.landscape;
  if (stage.id === 'fuji-lake') return 'fuji';
  if (stage.city || stage.id === 'monaco') return 'coast';
  if (stage.id === 'bahrain') return 'desert';
  if (stage.id === 'kirisame') return 'autumn';
  if (stage.offroad === 'mud' || stage.id === 'open-sky' || stage.flight?.landscape === 'wetland') return 'coast';
  if (stage.surfaceCode === 'SNOW' || stage.offroad === 'granite') return 'mountains';
  if (stage.id.includes('dune')) return 'desert';
  if (isMesa(stage)) return 'wasteland';
  if (stage.weather.includes('秋晴')) return 'autumn';
  if (stage.id === 'open-range' || stage.id === 'valley' || stage.id === 'windmill-ring') return 'prairie';
  if (stage.id === 'meadow' || stage.id === 'sunset-descent') return 'fields';
  if (stage.id === 'ridge-descent' || stage.id === 'terrace-descent' || stage.id === 'skyline'
    || stage.id === 'cloudfall-run' || stage.id === 'corkscrew-pass') return 'mountains';
  return 'woods';
}

// Periodic profiles share their last and first vertex, even when viewed from above.
function profile(count: number, random: () => number) {
  const heights = new Float32Array(count);
  for (let step = 64, weight = 0.48; step >= 1; step /= 2, weight *= 0.58) {
    const values = Array.from({ length: count / step }, () => random());
    for (let i = 0; i < count; i++) {
      const j = Math.floor(i / step);
      heights[i] += weight * THREE.MathUtils.lerp(values[j], values[(j + 1) % values.length], (i % step) / step);
    }
  }
  return heights;
}

/** Three distant folds in a single draw, far to near, with baked slope lighting and valley haze. */
export function horizonGeometry(stage: StageDefinition, seed: number, sun: THREE.Vector3, haze: THREE.Color, { night, rain }: Weather) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const { theme } = stage;
  const pass = isMountainPass(stage);
  const landscape = panoramaFor(stage) ?? 'woods';
  const snowy = landscape === 'mountains';
  const mesa = landscape === 'wasteland';
  const rocky = snowy || mesa || stage.scenery?.mountains === 'peak';
  const scale = { mountains: .52, prairie: .19, fields: .17, wasteland: .245, desert: .245, woods: .32, autumn: .31, coast: .1, fuji: .1 }[landscape];
  const tint = new THREE.Color(night ? '#374d7b' : rain ? '#acbdce' : '#ffffff');
  const dunes = landscape === 'desert';
  const peaks = new THREE.Color(dunes ? theme.ground : rocky ? theme.rock : theme.trees).multiplyScalar(dunes ? 1 : .72);
  const distant = new THREE.Color(theme.sky).multiplyScalar(0.56);
  const rim = new THREE.Color(theme.horizon);
  if (dunes || landscape === 'wasteland') distant.lerp(rim, .57);
  const snow = new THREE.Color('#e8f3ff');
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  const count = 512;
  for (let layer = 0; layer < 3; layer++) {
    const radius = 4400 - layer * 700;
    const heights = profile(count, random);
    // Whole revolutions close the seam. Offset each layer to stagger saddles and slip faces.
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count + layer * 1.37;
      if (dunes) {
        const wave = a * 9 + 1.7 * Math.sin(4 * a);
        heights[i] = .36 + .17 * Math.sin(wave) + .072 * Math.sin(2 * wave) + .31 * heights[i];
      } else if (landscape === 'prairie' || landscape === 'fields') {
        heights[i] = .27 + .13 * Math.cos(6 * a) + .065 * Math.sin(13 * a) + .42 * heights[i];
      } else if (landscape === 'mountains') {
        heights[i] = .68 * heights[i] + .38 * (1 - Math.abs(Math.sin(8 * a + Math.sin(5 * a))));
      }
    }
    const raw = heights.slice();
    for (let i = 0; i < count; i++) {
      heights[i] = (raw[(i+count-1)%count] + 2*raw[i] + raw[(i+1)%count]) * .25;
    }
    const base = positions.length / 3;
    for (let i = 0; i < count; i++) {
      const angle = i * 2 * Math.PI / count;
      const x = Math.sin(angle), z = -Math.cos(angle);
      // In the low downhill camera each ridge spans much of the sky. Light
      // broad slopes together instead of stretching one bright sample to the valley.
      const span = pass || mesa ? 4 : 2;
      const slope = (heights[(i + span) % count] - heights[(i + count - span) % count]) / Math.sqrt(span);
      const light = THREE.MathUtils.clamp(0.5 + (dunes ? 15 : 7) * slope * (-z * sun.x + x * sun.z), 0, 1);
      const h = mesa ? .26 + .47 * THREE.MathUtils.smoothstep(heights[i], .47, .63) + heights[i] * .17 : heights[i];
      const crest = scale * (0.14 + h) * (1 - layer * 0.275) * (pass ? .66 : 1);
      const variation = random();
      const snowLine = pass ? .38 + .035 * Math.sin(angle * 13 + layer) + .02 * variation : .42 + variation * .18;
      const rows = [0, crest * 0.45, crest * (dunes ? .94 : .8), crest];
      for (let j = 0; j < rows.length; j++) {
        const y = rows[j];
        if (pass || mesa) {
          const flank = angle + .095 * (1 - y / crest) * Math.sin(5 * angle + layer);
          positions.push(radius * Math.sin(flank), radius * y, -radius * Math.cos(flank));
        } else positions.push(radius * x, radius * y, radius * z);
        color.copy(peaks).lerp(distant, 0.76 - layer * 0.27).multiplyScalar(0.63 + light * 0.76);
        if (snowy) color.lerp(snow, THREE.MathUtils.smoothstep(y / scale - snowLine, -0.06, 0.08) * (0.48 + light * 0.52));
        if (dunes && j === 3) color.lerp(rim, .35);
        if (mesa && j === 2) color.multiplyScalar(0.77);
        const contrast = (0.53 + layer * 0.16) * (stage.id === 'mist-descent' ? 0.56 : 1);
        color.multiply(tint).lerp(haze, 1 - contrast * (rain ? 0.4 : 1) * THREE.MathUtils.smoothstep(y / scale, 0, 0.36));
        colors.push(color.r, color.g, color.b);
        if (j === 0) continue;
        const a = base + i * 4 + j, b = base + ((i + 1) % count) * 4 + j;
        indices.push(a - 1, b - 1, a, a, b - 1, b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
