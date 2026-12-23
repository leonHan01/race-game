import * as THREE from 'three';
import type { Weather } from '../settings';
import { ScenicModel } from './scenic-model';

const { smoothstep, lerp } = THREE.MathUtils;

// A distant stratovolcano in sky coordinates. The opening straight faces -Z.
// Split each radial gully at the snow line so even thin tongues of snow have
// a crisp edge without a texture or a separate snow shell.
export function mountFuji(sun: THREE.Vector3, haze: THREE.Color, { night, rain }: Weather) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const rock = new THREE.Color('#253c65'), ridge = new THREE.Color('#8d89a0');
  const ice = new THREE.Color('#8eafe0'), snow = new THREE.Color('#fff3df');
  const foothills = new THREE.Color('#335665');
  const tint = new THREE.Color(night ? '#48649a' : rain ? '#adc0d6' : '#ffffff');
  const color = new THREE.Color(), cap = new THREE.Color(), segments = 224;
  const rows = [0, .1, .2, .28, .34, .39, .48, .6, .76, .92, .98, 1.02, 1.16, 1.38, 1.58, 1.8, 2];
  for (let i = 0; i < segments; i++) {
    // Concentrate the samples on the visible face of the cone.
    const angle = i * 2 * Math.PI / segments;
    const a = angle - .52 * Math.sin(angle), x = Math.sin(a), z = Math.cos(a);
    const fold = .51 * Math.sin(19 * a) + .3 * Math.sin(43 * a + .6) + .19 * Math.cos(87 * a);
    const line = .62 + .049 * Math.cos(a * 7) + .13 * fold - .14 * Math.max(0, -fold) ** 2;
    // Match the baked summit's elevation of .24 radians during loading.
    const lip = 848 + 6 * Math.sin(5 * a) + 5 * Math.cos(13 * a);
    for (const [j, row] of rows.entries()) {
      const t = row <= 1 ? row * line : lerp(line, 1, row - 1);
      const spur = Math.sin(a * 12 + 6 * t) * .28 + fold;
      const radius = 108 + (1 - t) * (1040 + 660 * (1 - t) + 92 * spur);
      positions.push(185 + radius * x, lip * t, -3600 + radius * z);
      // Narrow blue gullies run down from the rim. Wind scours the raised
      // ribs, exposing rock between fingers of snow on the lower slopes.
      const ribs = Math.sin(57 * a + 4 * t + .9 * Math.sin(17 * a)) * .55 + .45 * Math.cos(113 * a - 6 * t);
      const light = THREE.MathUtils.clamp(.56 + .53 * (x * sun.x + z * sun.z) + .24 * spur + .19 * ribs, 0, 1);
      const exposed = smoothstep(fold + .55 * ribs, .48, 1) * (1 - smoothstep(t, .67, .94));
      color.copy(rock).lerp(ridge, light).lerp(cap.copy(ice).lerp(snow, light),
        smoothstep(row, .98, 1.02) * (1 - .81 * exposed));
      const belt = .24 + .028 * Math.sin(11 * a) + .018 * Math.sin(33 * a);
      const mist = 1 - smoothstep(Math.abs(t - belt), .004, .07);
      color.lerp(foothills, 1 - smoothstep(t, .06, belt));
      const contrast = smoothstep(t, 0, .37) * (rain ? .48 : .94);
      color.multiply(tint).lerp(haze, 1 - contrast * (1 - .58 * mist));
      colors.push(color.r, color.g, color.b);
      if (!j) continue;
      const k = i * rows.length + j, next = ((i + 1) % segments) * rows.length + j;
      indices.push(k - 1, next - 1, k, k, next - 1, next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

const lakeX = 300, lakeZ = -360, level = 22;
// Keep the reflected lintel beyond the shallow bank in the chase view.
const gateX = 155, gateZ = -410, gateYaw = -.58;

// Rounded shoreline inside the circuit. Keep the west bank open all the way
// to the first bend, including the narrow strip between the rail and water.
function shore(x: number, z: number) {
  const dx = Math.abs(x - lakeX) - 130;
  const dz = Math.abs(z - lakeZ) - 345;
  return Math.hypot(Math.max(0, dx), Math.max(0, dz)) - 127
    + 7 * Math.sin(z * .027 + x * .013) + 4 * Math.cos(x * .04 - z * .053);
}

export function fujiClearing(x: number, z: number) {
  return (x > -30 && x < 110 && z > -875 && z < 165) || shore(x, z) < 12;
}

// Reuse the first few rows of the existing tree batches so the avenue also
// survives the reduced tree count. Leave the lake side of both straights open.
export function fujiCherry(i: number) {
  if (i >= 144) return;
  const n = Math.floor(i / 4), stagger = Math.sin(i * 13.67);
  const size = .93 + .16 * Math.sin(i * 2.39) + .08 * stagger;
  const offset = 23.5 + 2.1 * Math.cos(i * 1.38);
  switch (i % 4) {
    case 0: return { d: 24 + n * 13 + 2 * stagger, lane: -offset - 14, size };
    case 1: return { d: 2100 + n * 12 + stagger, lane: -offset, size };
    case 2: return { d: 2106 + n * 12 + stagger, lane: offset, size };
    default: return { d: 4450 + n * 14 + 2 * stagger, lane: -offset, size };
  }
}

// The gate faces the approaching driver. All pieces, including its upturned
// roof, rope and paper streamers, share a single draw.
function lakeGate() {
  const m = new ScenicModel();
  const red = '#d83c20', black = '#252c36', gold = '#e6ac58';
  for (const side of [-1, 1]) {
    const x = 6 * side;
    m.drum(red, x, 7, 0, .87, 16, .68, 12, side * .034);
    m.drum(black, x + side * .22, .6, 0, .92, 2.1);
    m.drum(gold, x + side * .18, 1.72, 0, .9, .15);
    m.drum(black, x - side * .24, 14.3, 0, 1.09, .5);
    for (const s of [-1, 1]) {
      m.drum(red, x, 2.6, s * 2.6, .4, 6.4);
      m.box(black, x, 5.9, s * 2.6, 1, .32, 1);
    }
    m.box(red, x, 5, 0, .68, .68, 7);
    m.box(red, side * 8, 15.28, 0, 5.1, 1.1, 1.6, side * .098);
    m.box(black, side * 8.3, 16.16, 0, 5.7, .7, 2.3, side * .098);
  }
  m.box(red, 0, 15.04, 0, 11.2, 1.1, 1.6);
  m.box(black, 0, 15.9, 0, 11.2, .7, 2.3);
  m.box(red, 0, 11.55, 0, 16.8, .89, .81);
  m.box(gold, 0, 13.15, 0, 2, 3.1, .98);
  m.box(black, 0, 13.15, 0, 1.68, 2.77, 1.04);
  const rope = (x: number) => 9.36 + .044 * x * x;
  for (let i = -6; i < 6; i++) {
    m.beam('#c6a471', [i, rope(i), 0], [i + 1, rope(i + 1), 0], .106);
    if (i % 2) for (let j = 0; j < 3; j++) {
      m.box('#fff9eb', i, rope(i) - .2 - .29 * j, 0, .26, .46, .045, j % 2 ? -.62 : .62);
    }
  }
  const mesh = new THREE.Mesh(m.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'fuji-torii';
  mesh.position.set(gateX, level, gateZ);
  mesh.rotation.y = gateYaw;
  return mesh;
}

export function buildFujiLake(scene: THREE.Object3D, positions: Float64Array, roadDistance: (x: number, z: number) => number) {
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i + 2], bank = shore(x, z);
    if (bank >= 70) continue;
    // Stay at least a terrain cell beyond the shoulder. Ease down the
    // bank beside the straight so it doesn't hide the water at driver height.
    const influence = smoothstep(roadDistance(x, z), 30, 38) * (1 - smoothstep(bank, 12, 70));
    if (!influence) continue;
    // A shallow bed keeps the free-roam surface continuous through the lake.
    const y = level - .22 + 1.6 * smoothstep(bank, -5, 10);
    positions[i + 1] = lerp(positions[i + 1], y, influence);
  }
  const plane = new THREE.PlaneGeometry(566, 1000, 16, 30).rotateX(-Math.PI / 2);
  const vertices = plane.attributes.position, colors = new Float32Array(vertices.count * 3);
  const deep = new THREE.Color('#145079'), shallows = new THREE.Color('#48b6ac'), color = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const bank = shore(vertices.getX(i) + lakeX, vertices.getZ(i) + lakeZ);
    color.copy(deep).lerp(shallows, smoothstep(bank, -125, 0)).toArray(colors, i * 3);
  }
  plane.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const lake = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ name: 'water', vertexColors: true, roughness: .26 }));
  lake.material.userData.fujiGate = new THREE.Vector4(gateX - lakeX, gateZ - lakeZ, Math.cos(gateYaw), Math.sin(gateYaw));
  lake.name = 'fuji-lake';
  lake.position.set(lakeX, level, lakeZ);
  scene.add(lake, lakeGate());
}

// Reflect the skyline at infinity and the gate at its actual distance.
// Reuse both wave samples from the water material, without a reflection pass.
export const fujiReflection = `
  if (!lightweight && eye.y > 0.) {
    vec2 wave = vec2(.023 * ripple + .009 * swell, .064 * swell + .031 * ripple);
    if (hasPanorama) {
      // The water and sky share one image and the same camera correction.
      // A fixed mip softens the ridges without blurring across wave crests.
      vec3 mirrorRay = normalize(vec3(-eye.x + wave.x, eye.y + wave.y, -eye.z));
      vec2 mountainUV = fujiUV(mirrorRay, asin(clamp(mirrorRay.y, -1., 1.)), rangeParallax);
      vec4 mountain = textureLod(panorama, mountainUV, wetWater ? 2.8 : 1.6);
      vec3 tint = moonlit ? vec3(.052,.094,.20) : wetWater ? vec3(.55,.68,.82) : vec3(1.);
      float fade = smoothstep(.0, .1, mountainUV.y) * (1. - smoothstep(.96, 1., mountainUV.y));
      outgoingLight = mix(outgoingLight, mountain.rgb * tint, mountain.a * fade * (wetWater ? .27 : .61));
    } else if (eye.z > .78) {
      vec2 viewSlope = vec2(-eye.x, eye.y) / eye.z + wave;
      float flank = max(0., abs(viewSlope.x - .0514) - .03);
      float crest = .244 * pow(max(0., 1. - 1.85 * flank), 1.56);
      float face = 1. - smoothstep(crest - .008, crest + .008, viewSlope.y);
      float snow = smoothstep(.134, .159, viewSlope.y + .017 * sin(164. * viewSlope.x));
      vec3 reflection = mix(vec3(.063,.108,.19), vec3(.82,.89,1.), snow);
      reflection *= moonlit ? vec3(.09,.16,.29) : wetWater ? vec3(.52,.63,.73) : vec3(1.);
      outgoingLight = mix(outgoingLight, reflection, face * (wetWater ? .27 : .61));
    }
    vec2 forward = fujiGate.wz;
    float incidence = dot(eye.xz, forward);
    if (abs(incidence) > .03) {
      float travel = dot(gateOffset, forward) / incidence;
      if (travel > 0. && travel < 260.) {
        float x = abs(dot(gateOffset - travel * eye.xz, vec2(forward.y, -forward.x)) + wave.x * 31.);
        float y = travel * eye.y + wave.y * 32.;
        float posts = abs(x - (6.24 - .034 * y)) - .82;
        float beam = max(x - 8.4, abs(y - 11.55) - .48);
        float cap = max(x - 11., abs(y - 15.49 - .1 * max(0., x - 5.5)) - .92);
        float shape = min(min(beam, cap), max(posts, y - 15.));
        vec3 paint = y < 1.7 || y > 15.65 ? vec3(.02,.03,.05) : vec3(.67,.043,.018);
        outgoingLight = mix(outgoingLight, paint * (.11 + .82 * sunlight),
          .78 * (1. - smoothstep(-.09,.2,shape)) * (1. - smoothstep(135.,260.,travel)));
      }
    }
  }
`;
