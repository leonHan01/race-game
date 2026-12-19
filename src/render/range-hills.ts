import * as THREE from 'three';
import type { Landscape } from '../content/landscapes';

const styles = { prairie: 0, mountains: 1, fields: 2, desert: 3, wasteland: 4 } satisfies Record<Landscape, number>;

/** A second, world-aligned height field beyond the drivable plain. The sky
 * follows the eye, but grid vertices and material features stay on the land. */
export function rangeHills({ weather, haze, sunDirection, night, rain }: THREE.ShaderMaterial['uniforms']) {
  const geometry = new THREE.PlaneGeometry(5120, 5120, 320, 320).rotateX(-Math.PI / 2);
  const biome = { value: styles.prairie };
  const material = new THREE.ShaderMaterial({
    uniforms: { weather, haze, sunDirection, night, rain, biome },
    defines: { ALPINE_HILLS: styles.mountains, FARMLAND: styles.fields, DUNES: styles.desert, MESA: styles.wasteland },
    vertexShader: `
      uniform sampler2D weather;
      uniform int biome;
      varying vec3 ground, slope;

      // All texture periods divide the 4096 m free-roam origin shift.
      float relief(vec2 p) {
        vec2 uv = p / 4096.;
        float ridge = textureLod(weather, uv, 1.6).r;
        float spur = textureLod(weather, mat2(2., 1., -1., 2.) * uv + .37, 1.1).r;
        if (biome == MESA) return 13. + 85. * smoothstep(.39, .56, ridge) + 26. * spur;
        if (biome == DUNES) {
          float wind = textureLod(weather, mat2(1., 0., 1., 3.) * uv, 1.8).r;
          return 12. + 70. * smoothstep(.26, .77, wind) + 32. * (ridge - .5);
        }
        if (biome == ALPINE_HILLS) return clamp(86. + 338. * (ridge - .5) + 136. * (spur - .5), 6., 158.);
        if (biome == FARMLAND) return 12. + 89. * smoothstep(.21, .86, .8 * ridge + .2 * spur);
        return clamp(72. + 278. * (ridge - .5) + 82. * (spur - .5), 4., 146.);
      }
      void main() {
        vec2 delta = position.xz - mod(cameraPosition.xz, 16.);
        vec2 p = cameraPosition.xz + delta;
        float r = length(delta);
        // Sink both edges below the plain. Keep the interior independent of
        // the camera, including the normals used for directional lighting.
        float y = relief(p) - 210. * (1. - smoothstep(660., 1320., r) + smoothstep(1960., 2500., r));
        vec2 stepX = vec2(24., 0.);
        slope = vec3(relief(p - stepX) - relief(p + stepX), 48.,
                     relief(p - stepX.yx) - relief(p + stepX.yx));
        ground = vec3(p.x, y, p.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(ground - cameraPosition, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D weather;
      uniform int biome;
      uniform vec3 haze, sunDirection;
      uniform bool night, rain;
      varying vec3 ground, slope;
      void main() {
        vec2 uv = ground.xz / 4096.;
        float grain = texture2D(weather, uv * 64.).r - .5;
        float patchLight = texture2D(weather, uv * 4. + .19).r - .5;
        float grove = texture2D(weather, uv * 8. + .41).r + .4 * grain;
        float canopy = texture2D(weather, uv * 128.).r - .5;
        vec3 n = normalize(slope);
        float sun = max(0., dot(n, sunDirection));
        float dry = smoothstep(-.25, .32, patchLight + .23 * grain + .002 * (ground.y - 65.));
        vec3 grass = mix(vec3(.094, .19, .043), vec3(.32, .29, .092), dry);
        float trees = smoothstep(.49, .64, grove - .11 * dry - .08 * sun + .24 * canopy);
        vec3 land = mix(grass, vec3(.024, .066, .042) * (1. + 1.4 * canopy), trees);
        if (biome == ALPINE_HILLS) {
          float stone = 1. - smoothstep(.62, .9, n.y + .19 * grain);
          land = mix(mix(vec3(.022, .056, .046), grass * .63, 1. - trees), vec3(.14, .15, .16), stone);
        } else if (biome == FARMLAND) {
          vec2 parcels = mat2(24., 8., -8., 24.) * uv + .24 * patchLight;
          float crop = textureLod(weather, (floor(parcels) + .5) / 8., 0.).r;
          vec3 wheat = mix(vec3(.24, .11, .03), vec3(.62, .42, .11), smoothstep(.24, .75, crop));
          land = mix(wheat, vec3(.057, .084, .037), trees * .75);
        } else if (biome == DUNES) {
          land = mix(vec3(.28, .095, .052), vec3(.66, .34, .12), smoothstep(.25, .58, sun + .11 * grain));
        } else if (biome == MESA) {
          float bed = texture2D(weather, vec2(uv.x * 4., ground.y / 109. + .08 * patchLight)).r;
          land = mix(vec3(.15, .05, .04), vec3(.5, .17, .061), smoothstep(.18, .82, bed));
        }
        land *= vec3(.34, .41, .53) + sun * vec3(1.02, .89, .61) + .45 * grain;
        if (night) land *= vec3(.052, .094, .20);
        else if (rain) land *= vec3(.55, .68, .82);
        gl_FragColor = vec4(land, 1.);
        #include <tonemapping_fragment>
        float distanceXZ = length(ground.xz - cameraPosition.xz);
        float elevation = (ground.y - cameraPosition.y) / max(distanceXZ, 1.);
        float clarity = smoothstep(-.002, .029, elevation + .023 * patchLight)
          * (1. - .48 * smoothstep(1250., 2300., distanceXZ));
        gl_FragColor.rgb = mix(haze, gl_FragColor.rgb, clarity * (rain ? .24 : .82));
        #include <colorspace_fragment>
      }`,
  });
  const hills = new THREE.Mesh(geometry, material);
  hills.renderOrder = 9;
  return {
    mesh: hills,
    configure(landscape?: Landscape) {
      hills.visible = !!landscape;
      if (landscape) {
        hills.name = landscape + '-hills';
        biome.value = styles[landscape];
      }
    },
  };
}
