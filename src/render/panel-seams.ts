import * as THREE from 'three';

type Corner = { offset:number; source:THREE.Vector3; left:THREE.Vector3; right:THREE.Vector3; n:THREE.Vector3; area:number };
function shareEdge(a:Corner,b:Corner) {
  return a.left===b.right || a.right===b.left || a.left===b.left || a.right===b.right;
}
const tolerance=Math.cos(THREE.MathUtils.degToRad(1));

// Each shallow, connected patch has one normal at this position. A bevel
// can lead back to the other side of the same crease, so don't use a
// chain of moderately bent faces as evidence that they are all smooth.
function normalFans(corners: Corner[]) {
  const pending=corners.slice(), fans: Corner[][]=[];
  while (pending.length) {
    const fan=[pending.pop()!];
    for (const a of fan) {
      for (let j=pending.length-1;j>=0;j--) {
        const b=pending[j];
        if (shareEdge(a,b) && a.n.dot(b.n)>=.96) fan.push(...pending.splice(j,1));
      }
    }
    fans.push(fan);
  }
  return fans;
}

type Limit = {a:THREE.Vector3; b:THREE.Vector3; max:number; fixed?:boolean; crease?:THREE.Vector3};
function constrain({a,b,max,fixed,crease}:Limit,delta:THREE.Vector3,relaxed=false) {
  delta.subVectors(a,b);
  if (crease) delta.sub(crease);
  const length=delta.length();
  if (relaxed) max=Math.max(.34,max+.08);
  if (length<=max) return;
  const shift=(max/length-1)*.5;
  a.addScaledVector(delta,fixed?2*shift:shift).normalize();
  if (fixed) return;
  b.addScaledVector(delta,-shift).normalize();
}

type Edge = {pos:THREE.Vector3[]; neg:THREE.Vector3[]};
type Ridge = Edge & {axis:THREE.Vector3; min:number};
function preserveRidges(ridges:Ridge[], strength:number) {
  for (const {pos,neg,axis,min} of ridges) {
    let gap=min*strength;
    for (let i=0;i<pos.length;i++) gap-=pos[i].dot(axis)-neg[i].dot(axis);
    if (gap<=0) continue;
    for (const n of pos) n.addScaledVector(axis,gap/(2*pos.length)).normalize();
    for (const n of neg) n.addScaledVector(axis,-gap/(2*neg.length)).normalize();
  }
}

function preserveShoulders(shoulders:Edge[], delta:THREE.Vector3, max:number) {
  for (const {pos,neg} of shoulders) {
    delta.set(0,0,0);
    for (let i=0;i<pos.length;i++) delta.add(pos[i]).sub(neg[i]);
    const length=delta.length();
    if (length<=max) continue;
    delta.setLength((length-max)/(2*pos.length));
    for (const n of pos) n.sub(delta).normalize();
    for (const n of neg) n.add(delta).normalize();
  }
}

function solve(corners: Corner[][], index:THREE.BufferAttribute, normal:THREE.BufferAttribute|THREE.InterleavedBufferAttribute) {
  const fixes=new Map<number,THREE.Vector3>();
  const boundaries:Limit[]=[],panels:Limit[]=[];
  const faces:{n:THREE.Vector3;target:THREE.Vector3;limit:number}[]=[];
  for (const incident of corners) {
    for (const fan of normalFans(incident)) {
      const target=new THREE.Vector3();
      for (const f of fan) target.addScaledVector(f.source.dot(f.n)<.001 ? f.n : f.source,Math.sqrt(f.area));
      target.normalize();
      for (const f of fan) {
        fixes.set(f.offset,target);
        faces.push({n:f.n,target,limit:f.area>=.002 ? .712 : .005});
      }
    }
    // Keep both sides of an existing crease apart, and both sides of a
    // previously continuous shoulder together. Distances are unit chords.
    for (const [i,x] of incident.entries()) for (let j=0;j<i;j++) {
      const y=incident[j],a=fixes.get(x.offset)!,b=fixes.get(y.offset)!;
      if (a===b || !shareEdge(x,y)) continue;
      const original=x.source.distanceTo(y.source),bend=x.n.distanceTo(y.n);
      if ((x.source.dot(x.n)<0)!==(y.source.dot(y.n)<0)) continue;
      if (bend<1 && original<.12) boundaries.push({a,b,max:original+.025});
      else if (bend>.41 && bend<1.6 && original>=.65*bend && original<1.5*bend) {
        boundaries.push({a,b,max:.32*original,crease:x.source.clone().sub(y.source)});
      }
    }
  }
  // Check both ends of the edge together. At the tip of a crease one
  // end may already be welded through the neighboring shallow faces.
  const edges=new Map<string,{x:Corner;y:Corner}>();
  const shoulders:Edge[]=[];
  const ridges:Ridge[]=[];
  for (const incident of corners) for (const [i,x] of incident.entries()) {
    if (x.area<.00004) continue;
    for (let j=0;j<i;j++) {
      const y=incident[j];
      if (!shareEdge(x,y) || y.area<.00004) continue;
      const bend=x.n.distanceTo(y.n);
      if (bend<.28 || bend>=1.55) continue;
      const key=Math.floor(x.offset/3)+','+Math.floor(y.offset/3);
      const start=edges.get(key);
      if (!start) { edges.set(key,{x,y}); continue; }
      const pos:THREE.Vector3[]=[],neg:THREE.Vector3[]=[];
      const axis=new THREE.Vector3();
      for (const {x:p,y:q} of [start,{x,y}]) {
        const a=fixes.get(p.offset)!,b=fixes.get(q.offset)!;
        if (a!==b) { pos.push(a); neg.push(b); }
        axis.add(p.source).sub(q.source);
      }
      if (!pos.length) continue;
      const length=axis.length();
      if (length<.2 && bend<1 && (x.source.dot(x.n)<0)===(y.source.dot(y.n)<0)) {
        shoulders.push({pos,neg});
      } else if (bend>.41 && length>1.28*bend) {
        if (length>3*bend || axis.dot(x.n.clone().sub(y.n))<=0) axis.subVectors(x.n,y.n);
        ridges.push({pos,neg,axis:axis.normalize(),min:Math.min(.8*length,1.7*bend)});
      }
    }
  }
  // A corrected corner must not pull a highlight across a long triangle.
  for (const incident of corners) for (const f of incident) {
    if (f.area<.00025) continue;
    for (const step of [1,2]) {
      const j=f.offset-f.offset%3+(f.offset+step)%3;
      if (fixes.has(j) && j<f.offset) continue;
      const source=new THREE.Vector3().fromBufferAttribute(normal,index.getX(j)).normalize();
      panels.push({a:fixes.get(f.offset)!,b:fixes.get(j)??source,fixed:!fixes.has(j),
        max:Math.max(.2,f.source.distanceTo(source)+.12)});
    }
  }
  // Alternate local projections. At a crease tip a common normal can
  // satisfy the surface limit but flatten the ridge, or vice versa.
  // The looser second pass caps either error; face orientation wins.
  const delta=new THREE.Vector3();
  for (let pass=0;pass<20;pass++) {
    for (const link of panels) constrain(link,delta);
    for (const link of boundaries) constrain(link,delta);
    preserveRidges(ridges,1);
    preserveShoulders(shoulders,delta,.24);
    for (const link of panels) constrain(link,delta,true);
    preserveRidges(ridges,.8);
    preserveShoulders(shoulders,delta,.27);
    for (const {n,target,limit} of faces) {
      const dot=n.dot(target);
      if (dot>=limit) continue;
      target.addScaledVector(n,-dot);
      if (target.lengthSq()<1e-12) target.copy(n);
      else target.setLength(Math.sqrt(1-limit*limit)).addScaledVector(n,limit);
    }
  }
  return fixes;
}

// Only duplicate indices welded across two different folds. Copy packed
// attributes exactly, including the GLB normal's fourth padding component.
function expandAttributes(geometry: THREE.BufferGeometry, copies: number[]) {
  for (const [name,attr] of Object.entries(geometry.attributes)) {
    const interleaved=attr instanceof THREE.InterleavedBufferAttribute;
    const stride=interleaved ? attr.data.stride : attr.itemSize;
    const old=attr.array;
    const data=new (old.constructor as THREE.TypedArrayConstructor)(old.length+copies.length*stride);
    data.set(old);
    copies.forEach((i,j)=>data.set(old.subarray(i*stride,(i+1)*stride),old.length+j*stride));
    geometry.setAttribute(name,interleaved
      ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(data,stride),attr.itemSize,attr.offset,attr.normalized)
      : new THREE.BufferAttribute(data,stride,attr.normalized));
  }
}

// The offline pass returns the corner offsets around corrected points.
// After fitting a loaded car, visit only those points that need a second pass.
export function repairPanelSeams(geometry: THREE.BufferGeometry, selected?: number[]): number[] {
  const {position,normal}=geometry.attributes;
  const index=geometry.index;
  if (!index || !normal) return [];
  const points=new Map<number,THREE.Vector3>();
  const canonical=new Map<string,THREE.Vector3>();
  function point(j:number) {
    const i=index!.getX(j);
    let p=points.get(i);
    if (!p) {
      p=new THREE.Vector3().fromBufferAttribute(position,i);
      const key=p.toArray().join();
      p=canonical.get(key)??p;
      canonical.set(key,p);
      points.set(i,p);
    }
    return p;
  }
  const corners=new Map<THREE.Vector3,Corner[]>();
  const triangle=new THREE.Triangle();
  for (let k=0;k<(selected?.length??index.count);k++) {
    const offset=selected?.[k]??k, i=offset-offset%3;
    const p=point(offset),left=point(i+(offset+1)%3),right=point(i+(offset+2)%3);
    triangle.set(p,left,right);
    const area=triangle.getArea();
    if (!area) continue;
    const n=triangle.getNormal(new THREE.Vector3());
    let incident=corners.get(p);
    if (!incident) corners.set(p,incident=[]);
    incident.push({offset,left,right,n,area,source:new THREE.Vector3().fromBufferAttribute(normal,index.getX(offset)).normalize()});
  }
  const active:Corner[][]=[];
  for (const incident of corners.values()) {
    const needsRepair=incident.some((a,i)=>{
      if (a.source.dot(a.n)<(a.area>=.002 ? Math.SQRT1_2 : 0)) return true;
      for (let j=0;j<i;j++) {
        const b=incident[j];
        if (!shareEdge(a,b) || a.n.dot(b.n)<.96) continue;
        if (a.source.dot(b.source)<=tolerance) return true;
      }
      return false;
    });
    if (needsRepair) active.push(incident);
  }
  if (!active.length) return [];
  // Include the neighboring corners so that a correction can taper off
  // across a return instead of ending in the middle of a triangle.
  if (selected) {
    active.length=0;
    for (const incident of corners.values()) active.push(incident);
  } else {
    const seen=new Set(active);
    for (const group of active.slice()) for (const c of group) {
      for (const p of [c.left,c.right]) {
        const neighbor=corners.get(p)!;
        if (!seen.has(neighbor)) { active.push(neighbor); seen.add(neighbor); }
      }
    }
  }
  const fixes=solve(active,index,normal);
  const affected=active.flatMap(group=>group.map(c=>c.offset));
  writePanelNormals(geometry,fixes,affected);
  return affected;
}

// Include every incident corner of each edited point so welded returns
// can keep their own normals, even if only one side needs adjustment.
export function writePanelNormals(geometry:THREE.BufferGeometry, fixes:Map<number,THREE.Vector3>, affected:number[]) {
  const index=geometry.index!, position=geometry.attributes.position;
  const copies:number[]=[];
  const variants=new Map<number,Map<THREE.Vector3,number>>();
  const write=new Map<number,THREE.Vector3>();
  for (const j of affected) {
    const i=index.getX(j),n=fixes.get(j)!;
    let byNormal=variants.get(i);
    if (!byNormal) variants.set(i,byNormal=new Map());
    let vertex=byNormal.get(n);
    if (vertex===undefined) for (const [other,id] of byNormal) {
      if (other.distanceToSquared(n)<1e-10) { vertex=id; break; }
    }
    if (vertex===undefined) {
      vertex=byNormal.size ? position.count+copies.push(i)-1 : i;
      if (vertex>=65535 && index.array instanceof Uint16Array) throw new Error('Panel exceeds 16-bit index range');
      byNormal.set(n,vertex);
      write.set(vertex,n);
    }
    index.setX(j,vertex);
  }
  if (copies.length) {
    expandAttributes(geometry,copies);
    index.needsUpdate=true;
  }
  const output=geometry.attributes.normal;
  for (const [i,n] of write) output.setXYZ(i,n.x,n.y,n.z);
  output.needsUpdate=true;
}

// Fairing the wings uses the imported normals and the original vertex fan.
// Keep sparse edits for the two sides of the fit so that changing shading
// never changes the displacement, even at a welded wheel lip.
type PanelPatch = {
  count:number; vertices:number; copies:number[]; indices:number[]; normals:number[];
};

export function applyPanelPatch(g:THREE.BufferGeometry, patch:PanelPatch) {
  const index=g.index;
  if (!index || index.count!==patch.count) return;
  const {vertices,copies,indices,normals}=patch;
  const count=g.attributes.position.count;
  if (copies.length) {
    if (count+copies.length!==vertices) return;
    expandAttributes(g,copies);
  }
  else if (count>vertices) {
    // Remove the duplicates appended for the standalone GLB. They would
    // otherwise contribute to finishPaintNormals even when unreferenced.
    for (const [name,a] of Object.entries(g.attributes)) {
      const interleaved=a instanceof THREE.InterleavedBufferAttribute;
      const stride=interleaved?a.data.stride:a.itemSize;
      const data=a.array.subarray(0,vertices*stride);
      g.setAttribute(name,interleaved
        ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(data,stride),a.itemSize,a.offset,a.normalized)
        : new THREE.BufferAttribute(data,a.itemSize,a.normalized));
    }
  }
  for (let i=0;i<indices.length;i+=2) index.setX(indices[i],indices[i+1]);
  const normal=g.attributes.normal;
  for (let i=0;i<normals.length;i+=4) {
    normal.setXYZ(normals[i],normals[i+1]/32767,normals[i+2]/32767,normals[i+3]/32767);
  }
  if (indices.length) index.needsUpdate=true;
  normal.needsUpdate=true;
}

export function preparePanelFit(body:THREE.Object3D) {
  const source=body.userData.panelSource;
  if (!source) return;
  for (const part of body.children) {
    if (!(part instanceof THREE.Mesh)) continue;
    const patch=source[part.material.name];
    if (patch) applyPanelPatch(part.geometry,patch);
  }
  delete body.userData.panelSource;
}
