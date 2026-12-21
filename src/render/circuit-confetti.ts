import * as THREE from 'three';
import { BAY_LENGTH } from '../content/stand-layout';
import type { Track } from '../simulation/track';

// Each anchor is halfway down the fall. Only the shared stand clock changes
// per frame, so the same paper stays in place when the camera turns around.
function paperMaterial(ribbon: boolean, clock: { value: number }, night: { value: number }, finish?: { value: number }) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  material.userData.drawDistance = 170;
  material.customProgramCacheKey = () => `circuit-paper-${ribbon}-${!!finish}`;
  material.onBeforeCompile = shader => {
    if (finish) shader.uniforms.finishSeconds = finish;
    shader.uniforms.standTime = clock;
    shader.uniforms.stadiumNight = night;
    shader.vertexShader = `
      uniform float standTime, stadiumNight;
      #define FINISH_PAPER ${finish ? 1 : 0}
      uniform float finishSeconds;
      #define LONG_PAPER ${ribbon ? 1 : 0}
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 anchor = instanceMatrix[3].xyz;
      vec3 seed = fract(anchor.zxy * vec3(.137,.103,.173));
      seed += dot(seed, seed.yzx + 19.19);
      seed = fract((seed.xxy + seed.yzz) * seed.zyx);
      float age = fract(seed.x + standTime * (.105 + .063 * seed.y));
      float sway = standTime * (1.05 + .65 * seed.z) + 6.283 * seed.y;
      vec3 drift = vec3(4. * (age - .5) + 1.4 * sin(sway),
                         11.5 - 23. * age + .18 * sin(2. * sway),
                         1.1 * cos(1.23 * sway) - .8 * age);
      #if FINISH_PAPER
        // Twin cannons at the barriers arc over the straight, then rain down.
        age = clamp((finishSeconds - .36 * seed.x) / (1.6 + .48 * seed.z), 0., 1.);
        drift.x = -sign(anchor.x) * age * (5. + 14. * seed.y) + .86 * sin(sway);
        drift.y = -10.8 + 4. * age * (1. - age) * (5. + 9. * seed.z);
        drift.z -= age * (2. + 4. * seed.y);
      #endif
      float rangeToEye = distance(cameraPosition, (modelMatrix * vec4(anchor + drift, 1.)).xyz);
      // Shrink at both ends of a cycle and keep the windscreen clear.
      float scale = smoothstep(0., .065, age) * (1. - smoothstep(.88, 1., age))
                  * smoothstep(3., 8., rangeToEye) * (1. - smoothstep(100., 165., rangeToEye));
      float spin = 6.283 * seed.x + standTime * (2.2 + seed.z * 3.7);
      #if LONG_PAPER
        // Travelling curls twist the edges at different rates along the strip.
        float curl = position.y * (7.5 + seed.z * 4.) + spin;
        float twist = curl + .75 * sin(sway + position.y * 5.);
        vec2 edge = vec2(cos(twist), sin(twist));
        vec2 bend = (.13 + .093 * seed.y) * vec2(sin(curl), cos(curl));
        bend += position.y * vec2(.6 * cos(sway), .27 * sin(sway));
        vec2 strip = bend + position.x * (.105 + .07 * seed.x) * edge;
        vec3 paper = vec3(strip.x, position.y * (1.15 + 1.1 * seed.z), strip.y);
        float sheen = abs(edge.x);
      #else
        float roll = 1.72 * spin + .7 * sin(sway);
        vec3 axis = vec3(cos(spin), 0., sin(spin));
        vec3 crossAxis = vec3(-axis.z * sin(roll), cos(roll), axis.x * sin(roll));
        vec3 paper = axis * position.x * (.11 + .095 * seed.z)
                   + crossAxis * position.y * (.18 + .17 * seed.y);
        float sheen = abs(sin(roll));
      #endif
      vec3 transformed = drift + scale * paper;
      vColor.rgb *= (.54 + .53 * sheen) * (1. - .16 * stadiumNight);
      vColor.rgb += vec3(.98,.95,.8) * (.14 + .18 * stadiumNight) * pow(sheen, 12.);
    `);
  };
  return material;
}

export function addCircuitConfetti(root: THREE.Group, track: Track, clock: { value: number }, night: { value: number }, finish?: { value: number }) {
  const layout = track.definition.grandstands!;
  const colors = [layout.accent, '#ffd335', '#f43852', '#34ddff', '#fff5d5', '#ff63af', '#67edac', '#ff9428']
    .map(c => new THREE.Color(c));
  let state = 479;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  const matrix = new THREE.Matrix4();
  const bays = layout.sections.reduce((sum, [, , n]) => sum + n, 0);
  return [false, true].map(ribbon => {
    const geometry = new THREE.PlaneGeometry(1, 1, 1, ribbon ? 16 : 1);
    // Scenery cells must enclose the entire GPU animation, including wind.
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-5,-13,-3), new THREE.Vector3(5,13,3));
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const perBay = finish ? 0 : ribbon ? 3 : 24;
    const grid = finish ? (ribbon ? 30 : 200) : (ribbon ? 10 : 90);
    const count = 2 * (perBay * bays + grid);
    const mesh = new THREE.InstancedMesh(geometry, paperMaterial(ribbon, clock, night, finish), count);
    mesh.name = (finish ? 'finish-' : 'circuit-') + (ribbon ? 'streamers' : 'confetti');
    if (finish) mesh.frustumCulled = false;
    let i = 0;
    function scatter(distance: number, lane: number) {
      const p = track.position(distance, lane);
      mesh.setMatrixAt(i, matrix.makeTranslation(p.x, p.y + 11.75, p.z));
      mesh.setColorAt(i++, colors[Math.floor(random() * colors.length)]);
    }
    // Each half covers the full circuit so low quality can omit the second.
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < grid; j++) {
        if (finish) scatter(7 + (j % 6) * 5.2 + random(), (j % 2 ? 1 : -1) * (track.boundaryEdge - random()));
        else scatter(-18 + random() * 73, (random() - .5) * track.roadWidth);
      }
      for (const [centre, side, n] of layout.sections) {
        for (let j = 0; j < n * perBay; j++) {
          scatter(centre + (random() - .5) * n * BAY_LENGTH, side * (.13 + random() * .42) * track.roadWidth);
        }
      }
    }
    root.add(mesh);
    return { mesh, count };
  });
}
