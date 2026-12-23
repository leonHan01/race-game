import * as T from 'three';
import { raceFits, raceDetails } from './cc-race-fits.mjs';

// Source dimensions are normalized to a length of 5000. Wheel centres,
// glazing and trim slots refer to the pinned scene.gltf in each ZIP.
const detail = {
  skip: [], finish: {}, error: () => .009,
  rate: (mat,n) => mat==='paint' ? .24 : mat==='Tinted glass' ? .38 : n>8000 ? .055 : .19,
};

function tomahawkGlazing(mat,c,h){
  const x=Math.abs(c.x);
  if(x>.33 && x<.538 && h>.729+.053*c.z && h<.94 && c.z>-.52 && c.z<.288)return 'Tinted glass';
  return mat;
}

export const showroomFits = {
  ...raceFits,
  grgt3: {
    ...detail, ids:['grgt3'], scale:1008.3032413715366, yaw:Math.PI,
    front:1039, rear:-1711, hub:338, width:1035, hinge:-.455, glassEnd:.783,
    paint:[0], glass:[], skip:[2,5,6], omit:i=>i===15 || i===20,
    finish:{1:'Graphite',3:'Smoked',4:'Recess'},
    surface:(i,mat,c)=>{
      if((i===10 || i===9) && c.z>1.94 && Math.abs(c.x)>.29 && c.y>.264 && c.y<.355)return 'Brake';
      if(i===59 || i===61)return 'Tinted glass';
      if(i===17 || i===49 || i===51)return 'Daylight';
      if(i>=55 && i<=58 || i===60)return 'Brake';
      if(i===52)return c.z>0?'Garnet lens':'Daylight';
      if(i===8 || i===13 || i===48 || i===53)return 'Bright rim';
      if(i===22)return 'Recovery red';
      if(i===6 || i===7 || i===46 || i===50)return 'Recess';
      if(i<=10 && i!==1 && i!==2)return 'Graphite';
      return mat;
    },
    rate:(mat,n,k)=>k===0 ? (n>10000 ? .25 : .189) : k===3 ? .43 : .081,
  },
  slsgt3: {
    ...detail, ids:['slsgt3'], scale:250.49749472882536, x:3174, yaw:Math.PI,
    front:1416, rear:-1445, hub:350, width:1045, hinge:-.442, glassEnd:.82,
    paint:[24], glass:[12,17,22], skip:[0,1,2,3,10,25,26,27,28,29],
    finish:{4:'Bright rim',5:'Bright rim',6:'Smoked',7:'Brake',8:'Daylight',9:'Recess',
      11:'Graphite',13:'Bright rim',14:'Recess',15:'Garnet lens',16:'Daylight',18:'Forged',21:'Recess'},
    omitWheel:p=>Math.abs(p.x)>.6 && Math.hypot(p.y,Math.abs(p.z)-1.34)<.343,
    surface:(idx,mat,c)=>idx===27 && c.z<1.2?'Bright rim':mat,
    rate:(mat,n,k)=>k===24 ? .58 : .29,
  },
  corvettecx: {
    ...detail, ids:['corvettecx'], scale:2738.815623843299, front:1100, rear:-1710,
    hub:405, width:1136, hinge:-.84, glassEnd:.39,
    ...corvette(false),
  },
  corvettecxr: {
    ...detail, ids:['corvettecxr'], scale:5000.000111758712, yaw:-Math.PI/2, front:1370, rear:-1510,
    hub:-208, width:1090, hinge:-.86, glassEnd:.39,
    ...corvette(true),
  },
  f458: {
    ...detail, ids:['f458'], scale:1657.5822780350395, yaw:Math.PI/2,
    front:1441, rear:-1492, hub:-297, width:1062, hinge:-.92, glassEnd:.34,
    shape:italia,
    surface:(i,mat,c,h)=>i===3 && h<.23 && Math.abs(c.x)>.828 ? 'paint' : mat,
    paint:[1,12], glass:[0], skip:[15],
    finish:{2:'Daylight',3:'Graphite',4:'Garnet lens',5:'Brake',6:'Smoked',7:'Recess',8:'Forged',9:'Brake',10:'Bright rim',11:'Recess',13:'Bright rim',14:'Recess'},
    rate:mat=>mat==='paint' ? .62 : .42,
  },
  missionx: {
    ...detail, ids:['missionx'], scale:109680.4204349254, x:-26,
    front:1478, rear:-1517, hub:235, width:1067, hinge:-.81, glassEnd:.3,
    paint:[0], glass:[4], last:149, skip:[2,5,6,11,12,13,16,18,20,23,25,27,28,29],
    finish:{1:'Recess',3:'Graphite',7:'Brake',8:'Daylight',9:'Bright rim',10:'Recess',14:'Graphite',15:'Forged',17:'Brake',21:'Recess',24:'Bright rim',26:'Smoked'},
    rate:(mat,n,k)=>k===0 ? .86 : k===3 ? .08 : .18,
  },
  temerario: {
    ...detail, ids:['temerario'], scale:1022.2465327357548, x:-1.5,
    front:1435, rear:-1318, hub:345, width:1047, hinge:-.83, glassEnd:.34,
    paint:[2,3,4,6], glass:[32], skip:[0,1,7,9,10,11,12,13,14,15,16,23,24,25,26,36],
    finish:{17:'Recess',18:'Daylight',19:'Daylight',20:'Recess',21:'Forged',22:'Bright rim',29:'Smoked',30:'Forged',34:'Brake',37:'Recess'},
    surface:(idx,mat,c,h)=>{
      if(idx===17)return c.z>0?'Brake':'Daylight';
      if(idx===18 && c.z>0)return 'Brake';
      if(idx===38 && (Math.abs(c.z)>1.72 || h<.585))return c.z>0?'Garnet lens':'Smoked';
      return mat;
    },
    rate:(mat,n,k)=>k===37||k===27 ? .011 : mat==='paint' ? .248 : .046,
    error:i=>i>=43 || i===30 || i===31 || i===32 ? .068 : .016,
  },
  a3sport: {
    ...detail, ids:['a3sport'], scale:11.720307005659, x:-1,
    front:1473, rear:-1531, hub:371, width:919, hinge:-.784,
    paint:[0], glass:[3], skip:[10,11,12,13,14],
    finish:{1:'Recess',2:'Polished chrome',4:'Brake',5:'Daylight',6:'Graphite',7:'Daylight',8:'Recess',9:'Bright rim'},
    surface:(idx,mat,c)=>idx===6 && c.z>0?'Garnet lens':mat,
    rate:(mat,n,k)=>k===0 ? .16 : k===3 ? .17 : .042,
    error:i=>i<2 ? .006 : .016,
  },
  fvision: {
    ...detail, ids:['fvision','fvision75'], scale:789.8349279635752,
    front:1219, rear:-1603, hub:380, width:1140, hinge:-.89, glassEnd:.29,
    paint:[0,38], glass:[31], skip:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,40,41],
    finish:{26:'Recess',27:'Graphite',28:'Smoked',29:'Graphite',30:'Bright rim',32:'Smoked',33:'Daylight',34:'Bright rim',35:'Garnet lens',36:'Brake',37:'Recess',39:'Forged'},
    surface:(i,mat,c,h)=>{
      if(i===46 && c.z< -1.6 && h<.53)return 'Daylight';
      if(i===46 && h>.675 && Math.abs(c.z)<1.47)return 'Tinted glass';
      if(i===49 || i===45)return c.z<1.2?'Graphite':'Brake';
      if(i===50&&c.z>-.8)return 'Bright rim';
      return mat;
    },
    rate:(mat,n,k)=>k===0 ? .218 : k===29 ? .075 : .12,
  },
  mclarenvgt: {
    ...detail, ids:['mclarenvgt'], scale:851.94201724,
    front:1209, rear:-1748, hub:382, width:1150, hinge:-1.02, glassEnd:.29,
    paint:[8,9], glass:[14], skip:[0,1,2,3,4,5,6,11,12,13,16,19,21,22,23,28,31,32,33,34,35,36,37,38,39,40],
    finish:{7:'Recess',15:'Daylight',17:'Forged',18:'Bright rim',20:'Brake',24:'Smoked',27:'Graphite',30:'Brake'},
    omitWheel:p=>Math.abs(p.x)>.622 && Math.hypot(p.y,Math.abs(p.z)-1.4955)<.354,
    surface:(i,mat,c,h)=>{
      const x=Math.abs(c.x);
      if(i===29 && c.z< -1.75 && h<.56)return 'Daylight';
      if(h>.73 && Math.abs(c.z)<.28 && x<.59 && x>.21)return 'Tinted glass';
      if(h>.25 && (i===42 || i===43 || i===44 || (i>=19 && i<=24)) && x>.45 && c.z<1.85)return 'paint';
      return mat;
    },
    rate:(mat,n,k)=>k===8||k===14 ? .9 : .21,
  },
  tomahawkx: {
    ...detail, ids:['tomahawkx'], scale:99020.58279937136, x:-4.5,
    front:1469, rear:-1493, hub:266, width:1112, hinge:-.873, glassEnd:.31,
    paint:[19,20,21,29,33], glass:[31], omit:i=>i<24||i>=128, skip:[32],
    finish:{16:'Graphite',17:'Forged',18:'Brake',22:'Recess',24:'Daylight',25:'Bright rim',26:'Smoked'},
    surface:(idx,mat,c,h)=>idx===35?'Brake':tomahawkGlazing(mat,c,h),
    rate:(mat,n,k)=>k===22 ? .092 : mat==='paint'||k===31 ? .82 : .19,
  },
  tomahawkr: {
    ...detail, ids:['tomahawkr'], scale:99020.59056165,
    front:1482, rear:-1480, hub:269, width:1112, hinge:-.873, glassEnd:.31,
    paint:[3,22], glass:[27], omit:i=>i>=59&&i<=94||i>=97, skip:[28],
    finish:{1:'Forged',2:'Forged',4:'Bright rim',5:'Recess',7:'Recess',8:'Brake',9:'Bright rim',20:'Daylight',21:'Brake',24:'Recess'},
    surface:(idx,mat,c,h)=>tomahawkGlazing(mat,c,h),
    rate:(mat,n,k)=>k===7 ? .075 : mat==='paint'||k===27 ? .88 : .18,
  },
};

// Both CX meshes use a single material with the tyres attached to the
// chassis. Trim the four wheel openings before reducing the mesh.
// Split a triangle where a material edge intersects it. The two halves share
// the exact intersection points, even at the low-poly canopy boundary.
function cutPanels(geo,indices,regions,add) {
  const {position,normal}=geo.attributes;
  const groups=new Map();
  function emit(name,polygon){
    if(polygon.length<3)return;
    if(!groups.has(name))groups.set(name,{p:[],n:[],i:[],map:new Map()});
    const {p,n,i,map}=groups.get(name);
    const ids=polygon.map(({pos,norm})=>{
      const id=pos.toArray().map(x=>Math.round(x*1e5)).join();
      if(!map.has(id)){
        map.set(id,p.length/3);
        p.push(...pos.toArray());
        n.push(...norm.toArray());
      }
      return map.get(id);
    });
    for(let j=2;j<ids.length;j++)i.push(ids[0],ids[j-1],ids[j]);
  }
  for(let i=0;i<indices.length;i+=3){
    let poly=[0,1,2].map(j=>({
      pos:new T.Vector3().fromBufferAttribute(position,indices[i+j]),
      norm:new T.Vector3().fromBufferAttribute(normal,indices[i+j]),
    }));
    for(const [name,test] of regions){
      const values=poly.map(({pos})=>test(Math.abs(pos.x),pos.y+.359,pos.z));
      if(values.every(d=>d<0))continue;
      const inside=[],outside=[];
      for(let j=0;j<poly.length;j++){
        const k=(j+1)%poly.length,a=poly[j],b=poly[k];
        (values[j]>=0?inside:outside).push(a);
        if((values[j]>=0)!==(values[k]>=0)){
          const t=values[j]/(values[j]-values[k]);
          const point={pos:a.pos.clone().lerp(b.pos,t),norm:a.norm.clone().lerp(b.norm,t).normalize()};
          inside.push(point);
          outside.push(point);
        }
      }
      emit(name,inside);
      poly=outside;
      if(poly.length<3)break;
    }
    emit('paint',poly);
  }
  for(const [name,{p,n,i}] of groups){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setIndex(i);
    add(g,name,'panel');
  }
}

function corvette(race) {
  return {
    paint:[0], glass:[], rate:()=>.112, error:()=>.0038,
    omitWheel:p=>Math.abs(p.x)>.625 && Math.hypot(p.y,Math.abs(p.z)-1.455)<.376,
    split:(g,indices,add)=>cutPanels(g,indices,[
      ['Graphite',(x,h,z)=>Math.max(.143-h,Math.min(x-.62,.389-Math.hypot(h-.359,Math.abs(z)-1.455)))],
      ['Graphite',(x,h,z)=>Math.min(.019-Math.abs(z-.44),h-.713,.723-x)],
      ['Tinted glass',(x,h,z)=>Math.min(h-.686-.054*Math.abs(z),.721-.185*((z-.12)/1.4)**2-x,
        z+1.59-x*x*.94,1.01-z-x*x*.56)],
      ['Daylight',(x,h,z)=>Math.min(-1.83-z,x-.49,.961-x,.033-Math.abs(h-(.49+.23*(x-.49))))],
      ['Brake',(x,h,z)=>Math.min(z-1.93,x-.261,1-x,.033-Math.abs(h-(.647+.126*(x-.34))))],
      ['Graphite',(x,h,z)=>Math.max(Math.min(z-1.78,.39-h),Math.min(-2.08-z,.31-h),race?Math.min(h-1.017,z-1.25):-1)],
    ],add),
  };
}

function wing(s,add,z,span,depth,bottom) {
  const top=s.height-s.radius;
  for(const sign of [-1,1]) {
    const rise=s.height-bottom;
    add(new T.BoxGeometry(.032,rise+.018,.088).rotateX(.28)
      .translate(sign*span*.27,top-rise/2-.04,z-.054),'Graphite');
    add(new T.BoxGeometry(.014,.123,depth+.034).rotateX(-.113)
      .translate(sign*span*.5,top-.088,z),'Graphite');
  }
  const blade=new T.BoxGeometry(span,.038,depth,24,1,8);
  const p=blade.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=2*p.getZ(i)/depth;
    p.setY(i,p.getY(i)*(1-.72*u*u)+.028*u+.012*u*u-.04532);
  }
  blade.computeVertexNormals();
  add(blade.translate(0,top,z),'Graphite');
}

// Project the original narrow colour strips onto the new panels. Sample the
// exterior on both sides so that the trim follows the different curvatures.
function pinstripes(key,s,add,batches){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide});
  const shell=Array.from(batches,([name,b])=>{
    if(key==='fvision' && !name.startsWith('Paint_'))return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
    g.setIndex(b.indices);
    return new T.Mesh(g,material);
  }).filter(Boolean);
  const ray=new T.Raycaster();
  function stripe(name,side,from,to,x,radius,limit){
    let last;
    const pts=[];
    for(let i=0;i<=42;i++){
      const t=i/42,z=T.MathUtils.lerp(from,to,t);
      ray.set(new T.Vector3(side*x(t),2,z),new T.Vector3(0,-1,0));
      const p=ray.intersectObjects(shell,false)[0]?.point;
      if(!p || p.y+s.radius<limit || last && p.distanceTo(last)>.14)break;
      pts.push(p);
      last=p;
    }
    if(pts.length>3)add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length*2,radius,6),name);
  }
  for(const side of [-1,1]){
    if(key==='fvision'){
      stripe('Vermilion stripe',side,-2.03,-.93,t=>.671+.142*t,.009,.32);
      stripe('Vermilion stripe',side,.69,1.72,t=>.782+.079*t,.008,.39);
    } else if(key==='mclarenvgt'){
      stripe('Papaya',side,-2.045,-.98,t=>.792-.075*t,.012,.3);
      stripe('Papaya',side,1.06,1.826,t=>.776+.142*t,.01,.34);
    } else if(key==='missionx'){
      stripe('Satin champagne',side,-2.128,-.747,t=>.68+.081*t,.008,.35);
    } else if(key==='corvettecxr'){
      stripe('CX.R edge',side,-2.24,-1.34,t=>.62+.29*t,.009,.275);
    }
  }
}

function italia(p,s){
  // Retain the measured belt line, bonnet and roof sections of the 458.
  const x=Math.abs(p.x), h=p.y+s.radius, z=p.z;
  const bell=(value,centre,span)=>1-T.MathUtils.smoothstep(Math.abs(value-centre),0,span);
  const roof=bell(x,0,.85)*T.MathUtils.smoothstep(h,.57,.82);
  p.y+=roof*(-.042*bell(z,-1.15,.46)+.025*bell(z,.77,.63));
  p.y+=.052*bell(z,-1.92,.54)*bell(x,0,.632)*T.MathUtils.smoothstep(h,.38,.644);
  p.y+=.033*bell(z,1.325,.65)*bell(x,.74,.292)*T.MathUtils.smoothstep(h,.736,.9);
  if(z>1.65 && x>.78 && h>.35) {
    const band=T.MathUtils.smoothstep(x,.78,.857)*(1-T.MathUtils.smoothstep(x,.881,.932));
    const blend=band*T.MathUtils.smoothstep(h,.35,.45)*(1-T.MathUtils.smoothstep(h,.757,.9));
    p.z+=blend*(1.889-1.08*(x-.86)-z)*T.MathUtils.smoothstep(z,1.65,1.81);
  }
}

export function showroomDetails(key,s,add,mirror,batches) {
  raceDetails(key,s,add,wing,batches);
  if(['fvision','mclarenvgt','missionx','corvettecxr'].includes(key))pinstripes(key,s,add,batches);
  if(key==='temerario'||key==='slsgt3'){
    const z=s.tail-(key==='slsgt3' ? .083 : .256);
    add(new T.TorusGeometry(.039,.009,8,28).translate(-.542,.413-s.radius,z),'Recovery red');
    add(new T.BoxGeometry(.022,.028,.158).translate(-.542,.454-s.radius,z-.072),'Graphite');
  }
  if(key==='fvision'){
    // The two original exhaust layouts have different centre spacing.
    // Join the tips to the recessed rear fascia under the light blade.
    for(const sign of [-1,1]){
      const tunnel=new T.CylinderGeometry(.076,.125,.52,24,1,true);
      tunnel.rotateX(Math.PI/2);
      tunnel.scale(1,.846,1);
      add(tunnel.translate(sign*s.exhaustX,s.exhaustY-s.radius,s.tail-.352),'Graphite');
    }
  }
  if(key==='grgt3'){
    // Two pairs of inner fasteners protrude through the side skirts.
    const trim=batches.get('Graphite').positions;
    for(let i=0;i<trim.length;i+=3) {
      const x=trim[i],h=trim[i+1]+s.radius,z=trim[i+2];
      if(Math.abs(x)>.91 && Math.abs(h-.176)<.02 &&
          (Math.abs(z-.107)<.02 || Math.abs(z-.424)<.02))trim[i]-=Math.sign(x)*.006;
    }
    // A narrow LED bar follows each of the tapered tail corners.
    for(const sign of [-1,1]){
      const points=[[.55,2.128],[.613,2.097],[.68,2.064],[.76,2.027],[.831,1.992]];
      const path=points.map(([x,z])=>new T.Vector3(x*sign,.657-s.radius,z));
      add(new T.TubeGeometry(new T.CatmullRomCurve3(path),32,.013,8),'Brake');
    }
  }
  if(key==='mclarenvgt'){
    // Carry the original ivory 91 on both outward-facing wing plates.
    for(const sign of [-1,1]){
      const line=points=>points.map(([u,v])=>{
        const z=2.128-sign*u;
        return new T.Vector3(sign*(1.016+.035*(z-2.12)-.318*v),.998+v-s.radius,z);
      });
      for(const stroke of [
        [[-.067,0],[-.018,0],[-.018,.053],[-.067,.053],[-.067,0]],
        [[-.018,.034],[-.018,-.034],[-.035,-.046],[-.065,-.046]],
        [[.012,.032],[.037,.053],[.037,-.046]],
      ]) {
        const points=line(stroke);
        for(let i=1;i<points.length;i++)
          add(new T.TubeGeometry(new T.LineCurve3(points[i-1],points[i]),2,.0072,6),'Ivory');
      }
    }
  }
  if(key==='slsgt3') {
    wing(s,add,2.045,1.814,.277,.845);
    // GT3 splitter, side pipes and full-length sill extensions.
    const splitter=new T.BoxGeometry(1.782,.042,.38,32,1,2);
    const edge=splitter.attributes.position;
    for(let i=0;i<edge.count;i++)edge.setZ(i,edge.getZ(i)+.236*edge.getX(i)**2);
    add(splitter.translate(0,.124-s.radius,-2.19),'Graphite');
    add(new T.BoxGeometry(1.53,.103,.18).translate(0,.189-s.radius,-2.103),'Recess');
    for(const sign of [-1,1]){
      const x=sign*(s.exhaustX-s.exhaustInset), y=s.exhaustY-s.radius, z=s.sideExhaust.z;
      add(new T.BoxGeometry(.142,.087,1.752).translate(sign*.927,.155-s.radius,.013),'Graphite');
      add(new T.CylinderGeometry(.064,.064,.195,32,1,true).rotateZ(Math.PI/2)
        .translate(x-sign*.096,y,z),'Forged');
      add(new T.RingGeometry(.05,.064,32).rotateY(sign*Math.PI/2).translate(x,y,z),'Bright rim');
      add(new T.CircleGeometry(.05,32).rotateY(sign*Math.PI/2).translate(x,y,z),'Recess');
    }
  }
  if(key==='a3sport'){
    wing(s,add,1.787,1.48,.184,1.232);
    add(new T.BoxGeometry(1.466,.106,.204).translate(0,.263-s.radius,1.932),'Graphite');
  }
  // Cars with flush cameras have no projecting mirror. Bound the forward
  // corner of the opening with the actual window edge instead.
  if(mirror.isEmpty()){
    const glass=batches.get('Tinted glass').bounds;
    const z=Math.max(glass.min.z,showroomFits[key].hinge);
    mirror.expandByPoint(new T.Vector3(glass.max.x,glass.max.y,z));
  }
}
