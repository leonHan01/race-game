import * as T from 'three';

// Spoke count, casting, face finish, caliper colour. Wheel-local +X is outboard.
const silver='Bright rim', black='Black lacquer', grey='Forged', polished='Polished chrome';
const styles={
  rxvision:[10,'edge',black,'313339'],
  tz3:[12,'holes',polished,'2d3440'],
  z8coupe:[5,'twin',silver,'434449'],
  f12cilindri:[5,'diamond',black,'ffc22d'],
  bristolfighter:[17,'petal',polished,'44494e'],
  supraa90:[5,'fork',black,'b61222'],
  f12berlinetta:[5,'fork',grey,'ffbf21'],
  vipergts:[6,'fork',grey,'d80a18'],
  peugeot907:[16,'wire',silver,'444445'],
  sagaris:[7,'petal',polished,'f1b827'],
  ferrariroma:[5,'star',silver,'25272d'],
  db7zagato:[7,'flat',silver,'393d42'],
  devongtx:[7,'twin',polished,'30353a'],
  one77:[7,'fork',grey,'b2b5bc'],
  z4e86:[5,'twin',silver,'44494e'],
  alfa8c:[5,'holes',silver,'28282e'],
  slrmclaren:[19,'turbine',grey,'bf1420'],
  corvettec7:[5,'fork',black,'bf0e24'],
};
export function wheelFace(id,doc,primitive) {
  const [count,pattern,finish,caliper]=styles[id];
  const wheel=doc.meshes[2];
  const pbr=name=>doc.materials.find(m=>m.name.startsWith(name)).pbrMetallicRoughness;
  pbr('Ceramic caliper').baseColorFactor=[...new T.Color('#'+caliper).toArray(),1];
  // Keep only the stock barrel, tyre and rotor. The new cap and lugs seat
  // on the dish instead of floating above the old spoke geometry.
  wheel.primitives=wheel.primitives.filter(p=>![black,polished,silver].includes(doc.materials[p.material].name));
  const batches=new Map();
  function part(mat,g){
    if(!batches.has(mat))batches.set(mat,{positions:[],indices:[],normals:[],colors:[],uv:[],bounds:new T.Box3()});
    const mesh=batches.get(mat),offset=mesh.positions.length/3;
    const {position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      const p=new T.Vector3().fromBufferAttribute(position,i);
      mesh.positions.push(...p.toArray());
      mesh.bounds.expandByPoint(p);
      const n=new T.Vector3().fromBufferAttribute(normal,i).normalize();
      mesh.normals.push(...n.toArray().map(c=>Math.round(c*32767)),0);
      const shade=Math.round(120+135*T.MathUtils.smoothstep(p.x,.094,.137));
      mesh.colors.push(shade,shade,shade,255);
    }
    for(let i=0;i<(g.index?.count??position.count);i++)mesh.indices.push(offset+(g.index?g.index.getX(i):i));
  }
  const ring=(mat,r,t,x)=>part(mat,new T.TorusGeometry(r,t,6,64).rotateY(Math.PI/2).translate(x,0,0));
  const cap=(mat,r,x,d,y=0,z=0,n=32)=>part(mat,new T.CylinderGeometry(r,r,d,n).rotateZ(Math.PI/2).translate(x,y,z));
  ring(finish,.25,.012,.131);
  ring(finish===black?grey:polished,.258,.003,.141);
  ring(finish,.238,.004,.132);
  cap(finish,.064,.112,.026);
  cap(black,.032,.129,.012);
  ring(polished,.032,.002,.135);
  cap(id.startsWith('f12')||id==='ferrariroma'?'Ivory':finish,.024,.136,.003);
  const bolts=id==='vipergts'?6:5;
  for(let i=0;i<bolts;i++){
    const a=Math.PI*(2*i+1)/bolts,y=.047*Math.cos(a),z=.047*Math.sin(a);
    cap(black,.011,.128,.009,y,z,12);
    cap(polished,.007,.133,.008,y,z,6);
  }
  if(pattern==='holes'){
    const disk=new T.Shape(),alfa=id==='alfa8c';
    disk.absarc(0,0,.249,0,2*Math.PI,false);
    const centre=new T.Path();
    centre.absarc(0,0,.061,0,2*Math.PI,true);
    disk.holes.push(centre);
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count,cut=new T.Path();
      const r=alfa ? .084:.035,offset=alfa ? .155:.172;
      cut.absarc(offset*Math.cos(a),offset*Math.sin(a),r,0,2*Math.PI,true);
      disk.holes.push(cut);
    }
    const disc=new T.ExtrudeGeometry(disk,{depth:.014,curveSegments:alfa?16:9,bevelThickness:.006,bevelSize:.005,bevelSegments:2})
      .rotateY(Math.PI/2).translate(.121,0,0);
    const p=disc.attributes.position;
    for(let j=0;j<p.count;j++)p.setX(j,p.getX(j)-.022*Math.exp(-((Math.hypot(p.getY(j),p.getZ(j))/.12)**2)));
    disc.computeVertexNormals();
    part(finish,disc);
  } else {
    // Curved cross sections. Split the Y spokes beyond the hub and taper
    // the machined face independently of the dark backing.
    const widths={edge:.03,diamond:.08,twin:.018,fork:.019,petal:count>10 ? .021:.047,
      wire:.015,star:.05,flat:.061,turbine:.033};
    const ySpoke=pattern==='fork',twins=pattern==='twin';
    for(let i=0;i<count;i++)for(const split of twins||ySpoke?[-1,1]:[0]){
      function blade(inlay) {
        const g=new T.BoxGeometry(inlay ? .003:.023,.216,1,1,9,2),p=g.attributes.position;
        for(let j=0;j<p.count;j++){
          const t=p.getY(j)/.216+.5,f=p.getZ(j);
          let mid=0,width=widths[pattern];
          if(ySpoke)mid=split*(.004+.058*T.MathUtils.smoothstep(t,.26,1));
          if(twins)mid=split*(.012+.019*t);
          if(pattern==='turbine')mid=.062*t*t;
          if(pattern==='diamond'){
            // Twisted, two-tone pentagonal blade with a broad outer facet.
            mid=.019*t-.063*t*t;
            width*=.46+1.26*t;
          }
          if(pattern==='star')width*=1.16-.92*Math.sin(t*Math.PI)+.12*t;
          if(pattern==='petal')width*=1.53-.79*Math.sin(Math.PI*t);
          if(pattern==='flat')width*=.84+.38*t;
          if(pattern==='edge')width*=1-.47*t;
          if(inlay){
            const ratio=pattern==='diamond' ? .36+.42*t:finish===black ? .23:.52;
            mid+=width*(1-ratio)*.46*(split||1);
            width*=ratio;
          }
          const x=.108+.019*t+.009*Math.sin(3*t)+.002*(1-4*f*f)+(inlay ? .014:0);
          p.setXYZ(j,x+p.getX(j),.039+.216*t-(mid*mid)/.50,mid+width*f);
        }
        g.computeVertexNormals();
        part(inlay?polished:finish,g.rotateX(i*2*Math.PI/count));
      }
      blade(false);
      if(['diamond','fork','edge','turbine'].includes(pattern))blade(true);
    }
  }
  for(const [name,mesh] of batches)wheel.primitives.push(primitive(mesh,doc.materials.findIndex(m=>m.name===name)));
}
