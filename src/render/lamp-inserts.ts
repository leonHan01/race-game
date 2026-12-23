import * as THREE from 'three';
import { tintGeometry, vehicleSurface } from './vehicle-geometry';

// Stations at the fitted body in mm: lateral reach, distance from axle
// origin, lower and upper edges. The depth is measured into the aperture,
// never added to the exterior of the car.
type Station = [x:number,z:number,low:number,high:number];
type Shell = {
  end:1|-1;
  depth:number;
  stations:Station[];
  flutes:[first:number,last:number,height:number,span:number,tint:string];
};
export const lampShells: Record<string,Shell[]> = {
  s13drift:[{end:1,depth:26,flutes:[5,12,.7,.075,'#851723'],stations:[
    [225,2206,327,372],[247,2215,306,389],[345,2213,305,389],[427,2206,305,389],
    [437,2205,305,465],[467,2203,305,469],[552,2191,305,469],[615,2177,305,469],
    [658,2169,305,468],[722,2147,305,466],[773,2108,305,463],[795,2056,305,458],
    [814,2004,305,447],[821,1961,324,404],
  ]}],
  landcruiser:[{end:-1,depth:47,flutes:[8,10,.57,.38,'#424f5a'],stations:[
    [575,2353,689,817],[585,2365,675,834],[626,2371,654,838],[671,2371,631,838],
    [782,2346,630,838],[875,2318,630,838],[935,2286,633,838],[971,2242,645,839],
    [990,2181,658,842],[996,2135,662,843],[996,2047,702,839],[993,2011,776,827],
  ]},{end:1,depth:32,flutes:[7,12,.5,.115,'#761121'],stations:[
    [516,2510,661,762],[528,2519,636,785],[556,2522,629,791],[726,2521,629,791],
    [878,2519,629,791],[931,2514,630,790],[968,2505,633,788],[1002,2477,641,787],
    [1018,2442,649,787],[1026,2398,656,788],[1029,2320,669,790],
    [1030,2210,690,791],[1030,2110,703,792],[1027,2067,718,783],
  ]}],
};

// Build the back, short end walls and rolled reveal from the very same
// stations as the pane. A fixed longitudinal extrusion would leave the
// outboard end open where the lens turns nearly parallel to the door.
export function wrapLampShell({stations,end,depth,flutes}:Shell,side:number,parts:THREE.BufferGeometry[]) {
  const last = stations.length-1, flip = side!==end;
  const normals = stations.map((_,i)=>{
    const [x,z] = stations[Math.max(0,i-1)], [xx,zz] = stations[Math.min(last,i+1)];
    return new THREE.Vector3(side*(z-zz),0,end*(xx-x)).normalize();
  });
  const at = (i:number,t:number,d:number):[number,number,number] => {
    const [x,z,lo,hi] = stations[i];
    const point = new THREE.Vector3(side*x,THREE.MathUtils.lerp(lo,hi,t),end*z);
    return point.addScaledVector(normals[i],d+8*t*(1-t)).multiplyScalar(.001).toArray();
  };
  const row = (u:number)=>Math.round(last*u);
  const metal = (g:THREE.BufferGeometry,tint:string)=>parts.push(tintGeometry(g,tint));
  const back = end>0 ? '#400e16' : '#151c24';
  metal(vehicleSurface(last,2,(u,t)=>at(row(u),t,-depth),flip),back);
  for (const edge of [0,1]) {
    metal(vehicleSurface(last,1,(u,v)=>at(row(u),edge,-4-v*(depth-4)),flip!==(edge===1)),back);
    metal(vehicleSurface(4,1,(u,v)=>at(edge*last,u,-4-v*(depth-4)),flip!==(edge===0)),back);
    metal(vehicleSurface(last,1,(u,v)=>{
      const i = row(u), [,,lo,hi] = stations[i];
      return at(i,edge+(1-2*edge)*(2+3*v)/(hi-lo),-5-v*4);
    },edge===1 ? !flip : flip),end>0 ? '#982430' : '#88939c');
  }
  // The reflector follows the quarter panel between the rear rails
  // or behind the side marker on the front wing.
  const [start,finish,h,span,tint] = flutes;
  for (let i=start;i<finish;i++) {
    const count = Math.max(2,Math.round(Math.hypot(stations[i+1][0]-stations[i][0],
      stations[i+1][1]-stations[i][1])/16));
    metal(vehicleSurface(2*count,1,(u,v)=>{
      const y = h+(v-.5)*span, d = -9+4*(Math.round(u*2*count)%2);
      return new THREE.Vector3(...at(i,y,d)).lerp(new THREE.Vector3(...at(i+1,y,d)),u).toArray();
    },flip),tint);
  }
  const face = vehicleSurface(last,4,(u,t)=>at(row(u),t,0),flip);
  const axis = new THREE.Vector3().addVectors(normals[0],normals[last]).normalize();
  const p = face.attributes.position;
  const position = Array.from({length:p.count},(_,i)=>
    new THREE.Vector3().fromBufferAttribute(p,i).addScaledVector(axis,-.012));
  const faces = Array.from(face.index!.array);
  face.dispose();
  return {position,faces,end,axis,box:new THREE.Box3().setFromPoints(position),
    area:1,housing:false,authored:false,round:false};
}

// Width of the return around each original optical element, in mm.
// Keep the adjacent DRL, turn signal and the backs of capped cylinders out.
export const reflectors:Record<string,{min:number;max:number;rim:number}> = {
  grsupra:{min:30,max:41,rim:5},
  s13drift:{min:48,max:69,rim:12}, p911:{min:39,max:50,rim:6},
  gt3rs:{min:38,max:48,rim:6}, f458:{min:31,max:49,rim:4},
  aventador:{min:26,max:33,rim:8}, p1:{min:27,max:35,rim:8},
  gtr:{min:23,max:31,rim:6}, model3:{min:17,max:22,rim:6},
  su7:{min:13,max:22,rim:5},
};

// Trace the actual polygon boundary, including squared-off matrix chips.
// One loop is shared by the bevel and the cup so the highlight follows
// the perimeter even where an aperture curves onto the fender.
export function surroundOptic(
  spec:typeof reflectors[string],points:THREE.Vector3[],faces:number[],axis:THREE.Vector3,
  box:THREE.Box3,parts:THREE.BufferGeometry[],
) {
  const width = (box.max.x-box.min.x)*1000;
  if (width<spec.min || width>spec.max || box.min.y<.06 || axis.z>-.27) return;
  const centre = box.getCenter(new THREE.Vector3());
  if (points.some(p=>Math.abs(p.dot(axis)-centre.dot(axis))>.008)) return;
  const edges = new Map<number,number[]>();
  for (let i=0;i<faces.length;i+=3) for (let j=0;j<3;j++) {
    const a = faces[i+j], b = faces[i+(j+1)%3];
    if (!edges.delete(b*points.length+a)) edges.set(a*points.length+b,[a,b]);
  }
  if (edges.size<6) return;
  const positions:number[] = [], colors:number[] = [], indices:number[] = [];
  const offsets = new Map<number,number>();
  const profile:[number,number,string][] = [
    [0,-.22,'#182330'],[.14,.12,'#495967'],[.59,.38,'#b1bdc5'],
    [.72,.40,'#c5ccd1'],[.83,.34,'#37434d'],[1,.14,'#202731'],[1,-1.1,'#0b1018'],
  ];
  const palette = profile.map(([,,colour])=>new THREE.Color(colour).toArray());
  const row = (i:number) => {
    if (offsets.has(i)) return offsets.get(i)!;
    const start = positions.length/3;
    offsets.set(i,start);
    const delta = points[i].clone().sub(centre);
    delta.addScaledVector(axis,-delta.dot(axis)).normalize();
    for (const [j,[radius,h]] of profile.entries()) {
      positions.push(...points[i].clone().addScaledVector(delta,radius*spec.rim*.001)
        .addScaledVector(axis,(h-.32)*spec.rim*.001).toArray());
      colors.push(...palette[j]);
    }
    return start;
  };
  for (const [a,b] of edges.values()) {
    const i = row(a), j = row(b);
    for (let k=0;k<profile.length-1;k++)
      indices.push(i+k,i+k+1,j+k,i+k+1,j+k+1,j+k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  parts.push(g);
}

// Slice a swept side panel vertically. Each flute sits on the original
// inner surface, clear of the continuous guide running beside it.
export function flankReflector(points:THREE.Vector3[],faces:number[],box:THREE.Box3,
  end:number,parts:THREE.BufferGeometry[],amber=false) {
  const side = Math.sign(box.min.x);
  const section = (t:number) => {
    const z = THREE.MathUtils.lerp(box.min.z,box.max.z,end<0 ? t : 1-t);
    let lo:THREE.Vector3|undefined, hi:THREE.Vector3|undefined;
    for (let i=0;i<faces.length;i+=3) for (let j=0;j<3;j++) {
      const a = points[faces[i+j]], b = points[faces[i+(j+1)%3]];
      if ((a.z<z)===(b.z<z)) continue;
      const p = a.clone().lerp(b,(z-a.z)/(b.z-a.z));
      if (!lo || p.y<lo.y) lo=p;
      if (!hi || p.y>hi.y) hi=p;
    }
    if (!lo || !hi || hi.y-lo.y<.022) return;
    return [lo,hi];
  };
  for (let i=0;i<12;i++) {
    const t = .27+i*.045;
    const a = section(t), b = section(t+.037);
    if (!a || !b) continue;
    parts.push(tintGeometry(vehicleSurface(2,1,(u,v)=>{
      const h = amber ? .08+.84*v : end<0 ? .56+.29*v : .15+.27*v;
      const p = a[0].clone().lerp(a[1],h).lerp(b[0].clone().lerp(b[1],h),u);
      p.x += side*(.003+.004*Math.sin(Math.PI*u));
      return p.toArray();
    },side!==end),amber ? '#bd6119' : end>0 ? '#841825' : '#485969'));
  }
}
