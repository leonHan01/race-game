import * as THREE from 'three';
import { reliefNormal } from './road-surface';

// The centre of each four-metre tile is the overlap at a post. Keep the
// embossed highlights registered with the nine bolt heads in guardrail.png.
export function railFinish(shader: THREE.WebGLProgramParametersWithUniforms, material: THREE.MeshStandardMaterial) {
  shader.uniforms.passLow = material.userData.passLow ?? { value: false };
  shader.fragmentShader = 'uniform bool passLow;\n' + shader.fragmentShader
    .replace('#include <map_fragment>', `
      vec3 sheet = panelReady ? texture2D(map, vMapUv).rgb : vec3(.84);
      diffuseColor.rgb *= sheet;
      float surfaceHeight = 0., polished = 0., oxidation = 0.;
      if (!passLow) {
        vec2 panel = (fract(vMapUv) - .5) * vec2(4., .62);
        float reach = 1. - smoothstep(12., 46., length(vViewPosition));
        float splice = 1. - smoothstep(.005, .014, abs(panel.x - .156));
        vec2 paired = abs(panel) - vec2(.103, .115);
        float bolt = min(length(panel), length(vec2(paired.x, abs(paired.y) - .04)));
        float dome = 1. - smoothstep(.003, .024, bolt);
        float ring = 1. - smoothstep(.002, .008, abs(bolt - .023));
        float crest = 1. - smoothstep(.01, .054, abs(abs(panel.y) - .133));
        float salt = clamp((sheet.r - sheet.b) * 3.2 + .55 - sheet.g, 0., 1.);
        float streak = 1. - smoothstep(.002, .014, abs(paired.x + .005 * sin(panel.y * 37.)));
        float below = 1. - smoothstep(-.17, .06, panel.y);
        oxidation = reach * clamp(salt * .67 + below * (.32 * streak + .47 * splice) + .35 * ring, 0., 1.);
        polished = reach * (.47 * crest + .76 * dome);
        surfaceHeight = reach * (.011 * dome - .002 * ring + .003 * splice + .0008 * (sheet.g - .7));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.76, .39, .21), oxidation);
      }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + .32 * oxidation - .21 * polished, .22, .92);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (!passLow) { ${reliefNormal} }`);
}

// Use the existing lens faces for the rim and prismatic return, so hardware
// adds no new mesh or draw call. The steel stem stays unlit by this effect.
export function reflectorFinish(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = 'varying vec3 lens;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    lens = vec3((position.xy - vec2(.157, .983)) / vec2(.048, .059), step(1., color.r));`);
  shader.fragmentShader = 'varying vec3 lens;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
    if (lens.z > .99) {
      float rim = max(abs(lens.x), abs(lens.y));
      float inset = 1. - smoothstep(.77, .96, rim);
      float facing = max(0., dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += diffuseColor.rgb * (.11 + .47 * pow(facing, 6.)) * inset;
      diffuseColor.rgb *= .34 + .66 * inset;
    }`);
}
