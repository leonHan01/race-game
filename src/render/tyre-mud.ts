import * as THREE from 'three';
import type { MudSplash } from './mud-stains';
import { tyreColour } from './tyre-surface';

const TAU = 2*Math.PI;

/** Per-wheel coating. The first two channels are the film on the blocks
 * and the material packed into the grooves. Rotation is in radians. */
export class TyreMud {
  readonly load = new THREE.Vector3();
  readonly patch = new THREE.Vector2(-1, 0);
  private readonly bound = new WeakSet<THREE.Object3D>();
  private angle = NaN;
  private turns = 0;
  private x = 0;
  private z = 0;
  dx = 0;
  dz = -1;
  travel = 0;
  print = 0;
  printLag = 0;
  fling = 0;
  flingLag = 0;

  get dirty() { return this.load.y > 0 || this.load.x > 0; }

  reset() {
    this.load.setScalar(0);
    this.angle = NaN;
    this.turns = this.print = this.fling = 0;
  }

  roll(x: number, z: number, angle: number, dt: number, grounded: boolean,
    hit: MudSplash | undefined, low: boolean) {
    this.print = this.fling = 0;
    if (dt <= 0) return;
    const delta = Number.isFinite(this.angle) ? angle - this.angle : 0;
    const vx = x - this.x, vz = z - this.z;
    this.travel = Math.hypot(vx, vz);
    this.x = x; this.z = z; this.angle = angle;
    if (this.travel > 10) this.travel = 0;
    if (this.travel > .001) {
      this.dx = vx / this.travel; this.dz = vz / this.travel;
    }
    const rotation = Math.abs(delta) / TAU;
    const speed = Math.min(1, rotation / (dt*8));
    const filmRate = .53 + speed*.39;
    const grooveRate = .22 + speed*.13;
    let step = rotation;
    if (hit) {
      // On a long frame, only the arc after pickup can shed fresh mud.
      step = rotation * hit.lag/dt;
      this.thin(rotation - step, filmRate, grooveRate);
      const amount = hit.amount;
      this.load.x += (1-this.load.x) * amount;
      this.load.y += (1-this.load.y) * amount * (hit.wet ? .93 : .72);
      this.load.z = THREE.MathUtils.lerp(this.load.z, hit.wet ? 1 : 0, Math.min(1, amount*2));
      const contact = angle - delta*hit.lag/dt;
      this.patch.set(-Math.cos(contact), Math.sin(contact));
      this.turns = 0;
      if (!this.travel) { this.dx = hit.dx; this.dz = hit.dz; }
    }
    if (!this.dirty || !step) return;
    const end = this.turns + step;
    // Catch the latest crossing of each phase. Even a long frame produces
    // at most one print and one spray, without losing the intervening wear.
    const stamp = low ? Math.floor(end) : Math.floor(2*end)*.5;
    if (grounded && this.travel > .001 && stamp > this.turns) {
      const arc = stamp - this.turns;
      this.print = .78*this.load.x*Math.exp(-filmRate*arc) + .38*this.load.y*Math.exp(-grooveRate*arc);
      this.printLag = (end - stamp)/rotation;
    }
    const release = Math.floor(end - .21) + .21;
    if (release > this.turns && speed > .1) {
      const arc = release - this.turns;
      this.fling = speed * (.84*this.load.x*Math.exp(-filmRate*arc) + .26*this.load.y*Math.exp(-grooveRate*arc));
      this.flingLag = (end - release)/rotation;
    }
    this.turns = end;
    this.thin(step, filmRate, grooveRate);
  }

  private thin(turns: number, film: number, groove: number) {
    this.load.x *= Math.exp(-film*turns);
    this.load.y *= Math.exp(-groove*turns);
    if (this.load.x + this.load.y < .026) this.load.setScalar(0);
  }

  // Clone only the rubber materials. Each wheel has independent uniforms,
  // while the program, maps and geometry remain shared with the other tyres.
  bind(wheel: THREE.Object3D, radius: number) {
    if (this.bound.has(wheel)) return true;
    if (!wheel.children.length) return false; // GLB still loading
    this.bound.add(wheel);
    wheel.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      if (node.name !== 'Tyre' && !['Sidewall', 'Mud', 'Recess'].includes(node.material.name)) return;
      const material = node.material = node.material.clone();
      let mirror = Math.cos(wheel.rotation.y) < 0 ? -1 : 1;
      for (let n: THREE.Object3D | null = node; n && n !== wheel; n = n.parent) {
        if (Math.abs(n.quaternion.y) > .7) mirror *= -1;
      }
      const scale = new THREE.Vector3(1/radius, 1/radius, mirror/radius);
      material.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
        shader.uniforms.mudScale = { value: scale };
        shader.uniforms.mudLoad = { value: this.load };
        shader.uniforms.mudPatch = { value: this.patch };
        shader.vertexShader = 'uniform vec3 mudScale; varying vec3 treadPoint;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\n treadPoint = position * mudScale;');
        shader.fragmentShader = 'uniform vec3 mudLoad; uniform vec2 mudPatch; varying vec3 treadPoint;\n' +
          shader.fragmentShader.replace('#include <color_fragment>', `
            ${tyreColour}
            float coating = 0.0;
            if (mudLoad.x + mudLoad.y > 0.0) {
              float radius = length(treadPoint.yz);
              float casing = smoothstep(.76, .95, radius);
              float recess = 1.0 - smoothstep(.94, .996, radius);
              #ifdef USE_NORMALMAP
                recess = max(recess, treadDepth);
              #endif
              vec3 cell = fract(floor(treadPoint * 62.0) * vec3(.1031, .11369, .13787));
              cell += dot(cell, cell.yzx + 19.19);
              float grit = fract((cell.x + cell.y) * cell.z);
              float lobe = smoothstep(.42, .98, dot(mudPatch, treadPoint.yz));
              float film = mudLoad.x * (.26 + .94 * lobe);
              coating = casing * clamp((film + mudLoad.y * (.16 + .93 * recess)) * (.56 + .68*grit), 0., .96);
              vec3 soil = mix(vec3(.36, .157, .054), vec3(.143, .054, .019), mudLoad.z);
              diffuseColor.rgb = mix(diffuseColor.rgb, soil, coating);
            }`).replace('#include <roughnessmap_fragment>', `
            #include <roughnessmap_fragment>
            roughnessFactor = mix(roughnessFactor, .91 - .49 * mudLoad.z, coating);`);
      };
    });
    return true;
  }
}
