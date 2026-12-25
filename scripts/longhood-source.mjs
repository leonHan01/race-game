// Offline only. Read geometry from the CC BY files without loading external
// links, textures, animation, software or any other entries in the archives.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function readModel(path, source) {
  const bytes = readFileSync(path);
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert.equal(hash, source.sha256);
  const entry = name => execFileSync('unzip',['-p',path,name],{maxBuffer:128*1024*1024});
  const zip = path.endsWith('.zip');
  const end = 20+bytes.readUInt32LE(12);
  const doc = JSON.parse(zip ? entry('scene.gltf') : bytes.subarray(20,end));
  const info = doc.asset.extras;
  assert.match(info.license,/^CC-BY-4\.0 /);
  for(const key of ['author','license','source','title']) assert.equal(info[key],source[key]);
  const bin = zip ? entry('scene.bin') : bytes.subarray(end+8);
  assert.equal(doc.buffers.length,1);
  assert(bin.length>=doc.buffers[0].byteLength);
  delete doc.buffers[0].uri;
  doc.materials=doc.materials.map((_,i)=>({name:String(i)}));
  for (const key of ['images','textures','animations']) delete doc[key];
  const json=Buffer.from(JSON.stringify(doc));
  const header=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)]);
  const data=Buffer.concat([bin,Buffer.alloc((-bin.length)&3)]);
  const words=(...v)=>Buffer.from(new Uint32Array(v).buffer);
  const glb=Buffer.concat([words(0x46546c67,2,28+header.length+data.length,header.length,0x4e4f534a),
    header,words(data.length,0x004e4942),data]);
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'');
  scene.updateMatrixWorld(true);
  const parts=[];
  scene.traverse(m=>{
    if (!m.isMesh) return;
    const g=m.geometry.clone().applyMatrix4(m.matrixWorld);
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(m.matrixWorld.determinant()<0) {
      const a=g.index.array;
      for(let i=0;i<a.length;i+=3) [a[i+1],a[i+2]]=[a[i+2],a[i+1]];
    }
    if(!g.attributes.normal) g.computeVertexNormals();
    parts.push({g,k:Number(m.material.name)});
  });
  return {parts};
}
