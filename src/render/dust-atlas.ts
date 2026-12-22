import * as THREE from 'three';

export const DustCell = {
  plume: 0, curl: 1, veil: 2, sheet: 3,
  grit: 4, clump: 5, spatter: 6, spray: 7,
} as const;
// The atlas has eight cells. Bit 3 selects neutral smoke lighting on the same UVs.
export const SMOKE_FLAG = 8;
export const TYRE_FLAG = 16;

// Prebaked by scripts/bake-dust.ts. The map stores linear light and alpha.
export function dustAtlas() {
  const map = typeof Image === 'undefined' ? new THREE.Texture() : new THREE.TextureLoader().load(
    (import.meta.env?.BASE_URL ?? '/') + 'scenery/tyre-debris.png');
  map.name = 'tyre-debris-atlas';
  return map;
}

// The centre rolls faster than the fringes. Distort UVs on a small grid so
// overlapping clouds still cost a single texture fetch per fragment. Signed
// age gives opposite eddies at the two wheels, zero preserves water and snow.
export function bindDustAtlas(shader: THREE.WebGLProgramParametersWithUniforms) {
  const varying = 'varying float vDustAge;\n';
  shader.vertexShader = varying + 'attribute float dustCell, dustAge;\n' +
    shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vDustAge = abs(dustAge);
      if (dustAge != 0.) {
        vec2 q = vMapUv - .5;
        float core = max(0., 1. - 4. * dot(q, q));
        float turn = sign(dustAge) * core * vDustAge * (2. - vDustAge);
        // Roll the dense interior, stretching the thin upper edge downwind.
        vMapUv += turn * (vec2(-q.y, q.x) * .84 + vec2(.045, -.032));
      }
      if (dustCell >= ${SMOKE_FLAG}.) vDustAge = -vDustAge;
      vMapUv = (vMapUv + vec2(mod(dustCell, 4.), mod(floor(dustCell * .25), 2.))) * vec2(.25, .5);`)
    .replace('#include <color_vertex>', `
      #include <color_vertex>
      #if defined(USE_INSTANCING) && defined(USE_COLOR_ALPHA)
        if (dustCell >= ${TYRE_FLAG}.) {
          // Shade in world up, irrespective of billboard spin. Soften the low
          // edge against the road until the cloud lifts into the wake.
          float height = (mat3(instanceMatrix) * position).y / length(instanceMatrix[0].xyz);
          float lift = smoothstep(0., .45, abs(dustAge));
          vColor.rgb *= mix(.66, 1.12, smoothstep(-.22, .24, height + .06 * lift));
          vColor.a *= smoothstep(-.16, .015, height + .25 * lift);
        }
      #endif`);
  shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 debris = texture2D(map, vMapUv);
      if (vDustAge > 0.) {
        // Amber in dense pockets, gold along the light-facing edges.
        float rim = smoothstep(.12, .96, debris.r - .45 * debris.a + .26 * vDustAge);
        debris.rgb *= mix(vec3(1., .57, .37), vec3(1.14, 1.19, 1.34), rim);
        // As dust settles, translucent gaps widen before the cores disappear.
        debris.a *= mix(1., smoothstep(.08, .55, debris.a), vDustAge * vDustAge);
      } else if (vDustAge < 0.) {
        // Keep the selected hue. Catch light on the curled fringes and
        // erode the thin parts of the plume first as it disperses.
        debris.rgb *= 1.08 + .26 * smoothstep(.48, .92, debris.r);
        debris.a *= 1. - vDustAge * vDustAge * (1. - smoothstep(.08, .62, debris.a));
      }
      diffuseColor *= debris;`);
}
