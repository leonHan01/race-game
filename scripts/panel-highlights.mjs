import * as THREE from 'three';
import { writePanelNormals } from '../src/render/panel-seams.ts';

const cos=degrees=>Math.cos(THREE.MathUtils.degToRad(degrees));
const spike=cos(16), planar=cos(12), smooth=cos(55);

// A welded lip can pull a single corner's highlight across an otherwise
// flat triangle. Detect that pattern in the fitted mesh, keeping the
// panel's own curvature and treating UV duplicates as one point.
export function repairPanelHighlights(g) {
  const {index,attributes:{position,normal}}=g;
  const read=attr=>Array.from({length:attr.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(attr,i));
  const points=read(position), raw=read(normal), normals=raw.map(n=>n.clone().normalize());
  const candidates=new Set(), faces=[], triangle=new THREE.Triangle();
  const uses=new Uint32Array(position.count);
  for (let i=0;i<index.count;i+=3) {
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    for (const id of ids) uses[id]++;
    triangle.set(points[ids[0]],points[ids[1]],points[ids[2]]);
    const area=triangle.getArea(), n=triangle.getNormal(new THREE.Vector3());
    const face={ids,n,area,offset:i};
    faces.push(face);
    if (area<.0005) continue;
    const dots=ids.map(id=>n.dot(normals[id]));
    const worst=Math.min(...dots);
    if (worst>=spike) continue;
    const rest=dots.filter(d=>d!==worst);
    if (rest.length!==2 || Math.min(...rest)<planar) continue;
    if (Math.acos(worst)-Math.acos(Math.min(1,...rest))<THREE.MathUtils.degToRad(12)) continue;
    face.tip=dots.indexOf(worst);
    candidates.add(points[ids[face.tip]].toArray().join());
  }
  if (!candidates.size) return 0;

  const groups=new Map(), canonical=new Map();
  const keys=points.map(p=>{
    const key=p.toArray().join();
    if (!canonical.has(key)) canonical.set(key,canonical.size);
    if (candidates.has(key)) groups.set(canonical.get(key),[]);
    return canonical.get(key);
  });
  for (const face of faces) {
    for (let k=0;k<3;k++) {
      const id=face.ids[k];
      const incident=groups.get(keys[id]);
      if (!incident) continue;
      incident.push({face,k,source:normals[id],left:keys[face.ids[(k+1)%3]],right:keys[face.ids[(k+2)%3]]});
    }
  }
  const fixes=new Map(), edits=[];
  const at=(face,k)=>fixes.get(face.offset+k)??normals[face.ids[k]];
  for (const incident of groups.values()) {
    const pending=incident.filter(c=>c.face.area>0);
    while (pending.length) {
      const fan=[pending.pop()];
      for (const a of fan) for (let j=pending.length-1;j>=0;j--) {
        const b=pending[j];
        if (a.left!==b.left && a.left!==b.right && a.right!==b.left && a.right!==b.right) continue;
        const bend=a.face.n.dot(b.face.n);
        // A tiny bevel can bridge two different panels at the same
        // point. Follow its shallow side, not the turn around the lip.
        if (bend<cos(35) && Math.min(a.face.area,b.face.area)<.00004) continue;
        if (bend>=.96 || (bend>=smooth && a.source.dot(b.source)>=planar)) fan.push(...pending.splice(j,1));
      }
      const tips=fan.filter(c=>c.face.tip===c.k);
      if (!tips.length) continue;
      const target=new THREE.Vector3();
      for (const c of tips) target.addScaledVector(c.face.n,c.face.area);
      target.normalize();
      edits.push({fan,target,incident,tip:tips[0],area:tips.reduce((sum,c)=>sum+c.face.area,0)});
    }
  }
  // Process the broadest panels first. Check against earlier corrections
  // on the other corners to keep two neighboring edits from compounding.
  for (const {fan,target,incident,tip,area} of edits.sort((a,b)=>b.area-a.area)) {
    const start=tip.source;
    // Reject a fix that simply transfers the highlight to another panel.
    // On a flat neighbor allow only a few degrees of extra tilt, even if
    // its other corners would be within the triangle spread limit.
    const limits=fan.map(({face,k,source})=>{
      const others=face.ids.map((_,j)=>j===k?0:face.n.angleTo(at(face,j)));
      const next=Math.max(...others);
      const original=face.n.angleTo(source);
      const cap=next<=.215 ? Math.max(.21,next+.16,original+.045) : Math.max(.27,next+.2,original+.11);
      return Math.cos(cap);
    });
    for (let step=36;step>=4;step--) {
      const relief=new Map();
      const trial=start.clone().lerp(target,step/40).normalize();
      if (fan.some(({face,source,k,left,right},i)=>{
        const dot=trial.dot(face.n);
        if (dot<(face.area>=.002 ? .708 : .001)) return true;
        for (const c of incident) {
          if (fan.includes(c) || c.face.area<.00004 || face.area<.00004) continue;
          if (c.left!==left && c.right!==left && c.left!==right && c.right!==right) continue;
          const bend=face.n.angleTo(c.face.n), gap=source.angleTo(c.source);
          const after=trial.angleTo(at(c.face,c.k));
          if (bend<1 && after>gap+.06) return true;
          if (bend>.4 && gap>.65*bend && after<.82*gap) return true;
        }
        if (face.area<.0005) return false;
        // When two broad panels compete for a vertex, neither existing
        // highlight spike should get worse to improve the other one.
        if (face.tip===k && dot<source.dot(face.n)) return true;
        if (face.area*12>=area && dot<limits[i]) return true;
        // Do not create an isolated outlier on a previously flat neighbor.
        if (dot<spike && source.dot(face.n)>=spike &&
            face.ids.every((_,j)=>j===k || face.n.dot(at(face,j))>=planar)) return true;
        const [a,b,c]=face.ids.map(id=>normals[id]);
        const spread=Math.max(a.angleTo(b),b.angleTo(c),c.angleTo(a));
        const limit=Math.max(.28,spread+.2);
        return face.ids.some((id,j)=>{
          if (j===k) return false;
          const other=at(face,j), excess=trial.angleTo(other)-limit;
          if (excess<=0) return false;
          // A narrow glass return can have a free end. Share a small
          // amount of the turn with it, never moving a shared corner.
          if (uses[id]!==1 || face.area*12>area || excess>.11 || fixes.has(face.offset+j)) return true;
          const softened=other.clone().lerp(trial,(excess+.005)/(limit+excess)).normalize();
          if (softened.dot(face.n)<.97 || softened.angleTo(trial)>limit+.01) return true;
          relief.set(face.offset+j,softened);
          return false;
        });
      })) continue;
      if (start.angleTo(trial)<.01) continue;
      for (const c of incident) if (!fixes.has(c.face.offset+c.k)) fixes.set(c.face.offset+c.k,raw[c.face.ids[c.k]]);
      for (const c of fan) fixes.set(c.face.offset+c.k,trial);
      for (const [offset,n] of relief) fixes.set(offset,n);
      break;
    }
  }
  if (!fixes.size) return 0;
  writePanelNormals(g,fixes,[...fixes.keys()]);
  return fixes.size;
}
