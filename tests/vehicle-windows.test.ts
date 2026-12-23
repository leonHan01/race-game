import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES, roadAssetPath } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { driverSeat } from '../src/render/driver.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { prepareShowroomGlass } from '../src/render/showroom-surfaces.ts';
import { shadeCarGlass } from '../src/render/vehicle-glass.ts';
import { showroomModels } from '../src/ui/showroom-catalog.ts';

const glass = 'Tinted glass';
type Part = THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
// Sample the outside of both doors in axle coordinates (z, height, finish).
// Sample the vent and the surrounding clear pane separately.
const sections: Record<string, [number, number, string][]> = {
  r35nismo: [[.68,1.11,'Graphite'],[.863,1.09,glass],[1.07,1.088,'Graphite']],
  gallardo: [[.235,.99,'Graphite'],[.433,.97,glass],[.697,.966,'Graphite']],
  f40: [[-.34,.891,glass],[-.17,.9,'Graphite'],[.615,.931,glass]],
  aventador: [[.24,.96,'Recess'],[.36,.96,glass],[.56,.96,'Graphite']],
  huracan: [[.168,.995,'Forged'],[.356,.993,glass],[.55,.993,'Graphite']],
  jesko: [[.218,.98,glass],[.30,.98,glass],[.535,.978,'Paint_jesko']],
  jeskoabsolut: [[.205,.98,'Graphite'],[.355,.98,glass],[.561,.975,'Graphite']],
  dbs: [[.51,1,'Graphite'],[.722,.996,glass]],
  // Check clear panes and the edges of the fitted rear quarters on both sides.
  bentleygt3: [[.138,.982,glass],[.138,1.075,glass],[.838,1.062,glass],[1.11,.99,'Graphite']],
  mustanggt3: [[-.119,1.03,'Graphite'],[.77,1.035,'Graphite']],
  senna: [[.035,.91,'Recess'],[.035,.989,glass],[.404,.965,'Recess']],
  exigegt3: [[-.275,.895,'Graphite'],[.426,.974,'Graphite']],
  c7gt3r: [[.715,.982,'Graphite']], f488gt3: [[.14,.975,glass],[.445,.975,'Paint_f488gt3']],
  rs01: [[.14,.959,glass],[.496,.959,'Paint_rs01'],[.765,1.026,'Graphite']], vantagegt3: [[.737,.997,'Graphite']],
  // Probe both sides of the trailing edge, away from the gasket. The G82
  // rear light stays behind the post, unlike the single-pane GT3 versions.
  m4: [[.596,1.08,glass],[.829,1.021,glass],[.963,1.007,glass]],
  m4clubsport: [[.829,1.021,glass],[1.11,.989,glass]],
  z4gt3: [[1.075,.952,glass],[1.145,.95,'Paint_z4gt3']],
  nismogt3: [[.053,1.025,'Graphite'],[.053,1.116,glass],[1.047,1.023,glass]],
  mcgt3: [[1.031,1.103,glass]],
  b6gt3: [[1.185,1.041,glass]],
  grsupra: [[.891,.97,glass]],
  huayra: [[.331,.953,glass],[.524,.944,'Graphite']],
  sesto: [[.49,.889,'Graphite']],
  m570s: [[.259,.951,'Graphite'],[.59,.945,'Graphite']],
  g6: [[.201,1.26,'Graphite'],[1.141,1.329,'Graphite'],[1.299,1.331,glass],[1.48,1.252,'Paint_g6']],
  p7: [[.298,1.15,'Graphite'],[1.09,1.12,'Graphite'],[1.37,1.105,glass],[1.48,1.044,'Paint_p7']],
  mega: [[-1.4,1.15,glass],[-.987,1.283,'Graphite'],[-.78,1.319,glass],[.968,1.41,'Graphite'],
    [1.589,1.373,glass],[1.996,1.23,'Paint_mega']],
  gtr: [[.578,1.059,'Recess'],[.829,1.074,glass],[.953,1.068,glass]],
  r35zero: [[.578,1.059,'Recess'],[.829,1.074,glass],[.953,1.068,glass]],
  grgt3: [[.655,1.02,glass],[.812,1.025,glass],[.97,1.02,'Paint_grgt3']],
  venturigt3: [[.347,.941,'Graphite'],[.519,.927,glass]],
  missionx: [[.035,1.01,glass],[-.396,.97,glass],[.15,.964,glass],[.556,.997,'Paint_missionx']],
  // Sample both raked posts and the fixed quarter of the fitted Model 3.
  model3: [[.29,1.045,'Recess'],[.29,1.26,glass],[.415,1.045,glass],[.415,1.26,'Recess'],
    [1.20,1.11,'Recess'],[1.215,1.19,'Recess'],[1.36,1.126,glass],
    [1.48,1.035,'Paint_model3'],[1.48,1.19,glass],[1.61,1.151,'Satin trim']],
  morgangt3: [[.54,.94,glass],[.72,.965,glass],[.855,.856,'Graphite'],[.855,1.019,glass],
    [.93,1.006,'Graphite'],[1.077,.942,glass],[1.12,.844,'Paint_morgangt3']],
  s13drift: [[.81,1.166,'Graphite'],[.63,1.075,'Graphite'],[.84,1.035,glass]],
  amggt: [[.71,.93,'Graphite'],[.71,1.11,glass],[.91,1,glass]],
  amggtcc: [[.71,1.035,glass],[.86,1.035,'Recess'],[.96,1.035,glass],[1.25,1.035,'Recess']],
  p1: [[.14,.96,glass],[.375,.93,'Graphite']],
  veyron: [[.305,.958,glass],[.49,.958,'Paint_veyron']],
  a3sport: [[.31,1.14,'Recess'],[.72,1.14,glass],[1.24,1.14,glass],[1.63,1.14,'Paint_a3sport']],
  hevo2: [[-.755,.866,'Graphite'],[-.59,.92,glass],[.305,.915,'Graphite'],
    [.305,1.04,glass],[.54,.975,glass],[.691,.956,'Paint_hevo2']],
  rcfgt3: [[-.424,.97,'Graphite'],[.628,1.07,'Graphite'],[.758,1.07,glass],
    [.859,1.03,'Recess'],[.89,1.083,'Forged'],[1.017,1.07,glass]],
  tlxgt: [[.28,1.11,'Graphite'],[.79,1.11,glass],[.96,1.11,'Graphite'],[1.12,1.11,glass]],
  slsgt3: [[.29,1.02,glass],[.47,1.02,glass],[.8,1,glass],[.92,1,'Paint_slsgt3'],[1.01,1,'Paint_slsgt3']],
};

const fixedPane: Record<string,[number,number]> = {
  r35nismo: [.863,1.09], gallardo: [.433,.97], f40: [.615,.931], aventador: [.36,.96],
  huracan: [.356,.993], jeskoabsolut: [.355,.98],
  dbs: [.722,.996], nismogt3: [.851,1.081],
  m570s: [.383,.963], huayra: [.33,.949],
  m4: [.829,1.021], m4clubsport: [.829,1.021], z4gt3: [1.075,.952],
  g6: [1.299,1.331], p7: [1.37,1.105], mega: [1.589,1.373],
  gtr: [.829,1.074], r35zero: [.829,1.074], grgt3: [.812,1.025],
  venturigt3: [.519,.927],
  model3: [1.36,1.126], morgangt3: [1.077,.942],
  a3sport: [1.24,1.14], tlxgt: [1.12,1.11], rcfgt3: [.758,1.07],
  hevo2: [.54,.973],
};

for (const id of [
  'r35nismo','gallardo','f40','aventador','huracan','hevo2','jesko','jeskoabsolut','dbs','mustanggt3',
  'm4','m4clubsport','z4gt3','huayra','sesto',
  'g6','p7','gtr','r35zero','grgt3',
  'missionx',
  'm570s','s13drift','amggt','amggtcc','p1','veyron','senna','a3sport','nismogt3',
  'z06gt3','m720gt3','rcfgt3','bentleygt3','vantagegt3','grsupra',
  'kz1r','xkrgt3',
  'slsgt3','rs01','f488gt3','model3',
]) {
  test(id+' exposes the correct panes and keeps the driver sightlines clear', async t => {
    const vehicle = VEHICLES.find(v => (v.bodyAsset ?? v.edition ?? v.id) === id)!;
    const file = new URL('../public'+roadAssetPath(vehicle)+'.glb',import.meta.url);
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
    t.after(() => disposeObject(scene));
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id+'_body')!;
    for (const part of body.children as Part[]) {
      if (part.material.name === glass) part.material.side = THREE.FrontSide;
    }
    const eye = driverSeat(vehicle);
    const ray = new THREE.Raycaster(new THREE.Vector3(eye.x,eye.y,-3), new THREE.Vector3(0,0,1));
    const first = () => ray.intersectObject<Part>(body)[0]?.object.material.name;
    assert.equal(first(),glass,'windscreen');
    if (id === 's13drift') {
      ray.ray.origin.set(.25,1,3);
      ray.ray.direction.set(0,0,-1);
      assert.equal(first(),glass,'rear screen');
    }
    for (const side of [-1,1]) {
      ray.ray.direction.set(-side,0,0);
      ray.ray.origin.set(side*2,eye.y,eye.z);
      assert.equal(first(),glass,'driver eye level on side '+side);
      for (const [z,y,material] of sections[id] ?? []) {
        ray.ray.origin.set(side*2,y,z);
        assert.equal(first(),material,id+' at '+[side,y,z]);
      }
    }
    if (fixedPane[id]) {
      const [z,y] = fixedPane[id];
      const move = showroomDoors(scene,vehicle);
      move(1);
      scene.updateMatrixWorld(true);
      const stationary = (body.children as Part[]).find(m => m.material?.name === glass)!;
      for (const side of [-1,1]) {
        ray.ray.direction.set(-side,0,0);
        ray.ray.origin.set(side*2,y,z);
        assert.ok(ray.intersectObject(stationary,false).length,'quarter glass stays in the body');
        if (id === 'mega') {
          ray.ray.origin.set(side*2,1.15,-1.4);
          assert.ok(ray.intersectObject(stationary,false).length,'front quarter glass stays ahead of mirror');
        }
        ray.ray.origin.set(side*2,eye.y,eye.z);
        assert.equal(ray.intersectObject(stationary,false).length,0,'driver glass leaves with the door');
        if (id === 'model3') {
          // Check the top of the front pane beyond the vertical door cut.
          const door = scene.getObjectByName('showroom-door-front-'+(side<0 ? 'left' : 'right'))!;
          const pane = (door.children[0].children as Part[]).find(m => m.material.name === glass)!;
          const end = pane.geometry.boundingBox!.max.z;
          assert.ok(end>.417 && end<.437,'frameless pane follows the raked pillar');
        }
      }
      move(0);
    }
  });
}

test('rear cargo glass stays behind the opening door', async t => {
  for (const [id,z,y] of [['landcruiser',1.79,1.595]] as const) {
    const vehicle = showroomModels.find(v => v.id===id)!;
    const bytes = readFileSync(new URL('../public/offroad/'+id+'.glb',import.meta.url));
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    t.after(() => disposeObject(scene));
    const body = scene.getObjectByName(id+'_body')!;
    const fixed = (body.children as Part[]).find(m=>m.material.name===glass)!;
    const move = showroomDoors(scene,vehicle);
    for (const amount of [0,1,0]) {
      move(amount);
      scene.updateMatrixWorld(true);
      for (const side of [-1,1]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(side*2,y,z),new THREE.Vector3(-side,0,0));
        ray.far = 1.6;
        assert.ok(ray.intersectObject(fixed,false).length,id+' fixed pane');
        ray.ray.origin.z = .68;
        assert.equal(ray.intersectObject(fixed,false).length>0,amount===0,id+' rear door');
      }
    }
  }
});

test('single side panes move in full even when the glass extends beyond the door skin', async () => {
  for (const id of ['m4gt3','m4pixel','m4lmgt3','m4gaha','f296','r8lms']) {
    const vehicle = showroomModels.find(v => (v.bodyAsset ?? v.edition ?? v.id) === id)!;
    const file = new URL('../public'+roadAssetPath(vehicle)+'.glb',import.meta.url);
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
    const body = scene.getObjectByName((vehicle.edition ?? vehicle.id)+'_body')!;
    const pane = (body.children as Part[]).find(m => m.material.name === glass)!;
    function sides() {
      const {index,attributes,drawRange} = pane.geometry;
      const end = Math.min(index!.count,drawRange.start+drawRange.count);
      const result = new Set<number>();
      for (let i=drawRange.start;i<end;i++) {
        const vertex = index!.getX(i);
        const x = attributes.position.getX(vertex);
        if (Math.abs(x)>.45 && Math.sign(x)*attributes.normal.getX(vertex)>.75) result.add(Math.sign(x));
      }
      return result.size;
    }
    try {
      assert.equal(sides(),2,id);
      const move = showroomDoors(scene,vehicle);
      move(1);
      assert.equal(sides(),0,id+' leaves no floating strip');
      move(0);
      assert.equal(sides(),2,id);
    } finally {
      disposeObject(scene);
    }
  }
});

test('EVO2 and RC F side sheets stay clearer than the screens across their liveries', () => {
  for (const v of showroomModels) {
    const id = v.bodyAsset ?? v.edition ?? v.id;
    if (id !== 'hevo2' && id !== 'rcfgt3') continue;
    const root = new THREE.Group();
    const geometry = new THREE.BufferGeometry();
    // Sample the two pane orientations at the same height and station.
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([.91,.4,0, 0,.4,-.91],3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute([1,1,1,.71, 1,1,1,.71],4));
    const material = new THREE.MeshStandardMaterial({ name: glass });
    root.add(new THREE.Mesh(geometry, material));
    prepareShowroomGlass(root,v);
    const alpha = geometry.getAttribute('color');
    assert.ok(alpha.getW(0) < .6 && alpha.getW(1) > .71, v.id);
    assert.ok(material.envMapIntensity < .5, v.id);
    disposeObject(root);
  }
});

test('showroom glazing keeps the shared light map alive across paint schemes and model changes', () => {
  const light = new THREE.Texture();
  let disposed = 0;
  light.addEventListener('dispose', () => disposed++);
  const profiles = new Map<string,string>();
  for (const v of showroomModels) {
    if (v.mode !== 'car') continue;
    const root = new THREE.Group();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0,0,-1, 1,.4,0, 0,1,1],3));
    const material = new THREE.MeshPhysicalMaterial({name:glass,clearcoat:1});
    root.add(new THREE.Mesh(geometry,material));
    shadeCarGlass(geometry,material,v);
    const tint = geometry.getAttribute('color');
    const before = tint.getW(1);
    const view = prepareShowroomGlass(root,v,light);
    assert.equal(material.envMap,light);
    assert.equal(material.clearcoat,0);
    assert.ok(tint.getW(1) >= before && tint.getW(1) < tint.getW(2),v.id);
    const id = v.bodyAsset ?? v.edition ?? v.id;
    assert.ok(material.envMapIntensity < .8 && material.roughness >= .06,id);
    if (id === 'model3') assert.ok(tint.getW(1)<.72);
    if (id === 'morgangt3') assert.ok(material.envMapIntensity<.5 && material.roughness>.18);
    const profile = [material.color.getHex(),material.roughness,material.envMapIntensity,tint.getW(1)].join();
    if (profiles.has(id)) assert.equal(profile,profiles.get(id),v.id);
    profiles.set(id,profile);
    view(true);
    assert.equal(material.opacity,.65);
    view(false);
    assert.equal(material.opacity,1);
    disposeObject(root,light);
  }
  assert.equal(disposed,0);
  light.dispose();
  assert.equal(disposed,1);
});
