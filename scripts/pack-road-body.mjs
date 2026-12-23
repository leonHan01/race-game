import assert from 'node:assert/strict';

// Replace only the body primitives of a packed vehicle. Preserve all rig
// buffers, including views shared between hubs. Callers attach provenance
// and optional scene-level components before the final buffer remap.
export function packRoadBody(bytes, doc, bodyNode, batches, finish) {
  const start = 28 + bytes.readUInt32LE(12);
  const views = doc.bufferViews.map(v=>bytes.subarray(start+(v.byteOffset??0),start+(v.byteOffset??0)+v.byteLength));
  function store(array, componentType, type, extra={}, stride) {
    const data = Buffer.from(array.buffer);
    const bufferView = views.push(data)-1;
    doc.bufferViews.push({buffer:0,byteStride:stride,byteLength:data.length,target:type==='SCALAR'?34963:34962});
    const count = array.length/(stride ? stride/array.BYTES_PER_ELEMENT : type==='SCALAR'?1:Number(type[3]));
    return doc.accessors.push({bufferView,componentType,type,count,...extra})-1;
  }
  function primitive(b,material) {
    assert(b.positions.length/3 < 65535);
    const {min,max} = b.bounds;
    const attributes = {
      POSITION:store(Float32Array.from(b.positions),5126,'VEC3',{min:min.toArray().map(Math.fround),max:max.toArray().map(Math.fround)}),
      NORMAL:store(Int16Array.from(b.normals),5122,'VEC3',{normalized:true},8),
      COLOR_0:store(Uint8Array.from(b.colors),5121,'VEC4',{normalized:true}),
    };
    if (b.uv.length) attributes.TEXCOORD_0 = store(Uint16Array.from(b.uv),5123,'VEC2',{normalized:true});
    return {attributes,indices:store(Uint16Array.from(b.indices),5123,'SCALAR'),material};
  }
  const body = doc.meshes[bodyNode.mesh];

  function material(name,baseColorFactor,metallicFactor,roughnessFactor) {
    const i=doc.materials.findIndex(m=>m.name===name);
    if(i>=0) return i;
    assert(baseColorFactor,name);
    return doc.materials.push({name,pbrMetallicRoughness:{baseColorFactor,metallicFactor,roughnessFactor}})-1;
  }
  if (batches.has('Smoked')) material('Smoked',[.024,.03,.036,1],.35,.23);
  body.primitives=[...batches].sort(([a],[b])=>Number(b.startsWith('Paint_'))-Number(a.startsWith('Paint_')))
    .map(([name,b])=>{
      const m=material(name);
      if(name.startsWith('Paint_'))doc.materials[m].doubleSided=true;
      return primitive(b,m);
    });
  finish({material,primitive});

  // Drop the superseded views, preserving references shared by multiple hubs.
  const original = doc.accessors, offsets = doc.bufferViews, remap = new Map();
  doc.accessors = [];
  doc.bufferViews = [];
  const chunks = [];
  let length = 0;
  function use(i) {
    if (!remap.has(i)) {
      const a = original[i], data = views[a.bufferView];
      const bufferView = doc.bufferViews.push({...offsets[a.bufferView],byteOffset:length})-1;
      const pad = (4-data.length%4)%4;
      chunks.push(data,Buffer.alloc(pad));
      length += data.length+pad;
      remap.set(i,doc.accessors.push({...a,bufferView})-1);
    }
    return remap.get(i);
  }
  for (const m of doc.meshes) for (const p of m.primitives) {
    for (const key in p.attributes) p.attributes[key] = use(p.attributes[key]);
    p.indices = use(p.indices);
  }
  doc.buffers = [{byteLength:length}];
  const json = Buffer.from(JSON.stringify(doc));
  const header = Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const words = (...a)=>Buffer.from(new Uint32Array(a).buffer);
  return Buffer.concat([words(0x46546c67,2,28+header.length+length,header.length,0x4e4f534a),
    header,words(length,0x004e4942),...chunks]);
}

