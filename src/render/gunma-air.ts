import type { StageDefinition } from '../content/stages';

// Bottom angles in radians. Both layers use square angular texels and
// start at the route's forward direction, independent of the weather seed.
export const projection = {
  width: 4096, near: { rows: 416, bottom: -.175 }, far: { rows: 256, bottom: -.12 },
};
export function bandV(layer: 'near' | 'far', angle: string) {
  const { rows, bottom } = projection[layer];
  return `(${angle} + ${-bottom}) * ${(projection.width / (2 * Math.PI * rows)).toFixed(8)}`;
}

// Sun direction is shared with baked canopy shadows and the DEM bake.
// Keep sky colour independent of the warm bounce from autumn foliage.
const exposures = {
  akina: {
    sun: '#ffcf9e', direct: 3.91, diffuse: 2.05, mist: .31, clarity: .56, horizon: '#ffd3ab', shade: '#cbd5ee',
    top: '#2463a4', fog: '#b1bfd1', cover: -.056, shadow: .37, extinction: .116, glow: .35, cirrus: .21,
  },
  akagi: {
    sun: '#ffe6c5', direct: 3.48, diffuse: 2.39, mist: .37, clarity: .65, horizon: '#f6ebd7', shade: '#bde1fa',
    top: '#2879ba', fog: '#b9d1df', cover: .029, shadow: .45, extinction: .098, glow: .23, cirrus: .18,
  },
  myogi: {
    sun: '#ffdfa9', direct: 4.12, diffuse: 1.91, mist: .17, clarity: .95, horizon: '#ffe3ba', shade: '#b6cdfb',
    top: '#1c62ac', fog: '#a4bfdc', cover: -.105, shadow: .32, extinction: .075, glow: .21, cirrus: .14,
  },
  usui: {
    sun: '#ffedd4', direct: 3.29, diffuse: 2.43, mist: .43, clarity: .49, horizon: '#e4ecec', shade: '#c8e3ef',
    top: '#5089b6', fog: '#b5cbd5', cover: .061, shadow: .27, extinction: .158, glow: .29, cirrus: .29,
  },
};
export type GunmaBand = `gunma/${keyof typeof exposures}-${'near' | 'far'}`;
export function gunmaView(stage: StageDefinition) {
  if (!stage.mountainPass || stage.venue || stage.scenery?.landscape) return;
  switch (stage.id) {
    case 'akina': case 'akagi': case 'myogi': case 'usui':
      return { id: stage.id, light: exposures[stage.id] };
  }
}

// Estimate the light remaining above each bank. Fold the clear-sky part
// into the ambient term, so dense cloud bases still pick up blue skylight.
export const passClouds = `
  float thickness = smoothstep(.44, .85, density + cover);
  float through = exp(-2.65 * lightPath - 1.22 * thickness);
  vec3 skylight = mix(top, haze, .58) * (.82 - .23 * thickness);
  vec3 lit = mix(vec3(1.), sunlight, .48 + .38 * sun);
  float lining = rim * (.34 + 1.4 * pow(sun, 12.)) * (1. - lightPath);
  vapor = skylight + lit * (1.18 * through + lining);
  vapor = mix(haze, vapor, smoothstep(.033, .27, h));
  // The sun subtends about half a degree. Feather its limb over a pixel.
  float radius = length(d - sunDirection);
  float aa = max(.00045, .55 * fwidth(radius));
  float disk = 1. - smoothstep(.00465 - aa, .00465 + aa, radius);
  sky += sunlight * (passAir.y * pow(sun, 7.) + .52 * pow(sun, 164.)
      + 1.3 * pow(sun, 1380.) + 6. * disk);
  cloud *= 1. - .17 * through;
`;
