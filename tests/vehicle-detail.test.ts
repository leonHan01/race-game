import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES, AUDI_VEHICLES, ELECTRIC_VEHICLES, OFFROAD_VEHICLES, PROCEDURAL_VEHICLES, RACING_VEHICLES, SPORTS_VEHICLES, fuelRoadSpec, getVehicle, roadAssetPath } from '../src/content/vehicles.ts';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, carExhaustPorts, REAR_PLATE, wheelLayout } from '../src/render/vehicle-model.ts';
import { rimMaterial } from '../src/render/tyre-surface.ts';
import { frameSideCamera, SIDE_FOV } from '../src/render/side-camera.ts';
import { CHASE_FOV, LOOK_AHEAD, ROAD_SURFACE_OFFSET, chaseLift, chaseHeight, chaseDistance, chaseTarget } from '../src/render/chase-camera.ts';
import { driverSeat } from '../src/render/driver.ts';
import { turnRoadWheels } from '../src/render/road-car.ts';
import { contactShadow } from '../src/render/ground-shadow.ts';
import { shadeCarGlass } from '../src/render/vehicle-glass.ts';
import { disposeObject } from '../src/render/dispose.ts';

function fromBehind(body: THREE.Object3D, x: number, y: number) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1));
  const hit = ray.intersectObject(body)[0];
  assert.ok(hit, `${body.name} missing rear surface at ${x}, ${y}`);
  return { z: hit.point.z, material: (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name };
}

test('A6L has long rear quarter windows, body-coloured pillars behind them and paired spokes', async () => {
  const bytes = readFileSync(new URL('../public/audi/a6l.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('a6l_body')!;
    for (const side of [-1, 1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-side, 0, 0));
      const surface = (z: number, height: number) => {
        ray.ray.origin.set(3 * side, height, z);
        return ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0]?.object.material.name;
      };
      assert.equal(surface(.25, 1.174), 'Graphite');
      assert.equal(surface(.83, 1.15), 'Tinted glass');
      assert.equal(surface(1.15, 1.18), 'Graphite');
      assert.equal(surface(1.57, 1.088), 'Tinted glass');
      assert.equal(surface(1.76, 1.103), 'Paint_a6l');
    }
    const hub = scene.getObjectByName('a6l_hub0')!;
    const faces = hub.children.filter(mesh => mesh instanceof THREE.Mesh && mesh.material.name === 'Polished chrome');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(1, 0, 0));
    // Count separate machined faces along a circle halfway up the spokes.
    let count = 0, previous = false;
    for (let i = 0; i < 360; i++) {
      const angle = i * Math.PI / 180;
      ray.ray.origin.set(-2, hub.position.y + .18 * Math.cos(angle), hub.position.z + .18 * Math.sin(angle));
      const bright = ray.intersectObjects(faces).length > 0;
      if (bright && !previous) count++;
      previous = bright;
    }
    assert.equal(count, 20);
  } finally {
    disposeObject(scene);
  }
});

test('A7 has a continuous fastback, black multi-spoke wheels and three side panes', async () => {
  const spec = getVehicle('a7').audi!;
  const bytes = readFileSync(new URL('../public/audi/a7.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('a7_body')!;
    const bounds = new THREE.Box3().setFromObject(scene, true);
    assert.ok(Math.abs(bounds.min.z + spec.nose) < .002 && Math.abs(bounds.max.z - spec.tail) < .002);
    assert.ok(Math.abs(bounds.max.y - spec.height) < .002);
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
    // Follow the centre of the backlight right down to its lower seal.
    // The previous raised deck also passed a monotonic-height check.
    let previous = spec.height;
    for (const [z, expected] of [[.95, 1.387], [1.58, 1.27], [1.8, 1.201], [2.1, 1.101], [2.3, 1.041]]) {
      ray.ray.origin.set(0, 3, z);
      const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
      const height = hit.point.y;
      assert.equal(hit.object.material.name, z>1.3 && z<2.3 ? 'Tinted glass' : 'Paint_a7');
      assert.ok(Math.abs(height - expected) < .015, `A7 profile at ${z} m: ${height}`);
      assert.ok(height < previous - .03 && height > previous - .13);
      previous = height;
    }
    ray.ray.origin.set(0, 3, 2.42);
    const lip = ray.intersectObject(body)[0].point.y;
    assert.ok(lip < previous && previous - lip < .04);
    for (const side of [-1, 1]) {
      ray.ray.direction.set(-side, 0, 0);
      for (const [z, height, material] of [
        [-.2, 1.13, 'Tinted glass'], [.29, 1.156, 'Graphite'], [.72, 1.162, 'Tinted glass'],
        [1.13, 1.127, 'Graphite'], [1.37, 1.11, 'Tinted glass'], [1.76, 1.10, 'Paint_a7'],
      ] as const) {
        ray.ray.origin.set(3 * side, height, z);
        const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
        assert.equal(hit.object.material.name, material);
      }
      const outlet = fromBehind(body, side * spec.exhaustX, spec.exhaustY);
      assert.equal(outlet.material, 'Recess');
      assert.ok(Math.abs(outlet.z - (spec.tail - spec.exhaustInset)) < .006);
    }
    const hub = scene.getObjectByName('a7_hub0')!;
    assert.ok(hub.children.some(m => m instanceof THREE.Mesh && m.material.name === 'Black lacquer'));
  } finally {
    disposeObject(scene);
  }
});

test('road car plates sit inside the stamping and both rear lamps and outlets remain visible', async () => {
  // Heights in metres from the ground. Sample the A6L's lower light guide
  // rather than the gaps between its individual LED segments.
  const heights: Record<string, [number, number]> = {
    miniz787: [.407, .514], tt02delta: [.452, .748], mf01bug: [.569, .674],
    kyoshowrc: [.52, .783], infraction: [.426, .766],
    mjx14303: [.42, .708], mjx14304: [.46, .84], mjx10306: [.56, .742],
    model3: [.72, .91], su7: [.408, .78], g6: [.586, .913],
    p7: [.404, .78],
    mega: [.534, .84], a6l: [.585, .724], a7: [.729, .85],
  };
  for (const v of [...ELECTRIC_VEHICLES, ...AUDI_VEHICLES]) {
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(v.id + '_body')!;
    const [plateY, lampY] = heights[v.id];
    const plate = fromBehind(body, 0, plateY);
    assert.ok(['Ivory', 'Recess'].includes(plate.material), v.id);
    for (const side of [-1, 1]) {
      assert.ok(fromBehind(body, side * .41, plateY).z > plate.z + .004, v.id);
      assert.equal(fromBehind(body, side * .64, lampY).material, 'Brake', v.id);
      if (v.audi) {
        const { exhaustX, exhaustY, tail, exhaustInset } = v.audi;
        const outlet = fromBehind(body, side * exhaustX, exhaustY);
        assert.equal(outlet.material, 'Recess', v.id);
        assert.ok(Math.abs(outlet.z - (tail - exhaustInset)) < .006, v.id);
      }
    }
    disposeObject(scene);
  }
});

test('competition and sports models share wheel geometry, fit collision bounds and expose their outlets', async () => {
  for (const v of [...RACING_VEHICLES, ...SPORTS_VEHICLES]) {
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    // Allow the higher-resolution rear body, lens returns and rolled pipes.
    // Wheel instances still share geometry and the small open-wheeler stays below 1 MiB.
    const maxKiB = v.id === 'kite' ? 1024 : v.racer ? 1344 : v.id === 'm4' ? 2400 : 1536;
    assert.ok(bytes.length < maxKiB * 1024, v.id + ' exceeds ' + maxKiB + ' KiB');
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    const bounds = new THREE.Box3().setFromObject(scene, true);
    const { nose, tail, bodyWidth, height, exhaustX, exhaustY, exhaustInset } = fuelRoadSpec(v)!;
    assert.ok(Math.abs(bounds.min.z + nose) < .005 && Math.abs(bounds.max.z - tail) < .005, v.id);
    assert.ok(Math.abs(bounds.max.y - height) < .005 && Math.abs(bounds.min.y) < .001, v.id);
    assert.ok(Math.max(-bounds.min.x, bounds.max.x) < bodyWidth / 2 + .18, v.id);
    const wheel = (i: number) => scene.getObjectByName(v.id + '_hub' + i)!.children as THREE.Mesh[];
    for (let i = 1; i < 4; i++) {
      wheel(i).forEach((mesh, j) => assert.equal(mesh.geometry, wheel(0)[j].geometry));
    }
    const body = scene.getObjectByName(v.id + '_body')!;
    for (const side of [-1,1]) {
      if (v.sports?.sideExhaust) {
        const ray = new THREE.Raycaster(new THREE.Vector3(2*side,exhaustY,v.sports.sideExhaust.z),new THREE.Vector3(-side,0,0));
        const outlet = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
        assert.equal(outlet?.object.material.name,'Recess',v.id);
        assert.ok(Math.abs(side*outlet.point.x-(exhaustX-exhaustInset))<.004,v.id);
        continue;
      }
      const hit = fromBehind(body, side * exhaustX, exhaustY);
      assert.equal(hit.material, 'Recess', v.id);
      assert.ok(Math.abs(hit.z - (tail - exhaustInset)) < .004, v.id);
      if (v.id === 'aventador') {
        // The LP 700-4 has a painted bridge between each lamp and the separate outlet below it.
        for (const x of [.39, .48, .57, .66, .76, .81]) {
          assert.equal(fromBehind(body, side*x, .61).material, 'Paint_aventador');
          assert.notEqual(fromBehind(body, side*x, .65).material, 'Paint_aventador');
          for (const y of [.42, .49]) assert.equal(fromBehind(body, side*x, y).material, 'Recess');
        }
        for (const y of [.42, .49, .56]) assert.equal(fromBehind(body, side*.29, y).material, 'Paint_aventador');
      } else if (['p1', 'veyron'].includes(v.id)) {
        // The dark panel behind the lights must follow the curved bumper.
        for (const x of [.39, .48, .57, .66]) for (const y of [.56, .61, .65]) {
          assert.notEqual(fromBehind(body, side*x, y).material, 'Paint_' + v.id, v.id);
        }
      }
    }
    if (v.id === 'f458') {
      // The third tip sits between the two animated flame ports.
      const middle = fromBehind(body, 0, exhaustY);
      assert.equal(middle.material, 'Recess');
      assert.ok(Math.abs(middle.z - (tail - exhaustInset)) < .004);
    }
    if (v.id === 'p1') {
      for (const x of [-.64, .64]) {
        const wing = fromBehind(body, x, .973);
        assert.equal(wing.material, 'Graphite');
        assert.ok(wing.z > tail - .3);
      }
    }
    disposeObject(scene);
  }
});

test('KITE slicks fit the two metre stance and the central exhaust clears the 15 rain LEDs', async () => {
  const bytes = readFileSync(new URL('../public/racers/kite.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  try {
    for (let i = 0; i < 4; i++) {
      const wheel = scene.getObjectByName('kite_hub' + i)!;
      const tyre = wheel.children.find(p => p instanceof THREE.Mesh && p.material.name === 'Sidewall')!;
      const bounds = new THREE.Box3().setFromObject(tyre,true);
      const size = bounds.getSize(new THREE.Vector3());
      assert.ok(Math.abs(size.x - (i < 2 ? .305 : .405)) < .001);
      assert.ok(Math.abs(size.y - .720) < .001);
      assert.ok(Math.abs((i % 2 ? bounds.max.x : -bounds.min.x) - 1) < .001);
    }
    const body = scene.getObjectByName('kite_body')!;
    for (let j = 0; j < 5; j++) {
      for (const x of [-.028,0,.028]) assert.equal(fromBehind(body,x,.252+.029*j).material, 'Brake');
    }
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI/8;
      const hit = fromBehind(body,.049*Math.sin(a),.525+.049*Math.cos(a));
      assert.equal(hit.material,'Recess');
      assert.ok(Math.abs(hit.z - 2.206) < .004);
    }
  } finally {
    disposeObject(scene);
  }
});

test('M4 coupe roof clears the driver and both rear lenses wrap continuously onto the quarters', async () => {
  const bytes = readFileSync(new URL('../public/sports/m4.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('m4_body')!;
  const eye = driverSeat(SPORTS_VEHICLES.find(v => v.id === 'm4')!);
  const ray = new THREE.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  for (const z of [eye.z, .28]) {
    // Sample the roof itself, away from the aerial that sets the overall height.
    ray.ray.origin.set(eye.x, 2, z);
    const roof = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
    assert.equal(roof?.object.material.name, 'Paint_m4');
    assert.ok(roof.point.y > eye.y + .17 && roof.point.y < 1.36, 'roof at z=' + z);
  }
  for (const side of [-1, 1]) {
    ray.ray.direction.set(-side, 0, 0);
    // Look across the join between the curved bumper and the quarter panel.
    for (let mm = 2160; mm <= 2250; mm += 5) {
      ray.ray.origin.set(side * 2, .77, mm / 1000);
      const first = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
      assert.ok(first && ['Smoked', 'Brake'].includes(first.object.material.name),
        'rear lens side ' + side + ', z=' + mm + ' mm');
    }
  }
  disposeObject(scene);
});

test('M4 has plain doors, vented front fenders, carbon sills and exposed LED guides', async () => {
  const bytes = readFileSync(new URL('../public/sports/m4.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('m4_body')!;
  const ray = new THREE.Raycaster();
  const material = () => ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0]?.object.material.name;
  try {
    for (const side of [-1, 1]) {
      ray.ray.direction.set(-side, 0, 0);
      for (const [z,y,name] of [
        [-.42,.18,'Graphite'], [.65,.187,'Graphite'], [.75,.29,'Graphite'],
        [-.31,.78,'Paint_m4'], [.31,.55,'Paint_m4'], [0,.238,'Paint_m4'],
        [-.92,.74,'Graphite'], [-1.161,.55,'Recess'],
        [.3,1.05,'Tinted glass'], [.601,1.1,'Tinted glass'], [1.04,1.1,'Paint_m4'],
      ] as const) {
        ray.ray.origin.set(2*side, y, z);
        assert.equal(material(), name, `M4 flank ${side} at z=${z}, y=${y}`);
      }
      ray.ray.direction.set(0, 0, 1);
      for (const [x,y,name] of [
        [.495,.533,'Daylight'], [.608,.538,'Daylight'], [.706,.543,'Daylight'], [.802,.572,'Daylight'],
        [.15,.49,'Graphite'], [.15,.384,'Graphite'], [.1,.168,'Graphite'], [.1,.143,'Paint_m4'],
      ] as const) {
        ray.ray.origin.set(side*x, y, -3);
        assert.equal(material(), name, `M4 nose ${side} at x=${x}, y=${y}`);
      }
    }
  } finally {
    disposeObject(scene);
  }
});

test('five sports cars retain the measured bonnet and door sections on both sides', async () => {
  // Measurements and reference model credits in docs/sports.md.
  const samples = { p911: [.629,.859], gtr: [.792,.904], aventador: [.728,.916],
    veyron: [.710,.838], p1: [.640,.919] };
  for (const [id, [height, halfWidth]] of Object.entries(samples)) {
    const bytes = readFileSync(new URL('../public/sports/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const ray = new THREE.Raycaster();
    const paint = () => ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)
      .find(hit => hit.object.material.name === 'Paint_' + id)!.point;
    for (const side of [-1, 1]) {
      ray.set(new THREE.Vector3(2 * side, .58, 0), new THREE.Vector3(-side, 0, 0));
      assert.ok(Math.abs(side * paint().x - halfWidth) < .018, id + ' door');
      ray.set(new THREE.Vector3(.03 * side, 2, -1.92), new THREE.Vector3(0, -1, 0));
      assert.ok(Math.abs(paint().y - height) < .018, id + ' bonnet');
    }
    disposeObject(scene);
  }
});

test('SU7 side windows, fender vents and flush handles follow the fastback profile on both sides', async () => {
  const bytes = readFileSync(new URL('../public/electric/su7.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('su7_body')!;
  const ray = new THREE.Raycaster();
  try {
    for (const side of [-1, 1]) {
      ray.ray.direction.set(-side, 0, 0);
      // Longitudinal station and ground height in metres. Check both ends
      // of the quarter light and the taper of the camera vent behind the arch.
      for (const [z, y, material] of [
        [-.36, .962, 'Paint_su7'], [-.36, 1.085, 'Tinted glass'],
        [.32, 1.15, 'Graphite'], [.48, 1.13, 'Tinted glass'],
        [1.388, 1.102, 'Tinted glass'], [1.51, 1.08, 'Paint_su7'],
        [-1.12, .697, 'Paint_su7'], [-.948, .693, 'Graphite'],
        [.05, .81, 'Recess'], [1.04, .85, 'Recess'], [-2.224, .607, 'Smoked'],
      ] as const) {
        ray.ray.origin.set(2*side, y, z);
        const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
        assert.equal(hit?.object.material.name, material, `SU7 side ${side} at z=${z}, y=${y}`);
      }
    }
    ray.ray.direction.set(0, -1, 0);
    const height = (z: number, x = 0) => {
      ray.ray.origin.set(x, 2, z);
      return ray.intersectObject(body)[0].point.y;
    };
    // Probe the low sensor against the glass just outside its footprint.
    const rise = height(-.28) - height(-.28, .08);
    assert.ok(rise > .018 && rise < .026);
    assert.ok(Math.abs(height(-.14) - height(-.14, .08)) < .003);
    assert.ok(height(-.4) < 1.35 && height(-.2) < height(.32) - .012);
    // Follow the roof centre through the rear glass and onto the boot.
    for (const [z, y] of [[.8, 1.416], [1.5, 1.241], [1.9, 1.106], [2.2, .997], [2.35, .953]]) {
      assert.ok(Math.abs(height(z) - y) < .015, `SU7 fastback at z=${z}`);
    }
    assert.ok(height(1.8) - height(1.8, .7) < .04, 'rear glass stands proud of the C pillar');
  } finally {
    disposeObject(scene);
  }
});

test('911 bodies retain the fastback, raked pillar, quarter glass and visible side ducts', async () => {
  for (const [folder, id, halfBase] of [
    ['sports','p911',1.225], ['editions','gt3r',1.2535], ['editions','gt3rs',1.2285],
  ] as const) {
    const bytes = readFileSync(new URL(`../public/${folder}/${id}.glb`, import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      ray.ray.direction.set(-side,0,0);
      for (const [z,y,material] of [
        [.515,.957,'Graphite'], [.515,1.13,'Tinted glass'], [.581,1.13,'Graphite'],
        [.927,.993,'Tinted glass'], [1.178,.982,'Paint_' + id],
        [-halfBase+.03,.811,'Recess'], [.774,.669,'Recess'], [1.72,1.079,'Graphite'],
      ] as const) {
        ray.ray.origin.set(2*side,y,z);
        const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
        assert.equal(hit?.object.material.name, material, `${id} side ${side} at z=${z}, y=${y}`);
      }
    }
    // Follow the centre of the roof into the sloping glass, clear of the wing.
    ray.ray.direction.set(0,-1,0);
    for (const [z,y] of [[-.5,1.14],[.2,1.303],[.7,1.264],[1.2,1.154],[1.6,1.042]]) {
      ray.ray.origin.set(.03,2,z);
      const hit = ray.intersectObject(body)[0];
      assert.ok(hit && Math.abs(hit.point.y-y)<.018, `${id} roof at z=${z}`);
    }
    disposeObject(scene);
  }
});

test('458 axle split, door section and shoulder height follow the measured body', async () => {
  const vehicle = SPORTS_VEHICLES.find(v => v.id === 'f458')!;
  const spec = vehicle.sports!;
  const bytes = readFileSync(new URL('../public/sports/f458.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const bounds = new THREE.Box3().setFromObject(scene, true);
  assert.ok(Math.abs(-bounds.min.z - spec.halfBase - 1.107) < .005);
  assert.ok(Math.abs(bounds.max.z - spec.halfBase - .770) < .005);
  const body = scene.getObjectByName('f458_body')!;
  const ray = new THREE.Raycaster();
  const paint = () => ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)
    .find(hit => hit.object.material.name === 'Paint_f458')!.point;
  for (const side of [-1, 1]) {
    ray.set(new THREE.Vector3(2 * side, .58, 0), new THREE.Vector3(-side, 0, 0));
    assert.ok(Math.abs(side * paint().x - .949) < .012, 'door at belt');
    ray.set(new THREE.Vector3(.03 * side, 2, -1.92), new THREE.Vector3(0, -1, 0));
    assert.ok(Math.abs(paint().y - .718) < .02, 'bonnet');
    ray.ray.origin.set(.74 * side, 2, 1.325);
    assert.ok(Math.abs(paint().y - .951) < .015, 'rear haunch');
    const surface = (y: number, z: number) => {
      ray.set(new THREE.Vector3(2 * side, y, z), new THREE.Vector3(-side, 0, 0));
      return ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0]?.object.material.name;
    };
    assert.equal(surface(.99, .48), 'Tinted glass', 'quarter light');
    assert.equal(surface(.92, .52), 'Paint_f458', 'rising lower window seal');
    assert.equal(surface(.96, .75), 'Paint_f458', 'sail panel ahead of rear wheel');
    assert.equal(surface(.30, .75), 'Paint_f458', 'solid rear quarter');
    assert.equal(surface(.15, 0), 'Paint_f458', 'body colour sill');
  }
  disposeObject(scene);
});

test('bonnet openings expose recessed floors and vanes below both painted shoulders', async () => {
  // Each probe gives the duct centre, distance to the surrounding paint
  // and longitudinal station in metres. Probe three sections per side.
  const fleets: Record<string, Record<string, [number, number, number]>> = {
    editions: {
      gt3r: [.30,.19,-1.568], f296: [.23,.21,-1.856], z4gt3: [.40,.17,-1.398],
      mustanggt3: [.41,.20,-1.705], r8lms: [.24,.22,-1.721], m4gt3: [.45,.25,-1.71],
      hevo2: [.28,.20,-1.774], nismogt3: [.35,.10,-1.739], z06gt3: [.23,.22,-1.761],
      rcfgt3: [.39,.20,-1.505], m720gt3: [.19,.18,-1.781], vantagegt3: [.41,.18,-1.505],
      m4clubsport: [.45,.25,-1.71], r35zero: [.30,.10,-1.637], senna: [.38,.18,-1.792],
    },
    sports: {
      m4: [.45,.25,-1.71], amggt: [.50,.20,-1.293],
      gtr: [.30,.10,-1.637], p1: [.25,.22,-1.741],
    },
    racers: { spire: [.40,.21,-1.457], chisel: [.40,.20,-1.704] },
  };
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
  for (const [fleet, cars] of Object.entries(fleets)) for (const [id, [x, span, z]] of Object.entries(cars)) {
    const bytes = readFileSync(new URL(`../public/${fleet}/${id}.glb`, import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    for (const side of [-1,1]) for (const dz of [-.042,0,.042]) {
      const sample = (u: number) => {
        ray.ray.origin.set(side*u,2,z+dz);
        const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0];
        assert.ok(hit, id + ' missing panel at ' + ray.ray.origin.toArray());
        return hit;
      };
      const a = sample(x-span), b = sample(x+span), centre = sample(x);
      const label = id + ' at ' + ray.ray.origin.toArray();
      for (const hit of [a,b]) assert.equal(hit.object.material.name, 'Paint_' + id, label);
      assert.ok(['Recess','Graphite'].includes(centre.object.material.name), label);
      assert.ok((a.point.y+b.point.y)/2 - centre.point.y > .035, label);
    }
    disposeObject(scene);
  }
});

test('AMG safety car keeps a painted bonnet spine, twin extractors, flank graphics and four open pipes', async () => {
  const bytes = readFileSync(new URL('../public/sports/amggt.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggt_body')!;
  const box = new THREE.Box3().setFromObject(body, true);
  // Black Series width including mirrors. The carbon sill must stay inside.
  assert.ok(Math.abs(box.max.x - box.min.x - 2.075) < .005);
  assert.ok(Math.abs(box.max.z - box.min.z - 4.604) < .005);
  type Panel = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const top = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0,-1,0))
    .intersectObject<Panel>(body)[0].object.material;
  const paint = top(0, -1.38);
  assert.equal(paint.name, 'Paint_amggt');
  assert.equal(paint.color.getHexString(), 'f12617');
  assert.equal(top(0, -1.28).name, 'Recess');
  assert.equal(top(0, .36).name, 'Graphite');
  for (const side of [-1, 1]) {
    assert.equal(top(side * .44, -1.38).name, 'Recess');
    assert.equal(top(side * .44, -1.28).name, 'Graphite');
    const ray = new THREE.Raycaster(new THREE.Vector3(side * 2, .688, .87), new THREE.Vector3(-side, 0, 0));
    const hits = ray.intersectObject<Panel>(body);
    assert.equal(hits[0].object.material.name, 'Safety car vinyl');
    const skin = hits.find(hit => hit.object.material === paint);
    assert.ok(skin && skin.distance - hits[0].distance < .008);
    for (const x of [.574, .705]) {
      assert.equal(fromBehind(body, side * x, .237).material, 'Recess');
      assert.equal(fromBehind(body, side * x, .29).material, 'Polished chrome');
    }
  }
  disposeObject(scene);
});

test('AMG backlight descends progressively and the upper DRL sweeps outwards without kinks', async () => {
  const bytes = readFileSync(new URL('../public/sports/amggt.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggt_body')!;
  type Panel = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const ray = new THREE.Raycaster();
  for (const side of [-1, 1]) {
    // Stay ahead of the wing and ignore the raised rear-window lettering.
    ray.ray.direction.set(0, -1, 0);
    const heights = Array.from({ length: 28 }, (_, i) => {
      ray.ray.origin.set(side * .37, 2, .58 + .05 * i);
      return ray.intersectObject<Panel>(body).find(hit => hit.object.material.name !== 'Safety car vinyl')!.point.y;
    });
    for (let i = 2; i < heights.length; i++) {
      const drop = heights[i - 1] - heights[i];
      assert.ok(drop > 0 && drop < .022);
      assert.ok(Math.abs(drop - (heights[i - 2] - heights[i - 1])) < .006);
    }
    // Check the visible light guide independently of the three projector cores.
    ray.ray.direction.set(0, 0, 1);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      ray.ray.origin.set(side * (.688 + .143 * t), .602 + .084 * t, -3);
      assert.equal(ray.intersectObject<Panel>(body)[0].object.material.name, 'Daylight', 'guide station ' + i);
    }
  }
  disposeObject(scene);
});

test('CC AMG safety car keeps a painted bonnet spine, twin extractors, flank graphics and four open pipes', async () => {
  const bytes = readFileSync(new URL('../public/sports/amggtcc.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggtcc_body')!;
  const box = new THREE.Box3().setFromObject(body, true);
  // Black Series width including mirrors. The carbon sill must stay inside.
  assert.ok(Math.abs(box.max.x - box.min.x - 2.075) < .005);
  assert.ok(Math.abs(box.max.z - box.min.z - 4.604) < .005);
  type Panel = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const top = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0,-1,0))
    .intersectObject<Panel>(body)[0].object.material;
  const paint = top(0, -1.38);
  assert.equal(paint.name, 'Paint_amggtcc');
  assert.equal(paint.color.getHexString(), 'f12617');
  assert.equal(top(0, -1.28).name, 'Recess');
  assert.equal(top(0, .36).name, 'Graphite');
  for (const side of [-1, 1]) {
    assert.equal(top(side * .44, -1.38).name, 'Recess');
    assert.equal(top(side * .44, -1.28).name, 'Graphite');
    const ray = new THREE.Raycaster(new THREE.Vector3(side * 2, .688, .87), new THREE.Vector3(-side, 0, 0));
    const hits = ray.intersectObject<Panel>(body);
    assert.equal(hits[0].object.material.name, 'Safety car vinyl');
    const skin = hits.find(hit => hit.object.material === paint);
    assert.ok(skin && skin.distance - hits[0].distance < .008);
    for (const x of [.574, .705]) {
      assert.equal(fromBehind(body, side * x, .237).material, 'Recess');
      assert.equal(fromBehind(body, side * x, .29).material, 'Polished chrome');
    }
  }
  disposeObject(scene);
});

test('CC AMG backlight descends progressively and the projector remains exposed', async () => {
  const bytes = readFileSync(new URL('../public/sports/amggtcc.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggtcc_body')!;
  type Panel = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const ray = new THREE.Raycaster();
  for (const side of [-1, 1]) {
    // Stay ahead of the wing and ignore the raised rear-window lettering.
    ray.ray.direction.set(0, -1, 0);
    const heights = Array.from({ length: 28 }, (_, i) => {
      ray.ray.origin.set(side * .37, 2, .901 + .030 * i);
      return ray.intersectObject<Panel>(body).find(hit => hit.object.material.name !== 'Safety car vinyl')!.point.y;
    });
    for (let i = 2; i < heights.length; i++) {
      const drop = heights[i - 1] - heights[i];
      assert.ok(drop > 0 && drop < .022);
      assert.ok(Math.abs(drop - (heights[i - 2] - heights[i - 1])) < .006);
    }
    // Probe the rising emitter across the fitted projector.
    ray.ray.direction.set(0, 0, 1);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      ray.ray.origin.set(side * (.767 + .036 * t), .593 + .012 * t, -3);
      assert.equal(ray.intersectObject<Panel>(body)[0].object.material.name, 'Daylight', 'guide station ' + i);
    }
  }
  disposeObject(scene);
});

test('each sports projector is visible through its housing head-on and from both front quarters', async () => {
  // Sample the optical centres in metres from the axle midpoint at road height.
  // A visible running light alone would mask a buried main beam.
  await checkSportsLights('Daylight', {
    m4: [[.512,.5351,-2.2236], [.7058,.543,-2.154]],
    amggt: [[.7145,.5778,-2.044], [.7645,.6005,-2.002], [.8174,.6317,-1.941]],
    amggtcc: [[.761,.585,-1.9064], [.773,.595,-1.8962], [.796,.605,-1.8745]],
    p911: [[.6468,.6647,-2.0278]],
    gtr: [[.5174,.5242,-2.2335], [.6713,.6148,-2.1636]],
    f458: [[.613,.611,-2.164]],
    aventador: [[.7063,.6275,-2.1095]],
    p1: [[.6381,.7013,-1.9556]],
    veyron: [[.4401,.5303,-2.152], [.598,.5418,-2.1091], [.7527,.5541,-2.0365]],
  });
});

test('sports brake light segments remain visible from behind and both rear quarters', async () => {
  // Probe the luminous elements, including the central bridges, individual
  // circles, three Y stems and the return under each P1 extractor.
  await checkSportsLights('Brake', {
    m4: [[.3322,.7479,2.3772], [.5082,.7413,2.3603], [.7227,.698,2.3009]],
    amggt: [[.44,.597,2.285], [.44,.655,2.29], [.69,.588,2.201], [.69,.640,2.207]],
    amggtcc: [[.46,.74,2.2013], [.46,.78,2.1744], [.62,.74,2.1321], [.62,.78,2.103]],
    p911: [[0,.649,2.284], [.41,.648,2.264], [.67,.619,2.169]],
    gtr: [[.4426,.7607,2.370], [.4426,.8967,2.370], [.6714,.7435,2.3017], [.6714,.9115,2.3017]],
    f458: [[0,.859,2.024], [.694,.701,2.037], [.694,.853,2.037]],
    aventador: [[.445,.700,2.294], [.62,.692,2.257], [.78,.684,2.191]],
    p1: [[.36,.658,2.148], [.769,.473,1.995], [.602,.379,2.058]],
    veyron: [[.414,.577,2.168], [.414,.68,2.168], [.625,.584,2.108], [.625,.67,2.108]],
  });
});

async function checkSportsLights(material: 'Daylight' | 'Brake', centres: Record<string, [number, number, number][]>) {
  for (const [id, points] of Object.entries(centres)) {
    const bytes = readFileSync(new URL('../public/sports/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    for (const angle of [-.46, 0, .46]) {
      const eye = new THREE.Vector3(6 * Math.sin(angle), 1.04, (material === 'Brake' ? 6 : -6) * Math.cos(angle));
      for (const side of [-1, 1]) for (const [x, y, z] of points) {
        const centre = new THREE.Vector3(x * side, y, z);
        const ray = new THREE.Raycaster(eye, centre.clone().sub(eye).normalize());
        const hit = ray.intersectObject(body)[0];
        const label = `${id} ${material} x=${centre.x} y=${y} angle=${angle}`;
        assert.ok(hit && hit.point.distanceTo(centre) < .005, label);
        assert.equal((hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name, material, label);
      }
    }
    disposeObject(scene);
  }
}

test('low bonnets cover the wheel tubs and the Veyron chrome surround leaves the radiator open', async () => {
  for (const v of SPORTS_VEHICLES) {
    if (!['aventador', 'p1', 'f458', 'veyron'].includes(v.id)) continue;
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(v.id + '_body')!;
    const materialAt = (origin: THREE.Vector3, direction: THREE.Vector3) => {
      const hit = new THREE.Raycaster(origin, direction).intersectObject(body)[0];
      assert.ok(hit, v.id);
      return (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name;
    };
    for (const side of [-1, 1]) {
      if (v.id === 'veyron') {
        // Aim between adjacent grille bars, inside the horseshoe.
        for (const x of [.017, .052]) for (const y of [.242, .273, .337]) {
          assert.equal(materialAt(new THREE.Vector3(side*x, y, -3), new THREE.Vector3(0, 0, 1)), 'Recess');
        }
      } else {
        // Probe the inboard edge of the front arch beside the windscreen.
        for (const x of [.49, .51, .55]) for (const dz of [-.12, 0, .12]) {
          const origin = new THREE.Vector3(side*x, 2, -v.sports!.halfBase + dz);
          assert.equal(materialAt(origin, new THREE.Vector3(0, -1, 0)), 'Paint_' + v.id, v.id);
        }
      }
    }
    disposeObject(scene);
  }
});

test('rear wings span both haunches on M4, AMG GT and 911, with two planes on AMG GT', async () => {
  // Sample away from the uprights, over the rear quarters and the centreline.
  for (const [id, z, heights] of [
    ['m4', 2.21, [1.339]],
    ['amggt', 2.124, [1.18, .97]],
    ['amggtcc', 2.124, [1.18, .97]],
    ['p911', 2.076, [1.15]],
  ] as const) {
    const bytes = readFileSync(new URL('../public/sports/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    for (const x of [-.74, 0, .74]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
      const hits = ray.intersectObject(body);
      for (const y of heights) {
        assert.ok(hits.some(hit => Math.abs(hit.point.y - y) < .035 &&
          (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name === (id === 'm4' ? 'Satin carbon' : 'Graphite')),
          `${id} missing wing at x=${x}, y=${y}`);
      }
    }
    disposeObject(scene);
  }
});

test('CLIPPER retains a flat tail closure, separate indicators, two wing stays and clear recessed pipes', async () => {
  const bytes = readFileSync(new URL('../public/racers/clipper.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  try {
    const body = scene.getObjectByName('clipper_body')!;
    const { tail, exhaustX, exhaustY, exhaustInset } = getVehicle('clipper').racer!;
    const top = (x: number, z: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(body)[0];
      assert.ok(hit, `CLIPPER missing surface at ${x}, ${z}`);
      return (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name;
    };
    assert.equal(top(0, 1.053), 'Bright rim');
    for (const s of [-1,1]) {
      assert.equal(top(s*.172, 1.053), 'Bronze');
      for (let i = 0; i < 6; i++) assert.equal(top(s*.228, 1.053+(i-2.5)*.091), 'Bright rim');
      // Neither the wheel liner nor the cockpit trim can show through the shoulders.
      for (const z of [-1.355,-1.322,-1.247,1.291,1.405]) assert.equal(top(s*.53,z), 'Paint_clipper');
      for (const x of [.067,.264,.348,.557,.63]) {
        const panel = fromBehind(body, s*x, .513);
        assert.equal(panel.material, 'Ivory');
        assert.ok(Math.abs(panel.z-2.657) < .001);
      }
      assert.equal(fromBehind(body, s*.735, .57).material, 'Brake');
      assert.equal(fromBehind(body, s*.812, .573).material, 'Amber');
      // The 917-045 rear photograph shows the wing stays inboard of both latches.
      assert.equal(fromBehind(body, s*.416, .557).material, 'Bright rim');
      for (const y of [.793,.881,.937]) assert.ok(fromBehind(body,s*.281,y).z > 2.5);
      assert.ok(exhaustInset > .2);
      for (let j = 0; j < 16; j++) {
        const a = Math.PI*j/8;
        const tip = fromBehind(body, s*exhaustX+.05*Math.sin(a), exhaustY+.05*Math.cos(a));
        assert.equal(tip.material, 'Recess');
        assert.ok(Math.abs(tip.z - (tail - exhaustInset)) < .004);
      }
    }
  } finally {
    disposeObject(scene);
  }
});

test('MAMMOTH guard leaves the exhausts, LED clusters, radiator and fenders visible', async () => {
  const bytes = readFileSync(new URL('../public/racers/mammoth.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  try {
    const body = scene.getObjectByName('mammoth_body')!;
    const { exhaustX, exhaustY, tail, exhaustInset } = getVehicle('mammoth').racer!;
    for (const side of [-1, 1]) {
      assert.equal(fromBehind(body, side*.097, 2.26).material, 'Brake');
      assert.equal(fromBehind(body, side*.31, 1.18).material, 'Bright rim');
      assert.equal(fromBehind(body, side*.884, .601).material, 'Paint_mammoth');
      assert.ok(fromBehind(body, side*.38, .698).z > tail-.005);
      for (const y of [.749, .773]) for (let i = -3; i <= 3; i++) {
        assert.equal(fromBehind(body, side*.225 + .022*i, y).material, 'Brake');
      }
      for (let i = 0; i < 24; i++) {
        const a = i*Math.PI/12;
        const hit = fromBehind(body, side*exhaustX + .05*Math.sin(a), exhaustY + .05*Math.cos(a));
        assert.equal(hit.material, 'Recess');
        assert.ok(Math.abs(hit.z - (tail - exhaustInset)) < .004);
      }
    }
    assert.equal(fromBehind(body, 0, .897).material, 'Brake');
  } finally {
    disposeObject(scene);
  }
});

test('ANVIL rear lamps, spoiler stays and hitch remain visible behind the tailgate', async () => {
  const bytes = readFileSync(new URL('../public/racers/anvil.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  try {
    const body = scene.getObjectByName('anvil_body')!;
    for (const side of [-1,1]) {
      const lenses = [.481,.545,.616,.669,.722].map(y => fromBehind(body, side*.899, y).material);
      assert.deepEqual(lenses, ['Ivory','Garnet lens','Brake','Brake','Brake']);
      for (const x of [.218,.657]) {
        assert.equal(fromBehind(body, side*x, .63).material, 'Bright rim');
        for (const y of [.75,.92,1.02]) {
          const stay = fromBehind(body, side*x, y);
          assert.equal(stay.material, 'Graphite');
          assert.ok(stay.z > 2.49);
        }
      }
    }
    assert.equal(fromBehind(body, 0, .43).material, 'Polished chrome');
  } finally {
    disposeObject(scene);
  }
});

test('ANVIL rails stay level above the arches and QUARTZ has a continuous rising window sill', async () => {
  for (const id of ['anvil','quartz'] as const) {
    const bytes = readFileSync(new URL('../public/racers/'+id+'.glb',import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id+'_body')!;
    for (const side of [-1,1]) {
      if (id === 'anvil') {
        const heights = Array.from({length:13},(_,i) => {
          const origin = new THREE.Vector3(.762*side,2,.895+i*.103);
          return new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0)).intersectObject(body)[0].point.y;
        });
        assert.ok(heights[0]>1 && Math.max(...heights)-Math.min(...heights)<.001,'flat bed rail');
      } else {
        // Sample either side of the opening, clear of the mirror and B-pillar.
        for (const z of [-.303,0,.236,.536,.762,1.06]) {
          const finish = (dy: number) => {
            const origin = new THREE.Vector3(side*2,.93+.042*z+dy,z);
            const hit = new THREE.Raycaster(origin,new THREE.Vector3(-side,0,0)).intersectObject(body)[0];
            return (hit.object as THREE.Mesh<THREE.BufferGeometry,THREE.Material>).material.name;
          };
          assert.equal(finish(-.038),'Paint_quartz');
          assert.equal(finish(.038),'Tinted glass');
        }
      }
    }
    disposeObject(scene);
  }
});

test('track cars have a single roof crest and smooth, symmetric front shoulders', async () => {
  for (const id of ['chisel', 'clipper', 'spire']) {
    const bytes = readFileSync(new URL('../public/racers/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const paint = body.children.filter(child => child instanceof THREE.Mesh && child.material.name === 'Paint_' + id);
    const height = (x: number, z: number, surfaces = [body]) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(surfaces)[0];
      assert.ok(hit, id + ' missing body at ' + [x, z]);
      return hit.point.y;
    };
    // On the long tail the centreline opens onto the fan behind the cabin.
    // Trace both full-length shoulders as well as the roof up to that opening.
    for (const x of id === 'clipper' ? [-.335,0,.335] : [0]) {
      const length = id === 'clipper' && x === 0 ? 15 : 21;
      const roof = Array.from({ length }, (_, i) => height(x, -.8 + .1 * i));
      const crest = roof.indexOf(Math.max(...roof));
      for (let i = 1; i < roof.length; i++) {
        const rise = roof[i] - roof[i - 1];
        assert.ok(i <= crest ? rise >= -.001 : rise <= .001, id + ' roof reversal at ' + x);
      }
    }
    if (id === 'spire') {
      assert.ok(height(0, 1.04) > 1.36, 'extended hatch roof');
      assert.ok(height(0,.29) - height(.32,.29) > .065, 'roof intake');
    } else {
      // Compare bare panels below the bonnet stripes. A kink in either
      // fender shows up as a sudden change of slope at 60 mm intervals.
      const shoulder = Array.from({ length: 9 }, (_, i) => {
        const z = -1.84 + .06 * i;
        const y = height(.7, z, paint);
        assert.ok(Math.abs(y - height(-.7, z, paint)) < .002, id + ' uneven fenders');
        return y;
      });
      for (let i = 2; i < shoulder.length; i++) {
        const bend = shoulder[i] - 2 * shoulder[i - 1] + shoulder[i - 2];
        assert.ok(Math.abs(bend) < .016, id + ' abrupt change in fender slope');
      }
      const drop = shoulder[6] - height(0, -1.48, paint);
      assert.ok(id === 'clipper' ? drop > .115 : drop > .03 && drop < .085, id + ' bonnet depth');
      if (id === 'clipper') {
        const rear = scene.getObjectByName('clipper_hub2')!;
        const z = rear.getWorldPosition(new THREE.Vector3()).z;
        for (const side of [-1,1]) {
          const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
          const wheel = scene.getObjectByName(side < 0 ? 'clipper_hub2' : 'clipper_hub3')!;
          for (const y of [.46,.53,.6,.65]) {
            ray.ray.origin.set(2*side,y,z);
            const panel = ray.intersectObjects(paint)[0];
            const tyre = ray.intersectObject(wheel)[0];
            assert.ok(panel && tyre && tyre.distance - panel.distance > .018, 'rear wheel spat at ' + y);
          }
        }
      }
    }
    disposeObject(scene);
  }
});

function checkLid(id: string, paint: THREE.Object3D[], z: number, startY: number) {
  const height = (x: number) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, startY, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(paint)[0];
    assert.ok(hit, id + ' missing deck at ' + x);
    return hit.point.y;
  };
  const centre = height(0);
  for (const side of [-1, 1]) {
    let last = centre;
    for (const x of [.1, .2, .3, .4, .5]) {
      const y = height(side * x);
      assert.ok(y <= last + .001, id + ' depressed deck at ' + side * x);
      last = y;
    }
    const crown = centre - last;
    // The Model 3's compound curve drops 66 mm over the outer half metre.
    assert.ok(id==='model3' ? Math.abs(crown-.066)<.005 : crown>.003 && crown<.04, id + ' deck crown');
  }
}

test('painted boot lids rise gently towards the centre below the rear glass', async () => {
  // Longitudinal stations in metres, clear of wing pylons and window trim.
  const stations: Record<string, number> = {
    quartz: 1.735, chisel: 2.09, anvil: 2.26, clipper: 2.345, spire: 1.78, laurel: 1.625,
    model3: 2.15, su7: 2.16, g6: 2.04, a6l: 2.22, a7: 2.35,
  };
  for (const v of [...RACING_VEHICLES, ...ELECTRIC_VEHICLES, ...AUDI_VEHICLES]) {
    if (!(v.id in stations)) continue;
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const paint = scene.getObjectByName(v.id + '_body')!.children.filter(child =>
      child instanceof THREE.Mesh && child.material.name === 'Paint_' + v.id);
    checkLid(v.id, paint, stations[v.id], 4);
    disposeObject(scene);
  }
});

test('BEHEMOTH brush guard clears all four projectors, rear lamps, hinges and hollow hitch remain exposed', async () => {
  const file = readFileSync(new URL('../public/offroad/behemoth.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('behemoth_body')!;
    const front = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,0,1));
    const behind = (x: number, h: number) => fromBehind(body, x, body.position.y + h);
    for (const side of [-1, 1]) {
      for (const [x,h] of [[.505,.65],[.656,.683]]) {
        front.ray.origin.set(side*x, body.position.y + h, -3);
        const hits = front.intersectObject(body);
        assert.ok(hits.length);
        assert.equal((hits[0].object as THREE.Mesh<THREE.BufferGeometry,THREE.Material>).material.name, 'Daylight');
      }
      for (const x of [.295,.336,.391,.429,.495]) {
        assert.equal(behind(side*x,.677).material, 'Brake');
      }
      for (const h of [.816,1.074]) assert.equal(behind(side*.621,h).material, 'Forged');
    }
    const bore = behind(0,.181);
    assert.equal(bore.material, 'Recess');
    assert.ok(behind(0,.233).z - bore.z > .09);
  } finally {
    disposeObject(scene);
  }
});

test('TITAN bed has both inner wheel tubs and unobstructed rear light clusters', async () => {
  const bytes = readFileSync(new URL('../public/offroad/titan.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('titan_body')!;
  for (const side of [-1, 1]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(0, body.position.y + .573, 1.78),
      new THREE.Vector3(side, 0, 0), 0, .75);
    assert.ok(ray.intersectObject(body).length, 'open bed wall');
    for (const x of [.792, .852, .912]) {
      const lamps = [.384, .466, .548, .63].map(y => fromBehind(body, x * side, body.position.y + y).material);
      assert.deepEqual(lamps, ['Brake', 'Ivory', 'Amber', 'Brake']);
    }
  }
  disposeObject(scene);
});

test('race windscreens and side windows face outwards at driver eye level', async () => {
  for (const v of [...RACING_VEHICLES, ...SPORTS_VEHICLES].filter(v => v.id !== 'kite')) {
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(v.id + '_body')!;
    const panes = body.children.filter((child): child is THREE.Mesh =>
      child instanceof THREE.Mesh && child.material.name === 'Tinted glass');
    // Match the single-sided material that RoadCar uses at runtime.
    for (const pane of panes) (pane.material as THREE.Material).side = THREE.FrontSide;
    const eye = driverSeat(v);
    const directions = [new THREE.Vector3(0, 0, 1)];
    if (v.id !== 'laurel') directions.push(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0));
    for (const direction of directions) {
      const ray = new THREE.Raycaster(eye.clone().addScaledVector(direction, -4), direction, 0, 4);
      const first = ray.intersectObject(body)[0];
      assert.ok(first && panes.includes(first.object as THREE.Mesh), v.id + ' window ' + direction.toArray());
    }
    disposeObject(scene);
  }
});

test('classic rear bumpers project beyond the plate frame without covering either exhaust', () => {
  for (const v of PROCEDURAL_VEHICLES.filter(v => v.mode === 'car')) {
    const body = buildVehicleBody(v, createVehicleMaterials('#fff', '#abc'));
    body.updateMatrixWorld(true);
    // Start just below the THUNDER wing and above the shared pressed lid.
    checkLid(v.id, [body.getObjectByName('vehicle-paint')!], 2.055, 1.198);
    const [,y,z] = REAR_PLATE;
    const plate = fromBehind(body, 0, y);
    assert.ok(plate.z < z && plate.z > z - .006, v.id);
    assert.ok(fromBehind(body, .44, y).z > z + .015, v.id + ' recessed licence plate');
    assert.ok(fromBehind(body, 0, .615).z > z + .06, v.id + ' bumper');
    const eye = new THREE.Vector3(0,chaseHeight(0) - ROAD_SURFACE_OFFSET,chaseDistance(0)).divide(new THREE.Vector3(...v.scale));
    for (const edge of [-.239,0,.239]) {
      const line = new THREE.Vector3(edge,y-.058,z).sub(eye);
      const ray = new THREE.Raycaster(eye, line.clone().normalize(), 0, line.length());
      assert.equal(ray.intersectObject(body).length,0,v.id + ' plate visible in chase view');
    }
    for (const [x,y,outlet] of carExhaustPorts(v)) {
      const visible = fromBehind(body,x,y).z;
      assert.ok(visible > 2.20 && Math.abs(visible-outlet)<.002,v.id+' unobstructed exhaust');
    }
    disposeObject(body);
  }
});

test('all four Blender wheels face outward with each rotor inside a stationary caliper', async () => {
  const loader = new GLTFLoader();
  for (const v of [...OFFROAD_VEHICLES, ...ELECTRIC_VEHICLES, ...AUDI_VEHICLES, ...SPORTS_VEHICLES, ...RACING_VEHICLES]) {
    const path = v.suspension ? '/offroad/' + v.id : roadAssetPath(v);
    const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    for (let i = 0; i < 2 * (v.suspension?.axles ?? 2); i++) {
      const wheel = scene.getObjectByName(v.id + '_hub' + i)!;
      const clamp = scene.getObjectByName(v.id + '_caliper' + i)!;
      assert.equal(clamp.parent, wheel.parent);
      assert.ok(clamp.scale.equals(new THREE.Vector3(1, 1, 1)));
      const side = Math.sign(wheel.position.x);
      const depths = (group: THREE.Object3D, name: string) => {
        // Blender numbers per-car finishes within the same library.
        const part = group.children.find(o => o instanceof THREE.Mesh
          && o.material.name.replace(/\.\d+$/, '') === name);
        assert.ok(part, group.name + ' missing ' + name);
        const box = new THREE.Box3().setFromObject(part, true);
        return [box.min.x, box.max.x].map(x => side * (x - wheel.position.x)).sort((a,b) => a-b);
      };
      const [back, face] = depths(wheel, 'Ground steel');
      const [inner, outer] = depths(clamp, 'Ceramic caliper');
      const [lettering] = depths(wheel, 'Moulded type');
      assert.ok(0 < inner && inner < back && back < face && face < outer && outer < lettering, v.id + '/' + i);
    }
    disposeObject(scene);
  }
});

test('sports spokes clear the fixed caliper through a full turn and leave the casting visible', async () => {
  const loader = new GLTFLoader();
  for (const { id } of SPORTS_VEHICLES) {
    const bytes = readFileSync(new URL('../public/sports/' + id + '.glb', import.meta.url));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.updateMatrixWorld(true);
    // All hubs instance the same wheel. Sweep its right-hand copy in axle space.
    const hub = scene.getObjectByName(id + '_hub1')!;
    const clamp = scene.getObjectByName(id + '_caliper1')!;
    const disc = hub.children.find(o => o instanceof THREE.Mesh && (id==='m4' ? o.material.name==='Forged' : o.material.name.startsWith('Ground steel')))!;
    const rotor = new THREE.Box3().setFromObject(disc, true);
    const radius = rotor.max.y - hub.position.y;
    const outer = new THREE.Box3().setFromObject(clamp, true).max.x;
    const ray = new THREE.Raycaster(undefined, new THREE.Vector3(1, 0, 0));
    for (const band of [.69, .85, 1.045]) {
      let openings = 0;
      for (let i = 0; i < 120; i++) {
        const angle = i * Math.PI / 60;
        ray.ray.origin.set(rotor.max.x + .002, hub.position.y + band * radius * Math.sin(angle),
          hub.position.z + band * radius * Math.cos(angle));
        const hit = ray.intersectObject(hub)[0];
        if (!hit) openings++;
        else assert.ok(hit.point.x > outer + .002, id + ' spoke overlaps brake at ' + angle);
      }
      assert.ok(openings > 20 && openings < 120, id + ' missing gaps or spokes');
    }
    for (const i of [0, 1]) {
      const wheel = scene.getObjectByName(id + '_hub' + i)!;
      const brake = scene.getObjectByName(id + '_caliper' + i)!;
      const side = Math.sign(wheel.position.x);
      ray.ray.direction.set(-side, 0, 0);
      let visible = 0;
      for (let j = -10; j <= 10; j++) {
        const angle = j * .045;
        ray.ray.origin.set(wheel.position.x + side, wheel.position.y + .85 * radius * Math.sin(angle),
          wheel.position.z + .85 * radius * Math.cos(angle));
        if (ray.intersectObjects([wheel, brake])[0]?.object.parent === brake) visible++;
      }
      assert.ok(visible >= 5, wheel.name + ' obscures brake');
    }
    disposeObject(scene);
  }
});

test('packed Blender paint and rubber retain cavity shading, unit normals and opaque alpha', async () => {
  const loader = new GLTFLoader();
  for (const v of [...OFFROAD_VEHICLES, ...ELECTRIC_VEHICLES, ...AUDI_VEHICLES, ...SPORTS_VEHICLES, ...RACING_VEHICLES]) {
    const path = v.suspension ? '/offroad/' + v.id : roadAssetPath(v);
    const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    for (const [part, material] of [['_body', 'Paint_' + v.id], ['_hub0', 'Sidewall']]) {
      const mesh = scene.getObjectByName(v.id + part)!.children.find(child =>
        child instanceof THREE.Mesh && child.material.name === material) as THREE.Mesh;
      const color = mesh.geometry.getAttribute('color'), normal = mesh.geometry.getAttribute('normal');
      assert.ok(color.normalized && color.array instanceof Uint8Array);
      assert.ok(normal.normalized && normal.array instanceof Int16Array);
      let low = 1, high = 0;
      for (let i = 0; i < color.count; i++) {
        low = Math.min(low, color.getX(i));
        high = Math.max(high, color.getX(i));
        assert.equal(color.getW(i), 1);
        const len = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        assert.ok(Math.abs(len - 1) < .00004, v.id + '/' + material + ' normal ' + len);
      }
      assert.ok(low > .22 && high - low > .1, v.id + '/' + material);
    }
    disposeObject(scene);
  }
});

test('steering knuckles carry front calipers without spinning, with differential rolling distances', () => {
  for (const v of PROCEDURAL_VEHICLES.filter(v => v.mode === 'car')) {
    const hubs = wheelLayout(v).centers.map(p => {
      const hub = new THREE.Group(); hub.position.copy(p); return hub;
    });
    const wheels = hubs.map(hub => { const wheel = new THREE.Group(); hub.add(wheel); return wheel; });
    const body = buildVehicleBody(v, createVehicleMaterials('#fff', '#abc'), 'player', hubs);
    body.add(...hubs);
    turnRoadWheels(hubs, wheels, .35, 2, 1, .45, false);
    for (const hub of hubs.slice(0,2)) {
      assert.equal(hub.getObjectByName('front-caliper')!.parent, hub);
      assert.ok(Math.abs(hub.rotation.y) <= .52001);
    }
    assert.ok(hubs[1].rotation.y < hubs[0].rotation.y);
    assert.ok(wheels[0].rotation.x < wheels[1].rotation.x);
    const rear = wheels[2].rotation.x;
    turnRoadWheels(hubs, wheels, .35, -2, 1, .45, true);
    assert.equal(wheels[0].rotation.x, 0);
    assert.equal(wheels[2].rotation.x, rear);
    disposeObject(body);
  }
});

test('car glass darkens at the header and rear seats without obscuring the driver', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, -1, 0, .5, -1, 0, 1, -1, 0, .5, 1,
  ], 3));
  const material = new THREE.MeshStandardMaterial();
  for (const id of ['su7', 'g63', 'p911', 'relay']) {
    shadeCarGlass(geometry, material, [...VEHICLES, ...OFFROAD_VEHICLES].find(v => v.id === id)!);
    const tint = geometry.getAttribute('color');
    assert.ok(material.transparent && material.vertexColors && !material.depthWrite);
    assert.ok(tint.normalized && tint.array instanceof Uint8Array);
    assert.equal(tint.itemSize, 4);
    assert.ok(tint.getW(1) < .7 && tint.getW(1) < tint.getW(2));
    assert.ok(tint.getY(1) > tint.getY(2));
    assert.ok(tint.getW(3) > tint.getW(1));
  }
  geometry.dispose();
  material.dispose();
});

test('unequal overhangs shift the floor shadow while the tyres stay on their axles', () => {
  const shadow = contactShadow(1, 2.5, .84, 1.5, .29, { nose: 2.2, terrain: true, middleAxle: true });
  const { width, height } = shadow.geometry.parameters;
  const { data, width: size } = shadow.material.alphaMap!.image;
  const alpha = (x: number, z: number) =>
    data[2 * (Math.floor((.5 - z / height) * size) * size + Math.floor((.5 + x / width) * size)) + 1];
  assert.ok(alpha(0, 2.35) > alpha(0, -2.35));
  for (const z of [-1.5, 0, 1.5]) {
    assert.ok(alpha(.84, z) > alpha(.84, z + .32));
    assert.equal(alpha(.84, z), alpha(-.84, z));
  }
  disposeObject(shadow);
});

test('tyre contact is darker than the wheelbase centre with a feathered boundary', () => {
  for (const track of [0, .83, 1.51]) {
    const shadow = contactShadow(track ? track + .16 : .39, 2.4, track, 1.5, .26);
    const { width, height } = shadow.geometry.parameters;
    const map = shadow.material.alphaMap!;
    assert.equal(map.format, THREE.RGFormat);
    assert.equal(shadow.material.color.getHex(), 0);
    const { data, width: size } = map.image;
    const alpha = (x: number, z: number) => data[2 * (Math.floor((.5 + z/height)*size) * size + Math.floor((.5 + x/width)*size)) + 1];
    assert.ok(alpha(track,1.5) > alpha(0,0));
    assert.equal(alpha(track,1.5), alpha(-track,-1.5));
    assert.equal(alpha(0,-height/2), 0);
    disposeObject(shadow);
  }
});

test('only the friction ring samples drilled steel, with independent texture disposal', () => {
  const a = rimMaterial(), b = rimMaterial();
  assert.ok(a.map instanceof THREE.DataTexture && b.map instanceof THREE.DataTexture);
  assert.notEqual(a.map, b.map);
  assert.equal(a.map.image.data, b.map.image.data);
  const { data, width } = a.map.image;
  assert.deepEqual([...data.slice(0, 4)], [255,255,255,255]);
  const shade = (r: number) => data[4 * ((width / 2) * width + Math.floor((1+r) * width / 2))];
  assert.ok(shade(.626) < 20 && shade(.71) > 140);
  const { rim, tyre } = buildWheelGeometry('player', 'coupe');
  const uv = rim.getAttribute('uv');
  let mapped = 0;
  for (let i = 0; i < uv.count; i++) {
    if (uv.getX(i) || uv.getY(i)) mapped++;
  }
  assert.equal(mapped, 2 * (40 + 1));
  rim.dispose(); tyre.dispose();
  for (const material of [a, b]) { material.map!.dispose(); material.dispose(); }
});

test('player tyres wrap the tread four times and leave the bead and hub neutral', () => {
  const patterns = new Map<string, Uint8Array>();
  for (const v of PROCEDURAL_VEHICLES.filter(v => v.mode === 'car')) {
    const materials = createVehicleMaterials('#fff', '#abc');
    const body = buildVehicleBody(v, materials);
    const { tyre, rim } = buildWheelGeometry('player', v.body);
    const map = materials.rubber.normalMap;
    assert.ok(map instanceof THREE.DataTexture);
    assert.equal(map.wrapS, THREE.RepeatWrapping);
    assert.equal(map.colorSpace, THREE.NoColorSpace);
    const { data, width, height } = map.image;
    assert.ok(data instanceof Uint8Array);
    assert.equal(data.length, width * height * 4);
    if (!patterns.has(map.name)) {
      patterns.set(map.name, data);
      let cuts = 0;
      for (let i = 0; i < data.length; i += 4) {
        const length = Math.hypot(data[i] - 128, data[i+1] - 128, data[i+2] - 128);
        assert.ok(Math.abs(length - 127) < 1);
        if (data[i+2] < 246) cuts++;
        if (i < 4 * width || i >= data.length - 4 * width) assert.equal(data[i+2], 255);
      }
      assert.ok(cuts > width * height * .06);
    }
    const uv = tyre.getAttribute('uv');
    const u = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    assert.equal(Math.min(...u), 0);
    assert.equal(Math.max(...u), 4);
    body.add(new THREE.Mesh(tyre, materials.rubber), new THREE.Mesh(rim, materials.alloy));
    let released = 0;
    map.addEventListener('dispose', () => released++);
    disposeObject(body);
    assert.equal(released, 1);
    const rival = createVehicleMaterials('#fff', '#abc', 'rival');
    const opponent = buildVehicleBody(v, rival, 'rival');
    assert.equal(rival.rubber.normalMap, null);
    disposeObject(opponent);
  }
  assert.equal(patterns.size, 3);
  const variants = Array.from(patterns.values());
  for (const [i, a] of variants.entries()) for (const b of variants.slice(i + 1)) assert.notDeepEqual(a, b);
});

const cars = [...VEHICLES, ...OFFROAD_VEHICLES].filter(v => v.mode === 'car');

async function staticModel(v: typeof cars[number]) {
  let model: THREE.Object3D;
  if (PROCEDURAL_VEHICLES.includes(v)) {
    model = buildVehicleBody(v, createVehicleMaterials('#fff', '#abc'));
    model.scale.set(...v.scale);
  } else {
    const path = v.suspension ? '/offroad/' + v.id : roadAssetPath(v);
    const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
    model = (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
  }
  model.updateMatrixWorld(true);
  return model;
}

test('crawler recovery shackles and GECKO extinguisher use non-emissive paint apart from the brake lights', async () => {
  for (const vehicle of OFFROAD_VEHICLES.filter(v => v.suspension?.crawler)) {
    const model = await staticModel(vehicle);
    try {
      const body = model.getObjectByName(vehicle.id + '_body')!;
      const safety = new THREE.Box3();
      const brake = new THREE.Box3();
      body.traverse(mesh => {
        if (!(mesh instanceof THREE.Mesh)) return;
        if (mesh.material.name === 'Safety red') {
          assert.equal(mesh.material.emissive.getHex(), 0);
          safety.expandByObject(mesh);
        }
        if (mesh.material.name === 'Brake') brake.expandByObject(mesh);
      });
      assert.ok(!brake.isEmpty() && brake.min.z > 0, vehicle.id);
      assert.ok(safety.min.z < -vehicle.suspension!.nose, vehicle.id);
      if (vehicle.id === 'gecko') {
        assert.ok(safety.min.x < -.55 && safety.max.z > 1.2);
      }
    } finally {
      disposeObject(model);
    }
  }
});

// Looking only at the back misses a V-shaped joint where the lens turns
// towards the wheel arch. Probe both sides at fixed heights above the road.
async function checkQuarterLights(id: string, check: (surface: (y: number, z: number) => string, paint: string) => void) {
  const vehicle = getVehicle(id);
  const model = await staticModel(vehicle);
  const key = vehicle.edition ?? id;
  try {
    const body = model.getObjectByName(key + '_body')!;
    for (const side of [-1,1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-side,0,0));
      check((y,z) => {
        ray.ray.origin.set(side*2, y, z);
        return ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(body)[0]?.object.material.name;
      }, 'Paint_' + key);
    }
  } finally {
    disposeObject(model);
  }
}

test('AMG safety car tail lights expose both rails around the garnet insert', async () => {
  await checkQuarterLights('amggtcc', (surface,paint) => {
    for (let mm=1990; mm<=2150; mm+=10) {
      const z=mm/1000;
      assert.equal(surface(.74,z),'Brake','lower guide at '+z);
      assert.equal(surface(.76,z),'Garnet lens','insert at '+z);
      assert.equal(surface(.78,z),'Brake','upper guide at '+z);
      assert.equal(surface(.83,z),paint,'above lens at '+z);
    }
  });
});

for (const [id, seam] of [['amggt', 2.068], ['amgrowe', 2.152]] as const)
test(id+' tail lights stay level in profile with two exposed rails and a clear insert', async () => {
  await checkQuarterLights(id, (surface, paint) => {
    for (let mm = -130; mm <= 20; mm += 10) {
      const z = seam + mm / 1000;
      assert.equal(surface(.640,z), 'Brake', id + ' upper guide at ' + z);
      assert.equal(surface(.676,z), paint, id + ' above lens at ' + z);
      if (mm >= -60) assert.equal(surface(.595,z), 'Brake', id + ' lower guide at ' + z);
    }
    for (const offset of [.03,.073]) assert.equal(surface(.617,seam-offset), 'Bright rim', id + ' clear insert');
  });
});

test('M4 rear light guides clear the smoked lens on both rear quarters', async () => {
  for (const id of ['m4','m4clubsport','m4gt3']) {
    await checkQuarterLights(id, surface => {
      for (const z of [2.12,2.16,2.20]) {
        assert.deepEqual([.74,.75,.76,.77,.78].map(y => surface(y,z)),
          ['Smoked','Smoked','Smoked','Brake','Smoked'], id + ' at ' + z);
      }
    });
  }
});

test('road and off-road tail lamps mirror their knots and depths to the millimetre', async () => {
  // GT3 guides have their own per-model ray tests in editions.test.ts.
  const models = new Map(cars.filter(v => v.type !== 'GT3').map(v => [v.edition ?? v.id, v]));
  for (const [id, vehicle] of models) {
    const model = await staticModel(vehicle);
    const left = new Set<string>(), right = new Set<string>();
    const p = new THREE.Vector3();
    model.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh) || (mesh.name !== 'vehicle-brake' && mesh.material.name !== 'Brake')) return;
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        if (p.z < 1 || Math.abs(p.x) < .22) continue;
        const knot = [Math.abs(p.x), p.y, p.z].map(x => Math.round(1000*x)).join(',');
        (p.x < 0 ? left : right).add(knot);
      }
    });
    assert.ok(left.size >= 40, id + ' missing lamp contours');
    assert.deepEqual(left, right, id + ' asymmetric lamp');
    disposeObject(model);
  }
});

test('Q/E show opposite sides of every car at an oblique heading in both screen orientations', async () => {
  const heading = 1.237;
  const origin = new THREE.Vector3(83, 5, -39);
  const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
  const forward = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
  for (const v of cars) {
    const model = await staticModel(v);
    const bounds = new THREE.Box3().setFromObject(model, true);
    if (PROCEDURAL_VEHICLES.includes(v)) bounds.min.y = 0;
    for (const aspect of [16/9, 9/16, 21/9]) for (const side of [-1, 1] as const) {
      const camera = new THREE.PerspectiveCamera(SIDE_FOV, aspect, .12, 6500);
      const target = new THREE.Vector3();
      frameSideCamera(v, origin, heading, aspect, side, camera.position, target);
      const boom = camera.position.clone().sub(target);
      assert.ok(boom.dot(right)*side > 2 && Math.abs(boom.dot(forward)) < 1e-6, v.id);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);
      for (const x of [bounds.min.x,bounds.max.x]) for (const y of [bounds.min.y,bounds.max.y]) {
        for (const z of [bounds.min.z,bounds.max.z]) {
          const sample = new THREE.Vector3(x,y,z).applyAxisAngle(camera.up,heading).add(origin).project(camera);
          assert.ok(Math.max(Math.abs(sample.x),Math.abs(sample.y)) < .75 && Math.abs(sample.z)<1,
            v.id+' clipped at '+aspect+' '+sample.toArray());
        }
      }
    }
    disposeObject(model);
  }
});

for (const front of [true,false]) test(front ? 'both headlamps are visible from the front' :
  'rear lights are visible from the level chase camera on every car', async () => {
  const hidden: string[] = [];
  for (const v of cars) {
    if (front && (v.edition ?? v.id) === 'kite') continue; // No headlamps on the single-seater.
    const model = await staticModel(v);
    const lift = chaseLift(v);
    const offset = v.suspension ? 0 : ROAD_SURFACE_OFFSET;
    const camera = new THREE.PerspectiveCamera(CHASE_FOV, 16 / 9, .12, 6500);
    if (front) {
      camera.position.set(0, 1.08, -9.6);
      camera.lookAt(0, .79, 0);
    } else {
      camera.position.set(0, chaseHeight(lift) - offset, chaseDistance(lift));
      camera.lookAt(0, chaseTarget(lift) - offset, -LOOK_AHEAD);
    }
    camera.updateMatrixWorld();
    const lamps: THREE.Mesh[] = [];
    model.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const match = front ? o.name === 'vehicle-light' || ['Beam', 'Daylight', 'Endurance lamps'].includes(o.material.name)
        : o.name === 'vehicle-brake' || o.material.name === 'Brake';
      if (match) lamps.push(o);
    });
    // The open-wheel car carries a single central rain light.
    const remaining = new Set((v.edition ?? v.id) === 'kite' ? [0] : [-1, 1]);
    const ray = new THREE.Raycaster();
    for (const lamp of lamps) {
      const pos = lamp.geometry.getAttribute('position');
      const index = lamp.geometry.index;
      const vertex = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i) : i);
      for (let i = 0; remaining.size && i < (index?.count ?? pos.count); i += 3) {
        const p = vertex(i).add(vertex(i+1)).add(vertex(i+2)).multiplyScalar(1/3).applyMatrix4(lamp.matrixWorld);
        const side = Math.abs(p.x) < .22 ? 0 : Math.sign(p.x);
        if ((front ? p.z >= -1 : p.z <= 0) || !remaining.has(side)) continue;
        const ndc = p.clone().project(camera);
        if (Math.max(Math.abs(ndc.x), Math.abs(ndc.y), Math.abs(ndc.z)) >= 1) continue;
        ray.set(camera.position, p.sub(camera.position).normalize());
        const hit = ray.intersectObject(model)[0];
        if (hit && lamps.includes(hit.object as THREE.Mesh)) remaining.delete(side);
      }
    }
    if (remaining.size) hidden.push(v.id + ' ' + [...remaining].join(','));
    disposeObject(model);
  }
  assert.deepEqual(hidden, []);
});
