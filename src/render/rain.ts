import * as THREE from 'three';

const DROPS = 6400;

// Both endpoints share a seed. Wrap the whole drop before extending its tail,
// so crossing a cell boundary never draws a line across the entire view.
export class Rain extends THREE.LineSegments<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  constructor() {
    const geometry = new THREE.InstancedBufferGeometry();
    const seeds = new Float32Array(DROPS * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random() * 32;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3));
    geometry.instanceCount = DROPS;
    super(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, reduced: { value: false }, night: { value: false } },
      vertexShader: `
        uniform float time;
        uniform bool reduced;
        attribute vec3 seed;
        varying float opacity;
        void main() {
          float tail = position.x;
          vec3 velocity = vec3(2.1, -13. - 0.21 * seed.x, -0.8);
          // The 32 m period divides free roam's 4096 m origin shift.
          vec3 anchor = reduced ? vec3(0.) : cameraPosition;
          vec3 p = mod(seed + velocity * time - anchor, 32.) - 16.;
          float r = length(p);
          // Both ends have exactly zero opacity outside the original fade.
          if (r <= 1.8 || r >= 16.) {
            opacity = 0.;
            gl_Position = vec4(2., 2., 2., 1.);
            return;
          }
          opacity = smoothstep(1.8, 4., r) * (1. - smoothstep(11., 16., r));
          opacity *= mix(0.48, 0.04, tail);
          p -= velocity * tail * (reduced ? 0.009 : 0.021);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform bool night;
        varying float opacity;
        void main() {
          gl_FragColor = vec4(night ? vec3(.32, .48, .72) : vec3(.75, .87, 1.), opacity);
          #include <colorspace_fragment>
        }`,
    }));
    this.name = 'rain';
    this.frustumCulled = false;
    this.renderOrder = 12;
  }

  update(camera: THREE.Camera, dt: number, low: boolean, reduced: boolean) {
    this.position.copy(camera.position);
    this.geometry.instanceCount = reduced ? 1200 : low ? 2400 : DROPS;
    this.material.uniforms.reduced.value = reduced;
    this.material.uniforms.time.value += dt * (reduced ? 0.25 : 1);
  }
}
