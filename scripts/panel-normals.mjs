import * as T from 'three';

// Group triangle corners around a position, including UV duplicates. Join
// the flattest shared edges first. A large face elsewhere in the fan must
// not turn a shallow edge into a crease. Limit the total bend so a series
// of bevels cannot wrap the outer panel normal onto its back.
function smoothFans(corners) {
  const links=[];
  for(const [i,a] of corners.entries()) {
    a.fan=[a];
    for(let j=0;j<i;j++) {
      const b=corners[j];
      if(a.prev!==b.next && a.next!==b.prev && a.prev!==b.prev && a.next!==b.next)continue;
      const dot=a.n.dot(b.n);
      if(dot>.9)links.push({a,b,dot});
    }
  }
  for(const {a,b,dot} of links.sort((a,b)=>b.dot-a.dot)) {
    if(a.fan===b.fan)continue;
    const limit=dot>=.96 ? .5 : .8;
    if(a.fan.some(x=>b.fan.some(y=>x.n.dot(y.n)<limit)))continue;
    a.fan.push(...b.fan);
    for(const corner of b.fan)corner.fan=a.fan;
  }
  return new Set(corners.map(c=>c.fan));
}

function splitVertex({positions,colors,uv,normals},i) {
  const index=positions.length/3;
  positions.push(...positions.slice(3*i,3*i+3));
  colors.push(...colors.slice(4*i,4*i+4));
  uv.push(...uv.slice(2*i,2*i+2));
  normals.push(...normals.slice(4*i,4*i+4));
  return index;
}

// A single normal per fan, but keep all original UVs, colours and triangle
// order. Use the same float precision as the final GLB for tiny triangles.
export function finishPanelNormals(batch,adjust,radius) {
  const {positions,indices,normals}=batch;
  const points=new Map(),vertices=[];
  for(let i=0;i<positions.length;i+=3) {
    const p=new T.Vector3(Math.fround(positions[i]),Math.fround(positions[i+1]),Math.fround(positions[i+2]));
    const key=p.toArray().join();
    if(!points.has(key))points.set(key,{p,corners:[]});
    vertices.push(points.get(key));
  }
  const triangle=new T.Triangle(),byCorner=[];
  for(let i=0;i<indices.length;i+=3) {
    const vs=[vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]]];
    triangle.set(vs[0].p,vs[1].p,vs[2].p);
    const area=triangle.getArea();
    if(!area)continue;
    const n=triangle.getNormal(new T.Vector3());
    for(let k=0;k<3;k++)vs[k].corners.push({j:i+k,prev:vs[(k+2)%3],next:vs[(k+1)%3],n,area});
  }
  const groups=[];
  for(const {p,corners} of points.values()) {
    if(!corners.length)continue;
    for(const faces of smoothFans(corners)) {
      const main=faces.reduce((a,b)=>a.area>b.area?a:b);
      const original=new T.Vector3().fromArray(normals,4*indices[main.j]).normalize();
      const group={p,faces,original,n:new T.Vector3(),near:new Set(),
        weight:T.MathUtils.smoothstep(main.area,.0001,.00025)};
      for(const f of faces) {
        byCorner[f.j]=group;
        group.n.addScaledVector(f.n,f.area);
      }
      group.n.normalize();
      groups.push(group);
    }
  }
  for(let i=0;i<indices.length;i+=3) {
    const a=byCorner[i],b=byCorner[i+1],c=byCorner[i+2];
    if(!a)continue;
    a.near.add(b).add(c);
    b.near.add(c).add(a);
    c.near.add(a).add(b);
  }
  for(let pass=0;pass<3;pass++) {
    for(const v of groups) {
      const sum=v.n.clone().multiplyScalar(v.near.size);
      for(const u of v.near)if(v.n.dot(u.n)>.94)sum.add(u.n);
      v.next=sum.normalize();
    }
    for(const v of groups)v.n=v.next;
  }
  // Reuse a vertex wherever two fans keep the same packed normal. Tiny
  // trim often has multiple folds but needs no new vertex at all.
  const copies=new Map();
  for(const {p,faces,original,n,weight} of groups) {
    // Keep fine detail unless the imported normal faces into a panel.
    if(faces.every(f=>original.dot(f.n)>.001))n.lerp(original,1-weight).normalize();
    adjust?.(p,n,radius);
    // Check every incident face after all model-specific adjustments.
    // Leave a margin for signed 16-bit quantisation.
    if(faces.some(f=>n.dot(f.n)<.001)) {
      n.set(0,0,0);
      for(const f of faces)n.addScaledVector(f.n,f.area);
      n.normalize();
    }
    const packed=n.toArray().map(x=>Math.round(x*32767));
    const key=packed.join();
    for(const {j} of faces) {
      const i=indices[j];
      if(!copies.has(i))copies.set(i,new Map());
      const variants=copies.get(i);
      if(!variants.has(key)) {
        const vertex=variants.size ? splitVertex(batch,i) : i;
        for(let k=0;k<3;k++)normals[4*vertex+k]=packed[k];
        variants.set(key,vertex);
      }
      indices[j]=variants.get(key);
    }
  }
}

// Opt in only the imported shells where wide triangles run into a return,
// a handle recess or a folded window seal. Keys refer to the donor family.
const paintKeys=new Set([
  'a3sport','a7','ae86','amggtcc','bentleygt3','f488gt3','fvision','grgt3',
  'huracan','jesko','kz1r','missionx','model3','p1','rs01','senna','slsgt3','veyron',
]);
const glassKeys=new Set([
  'a3sport','a7','ae86','amggtcc','bentleygt3','f488gt3','fvision','grgt3','huracan','jesko','missionx','rs01','senna','slsgt3','veyron',
]);

// The GR filler cover, its surround and the C-pillar are disconnected skins.
// Continue the rake of the pillar across the whole cover, fading out at the
// roof and waist. Keep the recessed lip and the reverse faces independent.
function grQuarter({x,y,z},n,radius) {
  const fade=T.MathUtils.smoothstep,h=y+radius;
  const w=fade(Math.abs(x),.51,.59)*fade(z,.76,.93)*(1-fade(z,1.24,1.48))*
    fade(h,.82,.89)*(1-fade(h,1.06,1.16));
  if(!w)return;
  const target=new T.Vector3(Math.sign(x),.65+1.15*(h-.96),.16+.29*(z-1.08)).normalize();
  n.lerp(target,w*fade(n.dot(target),.68,.91)).normalize();
}

// Follow the A3's lower door skin and sill bevel separately.
function a3Doors({x,y,z},n,radius) {
  const fade=T.MathUtils.smoothstep,h=y+radius;
  if(Math.abs(x)<.84 || h<.35 || h>.59 || z<-.88 || z>.97)return;
  const bevel=n.y>.3;
  const weight=bevel ? fade(h,.35,.38)*(1-fade(h,.43,.45))
    : fade(h,.39,.425)*(1-fade(h,.54,.59));
  const target=new T.Vector3(Math.sign(x),bevel ? .65 : -.13+.2*(h-.46),.025*z).normalize();
  n.lerp(target,weight*fade(n.dot(target),.94,.99)).normalize();
}

export function finishRoadPanels(key,paint,glass,radius) {
  const adjust=key==='grgt3' ? grQuarter : key==='a3sport' ? a3Doors : undefined;
  if(paintKeys.has(key))finishPanelNormals(paint,adjust,radius);
  if(glassKeys.has(key))finishPanelNormals(glass);
}
