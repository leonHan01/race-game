import * as T from 'three';
import { readFileSync } from 'node:fs';

// Community road bodies in cc-touring-sources.json. All material slots and
// primitive indices below refer to the archived GLB with the recorded hash.
export const touringFits = {
  model3: {
    mirrorWidth:2.089,
    shape:p=>{
      if(p.z>2.18) p.z-=.08*(1-T.MathUtils.smoothstep(Math.abs(p.x),.25,.41))*
        (1-T.MathUtils.smoothstep(Math.abs(p.y-.397),.077,.164))*T.MathUtils.smoothstep(p.z,2.18,2.31);
    },
    ids:['model3'], scale:304.75475675779205, front:1989.5, rear:-1157, hub:-210, roof:950,
    width:1007, hinge:-.784, paint:[0], glass:[2,3], skip:[10,11,12,20,21,22],
    finish:{1:'Recess',4:'Daylight',5:'Polished chrome',6:'Satin trim',7:'Forged',
      8:'Bright rim',9:'Brake',13:'Bright rim',14:'Graphite',15:'Forged',16:'Recess',
      17:'Graphite',18:'Satin trim',19:'Recess'},
    // The clear headlamp covers share a slot with the passenger windows.
    surface:(idx,mat,c,h)=>{
      if(idx===2 && (h<.86 || (c.z>1.75 && h<1.03))) return null;
      if(idx===7 && c.z>1.7) return 'Garnet lens';
      if(idx===7 && c.z<0 && h>.53) return 'Daylight';
      if(idx===3 && h<1.045 && c.z>1.76)return h>.89 && h<.946?'Brake':'Garnet lens';
      if(idx===3 && h>1.285 && c.z>-.43) return 'Smoked';
      return mat;
    },
    rate:(mat,n)=>mat==='paint'?.88:n>20000?.065:mat==='Tinted glass'?.68:.34,
  },
  a7: {
    mirrorWidth:2.118,
    shape:p=>{
      if(p.z>2.35)p.z-=.049*(1-T.MathUtils.smoothstep(Math.abs(p.x),.245,.4))*
        (1-T.MathUtils.smoothstep(Math.abs(p.y-.37),.057,.103))*T.MathUtils.smoothstep(p.z,2.35,2.425);
    },
    smoothPaint:true, ids:['a7'], scale:664.5321744213807, yaw:-.008, x:-529, front:2510.5, rear:-436.5, hub:355, roof:1445,
    width:960, hinge:-.828, paint:[17,23], glass:[20], skip:[13,24,25], last:90,
    finish:{0:'Polished chrome',14:'Garnet lens',15:'Brake',16:'Garnet lens',18:'Recess',
      19:'Satin trim',21:'Graphite',22:'Graphite',26:'Forged',27:'Bright rim',28:'Smoked',
      29:'Daylight',30:'Daylight',31:'Bright rim',32:'Brake',33:'Recess',34:'Forged',42:'Graphite'},
    surface:(idx,mat,c,h)=>{
      if((idx>=2 && idx<=13) || (idx>=57 && idx<=68))return 'Daylight';
      if(idx>=53)return 'Brake';
      return mat;
    },
    rate:(mat,n,k)=>mat==='paint'?.146:k===18?.045:k===19?.048:k===20?.52:n>2500?.085:.2,
  },
  amggtcc: {
    mirrorWidth:2.075,
    smoothPaint:true, ids:['amggtcc'], scale:146.26119594684016, yaw:1.344, x:145.4, front:902, rear:-262, hub:141, roof:555,
    width:426, hinge:-.365, glassEnd:.847, paint:[1], glass:[28], skip:[0,5,6,7,20],
    finish:{2:'Graphite',3:'Recess',4:'Forged',8:'Bright rim',9:'Recess',10:'Brake',11:'Garnet lens',
      12:'Forged',13:'Daylight',14:'Graphite',15:'Bright rim',16:'Recess',17:'Forged',
      18:'Garnet lens',19:'Brake',21:'Brake',22:'Daylight',23:'Graphite',24:'Smoked',
      25:'Bright rim',26:'Recess',27:'Garnet lens',29:'Brake'},
    surface:(idx,mat,c,h)=>{
      if(idx===26 && Math.abs(c.x)>.555 && Math.abs(Math.abs(c.z)-1.317)<.49)return null;
      if(idx===31 && (h<.808 || c.z>1.85 && h<.9))return null;
      if((mat==='Tinted glass' && c.z>.14 && c.z<.886 && h>1.2) || (idx===1 && h>1.176 && Math.abs(c.x)<.56))return 'Graphite';
      return mat;
    },
    error:idx=>idx>=2 && idx<=6?.009:.004,
    rate:(mat,n)=>mat==='paint'?.94:mat==='Tinted glass'?1:n>10000?.15:.44,
  },
};

// Build a small projection grid on the final simplified shell. Only the
// outside panel at each position receives the original vehicle lettering.
function surfaceHeight(batch,depth) {
  const axes=['x','y','z'].filter(k=>k!==depth),[u,v]=axes;
  const cells=new Map(), grid=a=>Math.floor(a*20);
  const pos=batch.positions, index=batch.indices;
  for(let i=0;i<index.length;i+=3) {
    const tri=[0,1,2].map(j=>new T.Vector3().fromArray(pos,index[i+j]*3));
    const box=new T.Box3().setFromPoints(tri);
    for(let x=grid(box.min[u]);x<=grid(box.max[u]);x++)
      for(let y=grid(box.min[v]);y<=grid(box.max[v]);y++) {
        const k=x*256+y;
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(tri);
      }
  }
  return (p,side=1)=>{
    let result=-Infinity;
    for(const [a,b,c] of cells.get(grid(p[u])*256+grid(p[v]))??[]) {
      const x=b[u]-a[u],y=b[v]-a[v],r=c[u]-a[u],s=c[v]-a[v],det=x*s-y*r;
      if(Math.abs(det)<1e-10)continue;
      const i=((p[u]-a[u])*s-(p[v]-a[v])*r)/det;
      const j=((p[v]-a[v])*x-(p[u]-a[u])*y)/det;
      if(i<-.0001 || j<-.0001 || i+j>1.0001)continue;
      result=Math.max(result,side*((1-i-j)*a[depth]+i*b[depth]+j*c[depth]));
    }
    return result;
  };
}

export function fitAudiTrim(batches,spec,add) {
  for(const x of [-.144,-.048,.048,.144]) {
    add(new T.TorusGeometry(.057,.005,6,32).translate(x,.594-spec.radius,-2.379+.15*x*x),'Polished chrome');
  }
  // The fixed quarter shares the side glass mesh on the donor.
  const flank=surfaceHeight(batches.get('Tinted glass'),'x');
  for(const sign of [-1,1]) {
    const post=new T.PlaneGeometry(.032,.235,1,12).rotateY(sign*Math.PI/2);
    const pos=post.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const y=pos.getY(i)+1.14-spec.radius,z=1.77-.82*y+pos.getZ(i);
      const x=flank(new T.Vector3(0,y,z),sign);
      if(x<.5)throw new Error('Missing quarter glass');
      pos.setXYZ(i,sign*(x+.005),y,z);
    }
    post.computeVertexNormals();
    add(post,'Graphite');
  }
  add(new T.BoxGeometry(.432,.097,.028).rotateX(.17).translate(0,.732-spec.radius,2.411),'Recess');
  for(const x of [-.099,-.033,.033,.099]) {
    add(new T.TorusGeometry(.039,.004,5,20).translate(x,.936-spec.radius,2.502),'Polished chrome');
  }
  const roof=surfaceHeight(batches.get('Paint_a7'),'y');
  const sunroof=new T.PlaneGeometry(1.10,.83,18,12).rotateX(-Math.PI/2).translate(0,0,.219);
  const pos=sunroof.attributes.position,p=new T.Vector3();
  for(let i=0;i<pos.count;i++) {
    const y=roof(p.fromBufferAttribute(pos,i));
    if(y<.92)throw new Error('Missing roof support');
    pos.setY(i,y+.004);
  }
  sunroof.computeVertexNormals();
  add(sunroof,'Smoked');
}

export function fitSafetyTrim(batches,spec,add) {
  // Coordinates in tenths of a millimetre from the game's previous
  // amggt_body. Keep the wing and its Black Series script together.
  const trim=JSON.parse(readFileSync('assets/amggt-safety-trim.json','utf8'));
  const paint=batches.get('Paint_amggtcc');
  const side=surfaceHeight(paint,'x'), hood=surfaceHeight(paint,'y');
  const screens=['Tinted glass','Graphite','Recess'].map(m=>surfaceHeight(batches.get(m),'y'));
  const rear=surfaceHeight(paint,'z');
  for(const [name,{positions,indices}] of Object.entries(trim)) {
    const g=new T.BufferGeometry();
    const pos=new T.Float32BufferAttribute(positions.map(x=>x/10000),3);
    g.setAttribute('position',pos);
    g.setIndex(indices);
    if(name==='Safety car vinyl')for(let i=0;i<pos.count;i++) {
      const p=new T.Vector3().fromBufferAttribute(pos,i);
      const h=p.y+spec.radius;
      if(p.z>1.8 && h>1)continue;
      if(h>1) {
        p.z=p.z<.5 ? .173+.78*(p.z+.113) : 1.39+.86*(p.z-.959);
        const top=Math.max(...screens.map(height=>height(p)),hood(p));
        if(Number.isFinite(top))p.y=top+.012;
      } else if(p.z<-.86) {
        const top=hood(p);
        if(Number.isFinite(top))p.y=top+.011;
      } else if(p.z>2.11) {
        if(h<.33) {
          p.y+=.042;
          p.z=2.275;
        } else {
          p.y+=.165;
          const tail=rear(p);
          if(Number.isFinite(tail))p.z=tail+.009;
        }
      } else {
        const sign=Math.sign(p.x), flank=side(p,sign);
        if(flank>.74)p.x=sign*(flank+.006);
      }
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    g.computeVertexNormals();
    add(g,name);
  }
  // Bring the deeply recessed projectors forward in their original wells
  // so the brow does not eclipse the beam in a three-quarter view.
  for(const sign of [-1,1]) {
    const lens=new T.Vector3(.774*sign,.6-spec.radius,-1.882);
    const axis=new T.Vector3(sign*.69,.46,-1).normalize();
    const orientation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis);
    const sleeve=new T.CylinderGeometry(.052,.046,.105,32,1,true).rotateX(Math.PI/2);
    add(sleeve.translate(0,0,-.0525).applyQuaternion(orientation).translate(...lens.toArray()),'Recess');
    add(new T.TorusGeometry(.047,.005,6,32).applyQuaternion(orientation).translate(...lens.toArray()),'Bright rim');
    add(new T.SphereGeometry(.046,24,12).scale(1,1,.009/.046)
      .applyQuaternion(orientation).translate(...lens.toArray()),'Daylight');
  }
  // Refit the two black extractor panels and their transverse vanes.
  for(const sign of [-1,1]) {
    const panel=new T.PlaneGeometry(.213,.495,8,32).rotateX(-Math.PI/2);
    const pos=panel.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const z=pos.getZ(i),x=pos.getX(i);
      const p=new T.Vector3(sign*(.465-.09*z)+x*(1+.52*z),0,z-1.343);
      pos.setXYZ(i,p.x,hood(p)+.004,p.z);
    }
    panel.computeVertexNormals();
    add(panel,'Recess');
    for(let j=-2;j<=2;j++) {
      const z=-1.28+.057*j,x=sign*(.465-.09*(z+1.343));
      const h=hood(new T.Vector3(x,0,z));
      add(new T.BoxGeometry(.19,.012,.023).rotateX(-.36).rotateZ(-sign*.14).translate(x,h+.014,z),'Graphite');
    }
  }
  const intake=new T.PlaneGeometry(.28,.056,8,2).rotateX(-Math.PI/2).translate(0,0,-1.28);
  const lip=intake.attributes.position;
  for(let i=0;i<lip.count;i++)lip.setY(i,hood(new T.Vector3().fromBufferAttribute(lip,i))+.005);
  intake.computeVertexNormals();
  add(intake,'Recess');
  // Bridge the road car's short bumper to the original quad outlets.
  const diffuser=new T.BoxGeometry(1.58,.183,.30,32,3,1);
  const edge=diffuser.attributes.position;
  for(let i=0;i<edge.count;i++) {
    const x=Math.abs(edge.getX(i)),y=edge.getY(i);
    const taper=T.MathUtils.smoothstep(x,.69,.83);
    edge.setY(i,y+.265-spec.radius+.038*taper);
    edge.setZ(i,edge.getZ(i)+2.088-.131*taper-.15*y);
  }
  diffuser.computeVertexNormals();
  add(diffuser,'Graphite');
  for(const x of [-.45,-.29,-.13,.13,.29,.45]) {
    add(new T.BoxGeometry(.018,.08,.30).rotateX(-.08).translate(x,.16-spec.radius,2.106),'Recess');
  }
  const centre=.466-spec.radius;
  add(new T.TorusGeometry(.100,.007,6,36).translate(0,centre,-2.278),'Bright rim');
  for(const a of [0,2*Math.PI/3,-2*Math.PI/3]) {
    add(new T.CylinderGeometry(.004,.010,.096,6).rotateZ(a)
      .translate(-.047*Math.sin(a),centre+.047*Math.cos(a),-2.277),'Bright rim');
  }
  for(const sign of [-1,1])for(const x of [.14,.2,.26,.32,.38]) {
    add(new T.BoxGeometry(.01,.18,.013).translate(sign*x,centre,-2.259+.51*x*x),'Bright rim');
  }
  add(new T.BoxGeometry(.444,.104,.066).translate(0,.321-spec.radius,2.239),'Recess');
  for(const sign of [-1,1]) {
    add(new T.BoxGeometry(.032,.285,.111).rotateX(.35).translate(.52*sign,1.018-spec.radius,2.038),'Graphite');
  }
}

// Some exported panels have separate vertices on every triangle. Average
// the normals across coincident seams and neighbouring faces, without
// joining the hard edges of the panel or changing any vertex position.
export function smoothPaint(geometry,fastback) {
  const {position,normal}=geometry.attributes;
  const map=new Map(),vertices=[],groups=[];
  const p=new T.Vector3();
  for(let i=0;i<position.count;i++) {
    const key=p.fromBufferAttribute(position,i).toArray().map(x=>Math.round(x*10000)).join();
    const n=new T.Vector3().fromBufferAttribute(normal,i).normalize();
    if(!map.has(key))map.set(key,[]);
    const list=map.get(key);
    let group=list.find(g=>n.dot(g.first)>.82);
    if(!group) {
      group={first:n,normal:new T.Vector3(),near:new Set()};
      list.push(group);
      groups.push(group);
    }
    group.normal.add(n);
    vertices.push(group);
  }
  const index=geometry.index.array;
  for(let i=0;i<index.length;i+=3) for(let j=0;j<3;j++) {
    const a=vertices[index[i+j]],b=vertices[index[i+(j+1)%3]];
    if(a.first.dot(b.first)>.8) {a.near.add(b);b.near.add(a);}
  }
  for(const g of groups)g.normal.normalize();
  for(let i=0;i<3;i++) {
    for(const g of groups) {
      const sum=g.normal.clone().multiplyScalar(g.near.size+1);
      for(const v of g.near)sum.add(v.normal);
      g.next=sum.normalize();
    }
    for(const g of groups)g.normal=g.next;
  }
  vertices.forEach(({normal:n},i)=>{
    if(fastback) {
      // Retain the A7 shoulder crease while keeping reflections continuous
      // across the long triangles between stamped door panels.
      p.fromBufferAttribute(position,i);
      const w=T.MathUtils.smoothstep(Math.abs(n.x),.86,.97)*
        (1-T.MathUtils.smoothstep(Math.abs(p.z),.88,1.27))*
        T.MathUtils.smoothstep(p.y,-.01,.16)*(1-T.MathUtils.smoothstep(p.y,.51,.62));
      if(w>0) {
        const tangent=new T.Vector3(Math.sign(p.x),.36*(p.y-.32),.018*p.z).normalize();
        const corrected=n.clone().lerp(tangent,.86*w).normalize();
        normal.setXYZ(i,corrected.x,corrected.y,corrected.z);
        return;
      }
    }
    normal.setXYZ(i,n.x,n.y,n.z);
  });
}
