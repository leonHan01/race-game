// Offline only. Run with node --import tsx scripts/velocity-previews.mjs
// Requires @napi-rs/canvas on NODE_PATH for the PNG output. No WebGL or game loop.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VELOCITY_VEHICLES } from '../src/content/velocity.ts';
import { roadAssetPath } from '../src/content/vehicles.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
const rear = process.argv.includes('--rear');
const sheet = createCanvas(792, Math.ceil(VELOCITY_VEHICLES.length / 2) * 191), contact = sheet.getContext('2d');
const eye = new T.Vector3(-1, .275, rear ? .58 : -.58).normalize();
const right = new T.Vector3().crossVectors(new T.Vector3(0,1,0),eye).normalize();
const up = new T.Vector3().crossVectors(eye,right);
const sun = new T.Vector3(-.68,.85,-.76).normalize();
const half = sun.clone().add(eye).normalize();
const rim = new T.Vector3(.1,.7,.8).normalize();
const W=1056, H=508;
for (const [i,car] of VELOCITY_VEHICLES.entries()) {
  const bytes = Uint8Array.from(readFileSync('public'+roadAssetPath(car)+'.glb'));
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer,'');
  fitVelocityBody(scene,car);
  scene.updateMatrixWorld(true);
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
      const d = .27+.72*Math.max(0,n.dot(sun))+.33*Math.max(0,n.dot(rim));
      const reflection = 2*n.dot(eye)*n.y-eye.y;
      const gloss = (.18+.56*mat.metalness)*Math.max(0,n.dot(half))**45
        + (.04+.22*mat.metalness)*Math.exp(-((reflection-.48)**2)/.008)
        + .016*(1-Math.abs(n.dot(eye)))**4;
      const rgb = mat.color.toArray().map((c,j) => {
        const base = glass ? [.016,.032,.044][j] : c*(color?.getComponent(k,j)??1);
        const emission = mat.emissive.toArray()[j] * .65;
        return (d*base + gloss + emission)*(.7+.3*Math.min(1,p.y*2));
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
  ctx.translate(W/2,H*.692);ctx.transform(1,-.126,0,.227,0,0);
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
  const png=createCanvas(528,254), out=png.getContext('2d');
  out.imageSmoothingQuality='high';out.drawImage(canvas,0,0,528,254);
  // Keep dedicated Blender thumbnails when refreshing the sheet.
  if (!rear && !['svj', 'countach', 'r35nismo'].includes(car.id) && (!process.env.ONLY || process.env.ONLY === car.id)) writeFileSync('public/editions/'+car.id+'.png', png.toBuffer('image/png'));
  contact.drawImage(png,(i%2)*396,Math.floor(i/2)*191,396,190);
}
if (process.env.SHEET) writeFileSync(process.env.SHEET,sheet.toBuffer('image/png'));
