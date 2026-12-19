import * as THREE from 'three';
import type { FragmentFloor, FragmentMotion } from '../simulation/fragment-motion';

const CAPACITY = 256;
const LIFE = 8;

// One small mask for all deposits. A ragged leading blot trails into a
// tapered streak, with isolated flecks around the edge.
function stainMask() {
  const n = 64, pixels = new Uint8Array(n*n*4).fill(255);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5)/n, y = (j + .5)/n - .5;
    const a = Math.atan2(y, x - .33);
    const edge = .23 + .023*Math.sin(7*a) + .031*Math.sin(11*a) + .015*Math.cos(17*a);
    const blot = THREE.MathUtils.smoothstep(edge - Math.hypot(x - .33, y), -.035, .035);
    const line = Math.abs(y + .024*Math.sin(15*x));
    const streak = Math.max(0, 1 - x - line*3.8) * THREE.MathUtils.smoothstep(x, .25, .48);
    pixels[(j*n+i)*4+3] = 255 * Math.max(blot, streak) * (.78 + .22*Math.random());
  }
  for (let k = 0; k < 26; k++) {
    const x = 4 + Math.floor(Math.random()*56), y = 4 + Math.floor(Math.random()*56);
    const radius = .8 + Math.random()*1.8;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (i*i + j*j < radius*radius) pixels[((y+j)*n+x+i)*4+3] = 200;
    }
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Static road decals. Only new stamps are uploaded, fading runs on the GPU. */
export class MudStains {
  readonly mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }), CAPACITY);
  private readonly clock = { value: 0 };
  private readonly birth = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
  private readonly matrix = new THREE.Matrix4();
  private readonly wet = new THREE.Color('#381d0f');
  private readonly dry = new THREE.Color('#673419');
  private cursor = 0;
  private pending = 0;
  private expires = 0;

  constructor() {
    const mesh = this.mesh;
    mesh.name = 'mud-stains';
    mesh.frustumCulled = false;
    mesh.setColorAt(0, this.dry);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute('stainBirth', this.birth.setUsage(THREE.DynamicDrawUsage));
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.stainTime = this.clock;
      shader.vertexShader = 'attribute float stainBirth; uniform float stainTime; varying float stainAlpha;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          stainAlpha = 0.85 * (1.0 - smoothstep(1.5, ${LIFE}.0, stainTime - stainBirth));
          if (stainAlpha == 0.0) transformed = vec3(0.0);`);
      shader.fragmentShader = 'varying float stainAlpha;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= stainAlpha;');
    };
    this.reset();
  }

  reset() {
    this.cursor = this.pending = this.expires = this.mesh.count = 0;
    this.mesh.visible = false;
  }

  stamp(m: FragmentMotion, axis: THREE.Vector3, wet: boolean, time: number, ground: FragmentFloor) {
    const dx = -axis.z, dz = axis.x;
    const width = Math.max(.085, m.radius * (wet ? 6.8 : 5.4));
    const length = width * (1 + Math.min(1.6, m.speed * (m.rolling ? .88 : .42)));
    // Sample the two local tangents once. The main blot sits on the impact
    // point and the narrow end follows the surviving horizontal momentum.
    const y = ground(m.x, m.z);
    const along = ground(m.x + dx*length, m.z + dz*length) - y;
    const across = ground(m.x + dz*width, m.z - dx*width) - y;
    this.matrix.set(
      dx*length, dz*width, 0, m.x + .17*dx*length,
      along,     across,   1, y + .17*along + .008,
      dz*length, -dx*width, 0, m.z + .17*dz*length,
      0, 0, 0, 1);
    const i = this.cursor++ % CAPACITY;
    this.mesh.setMatrixAt(i, this.matrix);
    this.mesh.setColorAt(i, wet ? this.wet : this.dry);
    this.birth.setX(i, time);
    this.expires = Math.max(this.expires, time + LIFE);
    this.pending++;
  }

  update(time: number) {
    if (!this.cursor) return;
    if (time >= this.expires) { this.reset(); return; }
    this.clock.value = time;
    if (!this.pending) return;
    if (!this.mesh.material.map) {
      this.mesh.material.map = stainMask();
      this.mesh.material.needsUpdate = true;
    }
    this.mesh.count = Math.min(this.cursor, CAPACITY);
    this.mesh.visible = true;
    const count = Math.min(this.pending, CAPACITY);
    const start = (this.cursor - count) % CAPACITY;
    const first = Math.min(count, CAPACITY - start);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!, this.birth]) {
      a.clearUpdateRanges();
      a.addUpdateRange(start*a.itemSize, first*a.itemSize);
      if (count > first) a.addUpdateRange(0, (count-first)*a.itemSize);
      a.needsUpdate = true;
    }
    this.pending = 0;
  }
}
