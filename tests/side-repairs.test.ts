import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';

for (const id of ['m570s','f40','laferrari']) {
  test(id+' retains both side reveals on the assembled shell',async t => {
    const vehicle = getVehicle(id);
    const file = new URL('../public'+roadAssetPath(vehicle)+'.glb',import.meta.url);
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
    t.after(() => disposeObject(scene));
    fitVelocityBody(scene,vehicle);
    const body = scene.getObjectByName((vehicle.edition ?? id)+'_body')!;
    shapeSideProfile(body,vehicle);
    scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      const hit = (y: number,z: number) => {
        ray.set(new THREE.Vector3(2*side,y,z),new THREE.Vector3(-side,0,0));
        const face = ray.intersectObject(body)[0];
        assert.ok(face && side*face.point.x>.48,id+' missing side skin at '+[side,y,z]);
        return face.object as THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
      };
      if (id==='laferrari') {
        assert.equal(hit(.51,.51).name,'velocity-trim');
        assert.equal(hit(.62,.66).material.name,'Paint_f458');
      } else if (id==='f40') {
        for (let i=-7;i<=7;i++) assert.equal(hit(.489,i*.1).material.name,'Graphite');
      } else {
        for (let i=0; i<=17; i++) {
          const z = -.44+.02*i;
          const sill = .783+.092*(z+.44);
          assert.equal(hit(sill+.014,z).material.name,'Tinted glass');
          assert.notEqual(hit(sill-.014,z).material.name,'Tinted glass');
        }
      }
    }
  });
}
