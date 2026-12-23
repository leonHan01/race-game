import * as THREE from 'three';
import { mergeVehicleGeometry, tintGeometry, vehicleSurface } from './vehicle-geometry';

type Chamber = {
  pitch: number;
  // Heights relative to the existing light guide at five lateral stations.
  heights: number[];
  optics: [along: number, height: number, radius: number][];
  rear: number[];
};

const chambers: Record<string,Chamber> = {
  one1: {pitch:54, heights:[52,170,206,189,71], optics:[[.39,81,47],[.70,104,38]], rear:[24,64,69,67,26]},
  m570s:{pitch:32, heights:[24,110,139,154,65], optics:[[.36,63,34],[.64,79,40]], rear:[27,69,81,70,28]},
  dbs:  {pitch:22, heights:[19,116,152,142,42], optics:[[.39,70,40],[.67,76,40]], rear:[23,61,74,68,19]},
  r8:   {pitch:15, heights:[-62,-110,-123,-124,-112], optics:[[.38,-62,34],[.64,-64,37]], rear:[]},
};

type Point = [number,number,number];

// Only for imports supplied with a bare tubular guide. Follow the actual
// guide after fitting instead of assuming a flat plane at the bumper.
export function buildLampChamber(id:string, end:number, points:THREE.Vector3[], parts:THREE.BufferGeometry[]) {
  const spec = chambers[id], rear = end>0;
  if (!spec || (rear && !spec.rear.length)) return;
  const box = new THREE.Box3().setFromPoints(points), size = box.getSize(new THREE.Vector3());
  if (size.x<.28 || size.x>.39 || size.y>.085) return;
  const side = Math.sign(box.min.x);
  const along = new THREE.Vector3(side*size.x,0,-end*size.z).normalize();
  const out = new THREE.Vector3(side*size.z,0,end*size.x).normalize();
  const pitch = THREE.MathUtils.degToRad(rear ? 4 : spec.pitch);
  const up = out.clone().multiplyScalar(-Math.sin(pitch)).setY(Math.cos(pitch));
  const axis = out.clone().multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
  const dots = points.map(p=>p.dot(along));
  const low = Math.min(...dots), length = Math.max(...dots)-low;
  // Recover the centres of the ten sections, including split seam vertices.
  const sections = Array.from({length:10},()=>new THREE.Box3());
  const ordered = [...points].sort((a,b)=>a.dot(along)-b.dot(along));
  ordered.forEach((p,i)=>sections[Math.floor(i*10/ordered.length)].expandByPoint(p));
  if (sections.some(b=>b.isEmpty())) return;
  const spine = new THREE.CatmullRomCurve3(sections.map(b=>b.getCenter(new THREE.Vector3())));
  const heights = rear ? spec.rear : spec.heights;
  const reversed = side!==end;
  const position = (u:number,h:number,d:number):Point => {
    const p = spine.getPoint(THREE.MathUtils.clamp(u,0,1));
    p.addScaledVector(along,length*(u-THREE.MathUtils.clamp(u,0,1)));
    return p.addScaledVector(up,h*.001).addScaledVector(axis,d*.001).toArray();
  };
  const span = (u:number,v:number,d:number) => {
    const i = Math.min(3,Math.floor(4*u));
    const high = THREE.MathUtils.lerp(heights[i],heights[i+1],4*u-i);
    const low = id==='r8' ? high : -23;
    const h = THREE.MathUtils.lerp(low,id==='r8' ? 20 : high,v);
    const tip = (2*u-1)**8;
    return position(u+.042*(2*u-1)*(1-.85*(2*v-1)**4),h*(1-.24*tip),
      d+(rear ? 12 : 0)*v*v);
  };
  const metal = (g:THREE.BufferGeometry, tint:string) => parts.push(tintGeometry(g,tint));
  const floor = vehicleSurface(18,4,(u,v)=>span(u,v,-5),reversed);
  metal(floor,rear ? '#48101b' : '#141c25');
  // Return all four edges into the painted panel, including the short tips.
  for (const edge of [0,1]) {
    metal(vehicleSurface(18,1,(u,v)=>span(u,edge,-5-34*v),reversed!==(edge===1)),'#0c1016');
    metal(vehicleSurface(4,1,(u,v)=>span(edge,u,-5-34*v),reversed!==(edge===0)),'#0c1016');
    metal(vehicleSurface(18,1,(u,v)=>span(u,edge*.94+.015+.026*v,-2+2*v),reversed),
      rear ? '#a3232b' : '#7a8998');
  }
  if (rear) {
    // Recessed red prismatic cells sit above the continuous stop light.
    for (let i=0;i<14;i++) metal(vehicleSurface(2,1,(u,v)=>
      span(.115+.055*i+.045*u,.59+.28*v,1+5*Math.sin(Math.PI*u)),reversed),'#981923');
  } else {
    // The sleeve, silver bowl, retaining lip and glass have separate
    // tangents at their joins. Turn each about its own local optical axis.
    for (const [u,h,r] of spec.optics) {
      const origin = new THREE.Vector3(...position(u,h,0));
      const turn = (section:[number,number][],tone:string) => {
        // A shared seam keeps the highlight continuous around the ring.
        const positions:number[] = [], indices:number[] = [];
        const steps = 24;
        const face = (a:number,b:number,c:number) => {
          if (reversed) indices.push(a,c,b);
          else indices.push(a,b,c);
        };
        for (const [radius,z] of section) {
          const base = positions.length/3;
          for (let i=0;i<steps;i++) {
            const a = Math.PI*2*i/steps, k = radius*r*.001;
            if (radius || !i) positions.push(...origin.clone()
              .addScaledVector(along,k*Math.cos(a)).addScaledVector(up,k*Math.sin(a))
              .addScaledVector(axis,z*.001).toArray());
            if (!base) continue;
            const j = (i+1)%steps;
            face(base-steps+i,base-steps+j,base+(radius ? i : 0));
            if (radius) face(base+i,base-steps+j,base+j);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        g.setIndex(indices);
        g.computeVertexNormals();
        metal(g,tone);
      };
      turn([[1,-9],[1,8],[.94,12],[.88,12]],'#293541');
      turn([[.88,12],[.77,7],[.61,1],[.48,-1]],'#b8c5d0');
      turn([[.48,-1],[.50,7],[.44,9]],'#1c2734');
      turn([[.44,9],[.34,13],[.18,16],[0,17]],'#56839c');
    }
  }
  return {axis, floor};
}

export function mountLampChambers(body: THREE.Object3D, parts: THREE.BufferGeometry[]) {
  if (!parts.length) return;
  const mesh = new THREE.Mesh(mergeVehicleGeometry(parts,'solid'),new THREE.MeshStandardMaterial({
    name:'Lamp reflectors', vertexColors:true, roughness:.23, metalness:.54, side:THREE.DoubleSide,
  }));
  mesh.name = 'lamp-chambers';
  body.add(mesh);
}
