import type * as THREE from 'three';

// The exported Brake colour already includes Blender's 0.42 emission factor.
// Set the same resting brightness on load and after releasing the pedal.
export const tailIntensity = .62;
export const stopIntensity = 4.6;

export const emitters = new Set(['Daylight', 'Beam', 'Amber DRL', 'Endurance lamps', 'SV centre light']);

/** Use the existing light meshes, including their curved edges. The flutes
 * run across the lens and continue round the corner onto the wing. */
function diffuser(shader: THREE.WebGLProgramParametersWithUniforms) {
  const varying = 'varying vec3 vLampPosition;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vLampPosition = position;');
  shader.fragmentShader = varying + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    float facing = abs(dot(normal, normalize(vViewPosition)));
    // Mirror the moulded pattern on both sides. Fade it before the 12 mm
    // pitch falls below four pixels to avoid shimmer at chase distances.
    float flute = (abs(vLampPosition.x) - abs(vLampPosition.z)) / 0.012;
    float detail = 1.0 - smoothstep(0.12, 0.25, fwidth(flute));
    float ridge = abs(fract(flute) * 2.0 - 1.0);
    float prism = 1.0 + detail * (0.19 - 0.38 * ridge);
    totalEmissiveRadiance *= prism * (0.53 + 0.47 * facing * facing);
    diffuseColor.rgb *= 0.48 + 0.24 * facing;
  `);
}

export function finishLamp(material: THREE.MeshStandardMaterial) {
  const role = material.name;
  if (role === 'Brake') {
    material.emissiveIntensity = tailIntensity;
  } else if (emitters.has(role)) {
    // Keep the authored tint (including yellow endurance lights and wraps).
    material.emissiveIntensity = Math.min(material.emissiveIntensity, role === 'Beam' ? 1.85 : 1.45);
  } else return;
  applyDiffuser(material);
}

export function applyDiffuser(material: THREE.MeshStandardMaterial) {
  material.metalness = .045;
  material.roughness = .16;
  material.onBeforeCompile = diffuser;
}
