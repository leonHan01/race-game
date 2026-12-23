import * as THREE from 'three';
import { fairWingSurface } from './wing-surface';
import { blendReturns } from './bumper-surface';
import { bumperPatches } from './bumper-patches';

// Measured in the axle frame, before the independent roof fit. The second
// triple is the support across the wing, vertically and through the panel.
// A compact support keeps the lenses, wheel lips and vent openings fixed.
type Patch = [x: number, y: number, z: number, span: number, height: number, depth: number, lift: number, axis?: 'up'];
const front: Partial<Record<string, Patch>> = {
  model3:       [799, 690, -1899, 112, 138, 123, 19],
  mega:         [832, 738, -2245, 146, 142, 136, 19],
  su7:          [789, 755, -2093, 125, 102, 120,  6],
  a7:           [947, 639, -1781, 143, 103, 127,  7],
  a6l:          [935, 683, -1864, 142, 110, 128,  6],
  veyron:       [838, 617, -1844, 130, 120, 112,  9],
  m4:           [803, 713, -1973, 127, 104, 104,  9],
  m4clubsport:  [863, 731, -1918, 163, 183, 153, 29],
  g6:           [809, 850, -1970, 137, 104, 131, 17],
  p7:           [832, 671, -2066, 140,  97, 130, 17.8],
  huracan:      [849, 522, -1947, 137, 120, 128, 12],
  gt3rs:        [783, 493, -1892, 127, 116, 113,  9],
  gt3r:         [875, 500, -1907, 121, 109, 115,  6],
  sl300:        [811, 667, -1594, 136, 115, 122,  7],
  laurel:       [781, 507, -1720, 130, 152, 133, 28],
  f296:         [921, 584, -1994, 164, 119, 143,  6],
  z4gt3:        [887, 634, -1854, 143, 100, 123, 4],
  senna:        [846, 539, -2024, 163, 121, 143, 18],
  mustanggt3:   [880, 557, -2107, 146, 104, 132, 16],
  nismogt3:     [970, 607, -1929, 126, 112, 118, 10],
  fvision:      [948, 546, -2016, 119, 114, 120, 17],
  missionx:     [864, 554, -2006, 138, 112, 132, 13],
  z06gt3:       [918, 602, -2067, 145, 107, 128,  8],
  vantagegt3:   [910, 679, -1916, 158, 116, 142, 15],
  c7gt3r:       [914, 588, -1944, 142, 110, 127, 10],
  scg003c:      [887, 607, -1958, 145, 116, 129, 13],
  mcgt3:        [910, 630, -2047, 148, 110, 136, 13],
  vipergt3r:    [889, 638, -1917, 139, 101, 123,  9],
  f488gt3:      [884, 584, -1973, 141, 108, 129,  9],
  oryx:         [788, 746, -1965, 111, 129, 143, 43],
};
const rear: Partial<Record<string, Patch>> = {
  p1:           [848, 751,  1798, 159, 146, 146, 12],
  mega:         [890, 1009,  2336, 180, 114, 158, 31],
  g6:           [765, 1156,  2038, 142, 119, 133,  6, 'up'],
  p911:         [819, 645,  1772, 121, 179, 121, 14],
  grsupra:      [746, 930,  1817, 141, 120, 148,  6, 'up'],
};

// Lower returns measured separately from the lamp brows. Tune the span
// along the bumper and its vertical reach independently of the lens.
const r35Bumpers: Patch[] = [[ 880,  455, -1894, 115, 221, 115, 11], [ 714,  680,  2222, 135, 182, 155, 27], [ 571,  639,  2255, 110, 151, 129, 10]];
const bumper: Partial<Record<string, Patch[]>> = {
  model3:      [[ 798,  622, -1982, 132,  99, 116,  6], [ 660,  481,  2267, 183, 108, 141,  7]],
  su7:         [[ 970,  643, -1817, 164, 112, 130,  8], [ 701,  644,  2380, 193, 110, 148, 14]],
  su7ultra:    [[ 682,  570,  2418, 209, 107, 162, 30]],
  p7:          [[ 643,  576,  2435, 163, 113, 151, 30], [ 624,  641,  2430, 148,  78, 130,  8.5]],
  a7:          [[ 944,  541, -1838, 142, 102, 125,  6], [ 718,  626,  2385, 215, 108, 152, 18]],
  m4:          [[ 752,  597,  2285, 226, 145, 150, 10]],
  amggt:       [[ 754,  483,  2098, 234, 116, 155, 22]],
  p911:        [[ 724,  490, -1991, 107, 134, 141, 33], [ 657,  498,  2114, 176, 111, 139, 11]],
  gtr:         r35Bumpers,
  r35zero:     r35Bumpers,
  f458:        [[ 743,  665,  1946, 124, 146, 143, 26]],
  veyron:      [[ 939,  401, -1848, 119, 134, 112,  7]],
  chiron:      [[ 814,  451, -2010, 216, 132, 149, 20], [ 700,  382, -2046, 130, 112, 124,  7]],
  rx7fd:       [[ 815,  349, -1709, 154, 107, 130,  6], [ 531,  597,  2068, 189,  77, 149, 27], [ 665,  598,  2020, 165,  77, 127, 13], [ 769,  599,  1902, 135, 108, 130, 13]],
  quartz:      [[ 609,  574,  1785, 205, 142, 149,  8]],
  spire:       [[ 761,  540,  1834, 146, 104, 123,  6]],
  gt3rs:       [[ 857,  307, -1833, 121, 117, 110,  7], [ 683,  643,  2157, 193, 106, 154, 29]],
  gt3r:        [[ 737,  649,  2183, 173, 107, 144, 18]],
  m4clubsport: [[1028,  571,  2076, 165, 111, 135,  9]],
  a3sport:     [[ 649,  617,  1986, 174,  97, 139,  6], [ 646,  472,  1996, 171,  98, 133,  6]],
  m4gt3:       [[ 864,  559,  2258, 259, 113, 168, 18], [ 972,  559,  2146, 150, 110, 129, 10]],
  m4pixel:     [[ 901,  549,  2098, 216, 113, 161, 17]],
  m4gaha:      [[ 883,  524,  2071, 302, 116, 185, 31]],
  nismogt3:    [[ 775,  664,  2240, 122, 126, 146, 26]],
  grsupra:     [[ 741,  573,  1994, 147,  99, 118,  5], [ 913,  562,  1572, 137, 128, 119,  6]],
  kz1r:        [[ 876,  623, -1878, 144, 112, 132,  9]],
  vipergt3r:   [[ 656,  551,  2069, 157, 103, 123,  5]],
  aero:        [[ 657,  875,  2318, 160, 104, 128,  5]],
  g6:          [[ 925,  553, -1875, 143, 114, 112,  4]],
  p1:          [[ 764,  511, -2005, 182, 107, 147, 13], [ 880,  313,  1814, 116, 114, 107, 17]],
  senna:       [[ 709,  386,  2157, 162, 114, 143, 15]],
  r8lms:       [[ 997,  525, -1766, 139, 114, 124,  7]],
  oryx:        [[ 840,  804, -1909, 105, 126, 122, 24], [ 863,  894, -1831, 117, 128, 128, 36]],
};

// Move all coincident parts together, including the black liner around the
// M4 lamps. The value, slope and curvature vanish at the ellipsoid boundary.
function supportWing(g: THREE.BufferGeometry, origin: number, patch: Patch, blend?: Float32Array) {
  const [x,y,z,w,h,d,lift,axis] = patch;
  // On a nearly horizontal deck, pushing towards the bumper shears the
  // shoulder. Lift the deck along the vertical instead.
  const vertical = axis === 'up';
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
    const push = lift*t*t*t/1000;
    if (vertical) p.setY(i, p.getY(i)+push);
    else p.setXYZ(i, p.getX(i)+side*r*push, p.getY(i), p.getZ(i)+end*r*push);
    // Inverse transpose of the displacement along the chosen axis.
    normal.fromBufferAttribute(n,i);
    const slope = -6*lift*t*t;
    const along = vertical ? normal.y : r*(side*normal.x+end*normal.z);
    const amount = slope*along/(1+slope*(vertical ? b/h : c/d));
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
export function finishPaintNormals(g: THREE.BufferGeometry, blend?: Float32Array,
  broad: readonly [front: boolean, rear: boolean] = [true,true]) {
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
    if (dot<=.62) continue;
    const dx = p.getX(a)-p.getX(b), dy = p.getY(a)-p.getY(b), dz = p.getZ(a)-p.getZ(b);
    const zone = blend && broad[p.getZ(i)<0 ? 0 : 1] ? Math.min(blend[i],blend[j]) : 0;
    const base = (Math.max(0,dot-.78)/.22)**2;
    const alignment = THREE.MathUtils.lerp(base,THREE.MathUtils.smoothstep(dot,.62,.97),zone);
    if (!alignment) continue;
    const w = alignment / (1+240*(dx*dx+dy*dy+dz*dz));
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
    for (const i of active) {
      const gain = broad[p.getZ(i)<0 ? 0 : 1] ? 1.45 : 1;
      weight[i] /= Math.max(.001,gain*blend[i]);
    }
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

// The inserts and bright edging on these tunnels follow the floor. Other
// cars use the same materials on separately mounted low exhaust outlets.
const rearTunnels = new Set([
  'fvision','fvision75','jaguarsv','missionx']);

// Measure the bumper on the assembled shell. A model's overall length can
// include the wing, which is a poor datum for the rear edge of the floor.
function seatRearFloor(body: THREE.Object3D, id: string) {
  const floor: THREE.BufferGeometry[] = [];
  let lip = -Infinity, fascia = -Infinity;
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const name = mesh.material.name;
    const panel = name === 'Paint_'+id || name === 'Graphite' || name === 'Forged' ||
      name === 'Diffuser lime' || (id === 'nismogt3' && name === 'Recovery red');
    if (panel || name === 'Brake' || name === 'Garnet lens' ||
        (rearTunnels.has(id) && (name === 'Recess' || name === 'Bright rim'))) {
      floor.push(mesh.geometry);
    }
    const p = mesh.geometry.attributes.position;
    for (let i=0; i<p.count; i++) {
      const z = p.getZ(i);
      if (z<1.4) continue;
      const y = body.position.y+p.getY(i);
      if (panel && y<=.21) lip = Math.max(lip,z);
      if (y>=.34 && y<=.75) fascia = Math.max(fascia,z);
    }
  }
  if (lip<=fascia || !Number.isFinite(fascia)) return;
  // Keep a small reveal under the bumper. Blend over the last 20 cm
  // without flattening the vanes or moving separate exhaust fittings.
  const inset = Math.min(.055,lip-fascia+.005);
  const normal = new THREE.Vector3();
  for (const g of floor) {
    const {position:p, normal:n} = g.attributes;
    let changed = false;
    for (let i=0; i<p.count; i++) {
      const z = p.getZ(i), y = body.position.y+p.getY(i);
      if (z<=lip-.20 || y>=.31) continue;
      const u = Math.min(1,1+(z-lip)/.20), v = Math.min(1,(.31-y)/.10);
      const aft = u*u*(3-2*u), low = v*v*(3-2*v);
      p.setZ(i,z-inset*aft*low);
      normal.fromBufferAttribute(n,i);
      normal.z /= 1-inset*low*6*u*(1-u)/.20;
      normal.y -= normal.z*inset*aft*6*v*(1-v)/.10;
      normal.normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
      changed = true;
    }
    if (changed) {
      p.needsUpdate = n.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  }
}

// Front and rear travel limits (mm) from the four-angle wing review.
// Unlisted shells and fixed ends receive reflection blending only.
// Deep bezels, thin lips and lamp frames must keep their original outline.
const wingTravel: Partial<Record<string, [number, number]>> = {
  model3: [6,6], su7: [6,6], su7ultra: [0,4], g6: [6,6], mega: [6,6],
  p7: [6,6], a6l: [6,6], a7: [6,6], m4: [6,6],
  amggt: [6,6], p911: [0,2], gtr: [6,3], r35zero: [6,3], f458: [6,0],
  aventador: [6,5], p1: [6,6], veyron: [0,6], jesko: [6,6], jeskoabsolut: [6,0],
  huayra: [6,0], rx7fd: [0,4], sesto: [6,4], cayman: [6,0],
  turbo930: [0,6], m570s: [4,0], chisel: [6,6],
  quartz: [6,6], clipper: [6,6], spire: [6,6], gt3rs: [6,6], gt3r: [5,0],
  m4clubsport: [6,0], huracan: [6,6], f296: [5,0], senna: [6,6], a3sport: [0,6],
  m4gt3: [6,0], m4pixel: [6,0], m4gaha: [4,0], nismogt3: [0,1.5],
  fvision75: [0,6], jaguarsv: [0,6], missionx: [0,6],
  fvision: [6,6], vantagegt3: [6,0],
  grsupra: [6,6], kz1r: [1,0], exigegt3: [6,0],
  c7gt3r: [6,6], scg003c: [6,0], venturigt3: [6,0], vipergt3r: [6,0],
  f488gt3: [5,0], morgangt3: [0,6], svj: [0,6], s13drift: [6,0],
  defender: [5,0], oryx: [1.5,1], aero: [6,0], ridge: [5,0],
};

// Keep the short falloff at discrete lamp pods, full-width louvers and
// separate fenders. Extending it would bend a highlight across a hard edge.
const shortNose = new Set([
  'chiron','rx7fd','centenario','laurel','mammoth','g63','bronco',
  'broncor','jimny','titan','lynx','fennec','scorpion','behemoth','strata',
]);
const shortTail = new Set([
  'chiron','huayra','p918','nsx90','sl300','amgone','one1','countach',
  's13drift','wrangler','wrangler318','bronco','mantis','viper','scorpion',
  'raptor','gecko','behemoth','cobra','atlas',
]);

export function finishCoachwork(body: THREE.Object3D, id: string, asset = id) {
  // The imported LMGT3 shell already includes its bumper returns and light pockets.
  if (body.userData.sartheGT3 || body.userData.ccRoad || body.userData.source === 'SartheAtlas M4 LMGT3 Evo') return;
  const returns = bumperPatches[asset];
  const broad = [!shortNose.has(asset),!shortTail.has(asset)] as const;
  const tips = lampTips(body);
  const lower = bumper[asset] ?? [];
  const patches = [front[id],rear[id],...lower];
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const name = mesh.material.name;
    const paint = name === 'Paint_'+id;
    // The boot shut line and brightwork sit just above the bumper skin.
    // Carry them through the same bend so the paint cannot swallow them.
    if (name === 'Satin trim' || name === 'Polished chrome') {
      for (const patch of lower) supportWing(mesh.geometry, body.position.y, patch);
      if (returns) blendReturns(mesh.geometry, body.position.y, returns);
      continue;
    }
    const liner = name === 'Graphite' || name === 'Smoked' || name === 'Recess' || name === 'Forged';
    if (!paint && !liner) continue;
    const p = mesh.geometry.attributes.position;
    const blend = paint ? new Float32Array(p.count) : undefined;
    // Follow the lamp tips into the wing and down the bumper.
    if (blend) for (const tip of tips) {
      const wide = broad[tip.z<0 ? 0 : 1];
      for (let i=0; i<p.count; i++) {
        const dz = p.getZ(i)-tip.z;
        if (Math.abs(dz)>.48) continue;
        const dx = Math.abs(p.getX(i))-tip.x, dy = p.getY(i)-tip.y;
        const t = wide
          ? 1 - dx*dx/.16 - dz*dz/.2304 - dy*dy/(dy<0 ? .16 : .09)
          : 1 - (dx*dx+dz*dz)/.09 - dy*dy/(dy<0 ? .1024 : .04);
        if (t>0) blend[i] = Math.max(blend[i], wide ? t*t*(3-2*t) : .32*t*t);
      }
    }
    for (const patch of patches) {
      if (patch) supportWing(mesh.geometry, body.position.y, patch, blend);
    }
    if (blend) {
      const travel = wingTravel[asset];
      if (travel) fairWingSurface(mesh.geometry, blend, travel);
    }
    if (returns) blendReturns(mesh.geometry, body.position.y, returns, blend);
    if (blend) finishPaintNormals(mesh.geometry, blend, broad);
  }
  seatRearFloor(body,id);
}
