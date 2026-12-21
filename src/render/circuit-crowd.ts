import * as THREE from 'three';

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
  // Team jersey, shoulder yoke, neck, chin and brow.
  loft(0, 6, [[.01,0,.21,.24],[.36,.025,.19,.26],[.56,.055,.22,.32],[.66,.05,.14,.17]]);
  loft(1, 6, [[.36,.026,.199,.27],[.408,.034,.206,.29]]);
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
  loft(3, 7, [[.904,.04,.196,.18],[1.017,.044,.184,.173],[1.076,.035,.107,.113]]);
  loft(4, 5, [[.929,.228,.158,.17],[.958,.221,.161,.165]]);
  for (const s of [-1, 1]) {
    // Folded legs and light soles on the step below.
    loft(5, 4, [[-.11,.23,.398,.153],[.095,.21,.39,.15]], s*.132);
    loft(5, 4, [[-.40,.47,.109,.119],[.055,.46,.138,.147]], s*.132);
    loft(1, 4, [[-.45,.54,.216,.13],[-.335,.52,.18,.116]], s*.132);
    // Short sleeves, forearms and closed hands swivel about the shoulder.
    loft(0, 5, [[.466,.038,.134,.115],[.777,.154,.127,.107]], s*.27, s);
    loft(2, 5, [[.735,.14,.099,.091],[.903,.187,.101,.087],[1.178,.27,.064,.061]], s*.27, s);
    loft(2, 5, [[1.15,.266,.078,.071],[1.247,.285,.094,.089],[1.305,.28,.061,.057]], s*.27, s);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('fanPart', new THREE.Float32BufferAttribute(parts, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function circuitCrowd(seats: THREE.Matrix4[], accent: string, clock: { value: number }, night: { value: number }, finish: { value: number }) {
  const material = new THREE.MeshLambertMaterial({ name: 'circuit-crowd', flatShading: true });
  material.userData.drawDistance = 225;
  material.onBeforeCompile = shader => {
    shader.uniforms.finishSeconds = finish;
    shader.uniforms.standTime = clock;
    shader.uniforms.stadiumNight = night;
    shader.vertexShader = 'attribute vec2 fanPart; uniform float standTime, finishSeconds; uniform float stadiumNight; varying float fanLight;\n' +
      shader.vertexShader.replace('#include <color_vertex>', `
        vec3 seed = fract(instanceMatrix[3].xzy * vec3(.137,.183,.257));
        seed += dot(seed, seed.yzx + 19.19);
        seed = fract((seed.xxy + seed.yzz) * seed.zyx);
        vec3 skin = mix(vec3(.205,.079,.041), vec3(.94,.598,.366), seed.x);
        vec3 hair = mix(vec3(.024,.016,.014),vec3(.42,.204,.075),seed.z * seed.z);
        bool cap = seed.y > .48;
        vColor.xyz = fanPart.x < .5 ? instanceColor :
          fanPart.x < 1.5 ? mix(vec3(.94,.92,.83),vec3(.037,.071,.115),step(.65,seed.z)) :
          fanPart.x < 2.5 ? skin : fanPart.x < 4.5 ? (cap ? instanceColor : hair) :
          fanPart.x < 5.5 ? mix(vec3(.019,.028,.046),vec3(.096,.15,.23),seed.y) : vec3(.027,.016,.013);
        fanLight = stadiumNight * (.53 + .29 * seed.z) * smoothstep(-.5, .66, position.y)
          * (.69 + .31 * max(normal.y, 0.));
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        if (!cap && fanPart.x == 4.) transformed = vec3(.06,.95,0.);
        float beat = standTime * (3.4 + seed.z * 2.1) + seed.x * 30.;
        float cheer = smoothstep(.0, .35, finishSeconds - seed.z * .25);
        transformed.y += cheer * max(0., position.y) * .12;
        if (fanPart.y != 0.) {
          bool wave = fanPart.y > 0. ? seed.y > .4 : seed.z > .53;
          float angle = wave ? .15 * sin(beat + fanPart.y) - .08 : -1.72 - seed.x * .28;
          angle = mix(angle, .28 * sin(beat * 1.45 + fanPart.y), cheer);
          vec2 pivot = vec2(.055,.54);
          transformed.xy = pivot + mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * (transformed.xy - pivot);
          transformed.z += fanPart.y * (position.y - .54) * (wave ? .21 + .14 * cos(beat) : .017);
        }
        transformed.z += .052 * sin(beat) * smoothstep(.17,.91,position.y);
        transformed.x += (.09 * seed.y + .04 * cos(beat*.71)) * max(0.,position.y);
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
  return mesh;
}
