import * as THREE from 'three';
import { windLoad } from '../longboard-wind';

const segments = 8;
const ribbons = 56;

/** Translucent, tapered slipstream trails at the edge of the rider's field of view. */
export class DownhillWind extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  private time = 0;
  private bend = 0;
  constructor() {
    const geometry = new THREE.BufferGeometry();
    // The vertex shader bends each strip as a continuous stroke. Positions
    // store distance along the stroke, side and seed, all static.
    const points: number[] = [], indices: number[] = [];
    for (let i = 0; i < ribbons; i++) {
      for (let step = 0; step <= segments; step++) {
        const j = points.length / 3;
        points.push(step / segments, -1, i, step / segments, 1, i);
        if (step) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setIndex(indices);
    super(geometry, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { travel: { value: 0 }, strength: { value: 0 }, turn: { value: 0 }, aspect: { value: 1 } },
      vertexShader: `
        uniform float travel, strength, turn, aspect;
        varying float alpha, across;
        void main() {
          float id = position.z;
          float u = position.x;
          float seed = fract(id * .61803 + .4);
          float t = fract(travel * (.58 + .56 * seed) + fract(.373 * id));
          // Long parallel wisps in the peripheral view, shorter glints above and below.
          float side = mod(id, 2.) * 2. - 1.;
          float lane = fract(floor(id * .5) * .38197 + .14 * side);
          vec2 ray = vec2(side, 1.74 * lane - .90);
          if (mod(floor(id * .5), 4.) > 2.5) ray = vec2(1.8 * lane - .9, side);
          float len = (.17 + .43 * seed) * (.45 + .55 * strength);
          float d = .39 + .78 * t * t + u * len;
          float wave = 5.5 * d - 2. * travel + id;
          float curl = .022 * sin(wave) + .16 * turn * d * d;
          vec2 p = vec2(.10 * turn, .055) + ray * d + vec2(-curl, .018 * sin(wave + 1.));
          vec2 tangent = ray + vec2(-.121 * cos(wave) - .32 * turn * d, .099 * cos(wave + 1.));
          vec2 normal = normalize(vec2(-tangent.y, tangent.x * aspect));
          float taper = sin(3.14159 * u);
          float width = (.0026 + .0038 * seed) * (.34 + .66 * strength) * (.14 + taper);
          across = position.y;
          p += normal * vec2(1. / aspect, 1.) * across * width;
          gl_Position = vec4(p, 0., 1.);
          float fade = smoothstep(0., .26, t) * (1. - smoothstep(.62, .97, t));
          alpha = smoothstep(.28, .50, max(abs(p.x), p.y)) * taper * fade * strength * (.32 + .48 * seed);
        }`,
      fragmentShader: `
        varying float alpha, across;
        void main() {
          float core = 1. - smoothstep(.08, .95, abs(across));
          gl_FragColor = vec4(.79, .94, 1., alpha * core);
          #include <colorspace_fragment>
        }`,
    }));
    this.name = 'downhill-wind';
    this.material.forceSinglePass = true;
    this.frustumCulled = false;
    this.renderOrder = 100;
    this.visible = false;
  }

  update(speed: number, steering: number, dt: number, aspect: number, low: boolean) {
    const load = windLoad(speed);
    const intensity = THREE.MathUtils.smoothstep(load, .17, .88);
    this.visible = intensity > 0;
    if (!this.visible) { this.bend = 0; this.time = 0; return 0; }
    this.bend += (steering - this.bend) * (1 - Math.exp(-dt * 6));
    this.time += dt * (.6 + 1.65 * intensity);
    this.geometry.setDrawRange(0, (low ? 28 : ribbons) * segments * 6);
    const u = this.material.uniforms;
    u.travel.value = this.time; u.strength.value = intensity;
    u.turn.value = this.bend; u.aspect.value = aspect;
    // Camera FOV retains its original response, independent of ribbon opacity.
    return THREE.MathUtils.smoothstep(load, .3, .98);
  }
}
