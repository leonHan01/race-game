import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { fitVelocityBody } from '../src/render/velocity-body.ts';
import { shapeSideProfile } from '../src/render/side-profile.ts';

for (const id of ['dbs','wrxsti','m570s','f40','f150raptor','laferrari']) {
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
      if (id==='f150raptor') {
        for (const z of [-.13,.708]) assert.equal(hit(1.565,z).material.name,'Tinted glass');
        assert.equal(hit(1.565,.388).name,'velocity-trim');
        ray.set(new THREE.Vector3(2*side,1.56,1.412),new THREE.Vector3(-side,0,0));
        assert.equal(ray.intersectObject(body).length,0,'no race stays over the bed');
      } else if (id==='laferrari') {
        assert.equal(hit(.51,.51).name,'velocity-trim');
        assert.equal(hit(.62,.66).material.name,'Paint_f458');
      } else if (id==='f40') {
        for (let i=-7;i<=7;i++) assert.equal(hit(.489,i*.1).material.name,'Graphite');
      } else {
        for (let i=0; i<=17; i++) {
          const z = -.44+.02*i;
          const sill = id==='dbs' ? .848+.022*z : id==='wrxsti' ? .919+.018*z : .783+.092*(z+.44);
          assert.equal(hit(sill+(id==='m570s' ? .014 : .005),z).material.name,'Tinted glass');
          assert.notEqual(hit(sill-(id==='m570s' ? .014 : .005),z).material.name,'Tinted glass');
        }
      }
    }
  });
}
