// Offline conversion only. Run from the project root with node scripts/build-m4-lmgt3.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

const source = readFileSync('assets/m4-sources/sarthe-m4.glb');
assert.equal(createHash('sha256').update(source).digest('hex'),
  'ff542a8bad3bf35af19f9e606773eaebcfb790363ffd1387ba55eb8c7c8dda48');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function load(bytes) {
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  return scene;
}
const atlas = await load(source);
const wing = await load(readFileSync('assets/m4-sources/m4-gt3-evo-wing.glb'));
const credits = readFileSync('public/m4-credits.txt','utf8');

// Use the edition's existing animated wheel and fixed caliper nodes verbatim.
// Repack only referenced accessors so the donor body is never shipped twice.
const donor = readFileSync('assets/m4-sources/m4-wheel-rig.glb');
const end = 20 + donor.readUInt32LE(12);
const rigs = {m4:'m4', m4clubsport:'m4clubsport', m4gt3:'m4gt3', m4pixel:'m4gt3', m4gaha:'m4gaha', m4lmgt3:'m4gt3'};
const only = process.argv.indexOf('--only');
const targets = only < 0 ? Object.keys(rigs) : [process.argv[only+1]];
for (const id of targets) {
  assert.ok(Object.hasOwn(rigs,id), 'Unknown M4 asset: '+id);
  await build(id,rigs[id]);
}

async function build(id, rig) {
  const racePrints = id === 'm4gt3' || id === 'm4pixel' || id === 'm4gaha';
  const template = JSON.parse(donor.subarray(20, end));
  const doc = { ...template, accessors: [], bufferViews: [], buffers: [] };
  doc.asset = { version: '2.0', generator: 'build-m4-lmgt3.mjs', copyright: credits };
  const body = doc.nodes.find(n => n.name === 'm4gt3_body');
  const coach = {name:'M4 LMGT3 Evo', primitives:[]};
  body.mesh = doc.meshes.push(coach)-1;
  for (const n of doc.nodes) n.name = n.name.replace('m4gt3_',rig+'_');
  for (const m of doc.materials) {
    if (m.name === 'Paint_m4gt3') {
      m.name = 'Paint_'+rig;
      if (id === 'm4') m.pbrMetallicRoughness.baseColorFactor = [...new THREE.Color('#706d69').toArray(),1];
      if (id === 'm4gaha') m.pbrMetallicRoughness.roughnessFactor = .46;
    }
    if (id === 'm4clubsport' && m.name.startsWith('Ceramic caliper')) {
      m.pbrMetallicRoughness.baseColorFactor = [...new THREE.Color('#c99948').toArray(),1];
    }
  }
  const chunks = [];
  let length = 0;
  function append(buffer, view, accessor) {
    const pad = (4-buffer.length%4)%4;
    chunks.push(buffer, Buffer.alloc(pad));
    const bufferView = doc.bufferViews.push({ ...view, buffer:0, byteOffset:length, byteLength:buffer.length }) - 1;
    length += buffer.length + pad;
    return doc.accessors.push({ ...accessor, bufferView }) - 1;
  }
  function copy(index) {
    const acc = template.accessors[index], view = template.bufferViews[acc.bufferView];
    const start = end + 8 + (view.byteOffset ?? 0);
    return append(donor.subarray(start,start+view.byteLength), view, acc);
  }
  for (const mesh of doc.meshes) for (const p of mesh.primitives) {
    p.indices = copy(p.indices);
    for (const key in p.attributes) p.attributes[key] = copy(p.attributes[key]);
  }

  // Source stations measured from the nose are 0.943 m and 3.863 m.
  // Rotate +X forward to -Z, then scale uniformly about the axle midpoint.
  const radius = body.translation[1];
  const scale = Math.abs(doc.nodes.find(n => n.name === rig+'_hub0').translation[2])/1.46;
  const transform = new THREE.Matrix4().makeRotationY(Math.PI/2)
    .scale(new THREE.Vector3(scale,scale,scale)).setPosition(0,-.35*scale,.047*scale);
  const shell = atlas.getObjectByName('bodyshell');
  shell.material.side = THREE.DoubleSide;
  const down = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const heights = new Map();
  function deck(x,z) {
    const key = Math.round(x*1e5)+','+Math.round(z*1e5);
    if (heights.has(key)) return heights.get(key);
    down.ray.origin.set(.047-z/scale,2,x/scale);
    const hit = down.intersectObject(shell)[0];
    assert.ok(hit && hit.point.y > .85 && hit.point.y < .97, 'Mount outside boot lid');
    const y = (hit.point.y-.35)*scale;
    heights.set(key,y);
    return y;
  }
  const mountZ = 2.034, mountY = deck(.531,mountZ);
  body.extras = { mountZ, mountSpacing:1.062, source:'SartheAtlas M4 LMGT3 Evo' };
  const colors = {
    bodyshell:'Paint_'+rig, bodyglass:'Tinted glass', bodyalloy:'Forged', bodychrome:'Bright rim',
    bodycarbon:'Graphite', bodydark:'Recess', bodyfrit:'Recess', bodymesh:'Graphite',
    bodyplastic:'Graphite', bodyrubber:'Recess', bodytrim:'Graphite',
    enginedark:'Recess', enginetitanium:'Bright rim', floorcarbon:'Graphite',
    floormagnesium:'Forged', floorsteel:'Forged', lightschrome:'Polished chrome',
    lightslamp_black:'Smoked', lightslamp_front:'Daylight', lightslamp_rear:'Brake',
  };
  const batches = new Map();
  const clamp = v => Math.max(.007,Math.min(.993,v));
  function batch(mesh, name, isWing=false, local=false) {
    const material = doc.materials.findIndex(m => m.name === name);
    assert.ok(material >= 0, 'Missing material for '+mesh.name);
    if (!batches.has(material)) batches.set(material, { positions:[], normals:[], colors:[], uv:[], indices:[], bounds:new THREE.Box3() });
    const b = batches.get(material);
    const { position, normal, _ao } = mesh.geometry.attributes;
    const matrix = isWing || local ? mesh.matrixWorld : transform.clone().multiply(mesh.matrixWorld);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const points = Array.from({length:position.count}, (_,i) => {
      const p = new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(matrix);
      // The standalone undertray has no steering animation. Trim the hidden
      // liner to clear the swept tyre at full lock, leaving the shell intact.
      if (mesh.name === 'floorcarbon' || mesh.name === 'bodycarbon') {
        const dz = p.z + 1.4585;
        if (Math.abs(dz)<.38 && Math.abs(p.x)>.54 && p.y<.344) {
          const lateral = Math.abs(Math.abs(p.x)-.854);
          const clearance = Math.sqrt(Math.max(0,.349**2-p.y**2 +
            Math.max(0,.135**2-lateral**2)));
          if (Math.abs(dz)<clearance && lateral<.27) p.z = -1.4585+Math.sign(dz)*clearance;
        }
      }
      // The source relies on a custom shader to cut the sill. Seat the black
      // oval inside the titanium lip instead, following its 0.12 slope.
      if (mesh.name === 'enginedark') p.x = Math.sign(p.x)*(1.012-.12*(p.z+.802));
      if (isWing) {
        p.z += mountZ;
        // Mill the shoes to the deck, with a 2 mm overlap. Fade the adjustment
        // through the gussets. Both planes and the endplates stay rigid.
        const offset = p.y < .11 ? (deck(p.x,p.z)-mountY-.002)*(1-THREE.MathUtils.smoothstep(p.y,.02,.11)) : 0;
        p.y += mountY + offset;
      }
      return p;
    });
    const verts = new Map();
    const index = mesh.geometry.index.array;
    const face = new THREE.Triangle(), n = new THREE.Vector3(), center = new THREE.Vector3();
    for (let t=0; t<index.length; t+=3) {
      let row = -1;
      if (mesh === shell) {
        face.set(points[index[t]],points[index[t+1]],points[index[t+2]]);
        face.getMidpoint(center);
        face.getNormal(n);
        // Keep the full C-pillar and rear haunch on the same graphic. Switching
        // islands by triangle slope there produces a jagged tricolour boundary.
        const lateral = Math.abs(center.x);
        const mirror = lateral>.84 && center.y+radius>.855 && center.z>-.55 && center.z<-.12;
        const top = lateral < (center.z>.6 ? .49 : .64) && Math.abs(n.y)>.58 && center.y+radius>.34;
        const rear = racePrints && id !== 'm4gaha' && center.z>2.27 &&
          n.z>.55 && center.y+radius<.84 && Math.abs(center.x)<.96;
        row = rear ? 4 : mirror ? 3 : top ? 2 : Number(center.x>0);
      }
      for (let k=0;k<3;k++) {
        const i = index[t+k], key = 5*i+row;
        if (!verts.has(key)) {
          verts.set(key,b.positions.length/3);
          const p = points[i];
          b.bounds.expandByPoint(p);
          b.positions.push(p.x,p.y,p.z);
          n.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
          b.normals.push(...n.toArray().map(v=>Math.round(v*32767)),0);
          const shade = _ao ? Math.round(255*(.26+.74*_ao.getX(i))) : 255;
          b.colors.push(shade,shade,shade,255);
          if (row === 4) {
            // Rear fascia artwork lives in the unused upper corner of the left island.
            const x = 200 + 384*p.x/2.118, y = 8+116*clamp((.84-p.y-radius)/.54);
            b.uv.push(Math.round(x*65535/1536),Math.round(y*65535/1664));
          } else if (row === 3) {
            // Sample the unlettered carbon strip on the left side island.
            if (racePrints) b.uv.push(64700,63015); // per-livery mirror swatch
            else b.uv.push(20480,16650);
          } else if (row >= 0) {
            const u = clamp((p.z+2.346)/4.942);
            const v = clamp(row===2 ? .5-p.x/2.12 : (p.y+radius)/1.433);
            b.uv.push(Math.round(65535*(row===1 ? 1-u : u)),Math.round(65535*(row+1-v)*512/1664));
          }
        }
        b.indices.push(verts.get(key));
      }
    }
  }
  // The source contains a single wheel/brake kit at the origin and its own wing.
  for (const m of atlas.children) {
    // Keep the exposed LED guides without the separate display viewer's lens overlay.
    if (!/^(wheel|brakes|wing|lightslens)/.test(m.name)) batch(m,colors[m.name]);
  }
  // Conform the race number and class sticker to the glass and the boot skin.
  // These are the atlas's existing number islands. The wing has its own inlays.
  function patch(u, v, du, dv, sample, cols=12, rows=6) {
    const paint = batches.get(doc.materials.findIndex(m => m.name === colors.bodyshell));

    for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
      const [point,normal] = sample(i/cols,j/rows);
      paint.bounds.expandByPoint(point);
      const k = paint.positions.length/3;
      paint.positions.push(...point.toArray());
      paint.normals.push(...normal.normalize().toArray().map(n=>Math.round(n*32767)),0);
      paint.colors.push(255,255,255,255);
      paint.uv.push(Math.round((u+du*i/cols)*65535/1536),Math.round((v+dv*j/rows)*65535/1664));
      if (i && j) paint.indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
    }
  }
  // Project stickers onto the authored glass, frit and rear panel. All samples
  // stay in the original texture rectangles, including right-hand lettering.
  const ray = new THREE.Raycaster();
  const glass = atlas.getObjectByName('bodyglass');
  const screen = [glass,atlas.getObjectByName('bodyfrit')];
  function sticker(surfaces,x,h,vertical=false) {
    if (vertical) ray.ray.origin.set(-3,(h-radius)/scale+.35,x/scale);
    else ray.ray.origin.set(.047-h/scale,2,x/scale);
    ray.ray.direction.set(vertical ? 1 : 0,vertical ? 0 : -1,0);
    const hit = ray.intersectObjects(surfaces)[0];
    assert.ok(hit, 'Sticker missed '+id+' at '+[x,h]);
    const point = hit.point.applyMatrix4(transform);
    const normal = hit.normal.applyAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2);
    return [point.addScaledVector(normal,.002),normal];
  }
  if (racePrints || id === 'm4lmgt3') {
    patch(8,1542,240,68,(u,v)=>sticker([glass],(u-.5)*.31,1.747+(v-.5)*.086));
    patch(962,1540,264,120,(u,v)=>sticker([shell],(u-.5)*.295,.573-(v-.5)*.128,true));
  }
  if (racePrints) {
    patch(266,1542,679,116,(u,v)=>sticker(screen,(.5-u)*1.132,-.267-.154*v),24);
    for (const side of [-1,1]) {
      patch(1242,1619,249,40,(u,v)=>sticker([shell],side*.68+(u-.5)*.18,.462-.03*v,true));
    }
    if (id === 'm4gaha') {
      patch(8,1542,240,68,(u,v)=>sticker(screen,.565-.142*u,-.438-.115*v));
      const loop = new THREE.TorusGeometry(.034,.007,6,24);
      loop.rotateX(-.6);
      loop.translate(-.37,.412-radius,2.46);
      doc.materials.push({name:'Tow strap',doubleSided:true,pbrMetallicRoughness:{
        baseColorFactor:[.88,.017,.044,1], metallicFactor:0,roughnessFactor:.54 }});
      batch(new THREE.Mesh(loop),'Tow strap',false,true);
    }
  }
  if (racePrints || id === 'm4clubsport') {
    // Render the team's own endplate sponsor aft of the M inlays.
    for (const side of [-1,1]) patch(1244,1542,246,65,(u,v)=>[
      new THREE.Vector3(side*1.0436,mountY+.464-.043*v,mountZ+.469+side*(.5-u)*.15),
      new THREE.Vector3(side,0,0)],4,2);
  }
  if (racePrints) {
    // Project the wing wordmark onto the main plane below the two swan necks.
    const carbon = wing.children[0].children.find(m=>m.material.name==='Satin carbon');
    patch(6,1623,244,36,(u,v)=>{
      const x = (u-.5)*1.84+.00002;
      const z = .147+.234*v+.030*(x/1.026)**2;
      ray.ray.origin.set(x,.6,z);
      ray.ray.direction.set(0,-1,0);
      const hit = ray.intersectObject(carbon).find(h=>z>.25 || h.point.y<.414 || Math.abs(Math.abs(x)-.531)>.036);
      assert.ok(hit, 'Wing lettering missed main plane '+[x,z]);
      return [hit.point.add(new THREE.Vector3(0,mountY+.0015,mountZ)),hit.normal];
    },48,10);
  }
  wing.traverse(m => {
    if (!m.isMesh) return;
    doc.materials.push({ name:m.material.name, doubleSided:true, pbrMetallicRoughness:{
      baseColorFactor:[...m.material.color.toArray(),1], metallicFactor:m.material.metalness, roughnessFactor:m.material.roughness,
    } });
    batch(m,m.material.name,true);
  });

  for (const [material,b] of batches) {
    const count = b.positions.length/3;
    assert.ok(count < 65536, 'Batch requires 32-bit indices');
    const vertex = (values,componentType,type,extra={},view={}) =>
      append(Buffer.from(values.buffer), { target:34962,...view }, { count,componentType,type,...extra });
    const attributes = {
      POSITION:vertex(new Float32Array(b.positions),5126,'VEC3',{min:b.bounds.min.toArray(),max:b.bounds.max.toArray()}),
      NORMAL:vertex(new Int16Array(b.normals),5122,'VEC3',{normalized:true},{byteStride:8}),
      COLOR_0:vertex(new Uint8Array(b.colors),5121,'VEC4',{normalized:true}),
    };
    if (b.uv.length) attributes.TEXCOORD_0 = vertex(new Uint16Array(b.uv),5123,'VEC2',{normalized:true});
    const indices = append(Buffer.from(new Uint16Array(b.indices).buffer), {target:34963},
      {componentType:5123,type:'SCALAR',count:b.indices.length});
    coach.primitives.push({ attributes,indices,material });
  }
  function encode() {
    doc.buffers = [{byteLength:length}];
    const json = Buffer.from(JSON.stringify(doc));
    const padded = Buffer.concat([json, Buffer.alloc((4-json.length%4)%4,32)]);
    const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
    return Buffer.concat([words(0x46546c67,2,28+padded.length+length,padded.length,0x4e4f534a),
      padded,words(length,0x004e4942),...chunks]);
  }
  const glb = encode();
  const result = await load(glb);
  const bounds = new THREE.Box3().setFromObject(result,true);
  assert.ok(Math.abs(bounds.max.y-1.485)<.001 && Math.abs(bounds.max.z-2.596)<.001, id);
  const file = 'public/'+(id==='m4' ? 'sports' : 'editions')+'/'+id+'.glb';
  writeFileSync(file,glb);
  if (id==='m4' || id==='m4clubsport') {
    const folder = file.slice(0,file.lastIndexOf('/'));
    execFileSync('python3',['scripts/finish_touring_sides.py',folder,folder,id]);
  }
  console.log(file,readFileSync(file).length);

  // The garage swaps wraps at runtime. For a standalone viewer, embed the PNG
  // and bake the default wheel colours so it never needs a server or sidecar.
  if (id==='m4lmgt3' && process.argv.includes('--standalone')) {
    const png = execFileSync('dwebp',['-quiet','public/editions/m4lmgt3.webp','-o','-']);
    const bufferView = doc.bufferViews.push({buffer:0, byteOffset:length, byteLength:png.length})-1;
    const pad = Buffer.alloc((4-png.length%4)%4);
    chunks.push(png,pad);
    length += png.length+pad.length;
    doc.images = [{bufferView,mimeType:'image/png'}];
    doc.textures = [{source:0}];
    const accents = JSON.parse(readFileSync('src/content/wrap-accents.json','utf8')).m4lmgt3;
    for (const m of doc.materials) {
      if (m.name === colors.bodyshell) m.pbrMetallicRoughness.baseColorTexture = {index:0};
      const color = m.name === 'Carbon rim' ? accents.rim : m.name.startsWith('Ceramic caliper') ? accents.caliper : null;
      if (color) m.pbrMetallicRoughness.baseColorFactor = [...new THREE.Color(color).toArray(),1];
    }
    writeFileSync('assets/m4-sources/m4-lmgt3-evo.glb',encode());
  }
}
