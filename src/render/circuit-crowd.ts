import * as THREE from 'three';
import { cameraFlash, crowdProps, fanPose, fanRig, fanSeed } from './crowd-props';
import type { TrackPoint } from '../simulation/track';

// Local +X faces the track. One indexed mesh serves the entire crowd. The
// first attribute selects cloth, skin or accessories; the second rigs the arms.
function supporter() {
  const vertices: number[] = [], parts: number[] = [], indices: number[] = [];
  type Ring = [height: number, forward: number, depth: number, halfWidth: number];
  function loft(part: number, sides: number, rings: Ring[], z = 0, arm = 0) {
    const start = parts.length / 2;
    for (const [y, x, a, b] of rings) {
      for (let k = 0; k < sides; k++) {
        const angle = (k + .5) * 2 * Math.PI / sides;
        vertices.push(x + a * Math.cos(angle), y, z + b * Math.sin(angle));
        parts.push(part, arm);
      }
    }
    const end = start + sides * (rings.length - 1);
    for (let i = start; i < end; i += sides) for (let k = 0; k < sides; k++) {
      const a = i + k, b = i + (k + 1) % sides;
      indices.push(a, a+sides, b, b, a+sides, b+sides);
    }
    for (let k = 1; k < sides - 1; k++) indices.push(start, start+k, start+k+1, end, end+k+1, end+k);
  }
  // Tailored jersey with a ribbed collar, shoulder yoke and a tapered waist.
  loft(0, 6, [[.01,0,.21,.24],[.16,.012,.19,.23],[.36,.025,.19,.26],[.56,.055,.22,.32],[.66,.05,.14,.17]]);
  loft(1, 6, [[.36,.026,.199,.27],[.408,.034,.206,.29]]);
  loft(10, 6, [[.633,.052,.172,.19],[.682,.052,.133,.148]]);
  loft(2, 5, [[.61,.05,.107,.12],[.76,.07,.105,.12]]);
  loft(2, 7, [[.695,.095,.118,.105],[.79,.083,.176,.154],[.952,.066,.182,.165],[1.02,.05,.131,.14]]);
  // A shallow nose and two shaded brows break up the face under the visor.
  const nose = vertices.length / 3;
  vertices.push(.236,.805,-.031, .236,.805,.031, .236,.89,0, .281,.813,0);
  parts.push(2,0, 2,0, 2,0, 2,0);
  indices.push(nose,nose+2,nose+3, nose+2,nose+1,nose+3, nose+1,nose,nose+3);
  for (const side of [-1, 1]) {
    const eye = vertices.length / 3, z = side * .046;
    vertices.push(.244,.853,z-.023, .244,.872,z-.023, .244,.872,z+.023, .244,.853,z+.023);
    parts.push(6,0, 6,0, 6,0, 6,0);
    indices.push(eye,eye+1,eye+2, eye,eye+2,eye+3);
  }
  const mouth = vertices.length / 3;
  vertices.push(.225,.746,-.038, .239,.773,-.038, .239,.773,.038, .225,.746,.038);
  parts.push(9,0, 9,0, 9,0, 9,0);
  indices.push(mouth,mouth+1,mouth+2, mouth,mouth+2,mouth+3);
  loft(3, 7, [[.904,.04,.196,.18],[1.017,.044,.184,.173],[1.076,.035,.107,.113]]);
  loft(4, 5, [[.929,.228,.158,.17],[.958,.221,.161,.165]]);
  for (const s of [-1, 1]) {
    const ear = vertices.length / 3;
    vertices.push(.106,.79,s*.14, .126,.86,s*.147, .071,.88,s*.147, .082,.831,s*.185);
    parts.push(2,0, 2,0, 2,0, 2,0);
    for (let i = 0; i < 3; i++) {
      const a = ear + i, b = ear + (i + 1) % 3;
      indices.push(s > 0 ? a : b, s > 0 ? b : a, ear+3);
    }
    // Folded legs and light soles on the step below.
    loft(7, 4, [[-.11,.23,.398,.153],[.095,.21,.39,.15]], s*.132);
    loft(5, 4, [[-.52,.47,.109,.119],[.055,.46,.138,.147]], s*.132);
    loft(1, 4, [[-.58,.54,.216,.13],[-.465,.52,.18,.116]], s*.132);
    // Short sleeves, forearms and closed hands swivel about the shoulder.
    loft(0, 5, [[.466,.038,.134,.115],[.777,.154,.127,.107]], s*.27, s);
    loft(10, 5, [[.741,.144,.133,.11],[.791,.159,.127,.105]], s*.27, s);
    loft(2, 5, [[.735,.14,.099,.091],[.903,.187,.101,.087],[1.178,.27,.064,.061]], s*.27, s);
    loft(2, 5, [[1.15,.266,.065,.061],[1.247,.285,.086,.082],[1.305,.28,.061,.057]], s*.27, s);
  }
  // Short team scarf with contrasting ends. Keep it in the same draw as
  // the supporter, collapsed for anyone with a different gesture.
  const scarf = vertices.length / 3;
  for (let j = 0; j <= 8; j++) {
    const z = (j - 4) * .14;
    vertices.push(.35,1.17,z, .35,1.36,z);
    parts.push(8,0, 8,0);
    const a = scarf + 2 * j;
    if (j) indices.push(a-2,a-1,a, a,a-1,a+1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('fanPart', new THREE.Float32BufferAttribute(parts, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Include the raised arms and the forward step when the fan stands.
  geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-.45,-.68,-.75), new THREE.Vector3(1.35,1.96,.75));
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
  return geometry;
}

export function circuitCrowd(seats: THREE.Matrix4[], accent: string, clock: { value: number }, night: { value: number }, finish: { value: number }) {
  const focus = { value: new THREE.Vector4(0, 0, 0, 0) };
  const team = { value: new THREE.Color(accent) };
  const allowFlash = { value: 0 };
  const uniforms = { crowdFocus: focus, scarfColor: team, finishSeconds: finish, standTime: clock, stadiumNight: night, allowFlash };
  const material = new THREE.MeshLambertMaterial({ name: 'circuit-crowd', flatShading: true });
  material.userData.drawDistance = 225;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `
      attribute vec2 fanPart;
      ${fanRig}
      varying float fanLight;
    ` +
      shader.vertexShader.replace('#include <color_vertex>', `
        ${fanSeed}
        vec3 skin = mix(vec3(.205,.079,.041), vec3(.94,.598,.366), seed.x);
        vec3 hair = mix(vec3(.024,.016,.014),vec3(.42,.204,.075),seed.z * seed.z);
        bool cap = seed.y > .48;
        vec3 jeans = mix(vec3(.019,.028,.046),vec3(.096,.15,.23),seed.y);
        vec3 stripe = abs(position.z) > .39 ? vec3(1.,.91,.66) : scarfColor;
        vec3 trim = mix(vec3(.94,.92,.83),vec3(.037,.071,.115),step(.65,seed.z));
        vec3 shirt = instanceColor * (.72 + .28 * smoothstep(.0,.46,position.y));
        bool jacket = seed.x + seed.y > 1.28;
        bool sleeve = fanPart.y != 0. && position.y < 1.15;
        vColor.xyz = fanPart.x < .5 ? instanceColor :
          fanPart.x < 1.5 ? trim :
          fanPart.x < 2.5 ? skin : fanPart.x < 4.5 ? (cap ? instanceColor : hair) :
          fanPart.x == 9. ? vec3(.08,.013,.012) : fanPart.x == 8. ? stripe :
          fanPart.x == 6. ? vec3(.027,.016,.013) : jeans;
        if (fanPart.x == 0. || (fanPart.x == 2. && jacket && sleeve)) vColor.xyz = shirt;
        if (fanPart.x == 10.) vColor.xyz = jacket ? scarfColor : trim;
        if (fanPart.x == 2. && fanPart.y == 0.) {
          if (position.y > .76 && position.x < .01) vColor.xyz = hair;
          else vColor.xyz *= .71 + .29 * smoothstep(.7,.81,position.y);
        }
        fanLight = stadiumNight * (.53 + .29 * seed.z) * smoothstep(-.5, .66, position.y)
          * (.69 + .31 * max(normal.y, 0.));
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        if (!cap && fanPart.x == 4.) transformed = vec3(.06,.95,0.);
        ${fanPose}
        // Same quarter-metre seat key as crowdProps, evaluated after batching.
        float role = mod(dot(floor(instanceMatrix[3].xyz * 4.), vec3(19.,7.,13.)) + .25,23.);
        bool flag = stadiumNight > .5 && role < 2.;
        bool phone = stadiumNight > .5 && role >= 2. && role < 6.;
        bool scarf = !flag && !phone && seed.y < .15;
        bool clap = !flag && !phone && seed.y >= .15 && seed.y < .43;
        if (phone) {
          ${cameraFlash}
          fanLight += (.17 + shot * .63) * smoothstep(.36,.86,position.y);
        }
        if (fanPart.x == 8.) {
          if (scarf) {
            transformed.y += .085 * pulse - .085 * (1. - abs(position.z) * 1.8);
            transformed.x += .041 * sin(beat + position.z * 8.);
          } else transformed = vec3(.04,.48,0.);
        } else if (fanPart.y != 0.) {
          float side = fanPart.y;
          float forearm = smoothstep(.87, 1.24, position.y);
          float raised = max(lift, step(.61, side > 0. ? seed.z : seed.x));
          float angle = mix(-1.87, -.18 + .22 * sin(beat + side), raised);
          float bend = mix(.86, .12 + .25 * pulse, raised);
          float reach = .18 * raised;
          if (phone) {
            angle = photoPose.x;
            bend = photoPose.y;
            reach = -.155;
          } else if (flag && side == hand) {
            angle = wavePose.x;
            bend = wavePose.y;
            reach = .09 + .15 * sin(beat * .81);
          } else if (scarf) {
            angle = .04 + .07 * pulse;
            bend = -.22 + .12 * pulse;
            reach = .20;
          } else if (clap) {
            // Fold at the elbows and bring the palms together at chest height.
            float closeHands = .5 + .5 * cos(beat * 3.18);
            angle = -1.79 + .41 * energy;
            bend = 1.67;
            reach = -.047 - .17 * closeHands;
          } else if (seed.y > .73) {
            angle -= .43 * raised * (.5 + .5 * pulse);
            bend += .42 * raised * pulse;
          }
          transformed.xy = bendArm(position.xy, angle, bend);
          transformed.z += side * reach * forearm;
          if (phone) {
            float gripX = bendArm(vec2(.285,1.247), angle, bend).x;
            vec2 pivot = vec2(gripX, 0.);
            transformed.xz = pivot + swivel(phoneYaw * forearm) * (transformed.xz - pivot);
          }
          if (scarf) transformed.y += .085 * pulse * forearm;
        } else if (position.y > .69) {
          if (fanPart.x == 9.) transformed.y = .763 + (position.y - .763) * (.28 + energy * (.99 + .49 * pulse));
          // Turn the whole face together. The camera holder sights along
          // the phone while other fans nod in time with their own chant.
          vec2 chin = vec2(.065,.741);
          float nod = phone ? -.07 + .13 * lift : .065 * energy * pulse + .08 * (seed.y - .5);
          transformed.xy = chin + swivel(nod) * (transformed.xy - chin);
          vec2 neck = vec2(.06,0.);
          transformed.xz = neck + swivel(turn) * (transformed.xz - neck);
        }
        // Straighten the thighs from the hip while the shoes stay planted.
        float torso = fanPart.x == 7. ? 1. - smoothstep(-.04,.5,position.x) : step(.0, position.y);
        if (fanPart.x == 5.) torso = 0.;
        transformed.xy += shift.xy * torso;
        transformed.z += shift.z * smoothstep(.17,.91,position.y);
        transformed.x += lean * max(0.,position.y);
      `);
    shader.fragmentShader = 'varying float fanLight;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.92,.84) * fanLight;
    `);
  };
  const mesh = new THREE.InstancedMesh(supporter(), material, seats.length);
  mesh.name = 'grandstand-crowd';
  const palette = [accent, accent, '#ede9da', '#22384f', '#f09531', '#6ebdcd', '#d53038', '#395290'].map(c => new THREE.Color(c));
  const pose = new THREE.Object3D();
  let count = 0;
  // Interleave the rows so the reduced count still fills both banks.
  for (const pass of [0, 1]) for (let i = pass; i < seats.length; i += 2) {
    if (Math.sin(i * 6.09) + Math.cos(i * 2.13) < -.16) continue;
    const seat = seats[i];
    pose.position.setFromMatrixPosition(seat);
    pose.position.y += .045;
    pose.rotation.y = Math.atan2(-seat.elements[2], seat.elements[0]) + .23 * Math.sin(i * 13);
    const size = .94 + .09 * Math.cos(i * 7);
    pose.scale.set(size, size + .07 * Math.cos(i * 3.57), size + .08 * Math.sin(i * 4.2));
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
  return { mesh, count, follow, props: crowdProps(mesh, uniforms) };
}
