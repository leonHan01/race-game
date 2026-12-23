import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

test('diffuser feet and tunnel inserts finish inside the bumper on both sides', async () => {
  for (const id of ['m4pixel','m4gaha','spire','chisel','m720gt3','mustanggt3',
    'nismogt3','vantagegt3','pulse','comet','vortex']) {
    const v = getVehicle(id);
    const procedural = ['pulse','comet','vortex'].includes(id);
    const scene = new THREE.Group();
    if (procedural) {
      scene.scale.set(...v.scale);
      scene.add(buildVehicleBody(v,createVehicleMaterials('#cccccc','#000000'),'player',undefined,true));
    } else {
      const file = new URL('../public'+roadAssetPath(v)+'.glb',import.meta.url);
      const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
      const body = gltf.scene.getObjectByName((v.edition ?? id)+'_body')!;
      finishCoachwork(body,v.edition ?? id,v.bodyAsset);
      scene.add(body);
    }
    try {
      scene.updateMatrixWorld(true);
      const point = new THREE.Vector3();
      const lips = [-Infinity,-Infinity];
      let bumper = -Infinity;
      scene.traverseVisible(mesh => {
        if (!(mesh instanceof THREE.Mesh)) return;
        const p = mesh.geometry.attributes.position;
        for (let i=0; i<p.count; i++) {
          if (p.getZ(i)<1.4) continue;
          const {x,y,z} = point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
          if (y>=.34 && y<=.75) bumper = Math.max(bumper,z);
          const side = x<0 ? 0 : 1;
          if (y<=.21) lips[side] = Math.max(lips[side],z);
        }
      });
      for (const lip of lips) {
        assert.ok(lip>1.4 && lip<bumper, id+' floor '+lip+' vs bumper '+bumper);
      }
    } finally {
      disposeObject(scene);
    }
  }
});
