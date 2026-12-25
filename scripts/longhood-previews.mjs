// Offline only. Run with node --import tsx scripts/longhood-previews.mjs
// Requires @napi-rs/canvas on NODE_PATH for the PNG output. No WebGL or game loop.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { hinges, protectedModel } from './longhood-models.mjs';
import { getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
const cars=Object.keys(hinges).map(id=>getVehicle(id));
const sheet=createCanvas(1500,6*248+92),contact=sheet.getContext('2d');
const labels = ['01   Mazda RX-VISION','03   Alfa Romeo TZ3 Stradale','04   BMW Z8 Coupé / Concept',
 '06   Ferrari 12Cilindri','07   Bristol Fighter','08   Toyota GR Supra A90',
 '09   Ferrari F12berlinetta','10   Dodge Viper GTS','11   Peugeot 907',
 '12   TVR Sagaris','13   Ferrari Roma','14   Aston Martin DB7 Zagato',
 '15   Devon GTX','16   Aston Martin One-77','17   BMW Z4 M Coupé E86',
 '18   Alfa Romeo 8C Competizione','19   Mercedes-Benz SLR McLaren','20   Chevrolet Corvette C7'];
contact.fillStyle='#171c21';contact.fillRect(0,0,sheet.width,sheet.height);
contact.fillStyle='#f38346';contact.font='bold 32px Helvetica';contact.fillText('DUSTLINE',24,53);
contact.fillStyle='#e5e7e8';contact.fillText(' /  GRAND TOURING',198,53);
contact.font='18px Helvetica';contact.fillText('18 COUPÉS    /    SIDE PROFILES',1178,50);

const selected=process.argv.slice(2).filter(arg=>arg!=='--side');
for (const [i,car] of cars.entries()) {
  if(selected.length&&!selected.includes(car.id))continue;
  const skip=protectedModel(car);
  const bytes=Uint8Array.from(readFileSync('public'+roadAssetPath(car)+'.glb'));
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer,'');
  scene.updateMatrixWorld(true);
  for(const [angle,w,h,x,y,z] of [
    ['thumb',528,254,-1,.29,-.58],['s',980,440,-1,0,0],['f',640,440,0,0,-1],['r',640,440,0,0,1],['t',520,920,0,1,0]
  ]) {
  if((skip || process.argv.includes('--side')) && angle!=='s')continue;
  const W=w*2,H=h*2;
  const eye=new T.Vector3(x,y,z).normalize();
  const right=angle==='t'?new T.Vector3(-1,0,0):new T.Vector3().crossVectors(new T.Vector3(0,1,0),eye).normalize();
  const up=new T.Vector3().crossVectors(eye,right);
  const sun=new T.Vector3(-.65,.92,z>0?.68:-.68).normalize();
  const half=sun.clone().add(eye).normalize();
  const rim=new T.Vector3(.1,.7,.8).normalize();
  const bounds = new T.Box3(), p = new T.Vector3(), n = new T.Vector3();
  const parts = [];
  scene.traverseVisible(m => {
    if (!m.isMesh) return;
    const { position, normal, color } = m.geometry.attributes;
    const normalMatrix = new T.Matrix3().getNormalMatrix(m.matrixWorld);
    const mat = m.material;
    const glass = mat.name === 'Tinted glass';
    const vertices = [];
    for (let k=0;k<position.count;k++) {
      p.fromBufferAttribute(position,k).applyMatrix4(m.matrixWorld);
      n.fromBufferAttribute(normal,k).applyMatrix3(normalMatrix).normalize();
      const v = new T.Vector3(p.dot(right),p.dot(up),p.dot(eye));
      bounds.expandByPoint(v);
      const d = .21+.76*Math.max(0,n.dot(sun))+.33*Math.max(0,n.dot(rim));
      const reflection = 2*n.dot(eye)*n.y-eye.y;
      const gloss = (.18+.56*mat.metalness)*Math.max(0,n.dot(half))**45
        + (.06+.28*mat.metalness)*Math.exp(-((reflection-.48)**2)/.008)+(.035+.39*mat.metalness)*Math.exp(-((reflection-.81)**2)/.012)
        + .016*(1-Math.abs(n.dot(eye)))**4;
      const rgb = mat.color.toArray().map((c,j) => {
        const base = glass ? [.012,.026,.039][j] : c*(color?.getComponent(k,j)??1);
        const emission = mat.emissive.toArray()[j] * .65;
        return (d*base*(1+.21*Math.tanh(6*reflection)) + gloss*(glass ? .34:1) + emission)*(.7+.3*Math.min(1,p.y*2));
      });
      vertices.push([v.x,v.y,v.z,...rgb]);
    }
    parts.push({ vertices, index:m.geometry.index });
  });
  const size = bounds.getSize(p), center=bounds.getCenter(n);
  const scale = Math.min((W-136)/size.x,(H-142)/size.y);
  const canvas = createCanvas(W,H), ctx=canvas.getContext('2d');
  const bg=ctx.createLinearGradient(0,0,0,H);
  for (const [t,c] of [[0,'#70777d'],[.31,'#7c8389'],[.57,'#bdc0c2'],[1,'#c3c6c8']]) bg.addColorStop(t,c);
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.save();
  ctx.translate(W/2,angle==='thumb'?H*.692:angle==='t'?H/2:H*.519+scale*size.y/2);ctx.transform(1,angle==='thumb'?-.126:0,0,angle==='thumb'?.227:angle==='t'?1.93:.078,0,0);
  const shadow = ctx.createRadialGradient(0,0,0,0,0,W*.47);
  shadow.addColorStop(0,'#11131aef');shadow.addColorStop(.76,'#151b22aa');shadow.addColorStop(1,'#20262e00');
  ctx.fillStyle=shadow;ctx.fillRect(-W,-W,2*W,2*W);ctx.restore();
  const img=ctx.getImageData(0,0,W,H), depth=new Float32Array(W*H).fill(-Infinity);
  for (const {vertices,index} of parts) {
    for(const v of vertices) {
      v[0]=W/2+(v[0]-center.x)*scale;
      v[1]=H*.519-(v[1]-center.y)*scale;
    }
    const point = k=>vertices[index?index.getX(k):k];
    for(let k=0;k<(index?.count??vertices.length);k+=3) {
      const a=point(k),b=point(k+1),c=point(k+2);
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-cx*by;
      if(Math.abs(det)<1e-8) continue;
      const left=Math.ceil(Math.min(a[0],b[0],c[0])),end=Math.max(a[0],b[0],c[0]);
      const top=Math.ceil(Math.min(a[1],b[1],c[1])),bottom=Math.max(a[1],b[1],c[1]);
      for(let y=top;y<=bottom;y++) for(let x=left;x<=end;x++) {
        const u=((x-a[0])*cy-(y-a[1])*cx)/det, v=((y-a[1])*bx-(x-a[0])*by)/det, w=1-u-v;
        if(Math.min(u,v,w)<0) continue;
        const z=w*a[2]+u*b[2]+v*c[2], offset=y*W+x;
        if(z<depth[offset])continue;
        depth[offset]=z;
        for(let j=0;j<3;j++) img.data[4*offset+j]=255*(w*a[j+3]+u*b[j+3]+v*c[j+3])**(1/2.2);
      }
    }
  }
  ctx.putImageData(img,0,0);

  const png=createCanvas(w,h), out=png.getContext('2d');
  out.imageSmoothingQuality='high';out.drawImage(canvas,0,0,w,h);
  if(angle==='thumb') {
    if(!skip)writeFileSync('public/sports/'+car.id+'.png', png.toBuffer('image/png'));
  }
  if(angle==='s') {
    const left=(i%3)*500+10,top=Math.floor(i/3)*248+80;
    contact.drawImage(png,left,top,480,215.51);
    contact.fillStyle='#e5e7e8';contact.font='bold 17px Helvetica';contact.fillText(labels[i],left+12,top+235);
  }
  if(!skip && angle!=='thumb') {
    const data=png.toBuffer('image/webp',93);
    // The project's WebP index expects a bare lossy VP8 frame.
    const start=data.toString('ascii',12,16)==='VP8 '?12:38+data.readUInt32LE(34);
    if(data.toString('ascii',start,start+4)!=='VP8 ') throw Error('unknown image layout');
    const result=Buffer.concat([data.subarray(0,12),data.subarray(start)]);
    result.writeUInt32LE(result.length-8,4);
    writeFileSync('public/showroom/'+car.id+'-'+angle+'.webp',result);
  }
  }
}
if(!selected.length) writeFileSync('docs/previews/longhood.jpg',sheet.toBuffer('image/jpeg',92));
