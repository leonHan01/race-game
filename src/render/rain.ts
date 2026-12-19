import * as THREE from 'three';

const DROPS = 6400;

// Both endpoints share a seed. Wrap the whole drop before extending its tail,
// so crossing a cell boundary never draws a line across the entire view.
export class Rain extends THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial> {
  constructor() {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(DROPS * 6);
    for (let i = 0; i < positions.length; i += 6) {
      for (let j = i; j < i + 3; j++) positions[j] = positions[j + 3] = Math.random() * 32;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    super(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, reduced: { value: false }, night: { value: false } },
      vertexShader: `
        uniform float time;
        uniform bool reduced;
        varying float opacity;
        void main() {
          float tail = float(gl_VertexID % 2);
          vec3 velocity = vec3(2.1, -13. - 0.21 * position.x, -0.8);
          // The 32 m period divides free roam's 4096 m origin shift.
          vec3 anchor = reduced ? vec3(0.) : cameraPosition;
          vec3 p = mod(position + velocity * time - anchor, 32.) - 16.;
          float r = length(p);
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
    this.geometry.setDrawRange(0, 2 * (reduced ? 1200 : low ? 2400 : DROPS));
    this.material.uniforms.reduced.value = reduced;
    this.material.uniforms.time.value += dt * (reduced ? 0.25 : 1);
  }
}
