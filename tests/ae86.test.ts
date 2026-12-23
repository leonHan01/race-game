import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { finishCoachwork } from '../src/render/finish-panels.ts';
import { roadExhaustPorts } from '../src/render/road-car.ts';
import { showroomDoors } from '../src/render/showroom-doors.ts';
import { bayLayout, bayView } from '../src/render/showroom-bays.ts';

const vehicle = getVehicle('ae86');
async function trueno() {
  const bytes = readFileSync(new URL('../public'+roadAssetPath(vehicle)+'.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const body = scene.getObjectByName('ae86_body')!;
  finishCoachwork(body,'ae86');
  scene.updateMatrixWorld(true);
  return {scene,body};
}

test('AE86 has a wedge nose, raised rectangular lamps, flat roof and low hatch lip', async () => {
  const {scene,body} = await trueno();
  try {
    const down = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    const height = (x: number, z: number) => {
      down.ray.origin.set(x,2,z);
      return down.intersectObject(body)[0].point.y;
    };
    for (const [z,y] of [[-1.92,.67],[-1.25,.80],[-.66,.883],[.10,1.283],[.8,1.28],[1.4,1.084],[2.13,.99]]) {
      assert.ok(Math.abs(height(.04,z)-y)<.017, 'profile at '+z);
    }
    for (const side of [-1,1]) {
      const head = new THREE.Raycaster(new THREE.Vector3(side*.617,.69,-3),new THREE.Vector3(0,0,1));
      assert.equal(head.intersectObject<THREE.Mesh>(body)[0].object.material.name,'Daylight');
      assert.ok(height(side*.617,-2.01)>.8);
    }
    const ports = roadExhaustPorts(vehicle.sports!);
    assert.equal(ports.length,1);
    const [[x,y,z]] = ports;
    assert.ok(x<0);
    const exhaust = new THREE.Raycaster(new THREE.Vector3(x,y,3),new THREE.Vector3(0,0,-1));
    const tip = exhaust.intersectObject<THREE.Mesh>(body)[0];
    assert.equal(tip.object.material.name,'Recess');
    assert.ok(Math.abs(tip.point.z-z)<.002);
  } finally {
    disposeObject(scene);
  }
});

test('AE86 showroom doors leave the quarter windows fixed and lift the rear glass with the hatch', async () => {
  const {scene,body} = await trueno();
  try {
    const move = showroomDoors(scene,vehicle);
    move(1);
    function pane(panel: THREE.Object3D) {
      const glass = panel.children.find(m => m instanceof THREE.Mesh && m.material.name==='Tinted glass');
      assert.ok(glass instanceof THREE.Mesh);
      return glass.geometry.boundingBox as THREE.Box3;
    }
    for (const side of ['left','right']) {
      const door = pane(body.getObjectByName('showroom-door-front-'+side)!.children[0]);
      assert.ok(door.min.z<-.5 && door.max.z>.5 && door.max.z<.56);
    }
    move(0,1,1);
    scene.updateMatrixWorld(true);
    const hatch = move.bays.find(bay=>bay.hatch)!;
    const screen = pane(hatch.panel);
    assert.ok(screen.min.z>.96 && screen.max.z>1.68 && screen.max.x>.7);
    for (const bay of move.bays) {
      const {angle,pitch} = bayView(bayLayout(vehicle),bay.key);
      const outward = new THREE.Vector3(Math.sin(angle),Math.tan(pitch),Math.cos(angle)).normalize();
      const engine = bay.key==='hood';
      const target = body.localToWorld(new THREE.Vector3(0,bay.sill+(engine ? .18 : .09),bay.z));
      const ray = new THREE.Raycaster(target.addScaledVector(outward,4),outward.negate());
      const parts: THREE.Mesh[] = [];
      body.traverseVisible(part=>{ if (part instanceof THREE.Mesh) parts.push(part); });
      assert.equal(ray.intersectObjects(parts,false)[0].object.name,engine ? 'showroom-engine' : 'showroom-cargo');
    }
  } finally {
    disposeObject(scene);
  }
});
