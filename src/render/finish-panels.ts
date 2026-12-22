import * as THREE from 'three';

// Measured in the axle frame, before the independent roof fit. The second
// triple is the support across the wing, vertically and through the panel.
// A compact support keeps the lenses, wheel lips and vent openings fixed.
type Patch = [x: number, y: number, z: number, span: number, height: number, depth: number, lift: number];
const front: Partial<Record<string, Patch>> = {
  model3:       [799, 690, -1899, 112, 138, 123, 19],
  mega:         [832, 738, -2245, 146, 142, 136, 19],
  avatr12:      [851, 730, -2086, 143, 125, 132, 12],
  su7:          [789, 755, -2093, 125, 102, 120,  6],
  a7:           [947, 639, -1781, 143, 103, 127,  7],
  a6l:          [935, 683, -1864, 142, 110, 128,  6],
  veyron:       [838, 617, -1844, 130, 120, 112,  9],
  m4:           [803, 713, -1973, 127, 104, 104,  9],
  m4clubsport:  [863, 731, -1918, 163, 183, 153, 29],
  g6:           [809, 850, -1970, 137, 104, 131, 17],
  p7:           [832, 671, -2066, 140,  97, 130, 19],
  huracan:      [849, 522, -1947, 137, 120, 128, 12],
  gt3rs:        [783, 493, -1892, 127, 116, 113,  9],
  gt3r:         [875, 500, -1907, 121, 109, 115,  6],
  miura:        [837, 568, -1535, 124, 110, 113,  6],
  sl300:        [811, 667, -1594, 136, 115, 122,  7],
  laurel:       [785, 510, -1721, 132, 110, 114, 11],
  f296:         [921, 584, -1994, 164, 119, 143, 17],
  z4gt3:        [887, 634, -1854, 143, 100, 123, 4],
  senna:        [846, 539, -2024, 163, 121, 143, 18],
  mustanggt3:   [880, 557, -2107, 135, 109, 124, 10],
  nismogt3:     [970, 607, -1929, 126, 112, 118, 10],
  fvision:      [948, 546, -2016, 119, 114, 120, 17],
  corvettecx:   [943, 530, -2094, 113, 115, 121, 18],
  missionx:     [864, 554, -2006, 138, 112, 132, 13],
  z06gt3:       [918, 602, -2067, 145, 107, 128,  8],
  vantagegt3:   [910, 679, -1916, 158, 116, 142, 15],
  nsxgt3:       [908, 590, -1993, 142, 106, 128, 10],
  c7gt3r:       [914, 588, -1944, 142, 110, 127, 10],
  scg003c:      [887, 607, -1958, 145, 116, 129, 13],
  mcgt3:        [910, 630, -2047, 148, 110, 136, 13],
  vipergt3r:    [889, 638, -1917, 139, 101, 123,  9],
  f488gt3:      [884, 584, -1973, 141, 108, 129,  9],
  oryx:         [809, 769, -1941, 134, 139, 142, 17],
};
const rear: Partial<Record<string, Patch>> = {
  p1:           [848, 751,  1798, 159, 146, 146, 12],
  mega:         [890,1008,  2336, 157, 119, 143, 16],
  avatr12:      [801, 996,  2116, 154, 116, 136, 10],
  g6:           [765,1156,  2038, 142, 109, 133,  9],
  p911:         [823, 606, 1793, 160, 173, 149, 10],
  brz:          [629, 916,  1471, 143, 113, 131, 10],
  grsupra:      [746, 930,  1817, 154, 119, 142, 11],
  supragt500:   [771, 858,  2157, 149, 114, 137, 10],
};

// Move all coincident parts together, including the black liner around the
// M4 lamps. The value, slope and curvature vanish at the ellipsoid boundary.
function supportWing(g: THREE.BufferGeometry, origin: number, patch: Patch, blend?: Float32Array) {
  const [x,y,z,w,h,d,lift] = patch;
  const {position:p, normal:n} = g.attributes;
  const end = Math.sign(z), r = Math.SQRT1_2;
  const normal = new THREE.Vector3();
  let changed = false;
  for (let i=0; i<p.count; i++) {
    const dz = (p.getZ(i)*1000-z)*end;
    if (Math.abs(dz)>2*Math.max(w,d)) continue;
    const side = Math.sign(p.getX(i));
    const dx = Math.abs(p.getX(i))*1000-x, dy = (p.getY(i)+origin)*1000-y;
    const a = (dx-dz)*r/w, b = dy/h, c = (dx+dz)*r/d;
    const t = 1-a*a-b*b-c*c;
    if (blend) blend[i] = Math.max(blend[i], THREE.MathUtils.smoothstep(t, -2.5, .7));
    if (t <= 0) continue;
    const push = lift*t*t*t*r/1000;
    p.setXYZ(i, p.getX(i)+side*push, p.getY(i), p.getZ(i)+end*push);
    // Inverse transpose for a displacement along the outward bisector.
    normal.fromBufferAttribute(n,i);
    const slope = -6*lift*t*t;
    const amount = slope*r*(side*normal.x+end*normal.z)/(1+slope*c/d);
    normal.set(normal.x-amount*side*r*(a/w+c/d), normal.y-amount*b/h,
      normal.z-amount*end*r*(c/d-a/w)).normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
    changed = true;
  }
  if (changed) {
    p.needsUpdate = n.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
}

// Share the solve across UV cuts and corresponding points on the opposite
// wing. The actual vertex buffers, texture coordinates and indices stay split.
// Compare directions too, so a sharp return into a vent remains a separate fan.
export function finishPaintNormals(g: THREE.BufferGeometry, blend?: Float32Array) {
  const {position:p, normal:n} = g.attributes;
  const index = g.index?.array;
  if (!index || !n) return;
  const buckets = new Map<number,number>();
  const next = new Int32Array(p.count);
  const fan = new Uint32Array(p.count);
  const side = new Int8Array(p.count);
  const vectors = new Float32Array(p.count*3);
  const weight = new Float32Array(p.count);
  const active: number[] = [];
  for (let i=0; i<p.count; i++) {
    const x = Math.round(Math.abs(p.getX(i))*100000);
    const y = Math.round(p.getY(i)*100000), z = Math.round(p.getZ(i)*100000);
    const key = Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);
    const first = buckets.get(key) ?? -1;
    let j = first;
    side[i] = p.getX(i)<0 ? -1 : 1;
    const nx = n.getX(i)*side[i], ny = n.getY(i), nz = n.getZ(i);
    while (j>=0) {
      if (Math.abs(p.getX(i)*side[i]-p.getX(j)*side[j])<1e-5 &&
          Math.abs(p.getY(i)-p.getY(j))<1e-5 && Math.abs(p.getZ(i)-p.getZ(j))<1e-5 &&
          nx*side[j]*n.getX(j)+ny*n.getY(j)+nz*n.getZ(j) > .94-.06*(blend?.[i] ?? 0)) break;
      j = next[j];
    }
    if (j<0) {
      j = i;
      next[i] = first;
      buckets.set(key,i);
      if (blend?.[i]) active.push(i);
    }
    fan[i] = j;
    vectors[3*j] += nx; vectors[3*j+1] += ny; vectors[3*j+2] += nz;
    weight[j] += 7;
  }

  const sum = new Float32Array(vectors.length);
  const edges: number[] = [];
  const v = new THREE.Vector3();
  function accumulate(i: number, j: number, w: number, sign: number) {
    sum[3*i] += w*sign*vectors[3*j];
    sum[3*i+1] += w*vectors[3*j+1];
    sum[3*i+2] += w*vectors[3*j+2];
  }
  for (let i=0; i<p.count; i++) if (fan[i]===i) v.fromArray(vectors,3*i).normalize().toArray(vectors,3*i);
  for (let k=0; k<index.length; k++) {
    const a = index[k], b = index[k%3===2 ? k-2 : k+1];
    const i = fan[a], j = fan[b], sign = side[a]*side[b];
    if (i===j) continue;
    const dot = sign*vectors[3*i]*vectors[3*j] + vectors[3*i+1]*vectors[3*j+1] + vectors[3*i+2]*vectors[3*j+2];
    if (dot<=.78) continue;
    const dx = p.getX(a)-p.getX(b), dy = p.getY(a)-p.getY(b), dz = p.getZ(a)-p.getZ(b);
    const w = ((dot-.78)/.22)**2 / (1+240*(dx*dx+dy*dy+dz*dz));
    accumulate(i,j,w,sign);
    accumulate(j,i,w,sign);
    if (blend && (blend[i] || blend[j])) edges.push(i,j,w,sign);
  }
  function update(i: number) {
    const a = 3*i;
    v.set(vectors[a]*weight[i]+sum[a],vectors[a+1]*weight[i]+sum[a+1],vectors[a+2]*weight[i]+sum[a+2]);
    v.normalize().toArray(vectors,a);
    sum[a] = sum[a+1] = sum[a+2] = 0;
  }
  for (let i=0; i<p.count; i++) if (fan[i]===i) update(i);
  // Extra passes only around the lamps and folds. Fade the diffusion out over
  // the surrounding shoulder, keeping the original edge weights fixed.
  if (blend) {
    for (const i of active) weight[i] /= Math.max(.001,blend[i]);
    for (let pass=0; pass<15; pass++) {
      for (let k=0; k<edges.length; k+=4) {
        const i=edges[k], j=edges[k+1], w=edges[k+2], sign=edges[k+3];
        if (blend[i]) accumulate(i,j,w,sign);
        if (blend[j]) accumulate(j,i,w,sign);
      }
      for (const i of active) update(i);
    }
  }
  for (let i=0; i<p.count; i++) {
    const a = 3*fan[i];
    n.setXYZ(i,side[i]*vectors[a],vectors[a+1],vectors[a+2]);
  }
  n.needsUpdate = true;
}

// Find the outer ends of the real light assemblies in body-local space.
// Average the last 60 mm to avoid following a lone tip or a centre brake lamp.
function lampTips(body: THREE.Object3D) {
  const tips: THREE.Vector3[] = [];
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh) || !['Daylight','Beam','Amber DRL','Brake'].includes(mesh.material.name)) continue;
    const p = mesh.geometry.attributes.position;
    const end = mesh.material.name === 'Brake' ? 1 : -1;
    let outer = 0;
    for (let i=0; i<p.count; i++) if (end*p.getZ(i)>1.1) outer = Math.max(outer,Math.abs(p.getX(i)));
    if (outer<.4) continue;
    const tip = new THREE.Vector3();
    let count = 0;
    for (let i=0; i<p.count; i++) {
      const x = Math.abs(p.getX(i));
      if (x<outer-.06 || end*p.getZ(i)<=1.1) continue;
      tip.x += x;
      tip.y += p.getY(i);
      tip.z += p.getZ(i);
      count++;
    }
    tips.push(tip.divideScalar(count));
  }
  return tips;
}

export function finishCoachwork(body: THREE.Object3D, id: string) {
  const tips = lampTips(body);
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const name = mesh.material.name;
    const paint = name === 'Paint_'+id;
    const liner = name === 'Graphite' || name === 'Smoked' || name === 'Recess' || name === 'Forged';
    if (!paint && !liner) continue;
    const p = mesh.geometry.attributes.position;
    const blend = paint ? new Float32Array(p.count) : undefined;
    // A lighter reflection pass at unmodified lamp shoulders. Never move
    // paint solely on the basis of proximity to a light.
    if (blend) for (const tip of tips) {
      for (let i=0; i<p.count; i++) {
        const dz = p.getZ(i)-tip.z;
        if (Math.abs(dz)>.3) continue;
        const dx = Math.abs(p.getX(i))-tip.x, dy = p.getY(i)-tip.y;
        const t = 1 - (dx*dx+dz*dz)/.09 - dy*dy/.04;
        if (t>0) blend[i] = Math.max(blend[i], .32*t*t);
      }
    }
    for (const patch of [front[id],rear[id]]) {
      if (patch) supportWing(mesh.geometry, body.position.y, patch, blend);
    }
    if (paint) finishPaintNormals(mesh.geometry, blend);
  }
}
