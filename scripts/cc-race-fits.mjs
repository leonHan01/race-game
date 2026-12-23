import * as T from 'three';

// Axles and material slots are specific to the archives in cc-showroom-sources.json.
// In source space the longest dimension is 5000. After fitting, h is in metres above ground.
const base={mirrorInk:true,skip:[],error:()=>.006,rate:()=>1};

// Keep the GT500's roof line and recess both bonnet outlets.
function supra(p,s) {
  const z=p.z, h=p.y+s.radius, x=Math.abs(p.x);
  const bell=(d,r)=>1-T.MathUtils.smoothstep(Math.abs(d),0,r);
  const offset=-.045*bell(z+.9,.4)+.116*bell(z+.5,.41)+.043*bell(z-.2,.6)
    -.067*bell(z-1.1,.59)-.056*bell(z-1.7,.53)
    -.126*bell(z+1.8,.321)*bell(x-.315,.185);
  p.y=Math.min(s.height-s.radius,p.y+offset*bell(x,.96)*T.MathUtils.smoothstep(h,.531,.717));
}

export const raceFits = {
  f488gt3:{
    ...base,ids:['f488gt3'],scale:1024.5552696652937,x:.3,yaw:-.1851,
    front:1312,rear:-1462,hub:69,width:1051,hinge:-.821,glassEnd:.344,
    reverseShell:true,top:889,shape:(p,s)=>{p.y=Math.min(p.y,s.height-s.radius);},
    paint:[25],glass:[2],
    skip:[0,1,4,6,7,8,9,10,11,12,15,17,18,19,20,23,24,26,27,28,29,30,31,32,33,34,35,36,38,39,42,45,46,48,49],
    finish:{3:'Recess',5:'Recess',13:'Graphite',14:'Recess',16:'Graphite',21:'Graphite',22:'Recess',
      37:'Bright rim',40:'Recess',41:'Graphite',43:'Brake',44:'Daylight',47:'Recess'},
    surface:(i,mat,c,h)=>{
      if(i===46 && h<.199)return 'Graphite';
      if(i===46 && h<.375 && c.z< -2.146 && Math.abs(c.x)<.535)return 'Recess';
      if(i===45 || (i===46 && c.z>1.38 && h>1.026))return 'Graphite';
      if(mat==='Tinted glass' && (h<.71||Math.abs(c.z)>1.55))return c.z>1.8?'Brake':c.z< -1.47 && h>.41?'Daylight':'Smoked';
      return mat;
    },
    rate:mat=>mat==='paint'?.78:mat==='Tinted glass'?.9:.31,
  },
  supragt500:{
    ...base,ids:['supradenso'],mirrorInk:false,body:'supragt500',scale:1015.1219062603965,
    front:1370,rear:-1378,hub:61,width:1110,hinge:-.545,glassEnd:.58,
    shape:supra,
    skip:[11,12,13],paint:[3],glass:[0],
    finish:{1:'Recess',2:'Graphite',4:'Brake',5:'Brake',6:'Brake',7:'Brake',8:'Daylight',9:'Bright rim',10:'Daylight'},
    rate:()=>.85,
  },
  nsxgt3:{
    ...base,ids:['nsxgt3'],scale:262.47280659408676,
    front:425,rear:-458.5,hub:114,width:342,hinge:-.83,glassEnd:.34,
    last:14,skip:[5,10,12,13],paint:[1],glass:[14],
    finish:{0:'Recess',3:'Graphite',4:'Daylight',6:'Recess',8:'Forged',9:'Garnet lens',11:'Bright rim'},
    surface:(i,mat,c)=>i===4 || (i===14 && Math.abs(c.z)>1.68)
      ? c.z<0?'Daylight':c.y<.252?'Garnet lens':c.z<1.51?'Graphite':'Brake' : mat,
  },
  g55gt3:{
    ...base,ids:['g55gt3'],scale:1154.7290722552546,
    front:1417,rear:-1417,hub:376,width:1080,hinge:-.43,glassEnd:.64,
    skip:[1,2,3,4,13,18,19,20],paint:[6],glass:[14],
    finish:{5:'Graphite',7:'Brake',8:'Brake',9:'Brake',10:'Recess',11:'Bright rim',12:'Forged',15:'Recess',16:'Garnet lens',17:'Recess',22:'Bright rim'},
    surface:(i,mat)=>[72,74,75,76].includes(i)?'Daylight':i===97?'Graphite':mat,
    rate:mat=>mat==='paint'?.73:mat==='Graphite'?.35:1,
  },
  rs01:{
    ...base,ids:['rs01'],scale:1111.2283638610968,
    front:1472,rear:-1456,hub:376,width:1030,hinge:-.89,glassEnd:.41,
    shape:p=>{
      if(p.z>-.88 && p.z<-.48 && p.y>.467 && Math.abs(p.x)>.878)
        p.x+=Math.sign(p.x)*.089*T.MathUtils.smoothstep(Math.abs(p.x),.878,.979);
    },
    omit:i=>i<12||i===17,paint:[5,3],glass:[2],
    finish:{0:'Graphite',1:'Graphite',4:'Recess',6:'Daylight'},
    surface:(i,mat)=>{
      if(mat==='Tinted glass' && i!==921)return 'Graphite';
      if(i===867||i===879||i===577||i===664)return 'Brake';
      return mat;
    },
  },
  kz1r:{
    ...base,ids:['kz1r'],scale:269.5754955150619,x:4,yaw:-Math.PI/2,
    front:1325,rear:-1632,hub:370,width:1081,hinge:-.82,glassEnd:.357,
    paint:[2],glass:[13],skip:[4,5],
    finish:{0:'Garnet lens',1:'Graphite',3:'Bright rim',6:'Recess',7:'Graphite',8:'Daylight',9:'Forged',10:'Graphite',11:'Bright rim',12:'Smoked'},
    omitWheel:p=>Math.abs(p.x)>.56&&Math.hypot(p.y,Math.abs(p.z)-1.325)<.36,
  },
  bentleygt3:{
    ...base,ids:['bentleygt3'],scale:469.67487513251956,
    front:1566,rear:-1370,hub:389,width:1021,hinge:-.64,glassEnd:.72,addWing:true,
    skip:[0,1,2,3,13,14,15,18,20],paint:[16],glass:[21],omit:i=>i===708||i===709,
    finish:{4:'Recess',5:'Recess',6:'Bright rim',7:'Recess',8:'Graphite',9:'Forged',10:'Recess',11:'Recess',12:'Recess',17:'Graphite',19:'Daylight',22:'Brake'},
    surface:(i,mat,c)=>i===706||i===710 ? c.z<-1.7?'Daylight':c.z>1.8 && c.y<.59?'Brake':Math.abs(c.x)>.93?'Bright rim':i===710?'Tinted glass':'Graphite':mat,
    shape:(p,s)=>{
      const flare=T.MathUtils.smoothstep(Math.abs(p.x),.65,.95) * (1-T.MathUtils.smoothstep(Math.abs(Math.abs(p.z)-s.halfBase),.24,.73));
      p.x*=1+.052*flare;
    },
    rate:mat=>mat==='paint'?.57:mat==='Tinted glass'?.6:.16,
  },
};

export function raceDetails(key,s,add,wing,batches) {
  if(!Object.hasOwn(raceFits,key))return;
  if(key==='f488gt3' || key==='bentleygt3' || key==='kz1r'){
    // Angled louvres follow each crown, independent of the wrap texture.
    const [x,z,h,slope,bank]=key==='f488gt3'?[.894,-1.269,.822,.029,.267]:
      key==='bentleygt3'?[.908,-1.264,.873,.061,.141]:[.842,-1.307,.805,-.045,.14];
    for(const sign of [-1,1]){
      for(let j=-2;j<=2;j++){
        const dz=j*.044;
        const blade=new T.BoxGeometry(.122,.014,.028).rotateX(-.23).rotateZ(-sign*bank);
        add(blade.translate(sign*x,h+.006+slope*dz-s.radius,z+dz),'Graphite');
      }
    }
  }
  if(key==='kz1r'||key==='f488gt3'){
    const ferrari=key==='f488gt3';
    for(const sign of [-1,1]){
      for(const height of [.244,.314]){
        const flick=new T.BoxGeometry(.142,.018,.339).rotateX(-.26).rotateY(sign*.601);
        add(flick.translate(sign*(ferrari?.874:.868),height-s.radius,ferrari?-1.991:-1.878),'Graphite');
      }
      if(!ferrari)add(new T.BoxGeometry(.119,.052,1.774).translate(sign*.915,.123-s.radius,0),'Graphite');
    }
  }
  if(key==='bentleygt3') {
    wing(s,add,2.18,1.928,.29,.885);
    const blade=new T.BoxGeometry(2.02,.043,.273,36,1,2),p=blade.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+.238*p.getX(i)**2);
    add(blade.translate(0,.115-s.radius,-s.nose+.137),'Graphite');
    for(const sign of [-1,1]) {
      add(new T.BoxGeometry(.178,.121,1.84).translate(sign*.938,.144-s.radius,.013),'Graphite');
      for(const h of [.251,.353])add(new T.BoxGeometry(.105,.018,.411).rotateX(-.26)
        .rotateY(.47*sign).translate(sign*.911,h-s.radius,-2.023),'Graphite');
    }
  }
  if(key==='supragt500'||key==='bentleygt3'){
    for(const sign of s.sideExhaust.rightOnly?[1]:[-1,1]){
      const x=sign*(s.exhaustX-s.exhaustInset),y=s.exhaustY-s.radius,z=s.sideExhaust.z;
      add(new T.CylinderGeometry(.064,.064,.195,32,1,true).rotateZ(Math.PI/2).translate(x-sign*.096,y,z),'Forged');
      add(new T.RingGeometry(.05,.064,32).rotateY(sign*Math.PI/2).translate(x,y,z),'Bright rim');
      add(new T.CircleGeometry(.05,32).rotateY(sign*Math.PI/2).translate(x,y,z),'Recess');
    }
  }
  if(key==='kz1r'){
    // Fit the two ring lights to the angles of the original red lenses.
    for(const [x,h,depth] of [[.514,.8,2.026],[.672,.785,1.992]]){
      const led=new T.TorusGeometry(.052,.009,8,64).rotateY(.165).rotateX(.135);
      add(led.translate(x,h-s.radius,depth),'Brake');
    }
  }
  // Both lamp banks share one lens profile. Use a reflected copy so
  // independent simplification does not leave mismatched outlines.
  if(key!=='supragt500' && key!=='nsxgt3') {
    for(const name of ['Brake','Daylight'])pairLamps(batches.get(name));
  }
  graphics(key,s,add,batches);
}

// Screen strip centre, rear wing station, timing board height and depth,
// and the lower rain lamp. These values use the fitted axle coordinates.
const signage={
  bentleygt3:[-.377,2.156,.499,2.497,.224],
  f488gt3:[-.563,2.08,.521,2.138,.326],
  nsxgt3:[-.763,2.034,.591,2.171,.39],
  kz1r:[-.49,1.884,.514,2.166,.324],
  rs01:[-.688,2.009,.52,2.264,.317],
  g55gt3:[.043,2.061,.473,2.181,.301],
  supragt500:[-.235,2.314,.497,2.399,.302],
};

function graphics(key,s,add,batches){
  const [front,wing,plate,z,light]=signage[key];
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  const shell=Array.from(batches.values(),b=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
    g.setIndex(b.indices);
    return new T.Mesh(g,mat);
  });
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,-1,0);
  function top(x,z){
    ray.ray.origin.set(x,2,z);
    const hit=ray.intersectObjects(shell,false)[0];
    return hit.point.addScaledVector(T.Object3D.DEFAULT_UP,.004);
  }
  // Map dedicated rectangles from the last 128 rows of the original wrap.
  function patch([left,y,width,height],point,cols=12,rows=4){
    const g=new T.PlaneGeometry(1,1,cols,rows);
    const {position:p,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=1-uv.getY(i);
      const pos=point(u,v);
      p.setXYZ(i,pos.x,pos.y,pos.z);
      uv.setXY(i,(left+width*u)/1536,(y+height*v)/1664);
    }
    g.computeVertexNormals();
    add(g,'paint','atlas');
  }
  const gt500=key==='supragt500';
  if(!gt500) {
    const rear={nsxgt3:1.526,bentleygt3:1.225,rs01:1.121,g55gt3:1.281}[key]??wing;
    patch([266,1542,679,116],(u,v)=>top((.5-u)*1.016,front-.126*(v-.5)-.098*(u-.5)**2),26);
    patch([6,1540,244,71],(u,v)=>top((u-.5)*.318,rear+(v-.5)*.104));
    patch([963,1542,263,116],(u,v)=>new T.Vector3((u-.5)*.348,plate+(.5-v)*.124-s.radius,z));
    add(new T.BoxGeometry(.358,.136,.127).translate(0,plate-s.radius,z-.065),'Graphite');
  }
  // The endplate and nose sponsors use different islands of the original atlas.
  const [reach,noseX,noseY]={
    f488gt3:[.59,.664,.318],nsxgt3:[.59,.683,.367],bentleygt3:[.67,.577,.445],
    kz1r:[.444,.412,.371],rs01:[.598,.469,.43],g55gt3:[.594,.579,.405],supragt500:[.52,.484,.361],
  }[key];
  for(const side of [-1,1]){
    ray.ray.direction.set(0,-1,0);
    patch([6,1622,244,37],(u,v)=>top(side*reach+(u-.5)*.292,wing+.069*(v-.5)));
    if(gt500)continue;
    // Align the small flag on the upper side of the wing, inside the tip.
    patch([1244,1542,246,65],(u,v)=>top(side*.343+(u-.5)*.143,wing+.052*(v-.5)));
    ray.ray.direction.set(0,0,1);
    patch([1242,1619,249,40],(u,v)=>{
      ray.ray.origin.set(side*noseX+(.5-u)*.154,noseY+(.5-v)*.032-s.radius,-3);
      const hit=ray.intersectObjects(shell,false)[0];
      return hit.point.addScaledVector(ray.ray.direction,-.004);
    },8,2);
  }
  for(const mesh of shell)mesh.geometry.dispose();
  mat.dispose();
  if(key==='supragt500')return;
  const depth=s.tail-.012;
  add(new T.BoxGeometry(.145,.082,.166).translate(0,light-s.radius,depth-.084),'Recess');
  for(const side of [-1,1]){
    add(new T.BoxGeometry(.126,.025,.008).translate(0,light-s.radius+side*.015,depth),'Brake');
  }
  // Sweep the carbon lip up at both ends and tie the fins into the undertray.
  const lip=new T.BoxGeometry(1.41,.036,.438,42,1,2),p=lip.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    p.setZ(i,p.getZ(i)-.16*x*x);
    p.setY(i,p.getY(i)+.043*(Math.abs(x)/.74)**3);
  }
  lip.computeVertexNormals();
  add(lip.translate(0,.078-s.radius,s.tail-.221),'Graphite');
  for(const x of [-.636,-.497,-.159,.159,.497,.636]){
    add(new T.BoxGeometry(.012,.126,.44).rotateX(-.094)
      .translate(x,.147-s.radius,s.tail-.247-.16*x*x),'Graphite');
  }
}

function pairLamps(b){
  const {positions:p,normals:n,colors:c,indices}=b;
  const ids=new Map();
  b.positions=[];b.normals=[];b.colors=[];b.indices=[];
  b.bounds.makeEmpty();
  for(let j=0;j<indices.length;j+=3){
    const [a,d,e]=indices.slice(j,j+3);
    if(p[3*a]+p[3*d]+p[3*e]<0)continue;
    for(const sign of [1,-1]){
      for(const i of sign>0?[a,d,e]:[a,e,d]){
        const k=2*i+Number(sign<0);
        if(!ids.has(k)){
          ids.set(k,b.positions.length/3);
          const point=new T.Vector3().fromArray(p,i*3);
          point.x*=sign;
          b.bounds.expandByPoint(point);
          b.positions.push(...point.toArray());
          b.normals.push(sign*n[i*4],...n.slice(i*4+1,i*4+4));
          b.colors.push(...c.slice(i*4,i*4+4));
        }
        b.indices.push(ids.get(k));
      }
    }
  }
}
