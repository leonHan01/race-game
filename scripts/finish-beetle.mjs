// Offline finishing pass after exporting mf01bug from Blender.
// node scripts/finish-beetle.mjs <fresh mf01bug.glb> <finished mf01bug.glb>
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';

const [, , input, output] = process.argv;
const bytes = readFileSync(input);
const offset = 20 + bytes.readUInt32LE(12);
const doc = JSON.parse(bytes.toString('utf8', 20, offset));
const body = doc.nodes.find(n => n.name === 'mf01bug_body');
assert(body && !body.extras.beetleFinish, 'Expected a fresh MF-01X Beetle export');
const bin = bytes.subarray(offset + 8);

const chunks = doc.bufferViews.map(v => bin.subarray(v.byteOffset, v.byteOffset+v.byteLength));

function stream(id, Type, size) {
  const a = doc.accessors[id], view = doc.bufferViews[a.bufferView];
  assert(!a.byteOffset && view.byteLength === a.count * size * Type.BYTES_PER_ELEMENT);
  return new Type(bin.buffer, bin.byteOffset + view.byteOffset, a.count * size);
}

// Weld only for the fitting pass. Every split in the packed model retains its
// own paint, cavity shading and hard edges on the inside of the panels.
function topology(positions, index) {
  const points = new Map(), vertices = [];
  for (let i = 0; i < positions.length / 3; i++) {
    const p = new Vector3().fromArray(positions, 3*i);
    const key = p.toArray().join();
    if (!points.has(key)) points.set(key, {p, source:p.clone(), near:new Map(), copies:[]});
    const v = points.get(key);
    vertices.push(v);
    v.copies.push(i);
  }
  for (let i = 0; i < index.length; i++) {
    const a = vertices[index[i]], b = vertices[index[i%3 === 2 ? i-2 : i+1]];
    for (const [u,v] of [[a,b],[b,a]]) u.near.set(v, (u.near.get(v) ?? 0)+1);
  }
  const panels = [];
  for (const v of points.values()) {
    if (v.panel) continue;
    const panel = new Set([v]);
    for (const u of panel) {
      u.panel = panel;
      for (const w of u.near.keys()) panel.add(w);
    }
    panels.push(panel);
  }
  return {panels:panels.sort((a,b) => b.size-a.size)};
}

const fade = MathUtils.smoothstep;
// The rear flange is wider. Preserve its inner edge, with a regular
// offset to the outer bead across the crown of the rear wheel.
function rearArch(v) {
  const {x,y,z} = v.source;
  const t = Math.atan2(z-1.195,y);
  const lip = .389 - .028*t*t;
  const height = Math.hypot(y,z-1.195) - lip;
  const weight = fade(Math.abs(x),.757,.776) * (1-fade(height,.013,.043)) *
    (1-fade(Math.abs(t),.57,.94));
  if (!weight) return;
  const outer = Math.abs(x)>.796;
  const rise = outer ? Math.max(0,height-.008) : .002;
  const width = outer ? .819-.011*t*t-.35*rise : .777;
  v.p.x = MathUtils.lerp(v.p.x,Math.sign(x)*width,weight);
  v.p.y = MathUtils.lerp(v.p.y,(lip+rise)*Math.cos(t),weight);
  v.p.z = MathUtils.lerp(v.p.z,(lip+rise)*Math.sin(t)+1.195,weight);
  if (outer) v.lip = {weight,t,rise};
}

// Fit collapsed triangles at the front of the shell in axle coordinates.
function arch(v) {
  if (v.source.z > 0) return rearArch(v);
  const {x,y,z} = v.source;
  const radius = Math.hypot(y,z+1.195);
  const t = Math.atan2(z+1.195,y);
  const lip = .398 - .023*t*t;
  const weight = fade(Math.abs(x),.76,.778) * (1-fade(radius-lip,.013,.048)) *
    fade(t,-.92,-.55) * (1-fade(t,.85,1.16));
  if (!weight) return;
  const crown = .814 - .036*Math.min(0,t+.23)**2;
  const outer = Math.abs(x) > .783;
  const rise = outer ? Math.max(0, radius - lip - .006) : .002;
  const r = lip + rise;
  const width = outer ? crown - .50*rise : crown - .036;
  v.p.x = MathUtils.lerp(v.p.x,Math.sign(x)*width,weight);
  v.p.y = MathUtils.lerp(v.p.y,r*Math.cos(t),weight);
  v.p.z = MathUtils.lerp(v.p.z,r*Math.sin(t)-1.195,weight);
  if (outer) v.lip = {weight,t,rise};
}

// Restore the belt line under the door glass. The decimated outer sheet
// dives into the inner door at the rear of the window ledge.
function door(v) {
  const {x,y,z} = v.source;
  if (y < .61 || y > .70 || z < 0 || z > .32 || Math.abs(x)<.675) return;
  const weight = fade(z,0,.09)*(1-fade(z,.22,.32))*fade(y,.61,.655);
  const target = .710 + .065*z - .065*z*z - .34*(y-.65);
  if (Math.abs(x) < target-.02 && (z>.18 || y<.657 || y>.682)) return;
  v.p.x = MathUtils.lerp(v.p.x,Math.sign(x)*target,weight);
  v.ledge = weight;
}

function fair(panel, adjust) {
  for (const v of panel) {
    v.rim = [...v.near].filter(([,count]) => count === 1).map(([u]) => u);
  }
  // Limit travel near the glass, bonnet and door gaps. Relax open edges
  // along the contour only, so they don't retreat from the glazing.
  for (let pass = 0; pass < 6; pass++) {
    for (const v of panel) {
      const {x,y,z} = v.source;
      const wing = adjust === arch && Math.abs(z) > .8 && Math.abs(x) > .57 && y < .55;
      const travel = wing ? .006 : .0018;
      const sum = new Vector3();
      let total = 0;
      for (const u of v.rim.length ? v.rim : v.near.keys()) {
        const w = 1 / Math.max(.003, v.p.distanceTo(u.p));
        sum.addScaledVector(u.p,w);
        total += w;
      }
      v.next = v.p.clone().lerp(sum.divideScalar(total), .42)
        .sub(v.source).clampLength(0, travel).add(v.source);
    }
    for (const v of panel) v.p.copy(v.next);
  }
  if (adjust) for (const v of panel) adjust(v);
}

// Fit normals from the local sheet, weighting samples by triangle area.
// Use the original facing to keep the reverse side and inner folds separate.
function normalsFor(panel, normals) {
  const samples = [];
  for (const v of panel) {
    for (const i of v.copies) {
      const n = new Vector3().fromArray(normals,4*i).normalize();
      samples.push({v,i,n,area:0});
    }
  }
  return samples;
}

function finish(prim, paint) {
  const {POSITION, NORMAL} = prim.attributes;
  const positions = stream(POSITION, Float32Array,3);
  const normals = stream(NORMAL, Int16Array,4);
  const ids = stream(prim.indices, Uint16Array,1);
  const {panels} = topology(positions,ids);
  // Shell, doors and engine lid, or the two black bonnet skins. The lamps,
  // auxiliary covers, grilles and lettering are independent components.
  const selected = panels.slice(0,paint ? 4 : 2);
  const corners = [];
  for (const [i,panel] of selected.entries()) {
    fair(panel, paint && [arch, door, door][i]);
    for (const s of normalsFor(panel,normals)) {
      corners[s.i] = s;
      s.v.p.toArray(positions,3*s.i);
    }
  }
  for (let i = 0; i < ids.length; i+=3) {
    const a = corners[ids[i]], b = corners[ids[i+1]], c = corners[ids[i+2]];
    if (!a) continue;
    const cross = new Vector3().subVectors(b.v.p,a.v.p).cross(new Vector3().subVectors(c.v.p,a.v.p));
    const area = cross.length();
    for (const s of [a,b,c]) s.area += area;
    // Faces that used to point down into the arch now sit on the outer lip.
    if (a.v.lip && b.v.lip && c.v.lip) {
      for (const s of [a,b,c]) s.outer = true;
    }
  }
  for (const s of corners) {
    if (!s) continue;
    const v = s.v, sum = new Vector3();
    const nearby = new Set([v]);
    const radius = .078;
    for (const u of nearby) {
      const d = u.p.distanceToSquared(v.p);
      if (d > radius**2) continue;
      for (const w of u.near.keys()) nearby.add(w);
      for (const j of u.copies) {
        const other = corners[j];
        const dot = s.n.dot(other.n);
        if (dot < .42) continue;
        const weight = Math.exp(-d/.002) * fade(dot,.42,.76) * Math.min(.004,other.area);
        sum.addScaledVector(other.n,weight);
      }
    }
    if (!sum.lengthSq()) continue;
    const n = sum.normalize();
    const {x,y,z} = v.p;
    if (v.lip) {
      const {weight,t,rise} = v.lip;
      const slope = z < 0 ? .40 + 6*rise : .32 + 4.5*rise;
      const target = new Vector3(Math.sign(x),slope*Math.cos(t),slope*Math.sin(t) -
        (z < 0 ? .16*Math.min(0,t+.23) : 0)).normalize();
      if (s.outer || target.dot(n) > .18) n.lerp(target, weight).normalize();
    }
    if (v.ledge && n.x * x > 0) {
      n.lerp(new Vector3(Math.sign(x),.34,.13*z-.065).normalize(),v.ledge).normalize();
    }
    if (paint && y < 0 && Math.abs(x) > .734 && Math.abs(z) < .75 && Math.abs(n.x) > .64) {
      const sill = new Vector3(Math.sign(x),.14 + 6*(y+.055),0).normalize();
      n.lerp(sill,(1-fade(Math.abs(z),.54,.75))*(1-fade(y,-.02,0))).normalize();
    }
    for (let k=0;k<3;k++) normals[4*s.i+k] = Math.round(32767*n.getComponent(k));
  }
  // Isolated reversed faces in this double-sided asset have their own
  // normal copies. Match their reflections to the adjacent skin, retaining
  // the sign required for back-face shading.
  for (const panel of selected) for (const v of panel) {
    if (v.copies.length<2) continue;
    const samples = v.copies.map(i => ({
      i, area:corners[i].area, n:new Vector3().fromArray(normals,4*i).normalize()
    })).sort((a,b) => b.area-a.area);
    for (const [j,s] of samples.entries()) {
      const match = samples.slice(0,j).find(u => Math.abs(u.n.dot(s.n))>.965);
      if (!match) continue;
      const sign = Math.sign(match.n.dot(s.n));
      s.n.copy(match.n).multiplyScalar(sign);
      for (let k=0;k<3;k++) normals[4*s.i+k] = Math.round(32767*s.n.getComponent(k));
    }
  }
  // A handful of thin triangles invert during fitting. Keep winding aligned
  // with the outward normals for double-sided lighting.
  const normal = new Vector3(), splits = [];
  for (let i=0;i<ids.length;i+=3) {
    const a = corners[ids[i]], b = corners[ids[i+1]], c = corners[ids[i+2]];
    if (!a) continue;
    const face = new Vector3().subVectors(b.v.p,a.v.p).cross(new Vector3().subVectors(c.v.p,a.v.p));
    const facing = j => normal.fromArray(normals,4*j).dot(face);
    if (facing(a.i)+facing(b.i)+facing(c.i) < 0) {
      [ids[i+1],ids[i+2]] = [ids[i+2],ids[i+1]];
      face.negate();
    }
    // The rolled edge needs a separate normal on its underside.
    for (let k=i;k<i+3;k++) {
      if (facing(ids[k]) < 0) splits.push({k,face:face.clone().normalize()});
    }
  }
  if (paint) completeShell(prim,panels[0],normals,splits);
  else assert.equal(splits.length,0);
  const a = doc.accessors[POSITION];
  for (let k=0;k<3;k++) {
    const values = positions.filter((_,i) => i%3 === k);
    a.min[k] = Math.min(...values);
    a.max[k] = Math.max(...values);
  }
}

// The donor has a rectangular opening below the rear window. Bridge its
// existing perimeter without covering the row of vents immediately below.
function closeRearPanel(shell, normals, pos, norm, color, index) {
  const centre = [...shell].find(({p}) => Math.abs(p.x)<.005 && Math.abs(p.y-.764)<.004 && p.z>1.49);
  assert(centre);
  const ring = new Set([centre]);
  for (const v of ring) {
    assert.equal(v.rim.length,2);
    for (const u of v.rim) ring.add(u);
  }

  const byX = (a,b) => a.p.x-b.p.x;
  const lower = [...ring].filter(v => v.p.y < .77).sort(byX);
  const upper = [...ring].filter(v => v.p.y > .84).sort(byX);
  const middle = [...ring].filter(v => v.p.y >= .77 && v.p.y <= .84);
  assert.deepEqual([lower.length,upper.length,middle.length],[13,15,4]);
  const normal = p => new Vector3(1.03*p.x, .88 + (p.y-.76)*2, 1).normalize();
  function edge(v) {
    const n = normal(v.p);
    const j = v.copies.find(i => new Vector3().fromArray(normals,4*i).dot(n) > 15000);
    assert(j !== undefined);
    n.toArray().forEach((x,k) => normals[4*j+k] = Math.round(x*32767));
    return j;
  }
  let previous = lower.map(edge);
  const top = upper.map(edge);
  for (let row=1;row<=2;row++) {
    const ends = middle.filter(v => (v.p.y < .80) === (row === 1)).sort(byX);
    const current = [edge(ends[0])];
    for (let k=1;k<lower.length-1;k++) {
      const p = lower[k].p.clone().lerp(upper[k+1].p,row/3);
      p.z += .002;
      current.push(normals.length/4 + pos.length/3);
      pos.push(...p.toArray());
      norm.push(...normal(p).toArray().map(x=>Math.round(x*32767)),0);
      color.push(244,244,244,255);
    }
    current.push(edge(ends[1]));
    for (let k=1;k<current.length;k++) {
      index.push(previous[k-1],previous[k],current[k],previous[k-1],current[k],current[k-1]);
    }
    previous = current;
  }
  // The window side has one extra vertex on each half.
  for (let k=0;k<previous.length-1;k++) {
    const j = k + (k>=5 ? 1 : 0) + (k>=7 ? 1 : 0);
    index.push(previous[k],previous[k+1],top[j+1],previous[k],top[j+1],top[j]);
    if (k===4 || k===6) index.push(previous[k+1],top[j+2],top[j+1]);
  }
}

// Rebuild the continuous pressed rain channel over each side window. The
// exported door and roof flanges stop short of one another in several places.
// Stations are [half width, height above axle, longitudinal position] in mm.
function completeShell(prim,shell,normals,splits) {
  const path = new CatmullRomCurve3([
    [592,881,-425],[598,938,-379],[597,977,-335],[596,998,-285],
    [599,1012,-235],[604,1022,-183],[609,1032,-102],[612,1045,0],
    [619,1052,150],[625,1055,320],[627,1051,450],[620,1038,575],
    [619,1016,695],[618,982,800],[616,938,897],[619,885,980],[603,844,1036]
  ].map(p => new Vector3(...p).multiplyScalar(.001)));
  const pos = [], norm = [], color = [], index = [];
  closeRearPanel(shell,normals,pos,norm,color,index);
  const section = [[-.037,0],[-.004,0],[0,.004],[-.001,.011],[-.012,.023],[-.043,.041]];
  const count = section.length;
  const first = doc.accessors[prim.attributes.POSITION].count;
  for (const side of [-1,1]) {
    for (let i=0;i<=64;i++) {
      const centre = path.getPointAt(i/64), tangent = path.getTangentAt(i/64);
      const rise = new Vector3(0,tangent.z,-tangent.y).normalize();
      for (const [k,[dx,dy]] of section.entries()) {
        const p = centre.clone().addScaledVector(rise,dy);
        p.x = side*(p.x + dx);
        const before = section[Math.max(0,k-1)], after = section[Math.min(count-1,k+1)];
        const across = rise.clone().multiplyScalar(after[1]-before[1]);
        across.x = after[0]-before[0];
        const n = across.cross(tangent).normalize();
        n.x *= side;
        const j = first + pos.length/3;
        pos.push(...p.toArray());
        norm.push(...n.toArray().map(x=>Math.round(32767*x)),0);
        color.push(244,244,244,255);
        if (i && k) {
          const a = j-count-1, b = j-count, c = j-1;
          if (side>0) index.push(a,b,j,a,j,c);
          else index.push(a,j,b,a,c,j);
        }
      }
    }
  }
  const ids = stream(prim.indices,Uint16Array,1);
  const positions = stream(prim.attributes.POSITION,Float32Array,3);
  const colors = stream(prim.attributes.COLOR_0,Uint8Array,4);
  for (const {k,face} of splits) {
    const j = ids[k];
    ids[k] = first + pos.length/3;
    pos.push(...positions.subarray(3*j,3*j+3));
    norm.push(...face.toArray().map(x=>Math.round(32767*x)),0);
    color.push(...colors.subarray(4*j,4*j+4));
  }
  for (const [id,extra,size] of [
    [prim.attributes.POSITION,new Float32Array(pos),3],
    [prim.attributes.NORMAL,new Int16Array(norm),4],
    [prim.attributes.COLOR_0,new Uint8Array(color),4],
    [prim.indices,new Uint16Array(index),1],
  ]) {
    const a = doc.accessors[id];
    chunks[a.bufferView] = Buffer.concat([chunks[a.bufferView],Buffer.from(extra.buffer)]);
    a.count += extra.length/size;
  }
}

for (const name of ['Paint_mf01bug','Pearl black']) {
  const prim = doc.meshes[body.mesh].primitives.find(p => doc.materials[p.material].name === name);
  finish(prim, name === 'Paint_mf01bug');
}
body.extras.beetleFinish = true;
let length = 0;
for (const [i,chunk] of chunks.entries()) {
  const view = doc.bufferViews[i];
  view.byteOffset = length;
  view.byteLength = chunk.length;
  if (chunk.length % 4) chunks[i] = Buffer.concat([chunk,Buffer.alloc(4-chunk.length%4)]);
  length += chunks[i].length;
}
doc.buffers[0].byteLength = length;
const json = Buffer.from(JSON.stringify(doc));
const header = Buffer.alloc(20 + Math.ceil(json.length/4)*4, 32);
bytes.copy(header,0,0,20);
header.writeUInt32LE(header.length + 8 + length,8);
header.writeUInt32LE(header.length - 20,12);
json.copy(header,20);
const binaryHeader = bytes.subarray(offset,offset+8);
binaryHeader.writeUInt32LE(length);
writeFileSync(output,Buffer.concat([header,binaryHeader,...chunks]));
