import * as THREE from 'three';

// Metres from the seat, looking down the steps along +X. The second
// component of fanPart identifies the left/right arm for the shared rig.
export function supporter(indoor: boolean) {
  const vertices: number[] = [], parts: number[] = [], indices: number[] = [];
  type Ring = [height: number, forward: number, depth: number, halfWidth: number];
  function loft(part: number, sides: number, rings: Ring[], z = 0, arm = 0,
    caps: 'both' | 'start' | 'end' | 'none' = 'both') {
    const start = vertices.length / 3;
    for (const [y, x, a, b] of rings) {
      for (let k = 0; k < sides; k++) {
        const angle = 2 * Math.PI * (k + .5) / sides;
        const depth = a * Math.cos(angle);
        // Thigh sections run from hip to knee. Keep the cross-section
        // perpendicular to the bone as it rotates up off the bench.
        if (part === 7) vertices.push(x, y - depth, z + b * Math.sin(angle));
        else vertices.push(x + depth, y, z + b * Math.sin(angle));
        parts.push(part, arm);
      }
    }
    const end = start + sides * (rings.length - 1);
    for (let i = start; i < end; i += sides) for (let k = 0; k < sides; k++) {
      const a = i + k, b = i + (k + 1) % sides;
      indices.push(a, a+sides, b, b, a+sides, b+sides);
    }
    // Skip end faces buried in neighbouring joints. They also skew the
    // smoothed normals near the wrists, cuffs and neck.
    for (let k = 1; k < sides - 1; k++) {
      if (caps === 'both' || caps === 'start') indices.push(start, start+k, start+k+1);
      if (caps === 'both' || caps === 'end') indices.push(end, end+k+1, end+k);
    }
  }

  let bill = -1;
  if (indoor) {
    // The full dome is drawn together. Keep the same joint centres but
    // join adjacent rings directly, with feet extended from the low seats.
    loft(0, 5, [[.005,0,.178,.198],[.519,.04,.17,.228],[.61,.043,.099,.114]], 0, 0, 'end');
    loft(2, 3, [[.59,.05,.08,.075],[.72,.064,.078,.069]], 0, 0, 'none');
    loft(6, 6, [[.658,.086,.084,.073],[.815,.058,.126,.101]], 0, 0, 'start');
    loft(3, 5, [[.808,.052,.145,.109],[.894,.048,.086,.065]], 0, 0, 'end');
    for (const side of [-1, 1]) {
      const leg = side * .105, shoulder = side * .215;
      loft(7, 3, [[.02,-.085,.137,.121],[.04,.48,.096,.092]], leg, 0, 'end');
      loft(5, 3, [[-.288,.73,.08,.067],[.085,.46,.106,.091]], leg, 0, 'none');
      loft(1, 3, [[-.345,.838,.193,.085],[-.228,.74,.102,.077]], leg, 0, 'none');
      loft(0, 3, [[.533,.045,.119,.099],[.845,.105,.079,.066]], shoulder, side, 'start');
      loft(2, 3, [[.845,.105,.079,.066],[1.17,.166,.053,.046]], shoulder, side, 'end');
    }
  } else {
    // Hem over the lap, waist, rib cage, sloping shoulders and collar.
    loft(0, 8, [[.005,0,.154,.192],[.218,.018,.128,.164],
      [.425,.042,.156,.204],[.54,.04,.129,.226],[.61,.042,.089,.103]], 0, 0, 'end');
    loft(2, 4, [[.591,.043,.069,.071],[.713,.059,.066,.062]], 0, 0, 'none');

    // Narrow chin, jaw, cheekbones, temples and crown. The face shading
    // uses these rest coordinates so features follow both nod and yaw.
    loft(6, 8, [[.655,.11,.05,.036],[.678,.082,.087,.063],[.731,.07,.106,.085],
      [.795,.062,.111,.088],[.866,.056,.094,.076]], 0, 0, 'start');
    const nose = vertices.length / 3;
    vertices.push(.16,.719,-.016, .16,.719,.016, .163,.774,0, .187,.726,0);
    parts.push(6,0, 6,0, 6,0, 6,0);
    indices.push(nose,nose+2,nose+3, nose+2,nose+1,nose+3, nose+1,nose,nose+3);
    // The nape drops behind the ears. Only the crown takes a cap tint.
    loft(3, 7, [[.703,-.004,.055,.069],[.815,.05,.133,.097],
      [.867,.051,.113,.093],[.901,.049,.054,.05]]);
    // A thin bill curves down towards each temple.
    bill = vertices.length / 3;
    for (let j = -1; j <= 1; j++) {
      const drop = .016 * Math.abs(j);
      vertices.push(.108,.824-drop,j*.086, .244-1.6*drop,.817-drop,j*.079);
      parts.push(4,0, 4,0);
    }
    for (const a of [bill,bill+2]) {
      indices.push(a,a+2,a+1, a+1,a+2,a+3, a,a+1,a+2, a+1,a+3,a+2);
    }
    for (const side of [-1, 1]) {
      const ear = vertices.length / 3;
      vertices.push(.068,.718,side*.075, .082,.759,side*.079, .043,.773,side*.078, .056,.748,side*.098);
      parts.push(2,0, 2,0, 2,0, 2,0);
      for (let i = 0; i < 3; i++) {
        const a = ear + i, b = ear + (i + 1) % 3;
        indices.push(side > 0 ? a : b, side > 0 ? b : a, ear+3);
      }

      const leg = side * .105;
      loft(7, 5, [[.052,-.088,.108,.11],[.058,.118,.124,.103],[.04,.48,.081,.077]], leg);
      const foot = .467, sole = -.585;
      loft(5, 5, [[sole+.09,foot,.062,.058], [sole*.31,(foot+.42)*.5,.092,.083],[.068,.46,.085,.081]], leg, 0, 'end');
      loft(1, 5, [[sole,foot+.07,.168,.071],[sole+.115,foot,.084,.063]], leg);

      // The relaxed bind pose extends upward from shoulder through elbow to
      // knuckles. Fit the sleeve over the upper arm and taper to the wrist.
      const shoulder = side * .215;
      loft(0, 5, [[.493,.035,.062,.055],[.56,.048,.093,.079],[.733,.082,.077,.071]], shoulder, side);
      loft(2, 5, [[.71,.078,.059,.054],[.845,.105,.053,.05],[1.088,.154,.033,.03]], shoulder, side, 'none');
      loft(2, 4, [[1.079,.153,.037,.035],[1.145,.165,.055,.053],[1.191,.17,.035,.035]], shoulder, side, 'end');
    }
  }
  const scarf = vertices.length / 3;
  const segments = indoor ? 1 : 4;
  for (let j = 0; j <= segments; j++) {
    const z = (j / segments - .5) * .93;
    vertices.push(.165,1.075,z, .165,1.215,z);
    parts.push(8,0, 8,0);
    const a = scarf + 2 * j;
    if (j) indices.push(a-2,a-1,a, a,a-1,a+1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('fanPart', new THREE.Float32BufferAttribute(parts, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The reverse triangles keep the bill visible from below. Their normals
  // cancel the top face, so supply its local slope explicitly.
  for (let i = bill; i >= 0 && i < bill + 6; i++) {
    const n = new THREE.Vector3(.05,1,vertices[3*i+2]*2.3).normalize();
    geometry.attributes.normal.setXYZ(i,n.x,n.y,n.z);
  }
  // Include the forward step, leaning and raised arms during culling.
  geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-.45,-.62,-.65), new THREE.Vector3(1.35,1.8,.65));
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
  return geometry;
}
