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
    const grain = .78 + .22*Math.random();
    pixels[(j*n+i)*4+3] = 255 * Math.max(blot, streak) * grain;
    // The red channel carries the pressed pattern. Broad shoulders, tread
    // voids and broken longitudinal streaks use the same texture lookup.
    const band = Math.abs(y + .014*Math.sin(21*x));
    const track = 1 - THREE.MathUtils.smoothstep(band, .25, .39);
    const lug = Math.cos(62*x + 15*band) > .58 ? .52 : 1;
    const rib = Math.abs(band - .15) < .025 ? .35 : 1;
    const drag = THREE.MathUtils.smoothstep(x, .03, .17) * (1 - THREE.MathUtils.smoothstep(x, .22, 1));
    pixels[(j*n+i)*4] = 255 * track * drag * grain * lug * rib;
    // Green carries a short tread impression with broken diagonal blocks.
    const shoulder = 1 - THREE.MathUtils.smoothstep(band, .36, .46);
    const channel = band < .035 || Math.abs(band - .22) < .026;
    const block = Math.cos(32*x - 10*band + (y < 0 ? 1.6 : 0)) < -.54;
    const ends = THREE.MathUtils.smoothstep(Math.min(x, 1-x), .01, .14);
    pixels[(j*n+i)*4+1] = 255 * shoulder * ends * grain * (channel || block ? .13 : 1);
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

function deposit() {
  return { x: 0, z: 0, y: 0, dx: 0, dz: 0, width: 0, length: 0, wet: false,
    wear: 0, touching: 0, pulling: -1, limit: 0 };
}

export interface MudSplash {
  x: number; y: number; z: number; dx: number; dz: number;
  lag: number; energy: number; amount: number; wet: boolean;
}

/** Only new or disturbed deposits are uploaded. Fading runs on the GPU. */
export class MudStains {
  readonly mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }), CAPACITY);
  private readonly clock = { value: 0 };
  private readonly birth = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
  private readonly wear = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
  private readonly spots = Array.from({ length: CAPACITY }, deposit);
  private readonly wheels = Array.from({ length: 6 }, () => ({ x: 0, z: 0, connected: false }));
  private readonly splash: MudSplash = { x: 0, y: 0, z: 0, dx: 0, dz: 0, energy: 0, amount: 0, lag: 0, wet: false };
  private readonly changed = new Set<number>();
  private ground!: FragmentFloor;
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
    mesh.geometry.setAttribute('stainWear', this.wear.setUsage(THREE.DynamicDrawUsage));
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.stainTime = this.clock;
      shader.vertexShader = 'attribute float stainBirth, stainWear; uniform float stainTime; varying float stainAlpha, pressed;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          pressed = min(1.0, 3.0 * stainWear);
          float density = stainWear < 0.0 ? -stainWear : 1.0 - 0.84 * stainWear;
          stainAlpha = 0.85 * density * (1.0 - smoothstep(1.5, ${LIFE}.0, stainTime - stainBirth));
          if (stainAlpha == 0.0) transformed = vec3(0.0);`);
      shader.fragmentShader = 'varying float stainAlpha, pressed;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', `
          #ifdef USE_MAP
            vec4 blot = texture2D(map, vMapUv);
            diffuseColor.a *= pressed < 0.0 ? blot.g : mix(blot.a, blot.r, pressed);
          #endif`).replace(
        '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= stainAlpha;');
    };
    this.reset();
  }

  reset() {
    this.cursor = this.pending = this.expires = this.mesh.count = 0;
    this.changed.clear();
    for (const wheel of this.wheels) wheel.connected = false;
    this.mesh.visible = false;
  }

  stamp(m: FragmentMotion, axis: THREE.Vector3, wet: boolean, time: number, ground: FragmentFloor) {
    this.ground = ground;
    const i = this.cursor++ % CAPACITY;
    const s = this.spots[i];
    s.x = m.x; s.z = m.z; s.y = ground(m.x, m.z);
    s.dx = -axis.z; s.dz = axis.x;
    s.width = Math.max(.085, m.radius * (wet ? 6.8 : 5.4));
    s.length = s.width * (1 + Math.min(1.6, m.speed * (m.rolling ? .88 : .42)));
    s.wet = wet;
    s.wear = s.touching = s.limit = 0;
    s.pulling = -1;
    this.deposit(i, time);
  }

  // Negative wear encodes a transferred print, which cannot feed the tyre
  // again. Use the same ring, material and terrain projection as splatters.
  print(x: number, z: number, dx: number, dz: number, width: number, strength: number, wet: boolean, time: number) {
    const i = this.cursor++ % CAPACITY;
    const s = this.spots[i];
    s.x = x; s.z = z; s.y = this.ground(x, z);
    s.dx = dx; s.dz = dz;
    s.width = width * 1.1;
    s.length = Math.min(.68, .21 + width*.46 + strength*.18);
    s.wet = wet;
    s.wear = -Math.min(1, strength);
    s.touching = 0;
    s.pulling = -1;
    this.deposit(i, time);
  }

  private deposit(i: number, time: number) {
    this.place(i);
    this.mesh.setColorAt(i, this.spots[i].wet ? this.wet : this.dry);
    this.birth.setX(i, time);
    this.expires = Math.max(this.expires, time + LIFE);
    this.pending++;
  }

  private place(i: number) {
    const { x, y, z, dx, dz, width, length, wear } = this.spots[i];
    const along = this.ground(x + dx*length, z + dz*length) - y;
    const across = this.ground(x + dz*width, z - dx*width) - y;
    const offset = wear < 0 ? 0 : wear ? .32 : .17;
    this.matrix.set(
      dx*length, dz*width, 0, x + offset*dx*length,
      along,     across,   1, y + offset*along + .008,
      dz*length, -dx*width, 0, z + offset*dz*length,
      0, 0, 0, 1);
    this.mesh.setMatrixAt(i, this.matrix);
    this.wear.setX(i, wear);
  }

  // Sweep a loaded tyre against the oriented footprint of each nearby stain.
  // Return only the strongest splash per wheel. The result is reused.
  press(wheel: number, x: number, z: number, width: number, load: number, slip: number,
    time: number, dt: number): MudSplash | undefined {
    if (dt <= 0) return;
    const last = this.wheels[wheel], bit = 1 << wheel;
    const ax = last.x, az = last.z, vx = x - ax, vz = z - az;
    const distance = Math.hypot(vx, vz);
    if (!last.connected || load <= .01 || distance > 10) {
      if (last.connected) for (let i = 0; i < this.mesh.count; i++) {
        const s = this.spots[i];
        s.touching &= ~bit;
        if (s.pulling === wheel) s.pulling = -1;
      }
      last.connected = load > .01;
      last.x = x; last.z = z;
      return;
    }
    if (distance < .003) return;
    last.x = x; last.z = z;
    if (!this.mesh.count) return;
    const dx = vx/distance, dz = vz/distance;
    const pace = Math.min(1, distance / (dt*20));
    const half = width*.5;
    const minX = Math.min(ax, x) - half, maxX = Math.max(ax, x) + half;
    const minZ = Math.min(az, z) - half, maxZ = Math.max(az, z) + half;
    const splash = this.splash;
    splash.amount = 0;
    for (let i = 0; i < this.mesh.count; i++) {
      const s = this.spots[i];
      if (s.wear < 0) continue;
      const pad = s.length + s.width*.3;
      if (s.x < minX-pad || s.x > maxX+pad || s.z < minZ-pad || s.z > maxZ+pad) {
        if (s.touching & bit) {
          s.touching &= ~bit;
          if (s.pulling === wheel) s.pulling = -1;
        }
        continue;
      }
      const age = time - this.birth.getX(i);
      if (age >= LIFE) continue;
      if (s.pulling === wheel) {
        // Grow the transfer only as the tyre actually travels over the road.
        const length = Math.min(s.limit, ((x-s.x)*s.dx + (z-s.z)*s.dz)*1.3);
        if (length > s.length + .025) {
          s.length = length;
          this.changed.add(i);
        }
        if (length >= s.limit || dx*s.dx + dz*s.dz < .3) s.pulling = -1;
      }
      // In normalized stain space the expanded footprint is a unit circle.
      const along = half + s.length*.32, across = half + s.width*.25;
      const u = ((ax-s.x)*s.dx + (az-s.z)*s.dz - s.length*(s.wear ? .22 : .07)) / along;
      const v = ((ax-s.x)*s.dz - (az-s.z)*s.dx) / across;
      const du = (vx*s.dx + vz*s.dz) / along, dv = (vx*s.dz - vz*s.dx) / across;
      if (s.touching & bit) {
        if (s.pulling === wheel) continue;
        if (u*u + v*v <= 1.3) {
          if ((u+du)**2 + (v+dv)**2 > 1.3) s.touching &= ~bit;
          continue;
        }
        s.touching &= ~bit;
      }
      // Measure pressure at closest approach, not at the first frame that
      // grazes the edge. Fast and slow frame rates transfer the same amount.
      const t = Math.max(0, -(u*du + v*dv)/(du*du + dv*dv));
      if (t > 1) continue;
      const r2 = (u+t*du)**2 + (v+t*dv)**2;
      if (r2 >= 1 || s.wear >= .92) continue;
      const pressure = Math.min(1, load * (1 - r2));
      const fresh = (1 - s.wear) * (1 - THREE.MathUtils.smoothstep(age - (1-t)*dt, 1.5, LIFE));
      const amount = fresh * pressure * Math.min(1, s.width/.24) * (s.wet ? 1 : .68);
      if (amount < .015) continue;
      s.touching |= bit;
      s.wear += (1-s.wear) * pressure * (.42 + .25*slip);
      s.width = Math.min(.72, s.width + width*.6*amount);
      s.dx = dx; s.dz = dz;
      s.pulling = wheel;
      s.limit = s.width + amount*(.35 + .52*pace + .68*slip);
      s.length = Math.min(s.limit, Math.max(s.width, (1-t)*distance*1.3));
      this.changed.add(i);
      const energy = amount * (.84*pace + .64*slip);
      if (amount > splash.amount) {
        splash.amount = amount;
        splash.x = ax + vx*t; splash.z = az + vz*t;
        splash.dx = dx; splash.dz = dz;
        splash.wet = s.wet;
        splash.lag = (1-t)*dt;
        splash.energy = energy;
      }
    }
    if (splash.amount) {
      splash.energy = Math.min(1, splash.energy);
      splash.y = this.ground(splash.x, splash.z);
      return splash;
    }
  }

  update(time: number) {
    if (!this.cursor) return;
    if (time >= this.expires) { this.reset(); return; }
    this.clock.value = time;
    if (!this.pending && !this.changed.size) return;
    if (!this.mesh.material.map) {
      this.mesh.material.map = stainMask();
      this.mesh.material.needsUpdate = true;
    }
    this.mesh.count = Math.min(this.cursor, CAPACITY);
    this.mesh.visible = true;
    const count = Math.min(this.pending, CAPACITY);
    const start = (this.cursor - count) % CAPACITY;
    const first = Math.min(count, CAPACITY - start);
    for (const i of this.changed) this.place(i);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!, this.birth, this.wear]) {
      const moves = a === this.mesh.instanceMatrix || a === this.wear;
      if (!moves && !count) continue;
      a.clearUpdateRanges();
      if (first) a.addUpdateRange(start*a.itemSize, first*a.itemSize);
      if (count > first) a.addUpdateRange(0, (count-first)*a.itemSize);
      if (moves) for (const i of this.changed) a.addUpdateRange(i*a.itemSize, a.itemSize);
      a.needsUpdate = true;
    }
    this.changed.clear();
    this.pending = 0;
  }
}
