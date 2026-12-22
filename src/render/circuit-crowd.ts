import * as THREE from 'three';
import { cameraFlash, crowdProps, fanPose, fanRig, fanSeed } from './crowd-props';
import { supporter } from './supporter';
import type { TrackPoint } from '../simulation/track';

// Shade small features in face space. Fade them out before they turn into
// flickering dots, leaving the cheek, hairline and jaw visible at a distance.
const faceShading = `
  if (face.x > .115 && vViewPosition.z < 30.) {
    vec2 p = vec2(abs(face.z), face.y);
    float socket = length((p - vec2(.032,.762)) / vec2(.024,.014));
    float eye = length((p - vec2(.032,.76)) / vec2(.015,.005));
    float brow = length((p - vec2(.033,.778 - .13 * p.x)) / vec2(.022,.005));
    float mouth = length((p - vec2(0.,.695 + .12 * p.x)) / vec2(.024,face.w));
    float shade = .24 * (1. - smoothstep(.3,1.2,socket))
      + .58 * (1. - smoothstep(.4,1.,eye)) + .48 * (1. - smoothstep(.45,1.,brow));
    vec3 tint = vec3(1. - shade) - vec3(.67,.82,.79) * (1. - smoothstep(.52,1.,mouth));
    diffuseColor.rgb *= mix(tint, vec3(1.), smoothstep(5.,30.,vViewPosition.z));
  }
`;

function crowdBatch(seats: THREE.Matrix4[], accent: string, clock: { value: number },
  night: { value: number }, finish: { value: number }, indoor: boolean) {
  const focus = { value: new THREE.Vector4(0, 0, 0, 0) };
  const team = { value: new THREE.Color(accent) };
  const allowFlash = { value: 0 };
  const uniforms = { crowdFocus: focus, scarfColor: team, finishSeconds: finish, standTime: clock, stadiumNight: night, allowFlash };
  const material = new THREE.MeshLambertMaterial({ name: 'circuit-crowd' });
  material.userData.drawDistance = 225;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    const varyings = 'varying float fanLight; varying vec4 face;\n';
    shader.vertexShader = varyings + `
      attribute vec2 fanPart;
      ${fanRig}
    ` + shader.vertexShader.replace('#include <color_vertex>', `
        ${fanSeed}
        ${fanPose}
        float part = fanPart.x;
        float style = fract(4.7 * seed.x + seed.y);
        bool cap = style > .68;
        bool jacket = seed.z > .64;
        vec3 skin = mix(vec3(.146,.054,.028), vec3(.91,.557,.36), seed.x);
        vec3 hair = mix(vec3(.014,.009,.008),vec3(.32,.165,.064),seed.z * seed.z * seed.z);
        vec3 jeans = mix(vec3(.016,.024,.038),vec3(.094,.128,.17),seed.y);
        vec3 trim = mix(vec3(.79,.77,.7),vec3(.037,.048,.061),step(.53,seed.z));
        vec3 shirt = instanceColor * (.62 + .38 * smoothstep(.0,.46,position.y));
        face = vec4(0.);
        if (part == 0.) {
          vColor.xyz = shirt;
          if (style < .26 && position.y > .42) vColor.xyz = mix(shirt, trim, .54);
          if (fanPart.y == 0. && position.y > .59) vColor.xyz *= .44;
        } else if (part == 1.) {
          vColor.xyz = position.y < -.55 ? vec3(.52,.5,.46) : trim * .42;
        } else if (part == 2.) {
          bool sleeve = fanPart.y != 0. && position.y < 1.079;
          vColor.xyz = jacket && sleeve ? shirt : skin;
          if (fanPart.y == 0.) vColor.xyz *= .56 + .33 * smoothstep(.65,.75,position.y);
        } else if (part == 6.) {
          face = vec4(position, .005 + .009 * energy * (.55 + .45 * pulse));
          float jaw = smoothstep(.65,.736,position.y);
          float shade = cap ? .33 * smoothstep(.735,.80,position.y) : .0;
          vColor.xyz = skin * (.65 + .35 * jaw) * (1. - shade);
          if (style > .45 && style < .62) vColor.xyz = mix(hair,vColor.xyz,.5 + .5 * jaw);
          if (position.x < .02) vColor.xyz = hair;
        } else if (part == 3. || part == 4.) {
          vColor.xyz = cap && position.y > .8 ? mix(instanceColor,trim,.16) : hair;
        } else if (part == 8.) {
          vColor.xyz = abs(position.z) > .38 ? vec3(1.,.91,.66) : scarfColor;
        } else vColor.xyz = jeans * (part == 7. ? .87 : 1.);
        fanLight = stadiumNight * (.42 + .27 * seed.z) * smoothstep(-.5, .66, position.y);
      `).replace('#include <begin_vertex>', '').replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        #include <begin_vertex>
        // Rotate normals along with the joints, before Three applies the
        // per-seat transform. The same seat key assigns the night props.
        float role = mod(dot(floor(instanceMatrix[3].xyz * 4.), vec3(19.,7.,13.)) + .25,23.);
        bool flag = stadiumNight > .5 && role < 2.;
        bool phone = stadiumNight > .5 && role >= 2. && role < 6.;
        bool scarf = !flag && !phone && seed.y < .10;
        bool clap = !flag && !phone && seed.y >= .10 && seed.y < .36;
        if (phone) {
          ${cameraFlash}
          fanLight += (.17 + shot * .63) * smoothstep(.36,.79,position.y);
        }
        vec2 scarfPose = vec2(.038 + .055 * pulse, -.24 + .13 * pulse);
        if (part == 8.) {
          if (scarf) {
            transformed.xy += bendArm(knuckles, scarfPose.x, scarfPose.y) - knuckles;
            transformed.y -= .06 * (1. - smoothstep(.0,.385,abs(position.z)));
            transformed.x += .02 * sin(beat + position.z * 8.);
          } else transformed = vec3(.04,.48,0.);
        } else if (fanPart.y != 0.) {
          float side = fanPart.y;
          float forearm = smoothstep(.845, 1.145, position.y);
          float willingness = side == hand ? enthusiasm : seed.y;
          float raised = smoothstep(.56,.92,willingness + .39 * lift);
          float angle = mix(-2.71 + .13 * (seed.z - .5), -.32 + .23 * sin(beat + side), raised);
          float bend = mix(.99 + .08 * seed.y, .23 + .16 * pulse, raised);
          float reach = mix(-.061,.114,raised);
          if (phone) {
            angle = photoPose.x;
            bend = photoPose.y;
            reach = -.106;
          } else if (flag && side == hand) {
            angle = wavePose.x;
            bend = wavePose.y;
            reach = flagReach;
          } else if (scarf) {
            angle = scarfPose.x;
            bend = scarfPose.y;
            reach = .17;
          } else if (clap) {
            float closeHands = .5 + .5 * cos(beat * 3.18);
            angle = -2.06 + .33 * energy;
            bend = 1.64;
            reach = -.066 - .112 * closeHands;
          }
          transformed.xy = bendArm(position.xy, angle, bend);
          objectNormal.xy = swivel(angle + bend * smoothstep(.81,.88,position.y)) * objectNormal.xy;
          transformed.z += side * reach * forearm;
          if (phone) {
            vec2 pivot = vec2(bendArm(knuckles, angle, bend).x, 0.);
            mat2 aim = swivel(phoneYaw * forearm);
            transformed.xz = pivot + aim * (transformed.xz - pivot);
            objectNormal.xz = aim * objectNormal.xz;
          }
        } else if (position.y > .69 || part == 6.) {
          if (!cap && part == 4.) transformed = vec3(.06,.85,0.);
          if (part == 3. && position.y < .8 && style < .21) {
            transformed.y -= .14;
            transformed.x -= .044;
            transformed.z *= 1.44;
          }
          vec2 chin = vec2(.06,.68);
          float nod = phone ? -.07 + .13 * lift : .065 * energy * pulse + .11 * (seed.y - .5);
          transformed.xy = chin + swivel(nod) * (transformed.xy - chin);
          transformed.xz = vec2(.06,0.) + swivel(turn) * (transformed.xz - vec2(.06,0.));
          objectNormal.xy = swivel(nod) * objectNormal.xy;
          objectNormal.xz = swivel(turn) * objectNormal.xz;
        }
        if (part == 7.) {
          transformed.xy = knee + swivel(standAngle) * (position.xy - knee);
          objectNormal.xy = swivel(standAngle) * objectNormal.xy;
        } else if (part == 5. || part == 1.) {
          // A taller torso shouldn't lift the shoes off the step.
          transformed.y /= length(instanceMatrix[1].xyz);
        } else {
          transformed.xy += shift.xy;
          transformed.z += shift.z * smoothstep(.08,.68,position.y);
          transformed.x += lean * position.y;
        }
        fanLight *= .69 + .31 * max(objectNormal.y, 0.);
      `);
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + faceShading)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.92,.84) * fanLight;
      `);
  };
  const mesh = new THREE.InstancedMesh(supporter(indoor), material, seats.length);
  mesh.name = 'grandstand-crowd';
  const palette = [accent, accent, '#dcd9cb', '#263449', '#bf6936', '#78a5b3', '#b83239',
    '#485d84', '#353438', '#939b91', '#6a7657', '#843848', '#e7e2db'].map(c => new THREE.Color(c));
  const pose = new THREE.Object3D();
  let count = 0;
  // Interleave the rows so the reduced count still fills both banks.
  for (const pass of [0, 1]) for (let i = pass; i < seats.length; i += 2) {
    if (Math.sin(i * 6.09) + Math.cos(i * 2.13) < (indoor ? .36 : -.16)) continue;
    const seat = seats[i];
    pose.position.setFromMatrixPosition(seat);
    pose.position.y += .045;
    if (indoor) pose.position.x += .17 * Math.sign(seat.elements[0]);
    pose.rotation.y = Math.atan2(-seat.elements[2], seat.elements[0]) + .23 * Math.sin(i * 13);
    const build = 1 + .12 * Math.sin(i * 4.2);
    pose.scale.set(build, 1 + .065 * Math.cos(i * 3.57), build + .046 * Math.sin(i * 1.7));
    pose.updateMatrix();
    mesh.setMatrixAt(count, pose.matrix);
    mesh.setColorAt(count++, palette[(i * 17 + Math.floor(i / 3) + Math.floor(i / 16)) % palette.length]);
  }
  mesh.count = count;
  function follow(point: TrackPoint, speed: number, starting: boolean, reduced: boolean, paused = false) {
    allowFlash.value = reduced || paused ? 0 : 1;
    const energy = starting ? .7 : .23 + .7 * THREE.MathUtils.smoothstep(Math.abs(speed), 5, 52);
    focus.value.set(point.x, point.z, reduced ? 0 : energy, reduced ? 0 : 1);
  }
  return { mesh, count, follow, uniforms };
}

export function circuitCrowd(seats: THREE.Matrix4[], accent: string, clock: { value: number }, night: { value: number }, finish: { value: number }) {
  const { mesh, count, follow, uniforms } = crowdBatch(seats, accent, clock, night, finish, false);
  return { mesh, count, follow, props: crowdProps(mesh, uniforms) };
}

export function indoorCrowd(seats: THREE.Matrix4[], accent: string, clock: { value: number }) {
  return crowdBatch(seats, accent, clock, { value: 0 }, { value: -1 }, true).mesh;
}
