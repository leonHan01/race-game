import * as T from 'three';

// Work on the final paint triangles, after simplification and UV projection.
// A tiny bevel (e.g. the SLS handle) can share a vertex with a long panel
// triangle. Weight the panel more heavily so the bevel can't dent its highlight.
function finishPanelNormals(batch) {
  separateCreases(batch);
  const {positions,indices,normals}=batch;
  const vertices=[];
  for(let i=0;i<positions.length;i+=3) {
    const p=new T.Vector3().fromArray(positions,i);
    vertices.push({p,faces:[],near:new Set()});
  }
  const triangle=new T.Triangle();
  for(let i=0;i<indices.length;i+=3) {
    const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]];
    triangle.set(a.p,b.p,c.p);
    const face={n:triangle.getNormal(new T.Vector3()),area:triangle.getArea()};
    if(!face.area)continue;
    for(const v of [a,b,c])v.faces.push(face);
    a.near.add(b).add(c);
    b.near.add(c).add(a);
    c.near.add(a).add(b);
  }
  for(const v of vertices) {
    if(!v.faces.length)continue;
    const main=v.faces.reduce((a,b)=>a.area>b.area?a:b);
    // Leave sub-centimetre hardware and narrow seams with their original shading.
    v.weight=T.MathUtils.smoothstep(main.area,.000025,.00025);
    v.n=new T.Vector3();
    for(const f of v.faces)if(f.n.dot(main.n)>.8)v.n.addScaledVector(f.n,f.area);
    v.n.normalize();
  }
  // Reconnect matching sides of UV seams after separating panel returns.
  const seams=new Map();
  for(const v of vertices) {
    if(!v.n)continue;
    const key=v.p.toArray().map(x=>Math.round(x*100000)).join();
    if(!seams.has(key))seams.set(key,[]);
    const groups=seams.get(key);
    let group=groups.find(g=>g.n.dot(v.n)>.91);
    if(!group) {
      group={n:v.n,vertices:[]};
      groups.push(group);
    }
    group.vertices.push(v);
  }
  for(let pass=0;pass<3;pass++) {
    for(const v of vertices) {
      if(!v.n)continue;
      const sum=v.n.clone().multiplyScalar(v.near.size);
      for(const u of v.near)if(v.n.dot(u.n)>.94)sum.add(u.n);
      v.next=sum.normalize();
    }
    for(const groups of seams.values())for(const group of groups) {
      const sum=new T.Vector3();
      for(const v of group.vertices)sum.add(v.next);
      sum.normalize();
      for(const v of group.vertices)v.n=sum;
    }
  }
  vertices.forEach(({n,faces,weight},i)=>{
    if(!weight)return;
    // At a folded lip avoid flipping a normal through the adjacent face.
    // Allow for rounding to signed 16-bit components.
    const original=new T.Vector3().fromArray(normals,4*i).normalize();
    let blend=weight;
    for(const f of faces) {
      const before=original.dot(f.n),after=n.dot(f.n);
      if(after<.001 && after<before)blend=Math.min(blend,Math.max(0,before-.001)/(before-after));
    }
    if(!blend)return;
    const result=original.lerp(n,blend).normalize();
    for(let k=0;k<3;k++)normals[4*i+k]=Math.round(result.getComponent(k)*32767);
  });
}

// Where the reducer has welded the return of a panel to its outer skin,
// give each side of the crease its own normal. Copy UVs, positions and
// vertex colours exactly. Keep all triangles in their original order.
function separateCreases({positions,indices,normals,colors,uv}) {
  const corners=Array.from({length:positions.length/3},()=>[]);
  const tri=new T.Triangle();
  for(let i=0;i<indices.length;i+=3) {
    tri.a.fromArray(positions,3*indices[i]);
    tri.b.fromArray(positions,3*indices[i+1]);
    tri.c.fromArray(positions,3*indices[i+2]);
    const area=tri.getArea();
    if(!area)continue;
    const n=tri.getNormal(new T.Vector3());
    for(let j=i;j<i+3;j++)corners[indices[j]].push({j,n,area});
  }
  corners.forEach((faces,i)=>{
    if(faces.length<2 || !faces.some(f=>f.area>.0003))return;
    faces.sort((a,b)=>b.area-a.area);
    const groups=[];
    for(const f of faces) {
      let group=groups.find(g=>g.n.dot(f.n)>.8);
      if(!group) {
        const vertex=groups.length ? positions.length/3 : i;
        if(vertex!==i) {
          positions.push(...positions.slice(3*i,3*i+3));
          colors.push(...colors.slice(4*i,4*i+4));
          uv.push(...uv.slice(2*i,2*i+2));
          normals.push(...f.n.toArray().map(v=>Math.round(v*32767)),0);
        }
        group={vertex,n:f.n};
        groups.push(group);
      }
      indices[f.j]=group.vertex;
    }
  });
}

// Opt in only the imported shells where wide triangles run into a return,
// a handle recess or a folded window seal. Keys refer to the donor family.
const paintKeys=new Set([
  'a3sport','a7','ae86','amggtcc','bentleygt3','f488gt3','fvision','grgt3',
  'huracan','jesko','kz1r','missionx','model3','p1','rs01','senna','slsgt3','veyron',
]);
const glassKeys=new Set([
  'a3sport','a7','ae86','bentleygt3','f488gt3','fvision','grgt3','huracan','jesko','missionx','senna','veyron',
]);

// The GR filler cover, its surround and the C-pillar are disconnected skins.
// Continue the rake of the pillar across the whole cover, fading out at the
// roof and waist. Keep the recessed lip and the reverse faces independent.
function grQuarter({positions,normals},radius) {
  const fade=T.MathUtils.smoothstep;
  const n=new T.Vector3(),target=new T.Vector3();
  for(let i=0;i<positions.length/3;i++) {
    const x=positions[i*3],h=positions[i*3+1]+radius,z=positions[i*3+2];
    const w=fade(Math.abs(x),.51,.59)*fade(z,.76,.93)*(1-fade(z,1.24,1.48))*
      fade(h,.82,.89)*(1-fade(h,1.06,1.16));
    if(!w)continue;
    n.fromArray(normals,i*4).normalize();
    target.set(Math.sign(x),.65+1.15*(h-.96),.16+.29*(z-1.08)).normalize();
    n.lerp(target,w*fade(n.dot(target),.68,.91)).normalize();
    for(let j=0;j<3;j++)normals[i*4+j]=Math.round(n.getComponent(j)*32767);
  }
}

// The A3's lower door skin and sill bevel are two long, nearly planar
// strips. Follow each slope separately, leaving the door jamb and trim sharp.
function a3Doors({positions,normals},radius) {
  const fade=T.MathUtils.smoothstep;
  const n=new T.Vector3(),target=new T.Vector3();
  for(let i=0;i<positions.length/3;i++) {
    const x=positions[i*3],h=positions[i*3+1]+radius,z=positions[i*3+2];
    if(Math.abs(x)<.84 || h<.35 || h>.59 || z<-.88 || z>.97)continue;
    n.fromArray(normals,i*4).normalize();
    const bevel=n.y>.3;
    const weight=bevel ? fade(h,.35,.38)*(1-fade(h,.43,.45))
      : fade(h,.39,.425)*(1-fade(h,.54,.59));
    target.set(Math.sign(x),bevel ? .65 : -.13+.2*(h-.46),.025*z).normalize();
    n.lerp(target,weight*fade(n.dot(target),.94,.99)).normalize();
    for(let j=0;j<3;j++)normals[i*4+j]=Math.round(n.getComponent(j)*32767);
  }
}

export function finishRoadPanels(key,paint,glass,radius) {
  if(paintKeys.has(key))finishPanelNormals(paint);
  if(glassKeys.has(key))finishPanelNormals(glass);
  if(key==='grgt3')grQuarter(paint,radius);
  if(key==='a3sport')a3Doors(paint,radius);
}
