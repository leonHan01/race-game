import * as THREE from 'three';
import { FINISH_COAST_SECONDS } from '../simulation/race';
import type { Track } from '../simulation/track';
import { addCircuitConfetti } from './circuit-confetti';

export const FINISH_FOV = 65;

// Seconds after the timing line, lateral offset, altitude, depth, speed, tint.
const shells = [
  [.12, -16, 32, 86, 19, '#ffbc43'],
  [.34,  18, 34, 91, 21, '#35caff'],
  [.67,   0, 44, 108, 26, '#ff527c'],
  [1.02,-23, 34, 94, 22, '#54ffd9'],
  [1.13, 22, 32, 89, 20, '#ff639a'],
  [1.38,  0, 38, 90, 25, '#ffbf49'],
] as const;

function fireworks(time: { value: number }) {
  const centres: number[] = [], velocities: number[] = [], colors: number[] = [], timing: number[] = [];
  // Fibonacci spheres keep the stars evenly distributed. Interleave all
  // shells so reducing drawRange retains each burst and its fading trails.
  const stars = 96, samples = 12;
  for (let i = 0; i < stars; i++) {
    const y = 1 - 2 * ((i % 48) + .25 + .5 * Math.floor(i / 48)) / 48;
    for (const [at, x, height, depth, speed, tint] of shells) {
      const angle = i * 2.399963 + at * 7;
      const size = speed * (i % 5 === 0 ? .58 : 1 + .1 * Math.sin(i * 37.1));
      const r = size * Math.sqrt(1 - y*y);
      const color = new THREE.Color(i % 5 === 0 ? '#fff0b9' : tint);
      for (let k = 0; k < samples; k++) {
        centres.push(x, height, -depth);
        velocities.push(r * Math.cos(angle), y * size, r * Math.sin(angle));
        colors.push(color.r, color.g, color.b);
        timing.push(at, k / samples, i);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, data] of Object.entries({ position: centres, velocity: velocities, tint: colors, timing })) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { seconds: time },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      attribute vec3 velocity, timing, tint;
      uniform float seconds;
      varying vec4 flare;
      void main() {
        float tail = timing.y;
        float age = seconds - timing.x;
        float t = age - tail * .23;
        float star = timing.z;
        vec3 p = position;
        float power = 0.;
        float radius = 0.;
        if (t < 0.) {
          // Exactly one rising comet per shell, including its wake.
          if (star == 0. && t > -.36) {
            p.y = mix(10., position.y, 1. + t / .36);
            p.x += t * 6.;
            power = .95 * (1. - tail);
            radius = 8. - 5. * tail;
          }
        } else {
          p += velocity * (1. - exp(-1.22 * t)) / 1.22;
          p.y -= 4.9 * t * t;
          p.x += t * t * 1.7;
          float fade = 1. - smoothstep(.53 + .16 * sin(star), 1.09, age);
          power = (1. - tail) * fade * (.78 + .22 * cos(26. * t + star));
          radius = mix(7., 2.4, tail);
          if (star == 0. && tail == 0.) radius += 62. * exp(-22. * t);
        }
        flare = vec4(mix(tint, vec3(1.,.92,.75), .58 * exp(-5. * max(t, 0.))), power);
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        gl_Position = power > .001 ? projectionMatrix * eye : vec4(2.,2.,2.,1.);
        gl_PointSize = max(1., radius * 103. / max(1., -eye.z));
      }
    `,
    fragmentShader: `
      varying vec4 flare;
      void main() {
        vec2 uv = gl_PointCoord * 2. - 1.;
        float r = dot(uv, uv);
        float glow = .4 * exp(-3.8 * r) + .86 * exp(-16. * r);
        gl_FragColor = vec4(flare.rgb, glow * flare.a);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'finish-fireworks';
  points.frustumCulled = false;
  return points;
}

export function circuitFinish(root: THREE.Group, track: Track, clock: { value: number }, night: { value: number }) {
  const time = { value: -1 };
  const group = new THREE.Group();
  group.name = 'night-finish';
  group.visible = false;
  const sparks = fireworks(time), line = track.sample(0);
  sparks.position.set(line.x, line.y, line.z);
  sparks.rotation.y = line.heading;
  group.add(sparks);
  const paper = addCircuitConfetti(group, track, clock, night, time);
  root.add(group);
  return {
    time,
    // Frame the car below the bridge with room for both fans and fireworks.
    frame(eye: THREE.Vector3, look: THREE.Vector3, lane: number) {
      eye.set(line.x - line.tx * 12 + line.rx * lane, line.y + 3.1, line.z - line.tz * 12 + line.rz * lane);
      look.set(line.x + line.tx * 90, line.y + 13, line.z + line.tz * 90);
    },
    update(seconds: number | undefined, low: boolean) {
      time.value = seconds ?? -1;
      group.visible = seconds !== undefined && seconds < FINISH_COAST_SECONDS;
      if (!group.visible) return;
      const fraction = low ? .5 : 1;
      sparks.geometry.setDrawRange(0, sparks.geometry.attributes.position.count * fraction);
      for (const { mesh, count } of paper) mesh.count = count * fraction;
    },
  };
}
