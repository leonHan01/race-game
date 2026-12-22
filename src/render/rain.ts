import * as THREE from 'three';
import type { RouteLight } from './route-light';

const DROPS = 6400;

// Both endpoints share a seed. Wrap the whole drop before extending its tail,
// so crossing a cell boundary never draws a line across the entire view.
export class Rain extends THREE.LineSegments<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private density = 1;
  constructor() {
    const geometry = new THREE.InstancedBufferGeometry();
    const seeds = new Float32Array(DROPS * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random() * 32;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3));
    geometry.instanceCount = DROPS;
    super(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, reduced: { value: false }, night: { value: false },
        shelter: { value: 0 }, gust: { value: new THREE.Vector2() },
        rainWind: { value: new THREE.Vector2(2.1, -.8) }, dropLight: { value: new THREE.Color(.75,.87,1.) },
        source: { value: new THREE.Vector3(0,1,0) } },
      vertexShader: `
        uniform float time, shelter;
        uniform vec2 gust, rainWind;
        uniform vec3 source;
        uniform bool reduced;
        attribute vec3 seed;
        varying float opacity;
        void main() {
          float tail = position.x;
          vec3 velocity = vec3(rainWind.x, -13. - 0.21 * seed.x, rainWind.y);
          // The 32 m period divides free roam's 4096 m origin shift.
          vec3 anchor = reduced ? vec3(0.) : cameraPosition;
          vec3 travel = velocity * time;
          travel.xz += rainWind * (.38 * gust.y);
          velocity.xz += rainWind * (.38 * gust.x);
          vec3 p = mod(seed + travel - anchor, 32.) - 16.;
          float r = length(p);
          // Both ends have exactly zero opacity outside the original fade.
          if (r <= 1.8 || r >= 16.) {
            opacity = 0.;
            gl_Position = vec4(2., 2., 2., 1.);
            return;
          }
          opacity = smoothstep(1.8, 4., r) * (1. - smoothstep(11., 16., r));
          opacity *= mix(0.48, 0.04, tail) * (1. - shelter);
          float facing = max(0., dot(source, p) / r);
          opacity *= .79 + .54 * facing * facing;
          p -= velocity * tail * (reduced ? 0.009 : 0.021);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform bool night;
        uniform vec3 dropLight;
        varying float opacity;
        void main() {
          gl_FragColor = vec4(dropLight, opacity * (night ? .82 : 1.));
          #include <colorspace_fragment>
        }`,
    }));
    this.name = 'rain';
    this.frustumCulled = false;
    this.renderOrder = 12;
  }

  configure(light: RouteLight, wind: THREE.Vector3, source: THREE.Vector3) {
    const u = this.material.uniforms;
    u.night.value = light.night;
    u.source.value.copy(source);
    u.rainWind.value.set(wind.x, wind.y).multiplyScalar(2.25);
    u.dropLight.value.copy(light.night ? light.moon : light.cloud)
      .lerp(light.horizon, .27).multiplyScalar(light.night ? .74 : 1.17);
    this.density = .52 + .48 * light.storm;
  }

  update(camera: THREE.Camera, dt: number, low: boolean, reduced: boolean) {
    this.position.copy(camera.position);
    this.geometry.instanceCount = Math.round(this.density * (reduced ? 1200 : low ? 2400 : DROPS));
    this.material.uniforms.reduced.value = reduced;
    const time = this.material.uniforms.time.value += dt * (reduced ? 0.25 : 1);
    // Integrate both gusts once per frame so a long race never amplifies the displacement.
    this.material.uniforms.gust.value.set(reduced ? 0 : Math.sin(time * .74) + .38 * Math.sin(time * 1.93),
      reduced ? 0 : -Math.cos(time * .74) / .74 - .38 * Math.cos(time * 1.93) / 1.93);
  }
}
