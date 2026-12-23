import * as T from 'three';
export const conceptFits = {
  valkyrie: {
    smoothPaint:true,smoothTrim:true,error:i=>i>=9&&i<=13?.009:.012,ids:['valkyrie'], scale:111046.7014094443, yaw:Math.PI, x:-1077, front:3965.5,rear:887,hub:405,roof:1192,
    width:1068,hinge:-.67,glassEnd:.146,paint:[0],glass:[5],skip:[1,4,9,12],omit:i=>i<8 || i===26,
    finish:{2:'Graphite',3:'Recess',6:'Recess',7:'Daylight',8:'Bright rim',10:'Polished chrome',11:'Graphite'},
    surface:(idx,mat,c,h)=>{
      if(mat==='paint' && c.z>1.87 && Math.abs(c.x)>.605 && h>.54 && h<.693)return 'Garnet lens';
      if(mat==='paint' && h<.215) return 'Graphite';
      if(idx===19 && h<.52) return 'Smoked';
      return mat;
    },
    rate:(mat,n)=>mat==='paint'?.18:mat==='Tinted glass'?1:.135,
  },
  bugattivgt: {
    smoothPaint:true,error:()=>.007,ids:['bugattivgt'],scale:75.92729743620889,yaw:0,x:4,front:1305,rear:-1477,hub:-301,roof:680,
    shape:(p,s)=>{
      p.y+=.199*T.MathUtils.smoothstep(p.z,1.10,1.535)*T.MathUtils.smoothstep(p.y+s.radius,.779,1.014);
    },
    omitWheel:(p)=>Math.abs(p.x)>.625 && Math.hypot(p.y,Math.abs(p.z)-1.37)<.365,
    width:1102,hinge:-.806,glassEnd:.472,paint:[11,4,30],glass:[23],skip:[10,13,16,17,21,24,26,29],
    finish:{0:'Forged',1:'Forged',2:'Bright rim',3:'Polished chrome',5:'Daylight',6:'Daylight',
      7:'Recess',8:'Graphite',9:'Recess',12:'Graphite',14:'Bright rim',15:'Daylight',
      18:'Recess',19:'Graphite',20:'Bright rim',22:'Graphite',25:'Graphite',27:'Bright rim',28:'Brake'},
    surface:(idx,mat,c,h)=>{
      if(c.z>0&&mat==='Daylight')return 'Brake';
      if(idx===23&&Math.abs(c.z)>1.66)return c.z<0?'Daylight':'Brake';
      return mat;
    },
    rate:(mat,n,k)=>mat==='paint'?.27:mat==='Tinted glass'?.43:n>10000?.066:.18,
  },
};

// The donor's side apertures are open. Fit a curved pane under each rim
// and place small rear-facing cameras beside the front of the canopy.
export function canopy(spec,add,mirror) {
  for(const sign of [-1,1]) {
    for(const h of [.58,.613,.646]) {
      for(let j=0;j<3;j++) {
        const x=.661+.049*j;
        const z=2.036-.45*(x-.66);
        add(new T.BoxGeometry(.044,.013,.022).rotateY(sign*.42)
          .translate(sign*x,h-spec.radius,z),'Brake');
      }
    }
    add(new T.BoxGeometry(.17,.12,.074).rotateY(sign*.42)
      .translate(sign*.703,.614-spec.radius,1.969),'Recess');
    const pane=new T.PlaneGeometry(1,1,20,10);
    const pos=pane.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const v=pos.getY(i)+.5,t=pos.getX(i)+.5;
      const h=.73+.207*v;
      const z=T.MathUtils.lerp(-.669+.1*v+.224*v*v,.155-.043*v,t);
      const x=.557-.49*(h-.72)-.175*(z+.123)**2-.048*(h-.72)**2;
      pos.setXYZ(i,sign*x,h-spec.radius,z);
    }
    if(sign>0) {
      const index=pane.index.array;
      for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
    }
    pane.computeVertexNormals();
    add(pane,'Tinted glass');
    const cap=new T.SphereGeometry(1,14,8).scale(.039,.031,.069).translate(sign*.592,.739-spec.radius,-.55);
    cap.computeBoundingBox();
    if(sign>0)mirror.union(cap.boundingBox);
    add(cap,'Graphite');
    add(new T.BoxGeometry(.092,.019,.032).translate(sign*.559,.72-spec.radius,-.55),'Graphite');
    add(new T.CircleGeometry(.017,12).translate(sign*.592,.74-spec.radius,-.483),'Smoked');
  }
}

// Back the open arches behind the retained wheels. The donor's brake drums
// were fused to its wheels and left the opposite side of the body exposed.
export function archLiners(spec,add) {
  for(const sign of [-1,1])for(const z of [-spec.halfBase,spec.halfBase]) {
    add(new T.CircleGeometry(spec.radius-.02,48).rotateY(sign*Math.PI/2)
      .translate(sign*(spec.halfTrack-spec.width*.62),0,z),'Recess');
  }
}
