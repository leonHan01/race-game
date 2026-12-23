/** Orthographic mesh inspection, no game, browser, canvas, GPU or Blender.
 * node --import tsx scripts/vehicle-elevations.ts /tmp/views [body ids...]
 * Add --rear-check for a matched pair of low rear corners per body.
 * Set VEHICLE_SNAPSHOT to a flat folder of earlier GLBs for comparison.
 * The neutral finish exposes panel shape independently of the selected wrap.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { mock } from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES, OFFROAD_VEHICLES, roadAssetPath, roadSpec, type VehicleDefinition } from '../src/content/vehicles.ts';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, playerWheelYaw, wheelLayout } from '../src/render/vehicle-model.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Offroader } from '../src/render/offroader.ts';
import { shadeCarGlass } from '../src/render/vehicle-glass.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';
import { pressUndertray } from '../src/render/undertray.ts';

const [out, ...selected] = process.argv.slice(2);
const rearCheck = selected.includes('--rear-check');
if (rearCheck) selected.splice(selected.indexOf('--rear-check'),1);
if (!out) throw Error('Supply a destination folder');
mkdirSync(out, {recursive:true});
const loader = new GLTFLoader();
async function load(v: VehicleDefinition) {
  if (v.suspension || roadSpec(v)) {
    const snapshot = process.env.VEHICLE_SNAPSHOT;
    const file = snapshot ? snapshot + '/' + (v.bodyAsset ?? v.edition ?? v.id)
      : 'public' + (v.suspension ? '/offroad/' + v.id : roadAssetPath(v));
    const asset = await loader.parseAsync(Uint8Array.from(readFileSync(file + '.glb')).buffer, '');
    if (!v.suspension) {
      if (v.velocity) fitVelocityBody(asset.scene, v);
      const body = asset.scene.getObjectByName((v.edition ?? v.id) + '_body')!;
      finishCoachwork(body, v.edition ?? v.id, v.bodyAsset);
      asset.scene.traverse(node => {
        if (node instanceof THREE.Mesh && node.parent === body && node.material.name === 'Graphite') {
          pressUndertray(node.geometry, v);
        }
        if (node instanceof THREE.Mesh && node.material.name === 'Tinted glass') {
          shadeCarGlass(node.geometry, node.material, v);
        }
      });
      shapeSideProfile(body, v);
      return asset.scene;
    }

    // The GLB has no springs or links. Assemble the static rig at zero
    // travel using the file in memory, without a server or render loop.
    const read = mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
    const group = new THREE.Group();
    try {
      const car = new Offroader(v);
      group.add(car.group);
      await new Promise(resolve => setImmediate(resolve));
      if (car.loadError || !car.needsPaint) throw Error('Failed to assemble ' + v.id);
      car.articulate({position: {x:0, y:0, z:0}, airHeight:0}, () => 0);
      car.driver.mesh.visible = car.exhaust.group.visible = false;
      car.group.getObjectByName('terrain-shadow')!.visible = false;
      return group;
    } finally {
      read.mock.restore();
    }
  }
  const materials = createVehicleMaterials('#b7c4cc','#ed692a');
  const group = new THREE.Group();
  group.scale.set(...v.scale);
  group.add(buildVehicleBody(v, materials, 'player', undefined, true));
  const {tyre, rim} = buildWheelGeometry('player', v.body);
  const {scale, centers} = wheelLayout(v);
  const axles = new THREE.Group();
  axles.scale.copy(scale);
  group.add(axles);
  for (const center of centers) {
    const hub = new THREE.Group();
    hub.position.copy(center);
    hub.rotation.y = playerWheelYaw(center);
    hub.add(new THREE.Mesh(tyre, materials.rubber), new THREE.Mesh(rim, materials.alloy));
    axles.add(hub);
  }
  return group;
}

// A depth buffer and interpolated vertex lighting suffice for checking shapes.
// Render at twice the delivery size. Each row has one common pixels/metre scale.
const width = rearCheck ? 224 : 2000, height = rearCheck ? 154 : 440;
function inspect(scene: THREE.Group, side = 0, radius = .34) {
  const bounds = new THREE.Box3();
  scene.traverseVisible(node => {
    if (node instanceof THREE.Mesh) bounds.expandByObject(node, true);
  });
  const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
  const scale = side ? Math.min(123,47/radius) : Math.min(390/size.y, 488/size.x, 930/size.z);
  if (side) center.set(0,bounds.min.y+(height/2-6)/scale,bounds.max.z-(width/2-12)/scale);
  const rgb = new Uint8Array(width*height*3).fill(235);
  const depth = new Float32Array(width*height).fill(-Infinity);
  // Keep a separate nearest-pane buffer. Opposite windows and overlapping
  // triangle edges must not repeatedly darken the cabin in the proof sheet.
  const pane = new Float32Array(width*height).fill(-Infinity);
  const tint = new Uint8Array(width*height*4);
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const light = new THREE.Vector3(.36,.74,.56).normalize();
  const views = side ? [[width/2,side*Math.PI/2]] : [[255,Math.PI],[1000,-Math.PI/2],[1745,0]];
  for (const [x0,angle] of views) {
    const view = new THREE.Matrix4().makeRotationY(angle);
    scene.traverseVisible(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const m = node.material, g = node.geometry;
      const {position:p,normal:n,color:t} = g.attributes;
      const matrix = view.clone().multiply(node.matrixWorld);
      const nm = new THREE.Matrix3().getNormalMatrix(matrix);
      const a = new Float32Array(p.count*6);
      const paint = m.name.startsWith('Paint_') || node.name === 'vehicle-paint';
      const glass = m.name === 'Tinted glass' || node.name === 'vehicle-glass';
      const color = paint ? new THREE.Color('#99adb9') : m.color;
      const base = color.toArray(), emission = m.emissive?.toArray();
      for(let i=0; i<p.count; i++){
        const j = 6*i;
        point.fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld).sub(center).applyMatrix4(view);
        normal.fromBufferAttribute(n,i).applyNormalMatrix(nm);
        a[j] = x0 + scale*point.x*(side || 1);
        a[j+1] = height/2 - scale*point.y;
        a[j+2] = point.z;
        const shine = Math.max(0,normal.y*normal.z*2);
        const highlight = Math.exp(-(((shine-.48)/(.025+.25*m.roughness))**2));
        const gloss = (.04+.36*m.metalness) * highlight + (m.clearcoat??0)*highlight*.25;
        const diffuse = .19+.67*Math.max(0,normal.dot(light))+.13*normal.y;
        for(let c=0;c<3;c++){
          const occlusion = t ? t.getComponent(i,c) : 1;
          const value = (diffuse*base[c]+gloss)*occlusion + (emission?.[c]??0)*.42;
          a[j+3+c] = Math.min(255, 255*Math.sqrt(Math.max(0,value)));
        }
      }
      const indices = g.index?.array;
      for(let i=0; i<(indices?.length??p.count); i+=3){
        const j=6*(indices?.[i]??i), k=6*(indices?.[i+1]??i+1), l=6*(indices?.[i+2]??i+2);
        const x=a[j], y=a[j+1], dx=a[k]-x, dy=a[k+1]-y, ex=a[l]-x, ey=a[l+1]-y;
        const determinant = dx*ey-dy*ex;
        if(Math.abs(determinant)<.00001) continue;
        const right=Math.min(width-1,Math.floor(Math.max(x,a[k],a[l]))), bottom=Math.min(height-1,Math.floor(Math.max(y,a[k+1],a[l+1])));
        const left=Math.max(0,Math.ceil(Math.min(x,a[k],a[l])));
        for(let row=Math.max(0,Math.ceil(Math.min(y,a[k+1],a[l+1])));row<=bottom;row++) for(let col=left;col<=right;col++){
          const u=((col-x)*ey-(row-y)*ex)/determinant, v=((row-y)*dx-(col-x)*dy)/determinant;
          if(u<0 || v<0 || u+v>1) continue;
          const z=(1-u-v)*a[j+2]+u*a[k+2]+v*a[l+2], index=row*width+col;
          if(glass && t?.itemSize===4) {
            if(z<=pane[index]) continue;
            pane[index]=z;
            const i0=j/6, i1=k/6, i2=l/6;
            tint[4*index+3]=Math.round(255*((1-u-v)*t.getW(i0)+u*t.getW(i1)+v*t.getW(i2)));
            for(let c=3;c<6;c++) tint[4*index+c-3]=(1-u-v)*a[j+c]+u*a[k+c]+v*a[l+c];
            continue;
          }
          if(z<=depth[index]) continue;
          depth[index]=z;
          for(let c=3;c<6;c++) rgb[3*index+c-3]=(1-u-v)*a[j+c]+u*a[k+c]+v*a[l+c];
        }
      }
    });
  }
  for(let i=0;i<pane.length;i++){
    if(pane[i]<=depth[i]) continue;
    const alpha=tint[4*i+3]/255;
    for(let c=0;c<3;c++) rgb[3*i+c]=alpha*tint[4*i+c]+(1-alpha)*rgb[3*i+c];
  }
  return Buffer.concat([Buffer.from('P6\n'+width+' '+height+'\n255\n'),rgb]);
}

const done = new Set<string>();
for(const v of [...VEHICLES,...OFFROAD_VEHICLES]){
  const id = v.velocity ? v.id : v.bodyAsset ?? v.edition ?? v.id;
  if(v.mode !== 'car' || done.has(id) || selected.length && !selected.includes(id)) continue;
  const scene = await load(v);
  scene.updateMatrixWorld(true);
  if (rearCheck) {
    const radius = v.suspension?.radius ?? roadSpec(v)?.radius;
    for (const side of [-1,1]) writeFileSync(out+'/'+id+'-'+(side<0?'left':'right')+'.ppm',inspect(scene,side,radius));
  } else writeFileSync(out+'/'+id+'.ppm',inspect(scene));
  disposeObject(scene);
  done.add(id);
}
console.log(done.size,'bodies');
