import * as THREE from 'three';
import { boardOutline, type Deck } from '../content/board-outline';
import { LONGBOARD } from '../content/vehicles';
import { NITRO_SPEED_BONUS_KMH } from '../simulation/nitro';

export const IGNITION_SPEED = 120 / 3.6;
const MAX_SPEED = (LONGBOARD.topSpeed + NITRO_SPEED_BONUS_KMH) / 3.6;

function fireGeometry(board: Deck) {
  const outline = boardOutline(board);
  const anchors: number[] = [];
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i], [nx, nz] = outline[(i + 1) % outline.length];
    const count = Math.ceil(Math.hypot(nx - x, nz - z) / .105);
    for (let j = 0; j < count; j++) {
      const t = (j + .5) / count;
      anchors.push(x + t * (nx - x), 0, z + t * (nz - z));
    }
  }
  // Stagger a few small flames over the grip tape, including the narrow noses.
  for (let row = -4; row <= 4; row++) {
    const z = board.length * row * .1;
    const x = board.width * (Math.abs(row) < 3 ? .21 : .10);
    if (row % 2) anchors.push(0, 0, z);
    else for (const side of [-1, 1]) anchors.push(side*x, 0, z);
  }

  // A flame and a tiny ember share one instanced draw for the whole deck.
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0,
    -1,-1,1, 1,-1,1, 1,1,1, -1,1,1,
  ], 3));
  geometry.setIndex([0,1,2, 0,2,3, 4,5,6, 4,6,7]);
  geometry.setAttribute('anchor', new THREE.InstancedBufferAttribute(new Float32Array(anchors), 3));
  geometry.instanceCount = anchors.length / 3;
  const phases = Float32Array.from({ length: geometry.instanceCount }, (_, i) => i * 2.39996);
  geometry.setAttribute('phase', new THREE.InstancedBufferAttribute(phases, 1));
  return geometry;
}

const vertexShader = `
  attribute vec3 anchor;
  attribute float phase;
  uniform float time, heat, rush;
  uniform vec2 wake;
  varying vec2 coords;
  varying float ember, brightness, curl, pulse;
  void main() {
    coords = position.xy;
    ember = position.z;
    float seed = fract(phase * 0.371);
    float tail = smoothstep(-0.38, 0.58, dot(anchor.xz, wake));
    float beat = phase + time * (8. + 3.*seed);
    pulse = sin(beat);
    curl = cos(1.4*beat + phase);
    brightness = heat * (0.58 + 0.32*tail + 0.1*pulse);
    vec3 wind = vec3(wake.x, 0., wake.y);
    vec3 side = vec3(wake.y, 0., -wake.x);
    float reach = (0.045 + 0.21*tail) * (0.38 + 0.62*rush) * (0.82 + 0.18*pulse);
    float lift = (0.038 + 0.064*seed) * heat;
    vec3 flight = wind*reach + vec3(0.,lift,0.) + side*(0.014*curl + 0.03*anchor.x);
    vec4 eye = modelViewMatrix * vec4(anchor, 1.);
    vec3 delta = mat3(modelViewMatrix)*flight;
    // Project the wind into the camera plane so the tip follows board yaw.
    vec2 axis = delta.xy + eye.xy * delta.z / max(0.2, -eye.z);
    float span = length(axis);
    vec2 dir = span > 0.008 ? axis/span : vec2(0.,1.);
    vec2 across = vec2(dir.y,-dir.x);
    if (ember > 0.5) {
      float age = fract(time*(1.8 + seed) + phase);
      eye.xyz += delta * (1.9*age);
      eye.xy += 0.005*coords.x*across + (0.006 + 0.01*rush)*coords.y*dir;
      brightness *= smoothstep(0.77 - 0.24*rush,1.,seed) * 4.*age*(1.-age);
    } else {
      float radius = (0.031 + 0.024*heat) * (1. + 0.12*pulse);
      float t = 0.5 + 0.5*coords.y;
      eye.xy += dir * (t*(span + 1.55*radius) - 0.62*radius);
      eye.xy += across * coords.x * radius;
      eye.z += t * delta.z;
    }
    gl_Position = projectionMatrix * eye;
  }`;

const fragmentShader = `
  varying vec2 coords;
  varying float ember, brightness, curl, pulse;
  void main() {
    float t = 0.5 + 0.5*coords.y;
    float x = coords.x + t*(0.31*curl + 1.35*pulse*(1. - t));
    float edge = x*x + t*t*(0.86 + 0.13*curl);
    float hot = clamp(1.04 - t - 0.95*edge + 0.09*pulse, 0., 1.);
    float fade = (1. - smoothstep(0.04,0.93,edge)) * smoothstep(0.,0.25,t) * (1. - t*t);
    fade *= 1. - smoothstep(0.68,1.,abs(coords.x));
    vec3 color = mix(vec3(1.,0.025,0.001),vec3(1.,0.38,0.006),smoothstep(0.08,0.55,hot));
    color = mix(color,vec3(1.,0.95,0.5),smoothstep(0.54,0.87,hot));
    if (ember > 0.5) {
      fade = max(0.,1. - dot(coords,coords));
      color = vec3(1.,0.47,0.06);
    }
    float light = brightness * fade;
    gl_FragColor = vec4(color,light*0.76);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= light;
  }`;

export class LongboardFire extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  constructor(board: Deck) {
    super(fireGeometry(board), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        rush: { value: 0 }, time: { value: 0 }, heat: { value: 0 }, wake: { value: new THREE.Vector2() },
      }, vertexShader, fragmentShader,
    }));
    this.name = 'longboard-speed-fire';
    this.frustumCulled = false;
    this.visible = false;
  }

  update(speed: number, yaw: number, dt: number, low: boolean) {
    if (!this.visible && speed < IGNITION_SPEED) return;
    const u = this.material.uniforms;
    const load = THREE.MathUtils.clamp((speed - IGNITION_SPEED) / (MAX_SPEED - IGNITION_SPEED), 0, 1);
    const target = speed < IGNITION_SPEED ? 0 : .42 + .58 * Math.sqrt(load);
    const step = THREE.MathUtils.clamp(dt, 0, .1);
    u.heat.value = speed > 0 ? THREE.MathUtils.damp(u.heat.value, target, 12, step) : 0;
    this.visible = u.heat.value > .01;
    if (!this.visible) {
      u.heat.value = u.time.value = u.rush.value = 0;
      return;
    }
    // Lightweight mode keeps all the flames and skips just the ember quad.
    this.geometry.setDrawRange(0, low ? 6 : 12);
    u.rush.value = THREE.MathUtils.damp(u.rush.value, load, 8, step);
    u.time.value += step * (.56 + .93 * u.rush.value);
    u.wake.value.set(-Math.sin(yaw), Math.cos(yaw));
  }
}
