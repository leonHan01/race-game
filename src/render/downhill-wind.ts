import * as THREE from 'three';
import type { VehicleMode } from '../content/vehicles';
import { windLoad } from '../longboard-wind';
import type { VehiclePose } from '../presentation';

const segments = 8;
const ribbons = 56;

// Reuse the wind strips as groups of ink strokes. A few pairs peel off
// during a slide and fan out from the projected front and rear axles.
const mangaStrokes = /* glsl */ `
  uniform bool manga;
  uniform float drive, lean, slide;
  uniform vec3 front, rear;

  void drawStrokes(float id, float u, float seed, float side, vec2 ray) {
    float phase = fract(travel * (.82 + .55 * seed) + fract(.373 * id));
    float fade = smoothstep(0., .16, phase) * (1. - smoothstep(.73, 1., phase));
    vec2 scale = vec2(1. / aspect, 1.);
    if (slide > .01 && mod(id, 8.) < 2.) {
      vec4 a = projectionMatrix * viewMatrix * vec4(front, 1.);
      vec4 b = projectionMatrix * viewMatrix * vec4(rear, 1.);
      vec2 head = a.xy / max(a.w, .01), tail = b.xy / max(b.w, .01);
      vec2 contact = side < 0. ? head : tail;
      float outward = (head.x < tail.x ? 1. : -1.) * side;
      vec2 along = vec2(outward, -.58 + .91 * seed);
      float lengthOnPage = (.10 + .30 * seed) * slide;
      vec2 arc = along * (.014 + lengthOnPage * (u + .36 * phase));
      arc.y -= .095 * u * u * slide;
      vec2 nib = vec2(-along.y, along.x) * (.004 + .013 * seed) * (1. - u);
      gl_Position = vec4(contact + (arc + nib * across) * scale, 0., 1.);
      alpha = min(1., 1.6 * slide) * fade * step(.1, min(a.w, b.w));
      return;
    }

    // The outside of a turn gets a longer, heavier stroke. Start each
    // bundle at a different distance so the tips never form a solid ring.
    float bend = .48 * turn + .52 * lean;
    float outside = max(0., -side * bend);
    float force = min(1., drive + .26 * outside);
    vec2 focus = vec2(.24 * bend, .12);
    float start = .81 - .31 * force + .17 * (seed - .5);
    float r = start + .39 * phase * phase + u * (.29 + .40 * force);
    vec2 p = mix(focus, ray, r);
    p.x += .19 * bend * r * (1. - r);
    vec2 tangent = ray - focus + vec2(.19 * bend * (1. - 2. * r), 0.);
    vec2 normal = normalize(vec2(-tangent.y, tangent.x * aspect));
    float width = (.007 + .022 * seed) * (.55 + force) * u;
    p += normal * scale * across * width;
    gl_Position = vec4(p, 0., 1.);
    // Leave a clear corridor for the rider, road signs and oncoming cars.
    float margin = max(abs(p.x), p.y);
    alpha = smoothstep(.75 - .12 * force, .92 - .07 * force, margin)
      * fade * min(.86, strength * 1.35 + .28 * boost);
  }
`;

/** Translucent, tapered slipstream trails at the edge of the rider's field of view. */
export class DownhillWind extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  static supports(mode: VehicleMode) {
    return mode === 'longboard' || mode === 'bicycle';
  }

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
      uniforms: {
        travel: { value: 0 }, strength: { value: 0 }, turn: { value: 0 }, aspect: { value: 1 },
        comic: { value: false }, boost: { value: 0 },
        manga: { value: false }, drive: { value: 0 }, lean: { value: 0 }, slide: { value: 0 },
        front: { value: new THREE.Vector3() }, rear: { value: new THREE.Vector3() },
      },
      vertexShader: `
        uniform float travel, strength, turn, aspect, boost;
        uniform bool comic;
        varying float alpha, across, ink;
        ${mangaStrokes}
        void main() {
          float id = position.z;
          ink = step(.68, fract(id * .41));
          float u = position.x;
          float seed = fract(id * .61803 + .4);
          float t = fract(travel * (.58 + .56 * seed) + fract(.373 * id));
          // Long parallel wisps in the peripheral view, shorter glints above and below.
          float side = mod(id, 2.) * 2. - 1.;
          float lane = fract(floor(id * .5) * .38197 + .14 * side);
          vec2 ray = vec2(side, 1.74 * lane - .90);
          if (mod(floor(id * .5), 4.) > 2.5) ray = vec2(1.8 * lane - .9, side);
          across = position.y;
          if (manga) {
            drawStrokes(id, u, seed, side, ray);
            return;
          }
          float len = (.17 + .43 * seed) * (.52 + .86 * strength);
          float d = .39 + .78 * t * t + u * len;
          float wave = 5.5 * d - 2. * travel + id;
          float curl = .022 * sin(wave) + .16 * turn * d * d;
          vec2 p = vec2(.10 * turn, .055) + ray * d + vec2(-curl, .018 * sin(wave + 1.));
          vec2 tangent = ray + vec2(-.121 * cos(wave) - .32 * turn * d, .099 * cos(wave + 1.));
          vec2 normal = normalize(vec2(-tangent.y, tangent.x * aspect));
          float taper = sin(3.14159 * u);
          float width = (.0026 + .0038 * seed) * (.43 + .93 * strength) * (.14 + taper);
          if (comic) {
            // Sweep the vanishing point through a turn. Nitro stretches the
            // nibs inwards but leaves the rider and the bend ahead clear.
            float reach = .62 - .13 * boost + .54 * t * t + u * (.35 + .28 * seed);
            p = vec2(.20 * turn, .09) + ray * reach;
            p.x -= .17 * turn * reach * reach;
            ray.x -= .34 * turn * reach;
            normal = normalize(vec2(-ray.y, ray.x * aspect));
            width = (.007 + .023 * seed) * (strength + .64 * boost) * u;
          }
          p += normal * vec2(1. / aspect, 1.) * across * width;
          gl_Position = vec4(p, 0., 1.);
          float fade = smoothstep(0., .26, t) * (1. - smoothstep(.62, .97, t));
          alpha = smoothstep(.28, .50, max(abs(p.x), p.y)) * taper * fade * strength * (.44 + .60 * seed);
          if (comic) alpha = smoothstep(.58 - .09 * boost, .78, max(abs(p.x), p.y)) * fade * min(1., strength * 1.35 + boost);
        }`,
      fragmentShader: `
        uniform bool comic, manga;
        uniform float boost;
        varying float alpha, across, ink;
        void main() {
          float core = 1. - smoothstep(.08, .95, abs(across));
          gl_FragColor = vec4(.79, .94, 1., alpha * core);
          if (manga) {
            // Black wedge, unprinted cut and two fine companion lines.
            // Swap the ink and paper on occasional bundles for dark roads.
            float aa = clamp(.55 * fwidth(across), .012, .21);
            float wedge = 1. - smoothstep(.38 - aa, .38 + aa, abs(across + .55));
            float cut = 1. - smoothstep(.10 - aa, .10 + aa, abs(across + .04));
            float thin = min(abs(across - .33), abs(across - .80));
            float strokes = max(wedge, 1. - smoothstep(.075 - aa, .075 + aa, thin));
            float tone = mix(cut, strokes, ink);
            gl_FragColor = vec4(vec3(tone), alpha * max(strokes, cut));
          } else if (comic) {
            // A split nib leaves a fine parallel hairline in the same strip.
            float body = 1. - smoothstep(.41, .56, abs(across + .39));
            float hairline = 1. - smoothstep(.065, .19, abs(across - .68));
            vec3 paper = mix(vec3(1., .96, .78), vec3(.14, .92, 1.), boost);
            vec3 pigment = mix(paper, vec3(.006, .008, .022), ink);
            gl_FragColor = vec4(pigment, alpha * max(body, hairline));
          }
          #include <colorspace_fragment>
        }`,
    }));
    this.name = 'downhill-wind';
    this.material.forceSinglePass = true;
    this.frustumCulled = false;
    this.renderOrder = 100;
    this.visible = false;
  }

  setManga(pose?: Pick<VehiclePose, 'speed' | 'longboardPose' | 'driftAngle'>, wheels?: readonly THREE.Vector3[],
    motion: Pick<VehiclePose['longboardPose'], 'carve' | 'slide' | 'tuck'> | undefined = pose?.longboardPose, fullSpeed = 85) {
    const u = this.material.uniforms;
    u.manga.value = !!pose && this.visible;
    u.slide.value = 0;
    if (!pose || !motion || !this.visible) {
      u.drive.value = u.lean.value = 0;
      return;
    }
    const { carve, slide, tuck } = motion;
    const speed = THREE.MathUtils.smoothstep(pose.speed, 7, fullSpeed);
    u.drive.value = Math.min(1, .77 * speed + .15 * tuck + .48 * u.boost.value);
    u.lean.value = carve;
    if (!wheels) return;
    if (wheels.length === 4) {
      u.front.value.lerpVectors(wheels[0], wheels[1], .5);
      u.rear.value.lerpVectors(wheels[2], wheels[3], .5);
    } else if (wheels.length === 2) {
      u.front.value.copy(wheels[0]);
      u.rear.value.copy(wheels[1]);
    } else return;
    // A rear-brake skid yaws much less than a board sliding broadside.
    u.slide.value = slide * THREE.MathUtils.smoothstep(Math.abs(pose.driftAngle), .06, wheels.length === 2 ? .25 : .68)
      * THREE.MathUtils.smoothstep(pose.speed, 3, 15);
  }

  update(speed: number, steering: number, dt: number, aspect: number, low: boolean, comic = false, boost = 0) {
    const load = windLoad(speed);
    const intensity = load * THREE.MathUtils.smoothstep(load, .1, .38);
    this.visible = intensity > 0;
    if (!this.visible) { this.bend = 0; this.time = 0; return 0; }
    this.bend += (steering - this.bend) * (1 - Math.exp(-dt * 6));
    const rush = intensity * intensity;
    this.time += dt * (.6 + 1.55 * intensity + 1.65 * rush);
    this.geometry.setDrawRange(0, (low ? 28 : ribbons) * segments * 6);
    const u = this.material.uniforms;
    u.comic.value = comic;
    u.boost.value = comic ? boost : 0;
    u.travel.value = this.time; u.strength.value = intensity;
    u.turn.value = this.bend; u.aspect.value = aspect;
    return rush;
  }
}
