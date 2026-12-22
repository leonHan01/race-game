import type * as THREE from 'three';
import { mapLampProfiles } from './lamp-profile';

// The exported Brake colour already includes Blender's 0.42 emission factor.
// Set the same resting brightness on load and after releasing the pedal.
export const tailIntensity = .62;
export const stopIntensity = 4.6;

export const emitters = new Set(['Daylight', 'Beam', 'Amber DRL', 'Endurance lamps', 'SV centre light']);
const kinds = { head: 0, brake: 1, amber: 2, garnet: 3, smoked: 4 } as const;
type Kind = keyof typeof kinds;

const varyings = `
  varying vec3 vLampPosition;
  varying vec3 vLampEye;
  varying vec4 vLampProfile;
`;

// Model the inner optic separately from the smooth outer cover. Both use the
// original surface's PBR lighting, including the studio softboxes and sky.
const optics = `
  #include <emissivemap_fragment>
  vec3 eyeLamp = normalize(vLampEye);
  float facing = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
  vec2 aperture = vLampProfile.xy;
  float radius = length(aperture);
  float bore = vLampProfile.w;
  float radial = clamp((radius - bore) / max(0.01, 1.0 - bore), 0.0, 1.0);
  float rim = vLampProfile.z > 0.5 ? radial : max(abs(aperture.x), abs(aperture.y));
  // A round light pipe is already convex. Its luminous core follows the
  // visible chord through the tube even at a hairpin in the running light.
  float pipeLens = 1.0 - step(0.08, abs(vLampProfile.z + 0.5));
  rim = mix(rim, 1.0 - facing * facing, pipeLens);
  vec2 footprint = fwidth(aperture) / max(0.01, 1.0 - bore);
  float coverage = 1.0 - smoothstep(0.11, 0.46, max(footprint.x,footprint.y));
  float circular = step(0.5, vLampProfile.z);
  float projector = circular * (1.0 - step(0.01, bore));
  float shaped = step(0.1, abs(vLampProfile.z)) * coverage;
  float rear = float(lampKind == 1 || lampKind == 3);
  // Smoked glass shares a batch with non-light trim. Only polish circular
  // projector cups at the nose. Garnet trim also appears on some wheels.
  float activeLens = lampKind == 4 ? projector * step(vLampPosition.z, -1.0)
                   : lampKind == 3 ? step(1.0, vLampPosition.z) : 1.0;

  // Refraction shifts the internal cells by a few mm behind the cover.
  // Continue the pitch round the wing and mirror it on the opposite lamp.
  vec3 back = vLampPosition - eyeLamp * mix(0.0048, 0.0026, rear);
  vec2 mm = vec2(abs(back.x) - abs(back.z), back.y) * 1000.0;
  vec2 pitch = mm / (lampKind == 2 ? vec2(6.2, 6.2) : mix(vec2(7.2, 15.0), vec2(10.5, 8.0), rear));
  vec2 resolved = 1.0 - smoothstep(vec2(0.12), vec2(0.43), fwidth(pitch));
  vec2 facet = (1.0 - 4.0 * abs(fract(pitch + 0.5) - 0.5)) * resolved;
  float flutes = 0.24 * facet.x + 0.10 * facet.y;
  float cubes = 0.16 * (facet.x + facet.y) + 0.39 * facet.x * facet.y;
  float prism = 1.0 + mix(flutes, cubes, rear);

  // A recessed source, annular reflector and dark retaining lip. Smooth the
  // aperture back to its mean energy when it covers only a couple of pixels.
  vec2 pupil = aperture - 0.19 * eyeLamp.xy;
  float focus = exp(-7.0 * dot(pupil,pupil));
  float bevel = 1.0 - smoothstep(0.73, 1.01, rim);
  if (bore > 0.0) bevel *= smoothstep(0.0, 0.21, radial);
  // A recessed projector has a retaining groove inside the bright bezel.
  // A red stop lens instead diffuses across the reflector up to its edge.
  float lensEdge = length(pupil);
  float bezel = 1.0 - smoothstep(0.025, 0.10, abs(radius - 0.83));
  float cup = 1.0 - smoothstep(0.52, 0.72, lensEdge);
  float bowl = mix(0.13 + 0.64 * cup + 2.05 * focus + 0.48 * bezel,
                   0.78 + 0.39 * cup + 0.51 * bezel, rear);
  float tube = 1.0 - abs(2.0 * radial - 1.0);
  float guide = mix(0.74 + 0.64 * (1.0 - rim * rim), 0.66 + 0.81 * tube, circular);
  guide += 0.29 * (1.0 - smoothstep(0.0, 0.46, rim)) * (1.0 - circular);
  float core = mix(guide, bowl, projector);
  float border = mix(1.0, 0.23 + 0.77 * bevel, shaped);
  prism *= mix(1.0, core, shaped) * border;
  float axial = facing * facing;
  totalEmissiveRadiance *= prism * mix(0.38 + 0.62 * axial, 0.61 + 0.39 * axial, rear);

  // Reflector facets are visible even with the lamps switched off. The
  // polished cover stays colourless, so its highlights never flash amber.
  float reflector = mix(0.27, 0.48, rear) * border * (0.86 + 0.66 * (prism - 1.0));
  vec3 substrate = diffuseColor.rgb * max(0.07, reflector);
  float optic = projector * coverage * (1.0 - rear);
  substrate *= 1.0 - 0.78 * optic * cup;
  substrate += vec3(0.20,0.23,0.26) * optic * bezel * (0.72 + 0.28 * aperture.y);
  substrate += vec3(0.025,0.060,0.11) * optic * cup * (1.0 - focus);
  diffuseColor.rgb = mix(diffuseColor.rgb, substrate, activeLens);

  // Crown the outer cover. The gradient of the sag in view space bends the
  // reflected environment smoothly even on a planar, two-triangle cap.
  float crown = bore > 0.0 ? 2.0 * radial - 1.0 : rim;
  float sag = -0.0022 * mix(0.32, 1.0, projector) * crown * crown * (1.0 - pipeLens);
  vec3 dxLamp = dFdx(-vViewPosition), dyLamp = dFdy(-vViewPosition);
  vec3 sxLamp = cross(dyLamp,normal), syLamp = cross(normal,dxLamp);
  float detLamp = dot(dxLamp, sxLamp);
  vec3 slope = (dFdx(sag)*sxLamp + dFdy(sag)*syLamp) * sign(detLamp) / max(abs(detLamp), 1e-10);
  slope /= max(1.0, length(slope) / 0.32);
  normal = normalize(normal - activeLens * shaped * slope);
  roughnessFactor = mix(roughnessFactor, 0.092 + 0.038 * rear + 0.047 * (1.0 - border), activeLens);
  metalnessFactor = mix(metalnessFactor, 0.025, activeLens);
`;

export function applyDiffuser(material: THREE.MeshStandardMaterial, kind: Kind) {
  material.onBeforeCompile = shader => {
    shader.uniforms.lampKind = { value: kinds[kind] };
    shader.vertexShader = 'attribute vec4 lampProfile;\n' + varyings + shader.vertexShader.replace(
      '#include <project_vertex>', `
        #include <project_vertex>
        vLampPosition = position;
        vLampProfile = lampProfile;
        vLampEye = (vec4(-mvPosition.xyz, 0.0) * modelViewMatrix).xyz;
      `);
    shader.fragmentShader = 'uniform int lampKind;\n' + varyings +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', optics);
  };
}

export function finishLamp(material: THREE.MeshStandardMaterial, geometry: THREE.BufferGeometry) {
  const role = material.name;
  let kind: Kind;
  if (role === 'Brake') {
    material.emissiveIntensity = tailIntensity;
    kind = 'brake';
  } else if (emitters.has(role)) {
    // Keep the authored tint (including yellow endurance lights and wraps).
    material.emissiveIntensity = Math.min(material.emissiveIntensity, role === 'Beam' ? 1.85 : 1.45);
    kind = 'head';
  } else if (role === 'Amber') kind = 'amber';
  else if (role === 'Garnet lens') kind = 'garnet';
  else if (role === 'Smoked') kind = 'smoked';
  else return;
  mapLampProfiles(geometry);
  applyDiffuser(material, kind);
}
