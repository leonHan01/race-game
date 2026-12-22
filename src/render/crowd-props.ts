import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The seat matrix survives spatial partitioning, unlike gl_InstanceID. All
// three batches reuse the fan's pose, including the shoulder and elbow bends.
export const fanSeed = `
  vec3 seed = fract(instanceMatrix[3].xzy * vec3(.137,.183,.257));
  seed += dot(seed, seed.yzx + 19.19);
  seed = fract((seed.xxy + seed.yzz) * seed.zyx);
`;

export const fanRig = `
  uniform float standTime, finishSeconds, stadiumNight, allowFlash;
  uniform vec4 crowdFocus;
  uniform vec3 scarfColor;
  mat2 swivel(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
  const vec2 shoulder = vec2(.045,.545), elbow = vec2(.105,.845);
  const vec2 knuckles = vec2(.165,1.145);
  const vec2 knee = vec2(.46,.04);
  vec2 bendArm(vec2 point, float angle, float bend) {
    // Bisect the bend at the elbow ring instead of splitting the joint.
    point = elbow + swivel(bend * smoothstep(.81,.88,point.y)) * (point - elbow);
    return shoulder + swivel(angle) * (point - shoulder);
  }
`;

export const fanPose = `
  vec2 toCar = crowdFocus.xy - instanceMatrix[3].xz;
  float along = dot(toCar, instanceMatrix[2].xz);
  float nearby = 1. - smoothstep(34., 96., length(toCar) + 12. * seed.y);
  float turn = clamp(along * .032, -.82, .82) * nearby * crowdFocus.w + .26 * (seed.x - .5);
  float cheer = smoothstep(0., .34, finishSeconds - seed.z * .26);
  float energy = max(nearby * crowdFocus.z, cheer);
  float beat = standTime * (4.1 + seed.z * 2.3) + seed.x * 30.;
  float pulse = sin(beat);
  // Some people stay seated even on a fast pass. Vary the response
  // independently of complexion and avoid a whole row springing up at once.
  float enthusiasm = fract(seed.y * 3.7 + seed.z * 2.3);
  float lift = smoothstep(.28, .96, energy + .41 * (enthusiasm - .5));
  float rise = lift * smoothstep(.29, .62, enthusiasm + .2 * cheer);
  float standAngle = -rise * (1.34 + .085 * pulse);
  vec2 hip = vec2(.0,.04);
  vec2 stepUp = knee + swivel(standAngle) * (hip - knee) - hip;
  vec3 shift = vec3(stepUp, (.009 + .031 * energy) * pulse);
  float lean = .11 * (seed.y - .34) + .08 * (1. - rise) + (.012 + .019 * energy) * cos(beat * .71);
  float hand = seed.z > .5 ? 1. : -1.;
  float phoneYaw = turn * .72;
  vec2 photoPose = vec2(-1.45 + .25 * lift + .024 * pulse, 1.28);
  float flagReach = .08 + .115 * sin(beat * .81);
  vec2 wavePose = vec2(-.27 + .21 * pulse, .15 + .16 * cos(beat));
`;

// Independent 7–13 second shutter cycles with a soft afterglow. The flashes
// are brightest when fans are following a fast car or celebrating the finish.
export const cameraFlash = `
  float period = 7. + 6. * seed.x;
  float age = fract(standTime / period + seed.z) * period;
  float shot = allowFlash * smoothstep(.0, .024, age) * (1. - smoothstep(.044,.19,age))
    * (.26 + .74 * energy);
`;

function flagGeometry() {
  const pole = new THREE.CylinderGeometry(.016,.019,1.14,5).translate(0,.41,0);
  const fabric = new THREE.PlaneGeometry(.79,.46,9,3).rotateY(-Math.PI / 2).translate(0,.74,.415);
  const flag = mergeGeometries([pole, fabric])!;
  pole.dispose();
  fabric.dispose();
  return flag;
}

const waving = `
  vec3 prop = position;
  float wave = sin(beat * .81);
  if (position.z > .019) {
    float edge = uv.x;
    float ripple = 7. * edge - beat * 1.7 + uv.y;
    prop.x += edge * (.16 * sin(ripple) + .18 * wave);
    prop.y += edge * (.062 * cos(ripple) - .075);
    vec3 ivory = vec3(.98,.92,.75);
    vec3 paint = seed.y > .64 ? instanceColor : scarfColor;
    float band = abs(uv.y - .5 + .26 * (edge - .5));
    film = vec4(mix(paint, ivory, 1. - smoothstep(.06,.11,band)) * (.82 + .16 * cos(ripple)), 1.);
  } else film = vec4(.47,.53,.61,1.);
  prop.yz = swivel((.24 + .22 * energy) * wave - .18) * prop.yz;
  prop.z *= hand;
  vec3 grip = vec3(bendArm(knuckles, wavePose.x, wavePose.y), hand * (.215 + flagReach));
  grip.x += lean * knuckles.y;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(grip + shift + prop, 1.);
`;

const phoneGrip = `
  vec3 grip = vec3(bendArm(knuckles, photoPose.x, photoPose.y), 0.);
  grip.x += lean * knuckles.y;
`;

const holding = phoneGrip + `
  vec3 prop = position;
  prop.xz = swivel(phoneYaw) * prop.xz;
  film = vec4(.024,.032,.052,1.);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(grip + shift + prop, 1.);
`;

const flash = phoneGrip + `
  vec3 bulb = vec3(.026,.033,.069);
  bulb.xz = swivel(phoneYaw) * bulb.xz;
  vec4 eye = modelViewMatrix * instanceMatrix * vec4(grip + shift + bulb, 1.);
  float fade = smoothstep(6., 16., -eye.z) * (1. - smoothstep(115., 185., -eye.z));
  vec3 aim = mat3(modelViewMatrix * instanceMatrix) * vec3(cos(phoneYaw),0.,sin(phoneYaw));
  fade *= smoothstep(.0, .48, dot(normalize(aim), normalize(-eye.xyz)));
  eye.z += .045;
  eye.xy += position.xy * (1. + .32 * seed.y);
  film = vec4(uv * 2. - 1., 0., shot * fade);
  gl_Position = film.a > .001 ? projectionMatrix * eye : vec4(2.,2.,2.,1.);
`;

function propMaterial(uniforms: Record<string, THREE.IUniform>, kind: 'flag' | 'phone' | 'flash') {
  const halo = kind === 'flash';
  const material = new THREE.ShaderMaterial({
    uniforms, side: halo ? THREE.FrontSide : THREE.DoubleSide,
    transparent: halo, depthWrite: !halo, toneMapped: false,
    blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
      ${fanRig}
      varying vec4 film;
      varying vec3 localPoint;
      void main() {
        localPoint = position;
        ${fanSeed}
        ${fanPose}
        ${kind === 'flag' ? waving : halo ? cameraFlash + flash : holding}
      }
    `,
    fragmentShader: `
      varying vec4 film;
      varying vec3 localPoint;
      void main() {
        gl_FragColor = film;
        ${halo ? `
          vec2 p = film.xy;
          float r = dot(p,p);
          float streak = exp(-68. * min(abs(p.x),abs(p.y)) - 5. * r);
          float glow = 1.45 * exp(-190. * r) + .39 * exp(-6. * r) + .45 * streak;
          gl_FragColor = vec4(.78,.9,1., film.a * glow);
        ` : kind === 'phone' ? `
          if (localPoint.x < -.014 && abs(localPoint.y) < .063 && abs(localPoint.z) < .121)
            gl_FragColor.rgb = vec3(.22,.58,.87);
          if (localPoint.x > .014 && length(localPoint.yz - vec2(.033,.069)) < .019)
            gl_FragColor.rgb = vec3(.56,.8,1.);
        ` : ''}
        #include <colorspace_fragment>
      }
    `,
  });
  material.userData.drawDistance = 185;
  return material;
}

export function crowdProps(fans: THREE.InstancedMesh, uniforms: Record<string, THREE.IUniform>) {
  const flags: number[] = [], phones: number[] = [];
  const pose = new THREE.Matrix4(), color = new THREE.Color();
  for (let i = 0; i < fans.count; i++) {
    fans.getMatrixAt(i, pose);
    const e = pose.elements;
    const hash = 19 * Math.floor(e[12]*4) + 7 * Math.floor(e[13]*4) + 13 * Math.floor(e[14]*4);
    const role = ((hash % 23) + 23) % 23;
    if (role < 2) flags.push(i);
    else if (role < 6) phones.push(i);
  }
  function batch(ids: number[], kind: 'flag' | 'phone' | 'flash', geometry: THREE.BufferGeometry) {
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-.8,-.4,-1.85), new THREE.Vector3(1.9,3,1.85));
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.InstancedMesh(geometry, propMaterial(uniforms, kind), ids.length);
    mesh.name = 'crowd-' + kind;
    let lowCount = 0;
    ids.forEach((id,i) => {
      fans.getMatrixAt(id, pose);
      mesh.setMatrixAt(i, pose);
      if (kind === 'flag') {
        fans.getColorAt(id, color);
        mesh.setColorAt(i, color);
      }
      if (id < Math.ceil(fans.count / 2)) lowCount++;
    });
    return { mesh, count: ids.length, lowCount };
  }
  return [
    batch(flags, 'flag', flagGeometry()),
    batch(phones, 'phone', new THREE.BoxGeometry(.03,.146,.26)),
    batch(phones, 'flash', new THREE.PlaneGeometry(1.55,1.55)),
  ];
}
