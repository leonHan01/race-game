import * as THREE from 'three';
import { CITIES } from '../content/city-maps';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import type { planSight } from './stage-sights';

type Uniforms = Record<string, THREE.IUniform>;
const layers = {
  lake:   [52, 5.6, .41, '#d1e9e5'],
  meadow: [59, 5.2, .37, '#ffeed4'],
  temple: [73, 13, .48, '#d0d7cc'],
  smoke:  [4.1, 5.7, .45, '#dce3ef'],
  dust:   [148, 26, .53, '#e79956'],
  alpine: [64, 13, .4, '#e0ebff'],
  gorge:  [49, 9, .46, '#bacfd9'],
  spray:  [15, 5, .59, '#d1fff4'],
  loess:  [47, 7, .4, '#ffc684'],
} as const;
type Layer = keyof typeof layers;

// The same small instanced mesh serves water vapour, low hill fog, drifting
// sand and chimney plumes. Anchor each wisp in the world, outside the car.
function wisps(kind: Layer, sources: THREE.Vector3[], sky: Uniforms) {
  const smoke = kind === 'smoke', dust = kind === 'dust';
  const [width, height, opacity, tint] = layers[kind];
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { field: sky.weather, clockTime: sky.clockTime, night: sky.night, rain: sky.rain,
      tint: { value: new THREE.Color(tint) }, dimensions: { value: new THREE.Vector2(width, height) },
      opacity: { value: opacity } },
    vertexShader: `
      uniform vec2 dimensions;
      uniform float clockTime;
      varying vec2 patchUV;
      varying float seed, fade;
      void main() {
        vec3 anchor = instanceMatrix[3].xyz;
        seed = float(gl_InstanceID) * .618034;
        patchUV = uv;
        float age = fract(clockTime * .107 + seed);
        float phase = seed * 17. + clockTime * .25;
        vec3 centre = anchor;
        vec2 span = dimensions;
        ${smoke ? `
          centre.y += .76 + 10. * age;
          centre.xz += vec2(6. * age + sin(phase), cos(phase)) * age;
          span *= .36 + 1.15 * age;
          fade = smoothstep(0., .13, age) * (1. - smoothstep(.4, 1., age));` : `
          centre.x += dimensions.x * .13 * sin(phase * .41);
          centre.y += dimensions.y * .08 * sin(phase);
          fade = 1.;`}
        vec4 view = modelViewMatrix * vec4(centre, 1.);
        float range = length(view.xyz);
        fade *= smoothstep(${smoke ? '5., 18.' : dust ? '80., 185.' : '15., 51.'}, range)
              * (1. - smoothstep(${dust ? '430., 710.' : '167., 330.'}, range));
        view.xy += position.xy * span;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D field;
      uniform float clockTime, opacity;
      uniform vec3 tint;
      uniform bool night, rain;
      varying vec2 patchUV;
      varying float seed, fade;
      void main() {
        vec2 p = patchUV * 2. - 1.;
        vec2 at = patchUV * vec2(.61, .29) + vec2(seed - clockTime * .016, seed * .31);
        float billow = texture2D(field, at).r + .28 * texture2D(field, at * 2.7 + clockTime * .008).r;
        float alpha = fade * opacity * (1. - smoothstep(.02, 1., dot(p,p))) * smoothstep(.24, .86, billow);
        vec3 lit = tint * (night ? vec3(.1,.16,.29) : rain ? vec3(.46,.59,.68) : vec3(1.));
        gl_FragColor = vec4(lit, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const repeats = smoke ? 5 : 1;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, sources.length * repeats);
  mesh.name = 'route-' + kind;
  const matrix = new THREE.Matrix4();
  sources.forEach((p, i) => {
    matrix.makeTranslation(p.x, p.y, p.z);
    for (let k = 0; k < repeats; k++) mesh.setMatrixAt(i * repeats + k, matrix);
  });
  mesh.computeBoundingSphere();
  mesh.boundingSphere!.radius += width + 18;
  return mesh;
}

// Wings hinge at the body. The outer feathers lag behind the shoulder stroke.
function gulls(port: THREE.Vector3, sky: Uniforms) {
  const geometry = new THREE.BufferGeometry();
  const points: number[] = [], faces: number[] = [];
  for (const side of [-1, 1]) {
    const i = points.length / 3;
    points.push(0, .06, -.48, .18 * side, 0, .26, 0, 0, .58,
      .82 * side, .18, -.18, .97 * side, .16, .13, 1.62 * side, .04, .4);
    for (const j of [0,1,2, 0,3,1, 1,3,4, 3,4,5]) faces.push(i+j);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  const flock = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { clockTime: sky.clockTime },
    vertexShader: `
      uniform float clockTime;
      varying float tip;
      void main() {
        float n = float(gl_InstanceID);
        float a = n * .82 + clockTime * (.115 + .008 * n);
        float r = 44. + 4. * n;
        vec3 p = position;
        tip = smoothstep(.91, 1.56, abs(p.x));
        float wing = sin(clockTime * 5.8 + n - tip * .73);
        p.y += abs(p.x) * .31 * wing * smoothstep(.0,.65,sin(a * 3.));
        p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(r + p.x, -p.z);
        p.y += 24. + 1.7 * n + 2.2 * sin(2. * a);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying float tip;
      void main() {
        gl_FragColor = vec4(mix(vec3(1.6,1.52,1.32), vec3(.11,.16,.21), tip), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), 7);
  flock.name = 'marina-gulls';
  flock.position.copy(port);
  flock.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 30, 0), 76);
  return flock;
}

function searchlights(sky: Uniforms) {
  const bridges = CITIES.gotham.streets.filter(s => s.bridge);
  const beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(10, .54, 70, 12, 1, true).translate(0, 35, 0),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { clockTime: sky.clockTime },
      vertexShader: `
        uniform float clockTime;
        varying float strength;
        void main() {
          vec3 p = position;
          float a = float(gl_InstanceID) * 2.4 + clockTime * .29;
          vec2 tilt = vec2(.6 * sin(a), .34 * cos(a));
          p.xz += p.y * tilt;
          vec4 view = modelViewMatrix * instanceMatrix * vec4(p, 1.);
          vec3 n = normalize(normalMatrix * vec3(normal.x, normal.y - dot(normal.xz, tilt), normal.z));
          strength = smoothstep(0., .55, dot(n, normalize(-view.xyz))) * (1. - uv.y)
                   * (1. - smoothstep(190., 590., length(view.xyz)));
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying float strength;
        void main() {
          gl_FragColor = vec4(.43, .71, 1., .22 * strength);
          #include <colorspace_fragment>
        }`,
    }), bridges.length * 2);
  beams.name = 'bridge-searchlights';
  const m = new THREE.Matrix4();
  bridges.forEach(({ x,z }, i) => {
    for (const sign of [-1, 1]) beams.setMatrixAt(i * 2 + Number(sign > 0), m.makeTranslation(x + sign * 76, 39, z - sign * 13.6));
  });
  beams.computeBoundingSphere();
  beams.boundingSphere!.radius += 52;
  return beams;
}

// Sample the actual slopes while the terrain builder still owns the height
// field. Retain only a handful of positions for the rest of the stage.
export function routeBanks(track: Track, stage: StageDefinition, heightAt: (x: number, z: number) => number) {
  if (stage.scenery?.landscape) return;
  const sources: THREE.Vector3[] = [];
  const bank = (distance: number, lane: number, height: number) => {
    const p = track.position(distance, lane);
    const ground = heightAt(p.x, p.z);
    sources.push(new THREE.Vector3(p.x, (Number.isFinite(ground) ? ground : p.y) + height, p.z));
  };
  switch (stage.id) {
    case 'akagi':
      for (const d of [64, 126, 188, 232, 299]) bank(d, -32, 1.4);
      return sources;
    case 'kirisame':
      for (const d of [83, 126, 172, 218, 530, 805, 1373, 1546, 2130, 2605, 3050]) bank(d, d % 2 ? 39 : -39, 4);
      return sources;
    case 'bahrain':
      for (const d of [254, 439, 628, 1078, 1842, 2490, 3010, 3740, 4280, 4920]) bank(d, -161, 13);
      return sources;
    case 'kelo': return sources; // Filled by the cabin builder.
  }
}

// Local vapour follows the chosen site even if a hairpin pushed it to the
// other side of the road. Keep the mist below the lamp and above the spray.
const localLayers: Partial<Record<StageDefinition['id'], [Layer, number, number, number]>> = {
  'jade-serpent': ['spray', 1.6, 8, 4],
  'mist-descent': ['gorge', 3, 0, 12],
  'ridge-descent': ['alpine', -1, -6, 15],
  'eifelring': ['gorge', 4, -4, 15],
  spa: ['meadow', 1.2, 7, 17],
  alpine: ['alpine', 11, -7, 19],
  'terrace-descent': ['meadow', 3, 13, 12],
  quarry: ['loess', 3, 4, 11],
  'crescent-dunes': ['loess', 1.5, -6, 15],
  'frost-trail': ['alpine', 3, -5, 14],
};

export function routeEffects(root: THREE.Object3D, stage: StageDefinition, sky: Uniforms, sources?: THREE.Vector3[],
  sight?: ReturnType<typeof planSight>) {
  const layer = sight && localLayers[sight.id];
  if (sight && layer) {
    const [kind, height, depth, pitch] = layer;
    const c = Math.cos(sight.yaw), s = Math.sin(sight.yaw);
    const banks = [-2,-1,0,1,2].map(i => new THREE.Vector3(
      sight.x + c*i*pitch + s*depth, sight.y + height + .45*Math.sin(i*4), sight.z - s*i*pitch + c*depth));
    return wisps(kind, banks, sky);
  }
  if (stage.scenery?.landscape) return;
  switch (stage.id) {
    case 'fuji-lake': {
      const lake = root.getObjectByName('fuji-lake');
      if (!lake) return;
      const vapour = Array.from({ length: 14 }, (_, i) =>
        lake.position.clone().add(new THREE.Vector3(-147 + 42 * Math.sin(i * 1.8), 1.45, 46 * i - 300)));
      return wisps('lake', vapour, sky);
    }
    case 'usui': {
      const lake = root.getObjectByName('usui-lake');
      if (!lake) return;
      const vapour = Array.from({ length: 7 }, (_, i) =>
        lake.position.clone().add(new THREE.Vector3(21 * Math.sin(i * 2.4), 1.3, 24 * i - 72)));
      return wisps('lake', vapour, sky);
    }
    case 'monaco': {
      const port = root.getObjectByName('marina');
      return port && gulls(port.position, sky);
    }
    case 'gotham': return searchlights(sky);
  }
  if (!sources?.length) return;
  const kind = stage.id === 'akagi' ? 'meadow' : stage.id === 'kirisame' ? 'temple' : stage.id === 'kelo' ? 'smoke' : 'dust';
  return wisps(kind, sources, sky);
}
