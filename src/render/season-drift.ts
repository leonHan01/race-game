import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import { panoramaFor } from './horizon';

export function driftFor(stage: StageDefinition) {
  if (stage.venue || stage.flight || stage.city) return;
  if (stage.surfaceCode === 'SNOW' && (!stage.scenery?.landscape || stage.scenery.landscape === 'mountains')) return 'snow';
  if (panoramaFor(stage) === 'autumn') return 'maple';
  if (stage.id === 'tsukuba') return 'cherry';
}

type Season = NonNullable<ReturnType<typeof driftFor>>;
const MAPLES = 196, WAKE = 24;

// A single folded blade, rotated in view space. Centres move in world space
// so nearby flakes pass the camera instead of sticking to the windscreen.
export class SeasonDrift extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private nextLeaf = 0;
  private distance = 0;
  private readonly births = Array.from({ length: WAKE }, () => new THREE.Vector4(0, 0, 0, -10));
  constructor() {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, -1, 0, -.65, -.1, 0, 0, .24, .28, 0, 1, 0, .65, -.1, 0,
    ], 3));
    geo.setIndex([0, 1, 2, 2, 1, 3, 0, 2, 4, 4, 2, 3]);
    let state = 149;
    const seeds = Float32Array.from({ length: 1440 * 3 }, () =>
      ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296) * 32);
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3));
    super(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      uniforms: { time: { value: 0 }, size: { value: 0 }, brightness: { value: 1 },
        tint: { value: new THREE.Color() }, accent: { value: new THREE.Color() },
        stirred: { value: false }, births: { value: null } },
      vertexShader: `
        attribute vec3 seed;
        uniform float time, size, brightness;
        uniform bool stirred;
        uniform vec4 births[${WAKE}];
        uniform vec3 tint, accent;
        varying vec4 pigment;
        void main() {
          float phase = seed.x + time * (.9 + .04 * seed.z);
          vec3 drift = vec3(1.2 * time + .85 * sin(phase), -time * (.75 + .023 * seed.y), .46 * cos(phase));
          vec3 p = mod(seed + drift - cameraPosition, 32.) - 16.;
          float lift = 1.;
          if (stirred && gl_InstanceID >= ${MAPLES}) {
            // Retain the contact in world space as the car turns away.
            vec4 birth = births[gl_InstanceID - ${MAPLES}];
            float t = (time - birth.w) / (.59 + .01 * seed.y);
            lift = smoothstep(0., .06, t) * (1. - smoothstep(.56, 1., t));
            t = clamp(t, 0., 1.);
            p = birth.xyz - cameraPosition;
            p.y += (3.3 + .114 * seed.z) * t * (1. - t);
            p.xz += vec2(cos(seed.x), sin(seed.x)) * (t * 1.82) + vec2(.53, -.27) * sin(t * 5.);
            phase += t * 8.;
          }
          float r = length(p);
          float fade = smoothstep(2.4, 5., r) * (1. - smoothstep(11., 16., r));
          vec3 leaf = position * size * (.68 + .018 * seed.x);
          leaf.x *= .26 + .74 * abs(sin(phase * 1.7));
          leaf.xy = mat2(cos(phase), sin(phase), -sin(phase), cos(phase)) * leaf.xy;
          vec4 view = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * (view + vec4(leaf, 0.));
          pigment = vec4(mix(tint, accent, seed.z / 32.) * brightness * (.84 + position.y * .16), lift * fade * .84);
        }`,
      fragmentShader: `
        varying vec4 pigment;
        void main() {
          gl_FragColor = pigment;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.name = 'season-drift';
    this.material.uniforms.births.value = this.births;
    this.frustumCulled = false;
  }

  configure(kind: Season) {
    const u = this.material.uniforms;
    const snow = kind === 'snow', cherry = kind === 'cherry';
    u.tint.value.set(snow ? '#cce1ff' : cherry ? '#ff9dbb' : '#be3f14');
    u.accent.value.set(snow ? '#ffffff' : cherry ? '#fff6e9' : '#ffb62e');
    u.size.value = snow ? .038 : cherry ? .062 : .119;
    this.geometry.instanceCount = snow ? 1440 : cherry ? 360 : MAPLES;
    this.resetWake();
  }

  resetWake() {
    this.distance = this.nextLeaf = 0;
    this.material.uniforms.stirred.value = false;
    for (const birth of this.births) birth.w = -10;
  }

  stir(left: THREE.Vector3, right: THREE.Vector3, speed: number, dt: number, time: number) {
    this.material.uniforms.stirred.value = true;
    this.geometry.instanceCount = MAPLES + WAKE;
    if (speed < 5 || dt <= 0) return;
    this.distance += Math.min(speed, 48) * Math.min(dt, .1);
    while (this.distance >= 1.65) {
      const p = this.nextLeaf % 2 ? left : right;
      this.births[this.nextLeaf].set(p.x, p.y, p.z, time);
      this.nextLeaf = (this.nextLeaf + 1) % WAKE;
      this.distance -= 1.65;
    }
  }

  follow(camera: THREE.Camera, time: number, night: boolean, tunnel: number) {
    this.visible = true;
    this.position.copy(camera.position);
    this.material.uniforms.time.value = time;
    this.material.uniforms.brightness.value = (night ? .32 : 1.32) * (1 - tunnel);
  }
}
