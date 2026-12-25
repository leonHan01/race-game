import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getOffroader } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { fitLampAssemblies } from '../src/render/lamp-fit.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { showroomLights } from '../src/render/showroom-lights.ts';

// Probe the body at axle height, independent of wheel rotation and tyre tread.
for (const id of ['gecko','fennec','viper','wildcat']) {
  test(id + ' retains its roofline, open wheel wells and fixed lights', async t => {
    const vehicle = getOffroader(id);
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    t.after(() => disposeObject(scene));
    const body = scene.getObjectByName(id + '_body')!;
    const { halfBase, halfTrack, radius, width, bump, rearSteer } = vehicle.suspension!;
    finishCoachwork(body,id);
    fitLampAssemblies(body,vehicle);
    body.updateWorldMatrix(true,true);
    const top = (z: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(0,3,z),new THREE.Vector3(0,-1,0));
      return ray.intersectObject(body)[0].point.y - body.position.y;
    };
    if (id === 'gecko') {
      assert.ok(top(0) < 1.09 && top(-.2) > 1.24 && top(1.25) < .72);
    } else if (id === 'viper') {
      assert.ok(top(-1.7) < .51 && top(-.96) > .8);
    } else {
      // Clear cargo floor without a spare intruding into the rear opening.
      assert.ok(top(1.43) < 1);
      assert.ok(id === 'wildcat' ? top(.35) > 1.54 : top(.35) < 1.48);
    }

    const v = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
    body.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const {position} = mesh.geometry.attributes;
      for (let i=0; i<position.count; i++) {
        const x = Math.abs(position.getX(i)) - halfTrack, z = position.getZ(i);
        if (x < -width/2-radius || Math.abs(Math.abs(z)-halfBase) > radius+width/2) continue;
        for (const turn of [-.45,0,.45]) {
          v.set(x,position.getY(i)-bump, z-Math.sign(z)*halfBase);
          v.applyAxisAngle(up, z < 0 ? turn : turn*(rearSteer ?? 0));
          // Test the solid core, allowing for rounded shoulders and tread gaps.
          assert.ok(Math.abs(v.x) >= .455*width || Math.hypot(v.y,v.z) >= .96*radius,
            mesh.material.name + ' touches a compressed tyre at ' + z);
        }
      }
    });
    const lights = showroomLights(scene,vehicle)!;
    lights(true,false,false);
    const open = showroomDoors(scene,vehicle);
    open(1,1);
    for (const name of ['showroom-door-front-left','showroom-door-front-right','showroom-hood']) {
      const panel = body.getObjectByName(name)!;
      const materials = panel.children[0].children.filter(m => m instanceof THREE.Mesh).map(m => m.material.name);
      assert.ok(materials.includes('Paint_'+id), name);
      assert.ok(!materials.some(m => ['Daylight','Brake','Endurance lamps'].includes(m)), name);
    }
    open(0,0);
  });
}
