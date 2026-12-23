import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Port = readonly [number, number, number];

// Uniform axial spacing keeps the animated flow continuous across changes in radius.
// The hot core, translucent sheath and light at the lip share a single draw.
function plumeGeometry(aircraft: boolean, flat: boolean) {
  function shell(core: boolean) {
    const radii = aircraft
      ? core ? [.155, .105, .15, .098, .134, .088, .115, .071, .092, .053, .06, .032, 0]
             : [.232, .259, .221, .233, .205, .19, .162, .117, .076, 0]
      : core ? [.048, .071, .081, .068, .05, .034, .021, .009, 0]
             : [.06, .134, .16, .141, .118, .089, .061, .037, .017, 0];
    const length = core ? (aircraft ? 1.19 : .92) : 1.5;
    const profile = radii.map((r, i) => new THREE.Vector2(r, length * i / (radii.length - 1)));
    const mesh = new THREE.LatheGeometry(profile, aircraft && core ? 8 : 12).rotateX(Math.PI / 2);
    const p = mesh.getAttribute('position');
    if (flat) {
      // Match the chamfered opening, then let the jet expand into a round wake.
      for (let i = 0; i < p.count; i++) {
        const t = mesh.getAttribute('uv').getY(i);
        const f = 1 - THREE.MathUtils.smoothstep(t, 0, .58);
        const x = p.getX(i), y = p.getY(i);
        const square = Math.hypot(x, y) / Math.max(.001, Math.abs(x), Math.abs(y));
        const corner = 1 + .84 * f * (square - 1);
        p.setXY(i, x * corner * (1 + .25 * f), y * corner * (1 - .42 * f));
      }
      mesh.computeVertexNormals();
    }
    mesh.setAttribute('layer', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(core ? 1 : 0), 1));
    return mesh;
  }
  const glow = new THREE.PlaneGeometry(aircraft ? 1.34 : .54, aircraft ? (flat ? .8 : 1.34) : .54);
  glow.setAttribute('layer', new THREE.Float32BufferAttribute([2, 2, 2, 2], 1));
  const parts = [shell(false), shell(true), glow];
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

const vertexShader = `
  attribute float layer;
  uniform float time, motion, bend, phase;
  varying float kind, facing, across, incidence;
  varying vec2 coords;
  varying vec2 azimuth;

  void main() {
    kind = layer;
    coords = uv;
    float t = uv.y;
    float a = uv.x * 6.2831853;
    azimuth = vec2(cos(a + phase), sin(a + phase));
    vec3 p = position;
    across = 0.0;
    if (layer < 1.5) {
      // Interpolate the distance across the projected plume.
      // This gives a smooth falloff even with only eight sides on the inner jet.
      vec3 axis = normalize(modelViewMatrix[2].xyz);
      vec3 side = cross(axis, normalize(modelViewMatrix[3].xyz));
      side /= max(length(side), 0.12);
      across = dot(side, normalize(mat3(modelViewMatrix) * vec3(sin(a), -cos(a), 0.0)));

      float flow = time * 19.0 - p.z * 14.0 + phase;
      float curl = sin(a * 3.0 + flow) + 0.55 * cos(a * 5.0 - time * 13.0 + p.z * 8.0);
      #ifdef AFTERBURNER
        float noiseAmount = 0.055;
      #else
        float noiseAmount = 0.16;
      #endif
      float ripple = motion * noiseAmount * t;
      p.xy *= 1.0 + ripple * curl;
      p.xy *= 1.0 + 0.26 * smoothstep(0.0, 0.25, t);
      p.xy += ripple * t * vec2(0.32 * sin(flow), 0.23 * cos(flow * 0.76));
      p.z *= 1.0 + ripple * 0.25 * curl;
      p.x += bend * p.z * p.z;
    }
    vec4 viewPos = modelViewMatrix * vec4(p, 1.0);
    vec3 viewDir = normalize(-viewPos.xyz);
    facing = dot(normalize(modelViewMatrix[2].xyz), viewDir);
    vec3 n = normalMatrix * normal;
    incidence = dot(n, viewDir) / max(length(n), 0.001);
    gl_Position = projectionMatrix * viewPos;
  }`;

const fragmentShader = `
  uniform float time, strength, opacity, release, afterfire;
  uniform vec3 base, tip, coreBase, coreTip;
  varying float kind, facing, across, incidence;
  varying vec2 coords;
  varying vec2 azimuth;

  void main() {
    vec3 color;
    float light;
    if (kind > 1.5) {
      vec2 r = coords * 2.0 - 1.0;
      float q = max(0.0, 1.0 - length(r));
      // Keep the hot mouth visible when looking straight down the pipe.
      color = mix(mix(base, tip, afterfire), coreBase, smoothstep(0.45, 0.98, q));
      light = q * q * (0.83 + 0.36 * q) * max(0.0, facing);
      light *= 1.0 + afterfire * strength;
    } else {
      float t = coords.y;
      float edge = 1.0 - smoothstep(0.04, 0.97, abs(across));
      edge *= smoothstep(0.0, 0.19, abs(incidence));
      edge *= 1.0 - smoothstep(0.90, 1.0, abs(facing));
      float streak = sin(dot(azimuth, vec2(6.0, 4.0)) + 7.0 * t - time * 6.0);
      float wave = sin(t * 31.0 - time * 23.0 + 2.0 * streak);
      float flow = 0.5 + 0.3 * streak + 0.2 * wave;
      #ifdef AFTERBURNER
        // The bright compression cells stay near the nozzle while gas flows through them.
        float cell = 0.5 + 0.5 * cos(37.699112 * t + 0.22 * wave);
        float hot = cell * (1.0 - t);
        color = mix(mix(base, tip, smoothstep(0.04, 0.84, t)),
                    mix(coreTip, coreBase, hot), kind);
        light = mix(0.29, 0.21 + 0.38 * hot, kind) * (0.80 + 0.28 * flow);
        light *= 1.0 - smoothstep(0.33, 0.88 + 0.12 * flow, t);
      #else
        float amber = smoothstep(0.11, 0.52, t + release * 0.38 + 0.09 * streak);
        color = mix(mix(base, tip, amber), mix(coreBase, coreTip, amber), kind);
        light = mix(0.37, 0.42, kind) * (0.53 + 0.73 * flow);
        light *= 1.0 - smoothstep(0.15 + flow * 0.38, 0.72 + flow * 0.28, t);
      #endif
      light *= edge;
    }
    gl_FragColor = vec4(color, opacity * strength * light);
    #include <colorspace_fragment>
  }`;

export class ExhaustFlames {
  readonly group = new THREE.Group();
  private readonly material?: THREE.ShaderMaterial;
  private time = 0;
  private intensity = 0;

  constructor(ports: readonly Port[], color?: THREE.ColorRepresentation, private readonly jetScale = 0, flat = false, private readonly lengthScale = 1) {
    this.group.name = 'nitro-exhaust-flames'; this.group.visible = false; this.group.scale.setScalar(0);
    if (!ports.length) return;
    const geometry = plumeGeometry(!!jetScale, flat);
    const tint = (normal: string, white: number) => new THREE.Color(color ?? normal)
      .lerp(new THREE.Color(0xffffff), color === undefined ? 0 : white);
    const material = this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, toneMapped: false,
      defines: jetScale ? { AFTERBURNER: 1 } : {},
      uniforms: {
        time: { value: 0 }, strength: { value: 0 }, motion: { value: 1 }, bend: { value: 0 },
        phase: { value: 0 }, release: { value: 0 }, afterfire: { value: 0 },
        opacity: { value: color === undefined ? 1 : .58 },
        base: { value: tint(jetScale ? '#416aff' : '#247aff', 0) },
        tip: { value: tint(jetScale ? '#ab56ff' : '#ff5b0b', .2) },
        coreBase: { value: tint('#fff9e8', .85) }, coreTip: { value: tint(jetScale ? '#58ceff' : '#ffbb39', .5) },
      }, vertexShader, fragmentShader,
    });
    for (const port of ports) {
      const jet = new THREE.Group(); jet.position.set(...port);
      const flame = new THREE.Mesh(geometry, this.material);
      flame.frustumCulled = false;
      // Vary each outlet's flow while keeping the drift axis fixed on both sides.
      const phase = this.group.children.length * 2.4;
      if (ports.length > 1) flame.onBeforeRender = () => {
        material.uniforms.phase.value = phase;
        material.uniformsNeedUpdate = true;
      };
      jet.add(flame); this.group.add(jet);
    }
  }

  update(boosting: boolean, speed: number, dt: number, reduced = false, driftAngle = 0, afterfire = 0) {
    if (!this.material) return;
    const step = THREE.MathUtils.clamp(dt, 0, .1);
    const pulse = boosting || this.jetScale ? 0 : afterfire;
    if ((!boosting && !this.intensity && !pulse) || !step) return;
    if (!reduced) this.time += step;
    const u = this.material.uniforms;
    if (boosting) u.afterfire.value = 0;
    else if (pulse) u.afterfire.value = 1;
    const decay = this.jetScale ? 11 : u.afterfire.value ? 30 : 19;
    this.intensity = THREE.MathUtils.damp(this.intensity, boosting ? 1 : 0, boosting ? 22 : decay, step);
    // Apply the impulse after damping so slow frames still see the initial flash.
    this.intensity = Math.max(this.intensity, pulse * .74);
    if (this.intensity < .003) { this.reset(); return; }
    this.group.visible = true;
    this.group.scale.setScalar(1);
    u.time.value = this.time;
    u.motion.value = reduced ? 0 : 1;
    u.strength.value = Math.sqrt(this.intensity);
    u.release.value = boosting ? 0 : u.afterfire.value ? 1 : 1 - this.intensity;
    u.bend.value = reduced || this.jetScale ? 0 : -.32 * THREE.MathUtils.clamp(driftAngle, -.6, .6) * this.intensity;
    const load = THREE.MathUtils.clamp(speed / (this.jetScale ? 250 : 85), 0, 1);
    for (let i = 0; i < this.group.children.length; i++) {
      const jet = this.group.children[i];
      const flicker = reduced ? 0 : Math.sin(this.time * 26 + i * 2.3) * .09 + Math.sin(this.time * 43 + i) * .06;
      const length = this.jetScale ? (2.3 + load * 1.8) * (1 + flicker * .22) : (.86 + load * .51) * (1 + flicker);
      const width = this.jetScale || (.65 + this.intensity * (.35 + .25 * u.afterfire.value));
      jet.scale.set(width, width, this.intensity * length * this.lengthScale);
    }
  }

  reset() {
    if (!this.material) return;
    this.time = 0; this.intensity = 0; this.group.visible = false;
    this.group.scale.setScalar(0);
    const u = this.material.uniforms;
    u.time.value = u.strength.value = u.bend.value = u.release.value = u.afterfire.value = 0;
  }
}
