import type { WebGLProgramParametersWithUniforms } from 'three';

// Match the visibility of the terrain, its perimeter and ridge silhouettes
// to SceneryChunks. Only the fog depth is scaled, never the viewing angle.
export function fadeMountainFog(shader: WebGLProgramParametersWithUniforms, passRange = 1) {
  if (passRange !== 1) shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
    #ifdef USE_FOG
      vFogDepth /= ${passRange.toFixed(2)};
    #endif`);

  // Sky draws after opaque scenery. Gradually release depth above the horizon
  // instead of covering the panorama with the solid fog colour.
  shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
    vec3 slopeColor = gl_FragColor.rgb;
    #include <fog_fragment>
    #if defined(USE_FOG) && !defined(FOG_EXP2)
      float rise = dot(-vViewPosition, viewMatrix[1].xyz);
      if (rise > 0. && vFogDepth > fogNear) {
        if (vFogDepth >= fogFar) discard;
        float altitude = smoothstep(0., .04 * vViewPosition.z, rise);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, slopeColor, .38 * altitude * fogFactor);
        // Use the same screen-space threshold on overlapping slopes and trees.
        float fade = smoothstep(mix(fogNear, fogFar, .66), fogFar, vFogDepth);
        if (fade > fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard;
      }
    #endif`);
}
