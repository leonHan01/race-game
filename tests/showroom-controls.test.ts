import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Motorcycle } from '../src/render/motorcycle.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';
import { showroomLights } from '../src/render/showroom-lights.ts';
import { bayLayout, bayView } from '../src/render/showroom-bays.ts';
import { hasDoors, showroomDoors } from '../src/render/showroom-doors.ts';
import { showroomModels } from '../src/ui/showroom-catalog.ts';
import { createShowroomEnvironment } from '../src/render/vehicle-environment.ts';
import { prepareShowroomGlass, polishShowroomPaint } from '../src/render/showroom-surfaces.ts';
import { applyVehiclePaint } from '../src/render/vehicle-paint.ts';
import { shadeCarGlass } from '../src/render/vehicle-glass.ts';
import { LIVERIES } from '../src/settings.ts';

const loader = new GLTFLoader();
async function asset(path: string) {
  const bytes = readFileSync(new URL('../public'+path+'.glb',import.meta.url));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer,'')).scene;
}

test('showroom reflections have isolated HDR strips and a dark horizon', () => {
  const environment = createShowroomEnvironment();
  const { width, height, data } = environment.image;
  let peak = 0, bright = 0, samples = 0;
  for (let y = height / 2; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const g = THREE.DataUtils.fromHalfFloat(data[4 * (y * width + x) + 1]);
      samples++;
      if (y === height / 2) assert.ok(g < .05);
      if (g > .5) bright++;
      peak = Math.max(peak, g);
    }
  }
  assert.ok(peak > 3 && bright > 0 && bright / samples < .08);
  environment.dispose();
});

test('showroom Mustang retains the requested sage, matte paint and separate cockpit glass on open doors', async () => {
  const vehicle = showroomModels.find(v => v.id === 'mustanggt3')!;
  const root = await asset(roadAssetPath(vehicle));
  const body = root.getObjectByName('mustanggt3_body')!;
  const meshes = body.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
  const glass = meshes.find(m => m.material.name === 'Tinted glass')!;
  const paint = meshes.find(m => m.material.name === 'Paint_mustanggt3')!.material;
  assert.ok(paint instanceof THREE.MeshPhysicalMaterial);
  shadeCarGlass(glass.geometry, glass.material, vehicle);
  const tint = glass.geometry.getAttribute('color');
  const transmission = 1 - tint.getW(0);
  const view = prepareShowroomGlass(root);
  assert.ok(1 - tint.getW(0) < transmission);
  assert.ok(glass.material.roughness < .07 && glass.material.metalness === 0);
  for (const name of ['深绿', '哑光黑', '深绿']) {
    const index = LIVERIES.findIndex(l => l.name === name);
    applyVehiclePaint(paint, index);
    polishShowroomPaint(root);
    if (name === '深绿') {
      assert.equal(paint.color.getHexString(), '516054');
      assert.ok(paint.clearcoat === 1 && paint.clearcoatRoughness < .08);
    } else assert.ok(!paint.clearcoat && paint.roughness > .75);
  }
  showroomDoors(root, vehicle)(1);
  const panes = new Set<THREE.MeshStandardMaterial>();
  root.traverse(node => {
    if (node instanceof THREE.Mesh && node.material.name === 'Tinted glass') panes.add(node.material);
  });
  assert.ok(panes.size >= 2);
  view(true);
  for (const pane of panes) assert.ok(pane.opacity < .8);
  view(false);
  for (const pane of panes) assert.equal(pane.opacity, 1);
  disposeObject(root);
});

test('hazards switch the original fluted lenses and dim overlapping glare without pulsing the headlight beams', () => {
  const vehicle = showroomModels.find(v => v.id === 'falcon')!;
  const root = buildVehicleBody(vehicle,createVehicleMaterials('#ddd','#222'),'player');
  const lamp = root.getObjectByName('vehicle-light') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const original = lamp.material.emissiveIntensity;
  const lights = showroomLights(root,vehicle)!;
  const glow = root.getObjectByName('showroom-headlights') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  lamp.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  assert.match(shader.vertexShader,/vIndicator = indicatorWeight/);
  assert.match(shader.fragmentShader,/uFlash \* smoothstep[^]*totalEmissiveRadiance \*= prism/);
  assert.equal(shader.uniforms.uFlash,glow.material.uniforms.uFlash);
  lights(false,false,false);
  assert.equal(lamp.material.emissiveIntensity,0);
  assert.ok(!glow.visible);
  lights(true,true,false);
  assert.ok(lamp.material.emissiveIntensity > original*2 && glow.visible);
  assert.equal(shader.uniforms.uFlash.value,1);
  const {shape,tint} = glow.geometry.attributes;
  let dimmed = false, beams = 0;
  for (let i = 0; i < shape.count; i+=4) {
    if (shape.getY(i) > 0) {
      assert.equal(tint.getW(i),0);
      beams++;
    } else if (tint.getW(i) > .5) dimmed = true;
  }
  assert.ok(dimmed);
  assert.equal(beams,2);
  lights(true,false,false);
  assert.equal(shader.uniforms.uFlash.value,0);
  assert.ok(glow.visible);
  disposeObject(root);
});

test('showroom switches work on every distinct body, including edition and off-road assets', async () => {
  const blocked: string[] = [];
  const seen = new Set<string>();
  for (const vehicle of showroomModels) {
    const id = vehicle.edition ?? vehicle.id;
    const model = vehicle.velocity ? vehicle.id : id;
    if (seen.has(model)) continue;
    seen.add(model);
    if (vehicle.mode === 'bicycle') {
      const root = await asset('/vehicles/'+id);
      const lights = showroomLights(root, vehicle)!;
      lights(false,true,false);
      const signals = root.getObjectsByProperty('name','showroom-indicators');
      assert.equal(signals.length,2,id);
      const amber = (signals[0].children[0] as THREE.Mesh).material;
      assert.ok(signals.every(group => group.visible && group.children.length === 2));
      assert.ok(amber.emissiveIntensity > 0 && root.getObjectByName('cycle-flash')!.visible);
      lights(true,false,false);
      assert.equal(amber.emissiveIntensity,0);
      assert.ok(!root.getObjectByName('cycle-flash')!.visible);
      assert.ok(!hasDoors(vehicle));
      disposeObject(root);
      continue;
    }
    const root = roadSpec(vehicle) ? await asset(roadAssetPath(vehicle))
      : vehicle.suspension ? await asset('/offroad/'+id)
      : vehicle.mode === 'motorcycle' ? new Motorcycle(vehicle).group
      : buildVehicleBody(vehicle,createVehicleMaterials('#ddd','#222'),'player');
    if (vehicle.velocity) fitVelocityBody(root,vehicle);
    const lights = showroomLights(root,vehicle)!;
    const emitters = new Set<string>();
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const {position,indicatorWeight} = node.geometry.attributes;
      if (!indicatorWeight) return;
      for (let i = 0; i < position.count; i++) {
        const weight = indicatorWeight.getX(i);
        if (Math.abs(weight) > .55 && Math.abs(position.getZ(i)) >= (vehicle.mode === 'motorcycle' ? .72 : 1.15)) {
          assert.equal(Math.sign(weight),Math.sign(position.getX(i)),id);
          emitters.add(Math.sign(weight)+','+Math.sign(position.getZ(i)));
        }
      }
    });
    assert.equal(emitters.size,4,id);
    const stop = root.getObjectByName('vehicle-brake') ?? root.getObjectByName('motorcycle-brake') ??
      root.getObjectByName(id+'_body')?.children.find(mesh => mesh instanceof THREE.Mesh && mesh.material.name === 'Brake');
    assert.ok(stop instanceof THREE.Mesh,id);
    const intensity = stop.material.emissiveIntensity;
    lights(false,false,false);
    assert.equal(stop.material.emissiveIntensity,0,id);
    lights(false,false,true);
    assert.ok(stop.material.emissiveIntensity > intensity,id);
    if (vehicle.mode === 'car' && id !== 'kite') {
      assert.ok(hasDoors(vehicle),id);
      const paint = root.getObjectByName('vehicle-paint') ??
        root.getObjectByName(id+'_body')!.children.find(mesh => mesh instanceof THREE.Mesh && mesh.material.name === 'Paint_'+id);
      assert.ok(paint instanceof THREE.Mesh,id);
      const count = paint.geometry.index.count;
      const frame = new THREE.Box3().setFromObject(root);
      const roof = frame.max.y;
      const move = showroomDoors(root,vehicle,frame);
      move(1);
      if (['aventador','svj','centenario','countach','slsgt3','huayra','jesko','jeskoabsolut','sl300','agera'].includes(id)) assert.ok(frame.max.y > roof,id);
      const left = root.getObjectByName('showroom-door-front-left')!;
      const right = root.getObjectByName('showroom-door-front-right')!;
      assert.ok(left.visible && right.visible && left.quaternion.angleTo(right.quaternion) > .2,id);
      assert.ok(paint.geometry.drawRange.start === count,id);
      for (const door of [left,right]) {
        const parts = door.children[0].children;
        const skin = parts.find(mesh => mesh instanceof THREE.Mesh && mesh.material === paint.material);
        assert.ok(skin instanceof THREE.Mesh && skin.geometry.index.count > 12,id);
        assert.equal(skin.geometry.attributes.uv,paint.geometry.attributes.uv,id);
        if (vehicle.body !== 'roadster' && !(vehicle.suspension && vehicle.body === 'raid')) {
          const glass = parts.find(mesh => mesh instanceof THREE.Mesh &&
            (mesh.material.name === 'Tinted glass' || mesh.material.transparent));
          if (id === 'broncor') {
            // The Baja truck has open sides. Its only pane is the fixed windscreen.
            assert.equal(glass,undefined,id+' open side window');
            const screen = paint.parent!.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Tinted glass');
            assert.ok(screen instanceof THREE.Mesh && screen.geometry.boundingBox.max.z < -.5,id+' fixed windscreen');
            continue;
          }
          assert.ok(glass instanceof THREE.Mesh,id);
          const bounds = new THREE.Box3(), p = new THREE.Vector3();
          const {index,attributes} = glass.geometry;
          for (let i = 0; i < index.count; i++) bounds.expandByPoint(p.fromBufferAttribute(attributes.position,index.getX(i)));
          assert.ok(bounds.max.y-bounds.min.y > .16,id+' window');
        }
      }
      if (id === 'mega' || id === 'a6l' || id === 'g63') assert.ok(root.getObjectByName('showroom-door-rear-right')?.visible);
      const layout = bayLayout(vehicle);
      move(0,Number(layout.hood),Number(layout.trunk));
      root.updateMatrixWorld(true);
      const shell: THREE.Mesh[] = [];
      paint.parent!.traverseVisible(node => { if (node instanceof THREE.Mesh) shell.push(node); });
      for (const bay of move.bays) {
        assert.ok(!bay.bounds.isEmpty() && bay.pivot.visible,id+' '+bay.key);
        const { angle,pitch } = bayView(layout,bay.key);
        const outward = new THREE.Vector3(Math.sin(angle),Math.tan(pitch),Math.cos(angle)).normalize();
        const engine = bay.key === 'hood';
        const target = paint.parent!.localToWorld(new THREE.Vector3(0,bay.sill+(engine ? .18 : .09),bay.z));
        const ray = new THREE.Raycaster(target.addScaledVector(outward,4),outward.negate());
        const first = ray.intersectObjects(shell,false)[0]?.object;
        if (first?.name !== (engine ? 'showroom-engine' : 'showroom-cargo')) {
          blocked.push(model+' '+bay.key+' '+(first?.name || (first instanceof THREE.Mesh && first.material.name)));
        }
      }
      move(0);
      assert.equal(frame.max.y,roof);
      assert.ok(!left.visible && !right.visible,id);
      assert.deepEqual(paint.geometry.drawRange,{start:0,count},id);
    } else assert.ok(!hasDoors(vehicle));
    lights(false,true,false);
    const flash = root.getObjectByName('showroom-indicators') as THREE.Mesh;
    assert.ok(flash.visible && flash.material instanceof THREE.ShaderMaterial && flash.material.depthTest,id);
    const { position,shape } = flash.geometry.attributes;
    const corners = new Set<string>(), reflections = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      const layer = shape.getY(i) > 0 ? reflections : corners;
      layer.add(Math.sign(position.getX(i))+','+Math.sign(position.getZ(i)));
    }
    assert.deepEqual(corners,emitters,id);
    assert.deepEqual(reflections,emitters,id);
    assert.equal(stop.material.emissiveIntensity,0,id);
    lights(true,false,false);
    assert.equal(stop.material.emissiveIntensity,intensity,id);
    assert.ok(!flash.visible);
    disposeObject(root);
  }
  assert.deepEqual(blocked,[]);
});
