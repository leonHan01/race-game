import * as T from 'three';

import { landmarks } from './longhood-profiles.mjs';

// Waist depth and plan-view front and rear corner radii in metres.
const profiles={
  tz3:[.055,.44,.14],z8coupe:[.034,.31,.31],f12cilindri:[.08,.41,.29],
  bristolfighter:[.072,.36,.23],peugeot907:[.04,.43,.29],
  devongtx:[.083,.51,.21],vipergts:[.092,.49,.29],
};
const {abs,cos,sin,PI,pow,exp,sqrt,max,min}=Math;
const {smoothstep:s,lerp:mix,clamp}=T.MathUtils;
const bell=t=>exp(-t*t);
const V=(...v)=>new T.Vector3(...v);
function curve(points,z) {
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i];
    if(z<=c) {
      const [u,v]=points[i-2]??[a,b], [x,y]=points[i+1]??[c,d];
      const t=clamp((z-a)/(c-a),0,1);
      return mix(b,d,t*t*(3-2*t))+t*(1-t)*(c-a)*((1-t)*(d-v)/(c-u)-t*(y-b)/(x-a));
    }
  }
  return points.at(-1)[1];
}

// Sample a surface on a regular grid. Correct winding at the mirrored flank.
function surface(add,mat,n,m,point,reverse=false) {
  const vertices=[],index=[];
  n=Math.max(2,Math.ceil(n*.69));m=Math.max(2,Math.ceil(m*.7));
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    vertices.push(point(i/n,j/m));
    if(i&&j) {
      const b=vertices.length-1,a=b-1,c=b-n-1,d=c-1;
      if(reverse)index.push(d,b,c,d,a,b);else index.push(d,c,b,d,b,a);
    }
  }
  const g=new T.BufferGeometry().setFromPoints(vertices);
  g.setIndex(index);g.computeVertexNormals();add(g,mat);
}
export function coachwork(id,car,add) {
  const {nose:N,tail:L,halfBase:B,radius:R,bodyWidth,height:H}=car,W=bodyWidth/2;
  const {hood,roof,glass,header,crown,post,mirror}=landmarks(id,car);
  const [waist,fc,rc]=profiles[id];
  const devon=id==='devongtx',viper=id==='vipergts',ferrari=id==='f12cilindri',alfa=id==='tz3';
  const bmw=id==='z8coupe', lion=id==='peugeot907',bristol=id==='bristolfighter';
  const arch=R+.024,foot=roof[0][0],back=roof.at(-1)[0];
  const height=z=>curve(hood,z);
  const low=glass.map(([z,y])=>[z,y]),high=glass.map(([z,_,y])=>[z,y]);
  const start=glass[0][0],end=glass.at(-1)[0];
  const belt=z=>curve(low,z);
  const cowl=(z,u)=>s(z,start-.15,start+.12)*(1-s(z,end-.13,end+.125))
                    *s(u,.38,.66)*(1-s(u,.81,.976));
  const beam=z=>W*(1-(viper ? .1:devon ? .082:.042)*bell(z/.77)
    -(alfa ? .104:devon ? .139:ferrari ? .041:.083)*s(-z,B+.24,N)
    -(alfa ? .04:lion ? .119:bristol ? .105:.081)*s(z,B+.26,L));
  // Reserve the last 18% of each section for the shoulder roll. Both
  // the deck and the side terminate at the same station and tangent.
  const [drop,roll,frontRise,rearRise]={
    tz3:[.070,.041,.064,.048], z8coupe:[.085,.045,.042,.038],
    f12cilindri:[.054,.036,.054,.067],bristolfighter:[.081,.041,.057,.047],
    vipergts:[.066,.042,.079,.076],peugeot907:[.072,.042,.046,.053],
    devongtx:[.076,.047,.061,.063],
  }[id];
  const round=(z,x)=>z+min(fc,.56*(N-B-arch))*pow(abs(x),3.6)*s(-z,B+.21,N)
                         -min(rc,.56*(L-B-arch))*pow(abs(x),3.8)*s(z,B+.21,L);
  const shoulder=z=>frontRise*bell((z+B)/.57)+rearRise*bell((z-B)/.65);
  const top=(z,u)=>{
    const edge=clamp((u-.77)/.23,0,1);
    const archTop=R+arch+.023;
    const rise=shoulder(z);
    const crown=height(z)-rise*(1-bell((u-.765)/.25))
      -(viper||bristol ? .046:lion ? .038:.014)*(1-bell(u/.36))*s(z,-N,-B)*(1-s(z,-B,foot))
      +.014*bell((u-.76)/.174)*bell(z/.85);
    const allowance=clamp((crown-archTop)/drop,.34,1);
    const radius=drop*mix(1,allowance,bell((abs(z)-B)/.32));
    const rolled=crown-radius*edge*edge*(.65+.35*edge);
    // Ease the door top down to the outside window seal. Leave the crest
    // of each rear haunch proud of the belt line.
    return rolled-cowl(z,u)*min(.071,max(0,rolled-belt(z)+.017));
  };
  const bottom=z=>.119+.023*s(abs(z),B,L)+.053*s(z,L-.47,L)+.018*s(-z,N-.35,N);
  const split=z=>min(R,mix(bottom(z),top(z,1),.81));
  // Matches the 5 sill and 17 upper intervals of the adjacent side panel.
  const section=(z,t)=>t<=5/22?mix(bottom(z),split(z),t*22/5):
    mix(split(z),top(z,1),(t*22-5)/17);
  function skin(z,h,sign){
    const v=clamp((h-bottom(z))/(top(z,1)-bottom(z)),0,1);
    const dist=abs(abs(z)-B);
    const groove=waist*bell((v-.37-.14*z)/.245)*bell(z/.86);
    const lip=.006*bell((Math.hypot(dist,max(0,h-R))-arch)/.06);
    const x=beam(z)-.055*(1-s(v,0,.28))-roll*pow(max(0,(v-.68)/.32),2.25)-groove+lip
      +.008*bell((v-.135)/.072)*bell(z/.94)+.007*bell((v-.747)/.154);
    return V(sign*x,h,round(z,1));
  }
  function flank(z,t,sign){
    const dist=abs(abs(z)-B);
    const edge=dist<=arch+1e-6?R+(dist>arch-1e-6?0:sqrt(max(0,arch*arch-dist*dist))):bottom(z);
    return skin(z,mix(edge,top(z,1),t),sign);
  }
  function deck(z,u,sign) {
    return V(u*flank(z,1,sign).x,top(z,u),round(z,u));
  }
  function strip(mat,points,r=.008) {
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points),max(8,Math.ceil(points.length*1.37)),r,6,false),mat);
  }
  const line=(mat,n,f,r)=>strip(mat,Array.from({length:n+1},(_,i)=>f(i/n)),r);
  for(const sign of [-1,1]){
    const right=sign>0;
    // Split at the wheel cutouts to retain straight, vertical arch returns.
    const stops=[-N,-B-arch,-B+arch,B-arch,B+arch,L];
    for(let i=0;i<5;i++){
      const a=stops[i],b=stops[i+1],wheel=i%2===1;
      // Match the arch return to the same row of vertices on the
      // neighbouring panel. A full-height grid there leaves a T-junction
      // at every sample and splits the specular highlight at the tyre.
      const n=wheel?61:i===2?70:38;
      // The wheel lip needs dense samples at the vertical tangencies.
      // Ease back to regular spacing before the shoulder so the last
      // sliver at the lip cannot carry a ridge across the entire hood.
      const station=(t,v)=>mix(a,b,wheel ? mix(.5-.5*cos(t*PI),t,.6*s(v,0,.82)):t);
      const z=t=>station(t,1);
      const sill=u=>split(z(u));
      const side=(u,v)=>wheel?flank(station(u,v),v,sign):
        skin(z(u),mix(sill(u),top(z(u),1),v),sign);
      surface(add,'paint',n,23,side,right);
      if(wheel) {
        const point=t=>flank(station(t,0),0,sign);
        surface(add,'Graphite',n,3,(u,v)=>point(u).add(V(-.32*sign*v,0,0)),!right);
        // Match the inside of the rolled lip all the way down to the sill.
        for(const t of [0,1]){
          surface(add,'Graphite',7,3,(u,v)=>skin(z(t),mix(bottom(z(t)),R,u),sign)
            .add(V(-.32*sign*v,0,0)),right===!!t);
        }
      } else {
        const lower=(u,v)=>skin(z(u),mix(bottom(z(u)),sill(u),v),sign);
        surface(add,'paint',n,7,lower,right);
        line('Graphite',19,t=>lower(t,0),.014);
      }
      surface(add,'paint',n,34,(u,v)=>{
        const cut=.56*s(z(u),foot+.035,foot+.25)*(1-s(z(u),back-.25,back-.035));
        return deck(z(u),mix(cut,1,v),sign);
      },!right);
    }
    // Use one continuous shell for pillars and side glass. The pane is
    // bounded by two independently traced curves, not a scaled roof panel.
    const crownHeight=z=>max(height(z)-.018,curve(roof,z));
    function cabin(z,y,offset=0){
      const w=W*((alfa||ferrari ? .86:devon ? .83:.865)-.084*s(z,crown,back));
      const datum=mix(low[0][1],low.at(-2)[1],s(z,start,end));
      const lift=clamp((y-datum+.055)/(H-datum+.055),0,1);
      // Sweep the rear corners of the backlight into the quarter panel.
      const sweep=(bristol ? .179:lion ? .089:.056)*s(z,crown,back);
      return V(sign*(w-.144*lift-.072*lift*lift+offset),y,z-sweep);
    }
    const base=z=>min(height(z)-.109,belt(z)-.026);
    const edge=z=>max(crownHeight(z)-.047-.029*(1-s(z,foot,header))-.038*s(z,crown,back), z>=start&&z<=end?curve(high,z)+.009:0);
    const pane=(z,v)=>cabin(z,mix(belt(z),curve(high,z),v));
    function centre(z,t) {
      const p=cabin(z,edge(z));
      const radius=crownHeight(z)-edge(z);
      p.z=mix(z-(bristol ? .089:0)*s(z,crown,back),p.z,t*t);
      p.x*=t;p.y+=radius*(1-.45*t*t-.55*t**8);
      if(bristol||viper||alfa)p.y-=(viper ? .019:.012)*bell(t/.29)*s(z,foot,header)*(1-s(z,crown,back));
      return p;
    }
    // Keep the rails, pillars and panes on identical longitudinal rows.
    const cuts=[foot,start,header,crown,end,back].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],n=max(9,Math.ceil((b-a)*49));
      const z=t=>mix(a,b,t);
      if(a>=start&&b<=end){
        surface(add,'Tinted glass',n,12,(u,v)=>pane(z(u),v),right);
        for(const upper of [0,1]){
          surface(add,'paint',n,5,(u,v)=>{
            const q=z(u);
            return cabin(q,upper?mix(curve(high,q),edge(q),v):mix(base(q),belt(q),v));
          },right);
          line('Graphite',n,t=>pane(z(t),upper),.009);
          if(bmw||lion||alfa)line('Bright rim',n,t=>pane(z(t),upper).add(V(sign*.008,0,0)),.003);
        }
      }else{
        surface(add,'paint',n,13,(u,v)=>cabin(z(u),mix(base(z(u)),edge(z(u)),v)),right);
      }
      const glassRoof=a<header||a>=crown||lion;
      surface(add,glassRoof?'Tinted glass':'paint',n,26,(u,v)=>centre(z(u),v),!right);
      if(glassRoof){
        const from=a===foot ? .13:0, to=b===back ? .91:1;
        line('Graphite',n,t=>centre(z(mix(from,to,t)),1),.006);
      }
    }
    if(post<end-.055){
      surface(add,'Graphite',5,14,(u,v)=>pane(post+.064*(u-.5)+.045*v,v).add(V(sign*.005,0,0)),right);
    }
    for(const z of [header,crown])line('Graphite',20,t=>centre(z,t),.004);
    // Close the edge of the backlight where the roof meets the trunk lid.
    surface(add,'paint',26,7,(u,v)=>{
      const p=centre(back,u);
      return p.lerp(deck(p.z,abs(p.x/flank(p.z,1,sign).x),sign),v);
    },right);
    if(bristol) {
      const sideGlass=(u,v)=>{
        const z=mix(post+.067+.09*v,back-.11-.09*v,u);
        return cabin(z,mix(height(z)+.024,mix(height(z)+.033,edge(z)-.022,.68),v),.005);
      };
      surface(add,'Tinted glass',25,6,sideGlass,right);
      for(const j of [0,1])line('Graphite',20,t=>sideGlass(t,j),.009);
    }
    // The intake mouth, its curved return and the trailing blade all
    // sample the same door surface, even on the deep Viper scallop.
    const inset=(z,t,offset=.008)=>skin(z,mix(bottom(z),top(z,1),t),sign).add(V(offset*sign,0,0));
    if(lion)for(let j=0;j<3;j++){
      const blade=(u,v)=>inset(-B+arch+.104+j*.104+.063*u-.068*v,.215+.489*v);
      surface(add,'Polished chrome',5,15,blade,right);
      line('Recess',10,t=>blade(1,t),.006);
    } else if(!devon){
      const a=-B+arch+.052;
      const vent=(u,v)=>{
        if(viper)return inset(a+.359*(v-.46)**2+.105*u+.49*v**5*u,.205+.61*v+.082*u,.01);
        if(bristol)return inset(a+.164+.139*u+.157*v*v,.265+.49*v,.006);
        const length=bmw ? .342:alfa ? .444:.36;
        return inset(a+length*u+.059*(1-v),.956-(1-v)*(bmw ? .112:.105)*(1-.82*u*u),.007);
      };
      surface(add,'Recess',20,12,vent,right);
      if(bristol||viper){
        for(let j=0;j<4;j++)line('Graphite',12,t=>vent(t,.19+.166*j).add(V(sign*.004,0,0)),.004);
        line('paint',20,t=>vent(1,t),.012);
      }else{
        line(alfa?'Forged':'Bright rim',16,t=>vent(t,bmw ? .05:.23),.007);
        line('Graphite',16,t=>vent(t,1),.006);
      }
    }
    if(bmw){
      const hub=inset(-.58,.905,.019);
      const roundel=(r,d,mat)=>add(new T.CylinderGeometry(r,r,.009,24).rotateZ(Math.PI/2)
        .translate(hub.x+sign*d,hub.y,hub.z),mat);
      roundel(.047,0,'Bright rim');roundel(.038,.008,'Graphite');roundel(.025,.015,'Bright rim');
    }
    if(viper)for(let j=0;j<3;j++){
      const z=-B+.119*j;
      surface(add,'Recess',7,6,(u,v)=>deck(z+.074*u,.26+.26*v,sign).add(V(0,.007,0)),!right);
    }
    const rear=car.doorEnd;
    if(!alfa&&!devon&&!viper&&!ferrari){
      const grip=t=>inset(rear-(bristol ? .329:.238)+.152*t,bristol ? .665:.858,.008);
      line('Recess',9,grip,.021);
      line(bristol?'Graphite':'Bright rim',9,t=>grip(.05+.9*t).add(V(sign*.012,.006,0)),.013);
    }
    const sill=t=>inset(mix(-B+arch,B-arch,t),.049+.051*t*t,.009);
    line(lion?'Bright rim':'Graphite',26,sill,lion ? .024:.011);
    if(car.sideExhaust&&!lion){
      const {z}=car.sideExhaust;
      const pos=V(sign*max(car.exhaustX-.014,abs(skin(z,car.exhaustY,1).x)+.009),car.exhaustY,z);
      add(new T.SphereGeometry(1,24,12).scale(.032,.068,.13).translate(...pos.toArray()),'Recess');
      line('Bright rim',28,t=>V(pos.x+.024*sign,pos.y+.053*cos(2*PI*t),z+.108*sin(2*PI*t)),.005);
    }
  }
  // Continuous end skins for Blender. The last rows turn into the deck
  // and flanks. The profile-specific grille pockets are formed in Blender.
  for(const dir of [-1,1]){
    const z=dir<0?-N:L;
    for(const sign of [-1,1]){
      const face=(u,t)=>{
        const q=section(z,t);
        const h=q+(top(z,u)-top(z,1))*s(t,.28,1);
        const p=skin(z,q,1);
        const tuck=.062*(1-s(t,0,.34))+.015*s(t,.79,1)*(1-t)*9;
        return V(sign*u*p.x,h,round(z,u)-dir*tuck*(1-u*u));
      };
      surface(add,'paint',34,31,face,dir!==sign);
      line('Graphite',32,t=>face(t,0),.012);
    }
  }
  add(new T.BoxGeometry(1.15,.079,.459).translate(0,.231,L-.395),'Graphite');
  add(new T.BoxGeometry(1.22,.033,2*B+.58).translate(0,.133,0),'Recess');
  for(const sign of [-1,1]){
    const z=mirror,belt=curve(glass,z)-.072;
    strip('Graphite',[V(sign*W*.8,belt,z),V(sign*W*.99,belt+.065,z),V(sign*(W+.04),belt+.094,z)],.027);
    add(new T.SphereGeometry(1,20,12).scale(.114,.048,.099).translate(sign*(W+.042),belt+.131,z),'paint');
    add(new T.SphereGeometry(1,16,8).scale(.094,.037,.014).translate(sign*(W+.042),belt+.135,z+.069),'Bright rim');
  }
}
