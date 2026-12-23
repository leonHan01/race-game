import * as THREE from 'three';
import { bindBodyPaint } from './vehicle-paint';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { AXLES, BIKE_AXLES, BIKE_WHEEL_RADIUS, WHEEL_RADIUS } from '../content/wheel-layout';

// Two side elevations in one RG texture. R is coverage and G is the wet
// portion of that coverage. Coordinates stay fixed in the body, not the world.
const WIDTH = 256, HEIGHT = 80;
const bodyFinish = /^(Paint_|Graphite$|Recess$|Satin trim$|Skidplate$|Forged$|Ivory$)/;
const panel = /^(vehicle|motorcycle)-(paint|accent|trim|alloy|number)$/;
export const PANEL_FLIGHT = .08;
type Launch = (from: THREE.Vector3, to: THREE.Vector3, strength: number, wet: boolean) => void;

export class BodyMud {
  readonly map = new THREE.DataTexture(new Uint8Array(WIDTH*HEIGHT*4), WIDTH, HEIGHT*2, THREE.RGFormat);
  private readonly enabled = { value: 0 };
  private readonly amount = new Float32Array(6);
  private readonly wet = new Float32Array(6);
  private readonly direction = new Float32Array(6);
  private readonly projection = new THREE.Vector3();
  private readonly axles = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly aimed = new Float32Array(6);
  private hubHeight = 0;
  private shoulder = 0;
  private flying = false;
  private boundId = -1;
  private radius = 0;
  private lift = 0;
  private bike = false;
  private pending = false;
  private wait = 0;
  private seed = 1;

  constructor() {
    this.map.name = 'body-mud';
    this.map.minFilter = this.map.magFilter = THREE.LinearFilter;
    this.map.needsUpdate = true;
  }

  reset() {
    if (this.enabled.value) this.map.image.data.fill(0);
    this.enabled.value = this.wait = 0;
    this.amount.fill(0); this.wet.fill(0); this.direction.fill(0);
    this.aimed.fill(0);
    this.pending = this.flying = false;
    this.seed = 1;
  }

  // Called after the selected GLB has mounted its wheels and body.
  bind(root: THREE.Object3D, vehicle: VehicleDefinition) {
    if (root.id === this.boundId) return;
    const spec = vehicle.suspension ?? roadSpec(vehicle);
    const body = spec ? root.getObjectByName((vehicle.edition ?? vehicle.id) + '_body') : root;
    if (!body) return;
    this.reset();
    this.boundId = root.id;
    this.bike = vehicle.mode === 'motorcycle';
    this.radius = spec?.radius ?? (this.bike ? BIKE_WHEEL_RADIUS : WHEEL_RADIUS);
    this.hubHeight = vehicle.suspension ? 0 : this.radius;
    this.shoulder = spec ? spec.halfTrack + spec.width*.46 : this.bike ? .13 : 1.09;
    this.lift = vehicle.suspension?.lift ?? 0;
    const axles = this.bike ? BIKE_AXLES : AXLES;
    this.axles.set(spec ? -spec.halfBase : axles[0], spec?.halfBase ?? axles[1], vehicle.suspension?.middleAxleZ ?? 0);
    const halfLength = spec ? Math.max(spec.nose, spec.tail) + .1 : this.bike ? 1.65 : 2.6;
    this.projection.set(.5/halfLength, 1/(this.radius*3.1 + this.lift), this.bike ? 0 : 1/(spec?.halfTrack ?? 1));
    body.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      if (!(spec ? bodyFinish.test(node.material.name) : panel.test(node.name))) return;
      // GLB trim can share a material with wheels and the spare. Isolate
      // the body shader but retain the colour object used by livery changes.
      const original = node.material;
      const material = node.material = original.clone();
      material.color = original.color;
      if (original.name.startsWith('Paint_') || node.name.endsWith('-paint')) bindBodyPaint(original, material);
      const fork = this.bike && node.parent?.parent?.name === 'Axles';
      const offset = new THREE.Vector2(fork ? BIKE_WHEEL_RADIUS : spec ? body.position.y : 0, fork ? BIKE_AXLES[0] : 0);
      // Material.clone() omits the door relief hook and its program key.
      const compile = original.onBeforeCompile;
      const key = original.customProgramCacheKey() + '-body-mud';
      material.customProgramCacheKey = () => key;
      material.onBeforeCompile = (shader, renderer) => {
        compile.call(material,shader,renderer);
        this.shade(shader,offset);
      };
    });
  }

  private shade(shader: THREE.WebGLProgramParametersWithUniforms, offset: THREE.Vector2) {
    shader.uniforms.bodyMudMap = { value: this.map };
    shader.uniforms.bodyMudEnabled = this.enabled;
    shader.uniforms.bodyProjection = { value: this.projection };
    shader.uniforms.bodyOffset = { value: offset };
    shader.vertexShader = 'uniform vec2 bodyOffset; varying vec3 bodyPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n bodyPoint = position + vec3(0.0, bodyOffset);');
    shader.fragmentShader = `
      uniform sampler2D bodyMudMap;
      uniform float bodyMudEnabled;
      uniform vec3 bodyProjection;
      varying vec3 bodyPoint;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float mudCover = 0.0, mudWet = 0.0;
      float side = bodyProjection.z == 0.0 ? 1.0 : smoothstep(.43, .82, abs(bodyPoint.x) * bodyProjection.z);
      float elevation = bodyPoint.y * bodyProjection.y;
      if (bodyMudEnabled * side > 0.0 && elevation > 0.0 && elevation < 1.0) {
        vec2 uvMud = vec2(.5 + bodyPoint.z * bodyProjection.x,
          .5 * (step(0.0, bodyPoint.x) + clamp(elevation, .007, .993)));
        vec2 deposit = texture2D(bodyMudMap, uvMud).rg;
        mudCover = side * deposit.r;
        mudWet = deposit.g / max(.004, deposit.r);
        vec3 earth = mix(vec3(.32,.135,.042), vec3(.094,.036,.012), mudWet);
        diffuseColor.rgb = mix(diffuseColor.rgb, earth, mudCover);
      }`).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      metalnessFactor *= 1.0 - mudCover;
      roughnessFactor = mix(roughnessFactor, .94 - .47*mudWet, mudCover);`).replace('#include <lights_physical_fragment>', `
      #include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat *= 1.0 - mudCover;
      #endif`);
  }

  // Accumulate small throws between uploads, independent of display rate.
  splash(wheel: number, strength: number, wet: boolean, reverse: boolean) {
    if (this.boundId < 0 || strength <= 0) return;
    this.amount[wheel] += strength;
    if (wet) this.wet[wheel] += strength;
    this.direction[wheel] += reverse ? -strength : strength;
    this.pending = true;
  }

  update(dt: number, low: boolean, launch?: Launch) {
    if (dt <= 0) return;
    this.wait = Math.max(0, this.wait - dt);
    if (!this.pending || this.wait > 0) return;
    // A short, body-relative spray reaches the arch just before its centre
    // is stamped. The rest of the fan is coalesced during this flight.
    if (launch && !low && !this.flying) {
      for (let i = 0; i < 6; i++) {
        if (!this.amount[i]) continue;
        const z = this.axles.getComponent(this.bike ? Math.min(1, i) : i >> 1);
        const side = i % 2 ? 1 : -1, sign = this.direction[i] < 0 ? -1 : 1;
        const r = this.radius, angle = sign*(.48 + this.random()*.98);
        this.aimed[i] = angle;
        this.from.set(side*this.shoulder, this.hubHeight - .2*r, z + sign*.93*r);
        this.to.set(side*this.shoulder*.96, this.hubHeight + Math.sin(Math.abs(angle))*r*1.27 + this.lift*.84,
          z + sign*Math.cos(angle)*r*1.27);
        launch(this.from, this.to, Math.min(1, this.amount[i]*3), this.wet[i] > .5*this.amount[i]);
      }
      this.flying = true;
      this.wait = PANEL_FLIGHT;
      return;
    }
    for (let wheel = 0; wheel < 6; wheel++) {
      const amount = this.amount[wheel];
      if (!amount) continue;
      const wet = this.wet[wheel]/amount, sign = this.direction[wheel] < 0 ? -1 : 1;
      const axle = this.bike ? Math.min(1, wheel) : wheel >> 1;
      const z = this.axles.getComponent(axle);
      const count = Math.min(low ? 10 : 18, Math.ceil(amount * (low ? 6 : 10)));
      const density = Math.min(1, amount * 10/count);
      for (let i = 0; i < count; i++) {
        const side = this.bike && wheel < 2 ? (i + wheel) % 2 : wheel % 2;
        this.spatter(side, z, sign, wet, density, i ? 0 : this.aimed[wheel]);
      }
      this.aimed[wheel] = this.amount[wheel] = this.wet[wheel] = this.direction[wheel] = 0;
    }
    this.pending = this.flying = false;
    this.enabled.value = 1;
    this.map.needsUpdate = true;
    this.wait = low ? .16 : launch ? 0 : PANEL_FLIGHT;
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private spatter(side: number, z: number, sign: number, wet: number, density: number, aim: number) {
    const r = this.radius;
    // The rising shoulder coats the arch lip; smaller drops travel along
    // the sill and fan up the door. A lifted body sits higher over the axle.
    const arch = aim !== 0 || this.random() < .61;
    if (aim) sign = Math.sign(aim);
    const angle = aim ? Math.abs(aim) : -.54 + this.random()*2.53;
    const reach = r*(aim ? 1.27 : 1.08 + this.random()*.45);
    // A short overhang catches spray at the mud flap, whereas a front
    // wheel has a much longer run along the doors.
    const room = .5/this.projection.x - z*sign - .1;
    const along = arch ? Math.cos(angle)*reach : Math.min(r*1.1, room*.75)
      + Math.min(3.65*r, Math.max(room*.25, room-r*1.1))*this.random();
    const up = arch ? Math.sin(angle)*reach : r*(-.54 + 1.85*this.random()**2);
    const x = WIDTH * (.5 + (z + sign*along)*this.projection.x);
    const y = HEIGHT * (r + up + this.lift*.84)*this.projection.y;
    const size = (.86 + this.random()**2 * (arch ? 3.7 : 2.1)) * (.8 + wet*.37);
    this.dab(side, x, y, size, sign, wet, density);
    for (let i = 0; i < 5; i++) {
      const d = this.random()*size*3.5;
      this.dab(side, x + sign*d, y + d*(this.random()-.28), .6 + this.random()*.85, sign, wet, density*.8);
    }
  }

  private dab(side: number, x: number, y: number, size: number, sign: number, wet: number, strength: number) {
    const pixels = this.map.image.data;
    const endX = Math.min(WIDTH-1, Math.ceil(x + size*1.6)), endY = Math.min(HEIGHT-1, Math.ceil(y+size));
    for (let j = Math.max(0, Math.floor(y-size)); j <= endY; j++) {
      const v = (j-y)/size;
      for (let i = Math.max(0, Math.floor(x-size*1.6)); i <= endX; i++) {
        const u = (i-x)/size - sign*v*.58;
        const edge = 1 - u*u - v*v;
        if (edge <= 0) continue;
        const a = Math.min(1, edge*3) * strength * (.45 + .49*this.random());
        const k = 2*((side*HEIGHT+j)*WIDTH+i);
        pixels[k] = Math.round(pixels[k] + (255-pixels[k])*a);
        pixels[k+1] = Math.round(pixels[k+1]*(1-a) + 255*wet*a);
      }
    }
  }
}
