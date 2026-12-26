import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EDITION_VEHICLES, FORMULA_VEHICLES, getVehicle, roadSpec, roadAssetPath, type VehicleDefinition } from '../src/content/vehicles.ts';
import { eventSelection } from '../src/content/modes.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { driverSeat } from '../src/render/driver.ts';
import { fitLampAssemblies } from '../src/render/lamp-fit.ts';
import { RoadCar, roadExhaust } from '../src/render/road-car.ts';
import { frameVehicleFollow } from '../src/render/chase-camera.ts';

function model(vehicle: VehicleDefinition) {
  const data = readFileSync(new URL('../public' + roadAssetPath(vehicle) + '.glb', import.meta.url));
  return new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '');
}

test('Huracán variants align exhausts with the outlets and only EVO2 has a raised roof scoop', async () => {
  for (const id of ['huracan','hevo2']) {
    const vehicle = EDITION_VEHICLES.find(v => v.edition === id)!;
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    try {
      const body = scene.getObjectByName(id + '_body')!;
      const { exhaustX, exhaustY, tail, exhaustInset } = vehicle.sports!;
      for (const side of [-1,1]) {
        const rear = new THREE.Raycaster(new THREE.Vector3(side*exhaustX,exhaustY,3),new THREE.Vector3(0,0,-1));
        const hit = rear.intersectObject<Part>(body)[0];
        assert.equal(hit?.object.material.name, 'Recess', id);
        assert.ok(Math.abs(hit.point.z - (tail - exhaustInset)) < .004, id);
        const roofHeight = (x: number) => {
          const ray = new THREE.Raycaster(new THREE.Vector3(x,2,.105),new THREE.Vector3(0,-1,0));
          return ray.intersectObject(body)[0].point.y;
        };
        const rise = roofHeight(0) - roofHeight(side*.24);
        assert.ok(id === 'hevo2' ? rise > .065 : Math.abs(rise) < .02, id);
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('XKR GT3 carries the rear glass slope onto the hatch behind the axle', async t => {
  const { scene } = await model(getVehicle('xkrgt3'));
  t.after(() => disposeObject(scene));
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('xkrgt3_body')!;
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
  // Stay clear of the central timing decal, glass retainers and wing blade.
  for (const x of [-.16,.16]) {
    for (const [z,height] of [[.32,1.274],[.9,1.233],[1.4,1.123],[1.6,1.070],
                              [1.8,1.015],[1.98,.968],[2.07,.943],[2.15,.925]]) {
      ray.ray.origin.set(x,z>2 ? 1.1 : 2,z);
      const hit = ray.intersectObject<Part>(body)[0];
      assert.ok(hit && Math.abs(hit.point.y-height)<.008, 'profile at '+[x,z]);
      assert.equal(hit.object.material.name,z>.8 && z<2 ? 'Tinted glass' : 'Paint_xkrgt3');
    }
  }
});

test('XKR GT3 has clear centres, brake rings and two-tone wraparound lenses', async t => {
  const vehicle = getVehicle('xkrgt3');
  const { scene } = await model(vehicle);
  t.after(() => disposeObject(scene));
  const body = scene.getObjectByName('xkrgt3_body')!;
  fitLampAssemblies(body,vehicle);
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const clear = 'XKR clear lens';
  for (const side of [-1,1]) {
    ray.ray.direction.set(0,0,-1);
    for (const [x,y,material] of [
      [.405,.77,clear],[.344,.77,'Brake'],[.476,.77,'Brake'],
      [.407,.696,'Brake'],[.407,.845,'Brake'],[.54,.765,'Graphite'],
      [.68,.8,clear],[.68,.715,'Brake'],
    ] as const) {
      ray.ray.origin.set(side*x,y,3);
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,material,'rear '+[side,x,y]);
    }
    ray.ray.direction.set(-side,0,0);
    for (const [z,y,material] of [
      [1.97,.681,'Brake'],[2.04,.707,'Brake'],[2.04,.78,'Paint_xkrgt3'],[2.17,.779,clear],
    ] as const) {
      ray.ray.origin.set(side*2,y,z);
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,material,'side '+[side,z,y]);
    }
  }
});

test('SU7 Ultra has two recessed bonnet ducts and open grille passages below the plate', async t => {
  const vehicle = getVehicle('su7prototype');
  const { scene } = await model(vehicle);
  t.after(() => disposeObject(scene));
  const body = scene.getObjectByName('su7ultra_body')!;
  fitLampAssemblies(body,vehicle);
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const side of [-1,1]) {
    ray.ray.direction.set(0,-1,0);
    const bonnet = (x: number,z: number) => {
      ray.ray.origin.set(side*x,2,z);
      return ray.intersectObject<Part>(body)[0];
    };
    const spine = bonnet(.05,-1.93), floor = bonnet(.29,-1.93);
    assert.equal(spine.object.material.name,'Paint_su7ultra');
    assert.equal(floor.object.material.name,'Recess');
    assert.ok(spine.point.y - floor.point.y > .05);
    assert.equal(bonnet(.29,-1.87).object.material.name,'Graphite');

    ray.ray.direction.set(0,0,1);
    // Sample between shutter blades and through the outboard air curtain.
    for (const [x,y] of [[.186,.28],[.52,.26],[.76,.35]]) {
      ray.ray.origin.set(side*x,y,-3);
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,'Recess',String([side,x,y]));
    }
  }
});

test('SU7 Ultra keeps the full rear overhang and sweeps the glass down to the wing', async () => {
  const { scene } = await model(getVehicle('su7ultra'));
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('su7ultra_body')!;
    const axle = scene.getObjectByName('su7ultra_hub2')!.position.z;
    const tail = new THREE.Box3().setFromObject(body, true).max.z;
    assert.ok(Math.abs(axle-1.5) < .001 && Math.abs(tail-axle-1.046) < .005);

    // Sample the SU7 Ultra side profile just off the centre seam. Start
    // below the fixed wing over the last section of glass and the deck.
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
    for (const [z,height] of [[.32,1.465],[.75,1.45],[1,1.41],[1.5,1.275],
                               [1.75,1.195],[2,1.10],[2.2,1.016],[2.3,.983],[2.44,.985]]) {
      ray.ray.origin.set(.10,z>=2.2 ? 1.09 : 2,z);
      const hit = ray.intersectObject<Part>(body)[0];
      assert.ok(hit && Math.abs(hit.point.y-height) < .012, 'roof profile at z=' + z);
      if (z>=1 && z<=2.2) assert.equal(hit.object.material.name, 'Tinted glass');
    }
  } finally {
    disposeObject(scene);
  }
});

test('SU7 Ultra wing clears the boot', async () => {
  const { scene: ultra } = await model(getVehicle('su7ultra'));
  ultra.updateMatrixWorld(true);
  try {
    for (const side of [-1, 1]) {
      const above = new THREE.Raycaster(new THREE.Vector3(side*.65,2,2.31),new THREE.Vector3(0,-1,0));
      const wing = above.intersectObject<Part>(ultra)[0];
      assert.ok(wing && wing.point.y > 1.16 && wing.object.material.name === 'Graphite');
      const gap = new THREE.Raycaster(new THREE.Vector3(side*.65,1.086,3),new THREE.Vector3(0,0,-1),0,.86);
      assert.equal(gap.intersectObject(ultra).length, 0);
    }
  } finally {
    disposeObject(ultra);
  }
});

test('Ferrari Vision has a continuous brake strip', async () => {
  for (const id of ['fvision', 'fvision75']) {
    const { scene } = await model(EDITION_VEHICLES.find(v => v.edition === id)!);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const rear = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,0,-1));
    function brake(x: number, y: number) {
      rear.ray.origin.set(x,y,4);
      return rear.intersectObject<Part>(body)[0]?.object.material.name === 'Brake';
    }
    try {
      for (const side of [-1,1]) {
        for (const x of [.01,.21,.42,.61,.78,.91,.997,1.026]) assert.ok(brake(side*x,.644), 'strip at ' + side*x);
        const top = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
        for (const z of [-.98,-.927,-.862]) {
          top.ray.origin.set(side*.49,2,z);
          assert.equal(top.intersectObject<Part>(body)[0]?.object.material.name, 'Paint_' + id, id + ' dashboard');
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('show cars keep clear exhaust bores, central Ferrari seats and separate Mission X lenses', async () => {
  const rear = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1));
  for (const id of ['fvision','fvision75','missionx']) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    try {
      if (id !== 'missionx') checkExhaust(body, vehicle);
      if (id.startsWith('fvision')) {
        assert.equal(driverSeat(vehicle).x, 0);
        // Only the back of the car should brighten when braking.
        scene.traverse(node => {
          if (node instanceof THREE.Mesh && node.material.name === 'Brake') {
            assert.ok(new THREE.Box3().setFromObject(node, true).min.z > vehicle.sports!.halfBase, id);
          }
        });
      }
      if (id === 'missionx') {
        for (const side of [-1,1]) {
          for (const x of [.35,.48,.74,.85]) {
            rear.ray.origin.set(side*x,.706,3);
            assert.equal(rear.intersectObject<Part>(body)[0]?.object.material.name, 'Brake');
          }
        }
        rear.ray.origin.set(0,.706,3);
        assert.notEqual(rear.intersectObject<Part>(body)[0]?.object.material.name, 'Brake');
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('each edition keeps its wrap when selected in classic racing or free roam', () => {
  const wraps = new Set<string>();
  for (const vehicle of [...EDITION_VEHICLES, ...FORMULA_VEHICLES]) {
    for (const event of ['race','free'] as const) {
      assert.equal(eventSelection(event, 'classic', 'pine', vehicle.id).vehicle, vehicle);
    }
    const data = readFileSync(new URL('../public/editions/' + vehicle.id + '.webp', import.meta.url));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert.equal(data.toString('ascii', 12, 16), 'VP8L');
    const size = data.readUInt32LE(21);
    assert.equal((size & 0x3fff) + 1, 1536);
    assert.equal(((size >>> 14) & 0x3fff) + 1, 1664);
    wraps.add(createHash('sha256').update(data).digest('hex'));
  }
  assert.equal(wraps.size, EDITION_VEHICLES.length + FORMULA_VEHICLES.length);
  assert.equal(roadAssetPath(getVehicle('gt3rsakura')), roadAssetPath(getVehicle('gt3rconspit')));
});

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
test('coupe meshes and mounted wheels match the millimetre targets in vehicle-dimensions.md', async t => {
  const r35 = { shape: [4710,1895,1370,2780,940,990], front: [1590,255,712], rear: [1600,285,707.5] };
  const targets = {
    gtr: r35, r35zero: r35,
    gt3rs: { shape: [4572,1900,1322,2457,1021.5,1093.5], front: [1630,275,700.5], rear: [1582,335,734.4] },
  };
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => new THREE.Texture());
  for (const [id, {shape,front,rear}] of Object.entries(targets)) {
    const [length,width,height,base,nose,tail] = shape;
    const close = (metres: number, mm: number, tolerance = .1) =>
      assert.ok(Math.abs(metres * 1000 - mm) < tolerance, id + ' expected ' + mm + ' mm, got ' + metres * 1000);
    const vehicle = getVehicle(id), gltf = await model(vehicle);
    const box = new THREE.Box3().setFromObject(gltf.scene,true);
    close(box.max.z - box.min.z,length,1);
    close(box.max.y,height,1);
    close(roadSpec(vehicle)!.bodyWidth,width);
    // The rolled lips are included in body width. Exclude the mirror stalks and caps.
    const modelId = vehicle.edition ?? id;
    const body = gltf.scene.getObjectByName(modelId + '_body')!;
    if (id === 'gtr' || id === 'r35zero') close(box.max.x - box.min.x,2020,1);
    if (id === 'gt3rs') close(box.max.x - box.min.x,2027,1);
    const p = new THREE.Vector3();
    let span = 0;
    for (const mesh of body.children as Part[]) {
      const pos = mesh.geometry.getAttribute('position');
      for (let j = 0; j < pos.count; j++) {
        p.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld);
        if (p.y < .72) span = Math.max(span, Math.abs(p.x));
      }
    }
    close(2*span,width,2);
    const loader = t.mock.method(GLTFLoader.prototype,'loadAsync',async () => gltf);
    const car = new RoadCar(vehicle);
    new THREE.Group().add(car.group);
    const travel = [.012,-.009,.015,-.02];
    car.setTravel(travel);
    await new Promise(resolve => setImmediate(resolve));
    loader.mock.restore();
    assert.ok(car.needsPaint && !car.loadError);
    car.setTravel([0,0,0,0]);
    car.group.updateMatrixWorld(true);
    for (const [i,hub] of car.hubs.entries()) {
      const [track,tyre,diameter] = i < 2 ? front : rear;
      close(hub.position.x, (i%2 ? 1 : -1)*track/2);
      close(hub.position.y,diameter/2);
      close(hub.position.z,(i<2 ? -1 : 1)*base/2);
      const rubber = (car.wheels[i].children[0].children as Part[]).find(m => m.material.name === 'Sidewall')!;
      const bounds = new THREE.Box3().setFromObject(rubber,true);
      close(bounds.min.y,0);
      close(bounds.max.y,diameter);
      close(bounds.max.x-bounds.min.x,tyre);
      const caliper = car.group.getObjectByName(modelId + '_caliper' + i)!;
      close(caliper.position.y,0);
    }
    // One metre of travel, with each tyre rolling on its own circumference.
    car.update(10,0,0,false,false,.1);
    for (const [i,wheel] of car.wheels.entries()) {
      close(-wheel.rotation.x * (i < 2 ? front : rear)[2] / 2000,1000);
    }
    close(car.hubs[0].position.z - box.min.z,nose,1);
    close(box.max.z - car.hubs[2].position.z,tail,1);
    disposeObject(car.group);
  }
});

test('white 911 GT3 RS has blue split spokes and yellow calipers facing the doors', async () => {
  const car = getVehicle('gt3rs');
  assert.equal(roadSpec(car)!.color,'ffffff');
  assert.equal(roadAssetPath(car),'/editions/gt3rs');
  const { scene } = await model(car);
  scene.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const wheel = scene.getObjectByName('gt3rs_hub'+i)!;
    const caliper = scene.getObjectByName('gt3rs_caliper'+i)!;
    const blue = (wheel.children as Part[]).find(m => m.material.name === 'RS blue');
    assert.equal(blue?.material.color.getHexString(),'113873');
    const yellow = (caliper.children as Part[]).find(m => m.material.name.startsWith('Ceramic caliper'))!;
    const {r,g,b} = yellow.material.color;
    assert.ok(r>.9 && g>.48 && b<.02);
    const centre = new THREE.Box3().setFromObject(yellow,true).getCenter(new THREE.Vector3());
    assert.ok(Math.abs(centre.z)<Math.abs(wheel.position.z)-.1);
  }
  disposeObject(scene);
});

test('mist blue 911 shares the RS chassis and applies champagne before wheel batching', async t => {
  const mist = getVehicle('gt3rsmist');
  assert.equal(roadAssetPath(mist), roadAssetPath(getVehicle('gt3rs')));
  const gltf = await model(mist);
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const wrap = t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => new THREE.Texture());
  const car = new RoadCar(mist);
  new THREE.Group().add(car.group);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(car.needsPaint && !car.loadError);
  assert.equal(wrap.mock.calls[0].arguments[0], '/editions/gt3rsmist.webp');
  for (const [i,wheel] of car.wheels.entries()) {
    const hub = wheel.children[0];
    const metal = (hub.children as Part[]).find(m => m.material.name === 'Wheel hardware')!;
    const rgb = metal.geometry.getAttribute('color');
    let champagne = 0;
    for (let j = 0; j < rgb.count; j++) {
      if (rgb.getX(j) > .15 && rgb.getX(j) > 1.3*rgb.getY(j) && rgb.getY(j) > 1.3*rgb.getZ(j)) champagne++;
    }
    assert.ok(champagne > 100, 'missing warm-metal spokes on hub ' + i);
    const brake = car.group.getObjectByName('gt3rs_caliper' + i)!;
    const caliper = (brake.children as Part[]).find(m => m.material.name === 'Ceramic caliper RS')!;
    assert.equal(caliper.material.color.getHexString(), '302d2b');
  }
  disposeObject(car.group);
});

test('911 GT3 four-point running lights fit their lens housings', async () => {
  for (const [id, centre, spacing, z] of [
    ['gt3rconspit', .734, .048, -1.825], ['gt3rsmist', .620, .062, -1.7205],
  ] as const) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    for (const side of [-1,1]) {
      for (const x of [centre-spacing,centre+spacing]) {
        if (vehicle.edition==='gt3r') {
          // Four forward-facing modules sit in deep individual cups.
          for (const y of [.607,.693]) for (const dx of [-.04,0,.04]) {
            ray.set(new THREE.Vector3(side*(x+dx),y,-3),new THREE.Vector3(0,0,1));
            const hit=ray.intersectObject<Part>(body)[0];
            assert.equal(hit?.object.material.name,dx ? 'Smoked' : 'Daylight',id);
            assert.ok(Math.abs(hit.point.z-z)<.11,id+' lamp seat');
          }
          continue;
        }
        for (const station of [z-.066,z+.066]) {
          // Interpolate the cover on either side of each LED to account for rake.
          const [a,led,b] = [-.024,0,.024].map(offset => {
            ray.ray.origin.set(side*x,2,station+offset);
            const hit = ray.intersectObject<Part>(body)[0];
            assert.equal(hit?.object.material.name, offset ? 'Smoked' : 'Daylight', id);
            return hit.point.y;
          });
          assert.ok(Math.abs(led-(a+b)/2) < .005, id+' protruding LED at '+[side*x,station]);
        }
      }
    }
    disposeObject(scene);
  }
});

test('GT3 R and RS have a continuous sill, distinct quarter panels and raised tail lights', async () => {
  for (const id of ['gt3rconspit','gt3rsmist']) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    const paint = 'Paint_' + vehicle.edition;
    for (const side of [-1,1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
      // The race car uses opaque vented quarters and a narrower light bar.
      const samples: [number,number,string][] = vehicle.edition==='gt3r' ? [
        [-1.84,.312,paint], [-1.128,.79,paint], [-1.128,.70,'Recess'],
        [-.595,.215,paint], [-.52,.215,paint], [-.365,.215,paint], [-1.84,.18,'Graphite'],
        [-.59,.95,'Tinted glass'], [.63,.90,'Forged'], [.89,.98,'Recess'], [1.15,.95,paint],
        [1.6,.79,paint], [1.96,.715,'Smoked'], [2.05,.715,'Brake'],
        [2.1,.715,'Brake'], [2.14,.715,'Brake'], [2.18,.715,'Brake'],
      ] : [
        [-1.84,.312,paint], [-1.128,.79,'Recess'],
        [-.595,.222,paint], [-.52,.215,paint], [-.365,.219,paint], [-.5,.16,'Graphite'],
        [1.1,.968,'Tinted glass'], [1.15,.995,'Tinted glass'], [1.088,.929,paint],
        [1.6,.835,paint], [1.91,.738,'Garnet lens'], [2,.739,'Brake'], [1.93,.675,paint],
        [2.05,.739,'Brake'], [2.10,.739,'Brake'], [2.18,.739,'Brake'],
      ];
      for (const [z,y,finish] of samples) {
        ray.ray.origin.set(2*side,y,z);
        assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,finish,id+' at '+[side,y,z]);
      }
    }
    const point = new THREE.Vector3();
    let lowest = Infinity;
    for (const part of body.children as Part[]) {
      const pos = part.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        point.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld);
        if (point.z > 1.65) lowest = Math.min(lowest,point.y);
      }
    }
    assert.ok(vehicle.edition==='gt3r' ? Math.abs(lowest-.039)<.005 : lowest > .12 && lowest < .145, id+' rear floor height '+lowest);
    disposeObject(scene);
  }
});

test('R35 variants keep short quarter windows and tall spoilers', async () => {
  for (const id of ['gtr','r35zero']) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const key = vehicle.edition ?? id;
    const body = scene.getObjectByName(key + '_body')!;
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      const material = (z: number) => {
        ray.set(new THREE.Vector3(side*2,1.076,z), new THREE.Vector3(-side,0,0));
        return ray.intersectObject<Part>(body)[0]?.object.material.name;
      };
      assert.equal(material(.74),'Tinted glass',id);
      assert.equal(material(1.12),'Paint_' + key,id);
    }
    ray.set(new THREE.Vector3(.2,2,2.055),new THREE.Vector3(0,-1,0));
    const height = ray.intersectObject(body)[0].point.y;
    assert.ok(height > 1.22,id);
    disposeObject(scene);
  }
});

test('AMG GT3 side windows follow the swept pillars and vented quarter panels', async () => {
  const vehicle = getVehicle('amgbull');
  const { scene } = await model(vehicle);
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('amggt3_body')!;
    const eye = driverSeat(vehicle);
    const ray = new THREE.Raycaster(new THREE.Vector3(eye.x,eye.y,-3),new THREE.Vector3(0,0,1));
    const surface = () => ray.intersectObject<Part>(body)[0]?.object.material.name;
    assert.equal(surface(),'Tinted glass','windscreen below the banner');
    for (const side of [-1,1]) {
      ray.ray.direction.set(-side,0,0);
      const check = (z: number, y: number, material = 'Tinted glass') => {
        ray.ray.origin.set(side*2,y,z);
        assert.equal(surface(),material,`side ${side} at z=${z}, y=${y}`);
      };
      check(-.13,.878,'Paint_amggt3');
      check(-.13,.978);
      check(eye.z,eye.y);
      check(.31,.878);
      check(.31,1.09,'Recess');
      // A swept B-pillar leads into the opaque vented rear quarter.
      check(.81,.93);
      check(.86,.93,'Recess');
      check(.86,1.07);
      check(.90,1.07,'Recess');
      check(1.11,1,'Forged');
      check(1.17,1,'Forged');
      check(1.34,1.02,'Paint_amggt3');
    }
  } finally {
    disposeObject(scene);
  }
});

test('AMG GT3 shoulders rise gently between the axles without dipping at the door', async () => {
  const vehicle = getVehicle('amgredsuns');
  const { halfBase, radius } = roadSpec(vehicle)!;
  const { scene } = await model(vehicle);
  const body = scene.getObjectByName('amggt3_body')!;
  const paint = (body.children as Part[]).find(m => m.material.name === 'Paint_amggt3')!;
  const pos = paint.geometry.getAttribute('position'), uv = paint.geometry.getAttribute('uv');
  for (const side of [-1,1]) {
    // Trace the upper edge of the flank UV islands, excluding the hood louvres and mirrors.
    const heights = new Array<number>(21).fill(-Infinity);
    for (let i = 0; i < pos.count; i++) {
      if (side*pos.getX(i) < .9 || uv.getY(i) >= 1024/1664) continue;
      const bin = Math.round(10*(1+pos.getZ(i)/halfBase));
      if (bin >= 0 && bin <= 20) heights[bin] = Math.max(heights[bin],pos.getY(i)+radius);
    }
    const profile = [733,731,767,772,770,789,792,791,797,782,795,789,795,796,796,794,793,800,803,803,812];
    heights.forEach((y,i) => assert.ok(Math.abs(y*1000-profile[i])<10,
      'AMG shoulder deviation at ' + [side,i]));
  }
  disposeObject(scene);
});

test('Z4 GT3 keeps the long bonnet, short deck and glazed rear quarters on the GSR body', async () => {
  const vehicle = getVehicle('z4gt3');
  assert.equal(roadAssetPath(vehicle), '/editions/z4gt3');
  const { scene } = await model(vehicle);
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('z4gt3_body')!;
    const ray = new THREE.Raycaster();
    for (const [z, height] of [[-1.92,.676],[-1.25,.789],[-.33,.981],[.52,1.207],[1.23,1.043],[1.68,.867]]) {
      ray.set(new THREE.Vector3(.035,2,z),new THREE.Vector3(0,-1,0));
      const hit = ray.intersectObject(body)[0];
      assert.ok(hit && Math.abs(hit.point.y-height)<.018, 'Z4 profile at ' + z);
    }
    for (const side of [-1,1]) {
      ray.set(new THREE.Vector3(2*side,.934,1.01),new THREE.Vector3(-side,0,0));
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,'Tinted glass');
    }
  } finally {
    disposeObject(scene);
  }
});

test('coupe door shoulders preserve the waistline relative to the front wheel crown', async () => {
  for (const id of ['gt3r','f296','m720gt3','senna','z06gt3','z4gt3','vantagegt3',
                    'missionx']) {
    const vehicle = EDITION_VEHICLES.find(v => v.edition === id)!;
    const { halfBase } = roadSpec(vehicle)!;
    const { scene } = await model(vehicle);
    const body = scene.getObjectByName(id + '_body')!;
    const paint = (body.children as Part[]).find(m => m.material.name === 'Paint_' + id)!;
    const pos = paint.geometry.getAttribute('position'), uv = paint.geometry.getAttribute('uv');
    for (const side of [-1,1]) {
      // Sample the flank in two narrow bands clear of the mirrors and window trim.
      const top = (z: number) => {
        let y = -Infinity;
        for (let i = 0; i < pos.count; i++) {
          if (side*pos.getX(i) < .8 || uv.getY(i) >= 1024/1664 || Math.abs(pos.getZ(i)-z) > .07) continue;
          y = Math.max(y,pos.getY(i));
        }
        assert.ok(Number.isFinite(y), id + ' missing flank at ' + z);
        return y;
      };
      // The swept doors have a lower waist than the wheel brow.
      const drop = top(-halfBase)-top(0);
      const target = id==='gt3r' ? .063 : id==='f296' ? .041 : id==='senna' ? .045 : undefined;
      assert.ok(target===undefined ? drop<=.015 : Math.abs(drop-target)<.015, id + ' shoulder dips on side ' + side);
    }
    disposeObject(scene);
  }
});

test('AMG GT3 bumper corners fill the space below the lamps and above the splitter', async () => {
  const vehicle = getVehicle('amgredsuns');
  const { nose, tail } = roadSpec(vehicle)!;
  const { scene } = await model(vehicle);
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggt3_body')!;
  const paint = (body.children as Part[]).find(m => m.material.name === 'Paint_amggt3')!;
  // Measure the painted shell independently of the grille, canards and diffuser.
  const inset = (end: number, x: number, y: number) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(x,y,3*end), new THREE.Vector3(0,0,-end));
    const hit = ray.intersectObject(paint)[0];
    assert.ok(hit, 'missing bumper at ' + [end,x,y]);
    return (end < 0 ? nose : tail) - end*hit.point.z;
  };
  assert.ok(Math.abs(inset(-1,.01,.55)-.108) < .02, 'front splitter overhang');
  for (const end of [-1,1]) for (const side of [-1,1]) {
    const gap = inset(end,side*(end<0 ? .57 : .78),.505);
    assert.ok(Math.abs(gap-.27)<.02, 'bumper corner inset ' + [end,side,gap]);
  }
  disposeObject(scene);
});

test('AMG GT3 central bonnet duct sits below the painted shoulders', async () => {
  const { scene } = await model(getVehicle('amgblk'));
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggt3_body')!;
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
  // The Mercedes donor exhausts through a single central radiator duct.
  for (const side of [-1,1]) for (const z of [-1.69,-1.61,-1.53]) {
    const sample = (x: number) => {
      ray.ray.origin.set(side*x,2,z);
      return ray.intersectObject<Part>(body)[0];
    };
    const shoulder = sample(.27);
    assert.equal(shoulder.object.material.name,'Paint_amggt3');
    for (const x of [.02,.07,.12]) {
      const hit = sample(x);
      assert.equal(hit.object.material.name,'Recess','radiator exit');
      assert.ok(shoulder.point.y - hit.point.y > .035, 'raised duct at ' + ray.ray.origin.toArray());
    }
  }
  disposeObject(scene);
});

test('twin diffuser tunnels cover the curved bumper below the rear light shelf', async () => {
  // Rear elevation, in metres. A flat chord can hide behind the bumper
  // between two correct edges, so probe inside each mouth at four heights.
  const centres = {
    senna: .406, fvision: .49, missionx: .5,
  };
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,0,-1));
  for (const [id, centre] of Object.entries(centres)) {
    const { scene } = await model(EDITION_VEHICLES.find(v => v.edition === id)!);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    for (const side of [-1,1]) for (const dx of [-.035,0,.035]) for (const y of [.168,.204,.239,.266]) {
      ray.ray.origin.set(side*(centre+dx),y,4);
      const hit = ray.intersectObject<Part>(body)[0];
      assert.ok(hit && ['Recess','Graphite'].includes(hit.object.material.name),
        id + ' exposed fascia at ' + ray.ray.origin.toArray());
    }
    disposeObject(scene);
  }
});

test('EVO2 and RC F keep their individual duct openings and low wing planes', async t => {
  for (const id of ['hevo2','rcfgt3']) {
    const { scene } = await model(getVehicle(id));
    t.after(() => disposeObject(scene));
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id+'_body')!;
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      const flank = (z: number, y: number) => {
        ray.ray.origin.set(side*2,y,z);
        ray.ray.direction.set(-side,0,0);
        return ray.intersectObject<Part>(body)[0]?.object.material.name;
      };
      if (id === 'hevo2') {
        assert.equal(flank(.324,.65),'Paint_hevo2');
        assert.equal(flank(.805,.78),'Graphite');
      } else {
        assert.equal(flank(-.89,.57),'Recess');
        assert.equal(flank(-.394,.64),'Paint_rcfgt3');
      }
      ray.ray.origin.set(side*.35,2,2.1);
      ray.ray.direction.set(0,-1,0);
      const wing = ray.intersectObject<Part>(body)[0];
      assert.ok(Math.abs(wing.point.y - (id === 'hevo2' ? 1.139 : 1.268)) < .015, id);
      if (id === 'hevo2') {
        ray.ray.origin.z = 1.13;
        assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,'Graphite','engine cover louvres');
      }
    }
  }
});

test('edition geometry fits its bounds, clears the tread and exposes glass and all wrap regions', async () => {
  const models = new Map(EDITION_VEHICLES.map(v => [roadAssetPath(v), v]));
  for (const vehicle of models.values()) {
    const id = vehicle.edition!;
    const spec = roadSpec(vehicle)!;
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(scene, true);
    assert.ok(Math.abs(bounds.min.z + spec.nose) < .005 && Math.abs(bounds.max.z - spec.tail) < .005, id);
    assert.ok(Math.abs(bounds.max.y - spec.height) < .005 && Math.abs(bounds.min.y) < .001, id);
    const body = scene.getObjectByName(id + '_body')!;
    const parts = body.children as Part[];
    const materials = parts.map(m => m.material.name);
    assert.ok(materials.includes('Brake'), id);
    assert.ok(materials.includes(id === 'mustanggt3' ? 'Endurance lamps' : 'Daylight'), id);
    for (let i = 0; i < 4; i++) assert.ok(scene.getObjectByName(id + '_hub' + i), id);
    const uv = parts.find(m => m.material.name === 'Paint_' + id)!.geometry.getAttribute('uv');
    const rows = new Set<number>();
    for (let i = 0; i < uv.count; i++) {
      assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1, id);
      const y = 1664 * uv.getY(i);
      assert.ok(y >= 0 && y < 1664, id);
      if (y < 1536) rows.add(Math.floor(y / 512));
      else {
        // Side number and wing lettering share a column, as do the endplate
        // and bumper sponsor. Reject vertices that fall into the gutters.
        const x = 1536 * uv.getX(i);
        if (x < 258) {
          assert.ok(y <= 1612 || y >= 1621, id);
          rows.add(y < 1616 ? 3 : 8);
        } else if (x < 954) rows.add(4);
        else if (x < 1234) rows.add(5);
        else if (x < 1500) {
          assert.ok(y <= 1608 || y >= 1618, id);
          rows.add(y < 1613 ? 6 : 9);
        } else rows.add(7);
      }
    }
    // The LMGT3 uses two printed numbers and solid tricolour wing inlays.
    const panels = vehicle.id === 'm4lmgt3' ? [3,5] : vehicle.type === 'GT3' ? [3,4,5,6,7,8,9] : id === 'm4clubsport' ? [6] : [];
    assert.deepEqual(rows, new Set([0,1,2,...panels]), id);
    for (const a of [new THREE.Vector3(0,0,1), new THREE.Vector3(1,0,0), new THREE.Vector3(-1,0,0)]) {
      const ray = new THREE.Raycaster(driverSeat(vehicle).addScaledVector(a,-4),a,0,4);
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name, 'Tinted glass', id);
    }
    if (['fvision','fvision75','missionx','jaguarsv'].includes(id)) {
      // On a deeply scalloped bonnet a flat wheel tub can emerge from the paint.
      for (const side of [-1,1]) {
        for (const x of [.51,.55,.58]) {
          const down = new THREE.Raycaster(new THREE.Vector3(side*x,2,-spec.halfBase),new THREE.Vector3(0,-1,0));
          assert.equal(down.intersectObject<Part>(body)[0]?.object.material.name, 'Paint_' + id, id);
        }
      }
    }
    // Preserve the measured nose and windscreen profiles. Stay clear of the centre seam
    // and allow small changes in triangulation, vents and badges.
    const noseMm = new Map([
      ['ae86',689], ['senna',702], ['mustanggt3',792],
      ['r8lms',701], ['huracan',651], ['gt3r',614],
      ['m720gt3',613], ['z06gt3',636], ['hevo2',641], ['nismogt3',800],
    ]).get(id);
    const checkHeight = (z: number, mm: number, x = .035) => {
      const down = new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0));
      const hit = down.intersectObject(body)[0];
      assert.ok(hit && Math.abs(hit.point.y * 1000 - mm) < 15, id + ' height at z=' + z);
    };
    if (noseMm) checkHeight(-1.92, noseMm);
    if (id === 'mustanggt3') {
      // The Ford donor has a lower cowl and a longer fastback.
      checkHeight(-1.36,875);
      checkHeight(-.40,1060);
      checkHeight(.42,1275);
      checkHeight(1.40,1107);
      checkHeight(1.92,924);
    }
    if (id === 'r35zero') {
      checkHeight(-1,976);
      checkHeight(-.5,1163);
      checkHeight(.6,1343);
      checkHeight(1.3,1210);
    }
    if (id === 'm720gt3') checkHeight(-1.43, 737);
    if (id === 'z06gt3') {
      checkHeight(-.7, 1024);
      checkHeight(1.65, 926);
    }
    if (id === 'nismogt3') {
      checkHeight(-.7, 1064);
      assert.equal(spec.halfBase * 2000, 2817);
      assert.equal(spec.halfTrack * 2000, 1695);
    }
    // Fold both sides about the centreline and rotate the panel points into tyre space.
    for (const part of parts) {
      const pos = part.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const axle = pos.getZ(i) < 0 ? spec : vehicle.sports?.rearAxle ?? spec;
        const y = pos.getY(i) + spec.radius - axle.radius, z = Math.abs(pos.getZ(i)) - spec.halfBase;
        if (Math.abs(y) > axle.radius || Math.abs(z) > .51) continue;
        const x = Math.abs(pos.getX(i)) - axle.halfTrack;
        const limit = pos.getZ(i) < 0 ? 6 : 0;
        for (let j = -limit; j <= limit; j++) {
          const angle = j * .52 / 6, c = Math.cos(angle), s = Math.sin(angle);
          if (Math.abs(x*c + z*s) < axle.width * .465) {
            assert.ok(Math.hypot(y, z*c - x*s) > axle.radius - .006, id + ' ' + part.material.name);
          }
        }
      }
    }
    disposeObject(scene);
  }
});

// Measure the outer luminous edge, not the density of vertices. Clip the
// actual triangles in rear elevation at 10 mm intervals. Only continuous
// spans are sampled, leaving designed forks, turnarounds and gaps intact.
function checkRearGuides(id: string, brake: Part) {
  const spans: Record<string, [number, number][]> = {
    grgt3: [[125,755]],
    kz1r: [[491,541],[651,701]], exigegt3: [[491,539],[693,741]],
    xkrgt3: [[391,471],[571,861]], c7gt3r: [[442,506],[709,785]], scg003c: [[372,851]],
    venturigt3: [[567,707]],
    tlxgt: [[367,766]], b6gt3: [[367,787]],
    mcgt3: [[392,748]], slsgt3: [[349,777]], vipergt3r: [[390,774]],
    rs01: [[451,615],[625,773],[781,851]], f488gt3: [[731,831]], morgangt3: [[476,531]],
    bentleygt3: [[561,641],[671,821]],
    m4lmgt3: [[380,670]], amggt3: [[431,851]], gt3r: [[11,711],[721,751]],
    nismogt3: [[440,517],[678,776]], r8lms: [[409,796]], f296: [[511,781]],
    z06gt3: [[411,581],[651,811]], rcfgt3: [[391,731]],
    hevo2: [[404,463],[603,644],[785,824]], z4gt3: [[369,827]],
    m720gt3: [[391,781]], vantagegt3: [[11,301],[301,381],[381,531],[561,701],[701,831]], mustanggt3: [[701,751]],
  };
  // Use the fitted pods and guide sections. The Bentley bezel interrupts the two arcs.
  // On the Ford scan vertically along the outermost light.
  const vertical = id === 'mustanggt3';
  const pos = brake.geometry.getAttribute('position');
  const index = brake.geometry.getIndex()!;
  // Offset the sections by 1 mm to avoid coinciding with the mirror seam.
  const pitch = 10, offset = 1;
  const bin = (mm: number) => (mm - offset) / pitch;
  const edge = new Float64Array(Math.ceil(1100 / pitch)).fill(-Infinity);
  const pts = Array.from({ length: pos.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(brake.matrixWorld).multiplyScalar(1000));
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = pts[index.getX(i+j)], b = pts[index.getX(i+(j+1)%3)];
      if (Math.min(a.z,b.z) < 1500 || Math.min(a.y,b.y) < 460 || a.x < 0 || b.x < 0) continue;
      const start = vertical ? a.y : a.x, end = vertical ? b.y : b.x;
      if (end === start) continue;
      const h = vertical ? a.x : a.y, delta = (vertical ? b.x : b.y) - h;
      const first = Math.ceil(bin(Math.min(start,end)));
      const last = Math.min(edge.length,bin(Math.max(start,end)));
      for (let k = first; k < last; k++) {
        edge[k] = Math.max(edge[k],h + delta * (k*pitch+offset-start) / (end-start));
      }
    }
  }
  // Bound the deviation from the chord of the two neighbours. A round
  // GT-R ring and the Mustang elbow turn more sharply than the long strips.
  const circular = ['nismogt3','kz1r','exigegt3','f488gt3','morgangt3'];
  // Distinguish a single pod from the old two-pair template, and keep the
  // separate lenses clear where the housing turns around the outer ring.
  const darkSpans: Record<string, number[]> = {
    morgangt3: [681,711], exigegt3: [611], kz1r: [581], xkrgt3: [511,521],
    venturigt3: [461], c7gt3r: [601], f488gt3: [461,521],
  };
  for (const x of darkSpans[id] ?? []) {
    assert.equal(edge[bin(x)],-Infinity,id + ' unexpected brake lens at ' + x + ' mm');
  }
  assert.ok(spans[id]?.length, id + ' needs rear light inspection spans');
  for (const [lo,hi] of spans[id]) {
    const ring = circular.includes(id) || (id==='xkrgt3' && hi<500);
    const tolerance = vertical || ring ? 1.8 : .55;
    const line = edge.slice(Math.ceil(bin(lo)),Math.floor(bin(hi))+1);
    assert.ok(line.length >= 3 && line.every(Number.isFinite), id + ' gap in rear light at ' + lo + '–' + hi);
    for (let k = 1; k < line.length-1; k++) {
      const error = Math.abs(line[k]-(line[k-1]+line[k+1])*.5);
      assert.ok(error <= tolerance, id + ' rear light kink of ' + error + ' mm in span ' + lo);
    }
  }
}

// The wing can hide a timing number that looks clear in orthographic elevation.
// Probe the centre and both sides of each marking from the near chase camera.
function checkRearNumbers(id: string, body: THREE.Object3D, eye: THREE.Vector3) {
  const paint = (body.children as Part[]).find(m => m.material.name === 'Paint_' + id)!;
  const pos = paint.geometry.getAttribute('position'), uv = paint.geometry.getAttribute('uv');
  const p = new THREE.Vector3(), ray = new THREE.Raycaster();
  const index = paint.geometry.getIndex()!;
  // Sample inside triangles. Rays landing exactly on a shared vertex can
  // miss both neighbouring faces due to rounding at glTF seams.
  for (const [label, x, y] of [
    ['rear glass',128,1576], ['class plate',1094,1600],
  ] as const) {
    const seen = new Set<number>();
    for (let i = 0; i < index.count && seen.size < 3; i += 3) {
      const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
      const u = (uv.getX(a)+uv.getX(b)+uv.getX(c))*1536/3 - x;
      const v = (uv.getY(a)+uv.getY(b)+uv.getY(c))*1664/3 - y;
      const zone = Math.round(u/64);
      if (Math.abs(zone)>1 || Math.abs(u-zone*64)>14 || Math.abs(v)>12 || seen.has(zone)) continue;
      const target = new THREE.Vector3().fromBufferAttribute(pos,a)
        .add(p.fromBufferAttribute(pos,b)).add(p.fromBufferAttribute(pos,c))
        .multiplyScalar(1/3).applyMatrix4(paint.matrixWorld);
      if (Math.abs(target.x)>.25 || target.z<1) continue; // exclude the side windows
      ray.set(eye,p.copy(target).sub(eye).normalize());
      const hit = ray.intersectObject<Part>(body)[0];
      assert.ok(hit?.object === paint && hit.point.distanceTo(target) < .002,
        id + ' obscured ' + label + ' at ' + zone + ' by ' + hit?.object.material.name);
      seen.add(zone);
    }
    assert.equal(seen.size,3,id + ' missing ' + label);
  }
}

// The imported models have separate rain LEDs. A rectangular grid of
// rays would fall in the gaps on staggered rows. Probe each diode instead.
function checkRainDiodes(id: string, body: THREE.Object3D, brake: Part, eye: THREE.Vector3) {
  // Lens depth, then rows of height and lateral offsets, in mm.
  const leds: Record<string,[number,...number[][]]> = {
    mustanggt3:[2468,[567,10,31],[549,10,31],[531,10,31]],
    amggt3:[2294,[353,9,27],[335,9,27],[317,9,27]],
    gt3r:[2259,[448,11,34],[423,0,22],[398,11,34]],
    f296:[2276,[663,12,35],[634,0,23],[604,12,35]],
    m720gt3:[1972,[470,14],[458,0],[446,14],[434,0],[422,14],[410,0],[398,14]],
    z06gt3:[2220,[412,10,30],[378,10,30]],
    rcfgt3:[2345,[429,11,33],[408,11,33],[387,11,33]],
    vantagegt3:[2178,[451,12],[432,0],[414,12],[395,0],[377,12]],
  };
  const [z,...rows] = leds[id];
  const ray = new THREE.Raycaster();
  for (const [y,...offsets] of rows) for (const x of offsets) for (const side of [-1,1]) {
    const p = new THREE.Vector3(side*x+1,y,z).multiplyScalar(.001);
    ray.set(eye,p.clone().sub(eye).normalize());
    const hit = ray.intersectObject<Part>(body)[0];
    assert.ok(hit?.object===brake && hit.point.distanceTo(p)<.004,id+' obscured rain LED '+p.toArray());
  }
}

// Shoot from the close follow position, including both rims of each row.
function checkRainLight(id: string, body: THREE.Object3D, brake: Part, eye: THREE.Vector3) {
  const pos = brake.geometry.getAttribute('position');
  const box = new THREE.Box3(), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos,i).applyMatrix4(brake.matrixWorld);
    if (Math.abs(p.x) < .08 && p.z > 1.65 && (id==='m4lmgt3' ? p.y>.69 : p.y < .62)) box.expandByPoint(p);
  }
  assert.ok(!box.isEmpty(), id + ' missing rain light');
  const centre = box.getCenter(new THREE.Vector3());
  const ray = new THREE.Raycaster();
  // The LMGT3 has a 68 × 50 mm three-row lamp high on the boot.
  const compact = id === 'm4lmgt3';
  for (const x of compact ? [-.023,0,.023] : [-.058,0,.058]) {
    for (const y of compact ? [-.017,0,.017] : [-.021,-.015,-.009,.009,.015,.021]) {
      // Avoid the tiny opening at the pole of a domed diode.
      p.set(x+.001,centre.y+y,box.max.z);
      ray.set(eye,p.sub(eye).normalize());
      const first = ray.intersectObject<Part>(body)[0];
      assert.equal(first?.object.material.name,'Brake',id + ' rain light occluded at ' + x + ', ' + y);
    }
  }
}

function checkDiffuser(id: string, body: THREE.Object3D, tail: number, lift = 0) {
  // Read the trailing edge just above its lower face, below the bumper.
  // A detached fence or a second road-car floor should not interrupt the
  // sweep from the centre to the outer channels on either side.
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,0,-1),0,.3);
  let last = tail;
  for (let i = 0; i <= 12; i++) {
    const x = .002 + i * .045;
    const depths = [-1,1].map(side => {
      const height = id === 'gt3r' ? .154+.046*(x/.866)**2 : .078+lift+.043*(x/.74)**3;
      ray.ray.origin.set(side*x,height,tail+.1);
      const hit = ray.intersectObject<Part>(body)[0];
      assert.ok(hit, id + ' gap below diffuser at ' + side*x);
      return hit.point.z;
    });
    assert.ok(Math.abs(depths[0]-depths[1]) < .001, id + ' asymmetric diffuser at ' + x);
    assert.ok(depths[0] <= last+.002 && last-depths[0] < .032, id + ' step in diffuser at ' + x);
    last = depths[0];
  }
  assert.ok(tail-last > .025, id + ' missing upswept diffuser ends');
}

function checkExhaust(body: THREE.Object3D, vehicle: VehicleDefinition) {
  const spec = vehicle.sports!;
  const { exhaustX, exhaustY, exhaustInset, tail, sideExhaust } = spec;
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector3();
  for (const side of sideExhaust?.rightOnly ? [1] : [-1,1]) {
    // Check the perimeter as well as the centre for bodywork clipping the pipe.
    for (let j = 0; j <= 16; j++) {
      const a = j * Math.PI / 8, r = j === 16 ? 0 : .041;
      const y = exhaustY + r * Math.cos(a), offset = r * Math.sin(a);
      if (sideExhaust) {
        ray.set(point.set(side * 2, y, sideExhaust.z + offset), new THREE.Vector3(-side,0,0));
      } else {
        ray.set(point.set(side * exhaustX + offset, y, 3), new THREE.Vector3(0,0,-1));
      }
      const hit = ray.intersectObject<Part>(body)[0];
      assert.equal(hit?.object.material.name, 'Recess', vehicle.id + ' exhaust ' + j);
      const error = sideExhaust ? side * hit.point.x - exhaustX : hit.point.z - tail;
      assert.ok(Math.abs(error + exhaustInset + (vehicle.id.startsWith('m4') ? .12*offset : 0)) < .004, vehicle.id + ' bore depth ' + j);
    }
  }
}

test('GT3 side pipes match their boost jets across liveries', async () => {
  const models = ['xkrgt3','slsgt3','amggt3','bentleygt3','vantagegt3','m4gt3','m4gaha','m4clubsport','rcfgt3','nismogt3','mustanggt3'];
  const checked = new Set<string>();
  for (const vehicle of EDITION_VEHICLES) {
    const id = vehicle.edition!;
    if (!models.includes(id)) continue;
    const spec = vehicle.sports!;
    const flames = roadExhaust(spec);
    assert.deepEqual(flames.group.children.map(j => Math.sign(j.position.x)), [-1,1]);
    for (const jet of flames.group.children) {
      const side = Math.sign(jet.position.x);
      const direction = new THREE.Vector3(0,0,1).applyQuaternion(jet.quaternion);
      assert.ok(direction.x * side > .999);
      assert.ok(Math.abs(side * jet.position.x - (spec.exhaustX - spec.exhaustInset)) < .001);
      assert.equal(jet.position.y, spec.exhaustY);
      assert.equal(jet.position.z, spec.sideExhaust!.z);
      assert.ok(id === 'vantagegt3' || id === 'slsgt3' || id.startsWith('m4') ? jet.position.z < -.5 : jet.position.z > 0);
    }
    disposeObject(flames.group);
    if (checked.has(id)) continue;
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    checkExhaust(scene.getObjectByName(id + '_body')!,vehicle);
    disposeObject(scene);
    checked.add(id);
  }
  assert.equal(checked.size,models.length);
});

test('m4lmgt3 fits both feet to the boot and retains two separate carbon planes', async () => {
  const vehicle = getVehicle('m4lmgt3');
  assert.equal(roadAssetPath(vehicle), '/editions/m4lmgt3');
  assert.equal(vehicle.sports!.halfBase, getVehicle('m4gt3').sports!.halfBase);
  const { scene } = await model(vehicle);
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('m4gt3_body')!;
    const part = (name: string) => (body.children as Part[]).find(m => m.material.name === name)!;
    const wing = part('Satin carbon'), feet = part('Anodized uprights'), shell = part('Paint_m4gt3');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
    for (const side of [-1,1]) {
      // All four corners of each shoe sit just inside the curved metal.
      for (const x of [.49,.57]) for (const z of [1.98,2.085]) {
        ray.ray.origin.set(side*x,1.1,z);
        const hits = ray.intersectObject(feet);
        const deck = ray.intersectObject(shell)[0].point.y;
        assert.ok(hits.length >= 2 && hits[0].point.y > deck+.006, 'Missing base plate');
        const overlap = deck-hits[hits.length-1].point.y;
        assert.ok(overlap >= 0 && overlap < .006, 'Foot must touch the boot without sinking');
      }
      ray.ray.origin.set(side*.32,2,2.445);
      const planes = ray.intersectObject(wing);
      assert.equal(planes.length,4,'Expected a top and bottom skin on each plane');
      assert.ok(planes[1].point.y-planes[2].point.y > .01,'Slot between the blades');
      ray.ray.origin.set(side*1.038,2,2.37);
      assert.ok(ray.intersectObject(wing).length > 0,'Carbon endplate');
    }
    checkExhaust(body,vehicle);
  } finally {
    disposeObject(scene);
  }
});

test('narrow, wide, slotted and top-mounted GT wings retain paired pylons and open centres', async () => {
  // Inspect both webs below the foil, above the deck and inside the endplates.
  // A universal pair of posts at half a metre must not pass for these cars.
  for (const [id, halfSpacing] of [
    ['gt3r',.465], ['c7gt3r',.374], ['scg003c',.719], ['rs01',.379],
    ['exigegt3',.561], ['grgt3',.594], ['morgangt3',.518],
  ] as const) {
    const vehicle = getVehicle(id === 'gt3r' ? 'gt3rpinky' : id);
    const { height, tail } = vehicle.sports!;
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1),0,.77);
    for (const side of [-1,1]) {
      ray.ray.origin.set(side*halfSpacing,height-.173,tail+.01);
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name,'Graphite',id + ' missing wing support');
      ray.ray.origin.x = side*(halfSpacing-.086);
      assert.equal(ray.intersectObject(body).length,0,id + ' filled space under wing');
    }
    disposeObject(scene);
  }
});

// One test per unique chassis so imported models can be checked individually.
const gt3Chassis = new Map(EDITION_VEHICLES.filter(v => v.type === 'GT3').map(v => [roadAssetPath(v),v]));
for (const vehicle of gt3Chassis.values()) {
  test('GT3 light guides, race numbers, rain lights and exhaust bores on '+vehicle.edition, async t => {
    const point = new THREE.Vector3();
    const id = vehicle.edition!;
    const { tail } = vehicle.sports!;
    const { scene } = await model(vehicle);
    t.after(()=>disposeObject(scene));
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const ray = new THREE.Raycaster();
    // Tail measures the wing on cars whose endplates overhang the diffuser.
    const g82 = id === 'm4gt3' || id === 'm4gaha';
    const overhang = id === 'mustanggt3' ? .1 : 0;
    if (g82) {
      // The imported diffuser has straight, upswept longitudinal channels.
      for (const x of [-.51,-.21,0,.21,.51]) {
        for (const [z,y] of [[2,.137],[2.15,.174],[2.34,.226]]) {
          ray.set(point.set(x,-.1,z),new THREE.Vector3(0,1,0));
          const floor = ray.intersectObject<Part>(body)[0];
          assert.equal(floor?.object.material.name,'Graphite','LMGT3 diffuser channel');
          assert.ok(Math.abs(floor.point.y-y)<.003,'LMGT3 diffuser height');
        }
      }
    } else if (body.userData.sartheGT3) {
      // Check the floor and both intermediate channels, clear of the fins.
      // Each row gives floor heights in mm at successive distances from the wing.
      const stations: Record<string,number[]> = {
        mustanggt3:[126,185,237], amggt3:[74,137,198], gt3r:[53,88,130], f296:[107,173,230],
        m720gt3:[40,92,160], z06gt3:[61,105,150], rcfgt3:[105,180,249], vantagegt3:[40,93,140],
      };
      for (const x of [-.26,.26]) for (const [i,d] of [.64,.44,.28].entries()) {
        ray.set(point.set(x,-.1,tail-d),new THREE.Vector3(0,1,0));
        const floor=ray.intersectObject<Part>(body)[0];
        assert.equal(floor?.object.material.name,'Graphite',id+' diffuser channel');
        assert.ok(Math.abs(floor.point.y*1000-stations[id][i])<3,id+' diffuser height');
      }
    } else checkDiffuser(id,body,tail-overhang);
    checkExhaust(body,vehicle);
    const eye = new THREE.Vector3();
    frameVehicleFollow(vehicle,true,16/9,1,{ x: 0, z: 0 },0,0,-1,eye,new THREE.Vector3());
    // Compare the actual light pipes in axle coordinates. A kink inside a
    // guide need not change its bounds. Ignore duplicate glTF seam vertices.
    const left = new Map<string, THREE.Vector3[]>();
    const wrapsAround = ['amggt3','f296','r8lms','m720gt3','rcfgt3','vantagegt3','z4gt3','z06gt3','xkrgt3'].includes(id);
    for (const side of [-1,1]) {
      for (const end of [-1,1]) {
        const name = end > 0 ? 'Brake' : id === 'mustanggt3' ? 'Endurance lamps' : 'Daylight';
        const part = (body.children as Part[]).find(m => m.material.name === name)!;
        if (end > 0 && side > 0) {
          const lightId = g82 ? 'm4lmgt3' : id;
          checkRearGuides(lightId,part);
          if (body.userData.sartheGT3) checkRainDiodes(id,body,part,eye);
          else checkRainLight(lightId,body,part,eye);
          checkRearNumbers(id,body,eye);
        }
        const pos = part.geometry.getAttribute('position');
        const samples = [];
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld);
          // Exclude centre rain lights, lower fog lights and wheel details.
          if (side*point.x > .33 && end*point.z > 1.52 && point.y > .36) samples.push(point.clone());
        }
        assert.ok(samples.length > 0, id + ' missing ' + name);
        if (side < 0) {
          left.set(name, samples.map(p => new THREE.Vector3(-p.x,p.y,p.z)));
        } else {
          const mirror = left.get(name)!;
          const matches = (a: THREE.Vector3[], b: THREE.Vector3[]) =>
            a.every(p => b.some(q => p.distanceToSquared(q) < .001 ** 2));
          assert.ok(matches(mirror,samples) && matches(samples,mirror), id + ' asymmetric ' + name);
        }
        // A single exposed LED can hide a buried outer corner. Probe the
        // inboard and outboard thirds independently, leaving the gap between
        // separate lamps (e.g. GT-R) unconstrained.
        const widths = samples.map(p => side*p.x);
        const inner = Math.min(...widths), outer = Math.max(...widths);
        if (end > 0 && wrapsAround) {
          // A flat lamp can look correct from behind but disappear in profile.
          // The side return should have visible red glass at two distinct depths.
          // The imported tail strips turn at different depths. Probe two
          // stations on the exposed arc, outside the end of each black bezel.
          const arcs: Record<string,[number,number,number]> = {
            f296:[.55,0,.026], m720gt3:[.55,.02,.05], z06gt3:[.16,.03,.06],
            rcfgt3:[.16,.08,.13], vantagegt3:[.16,.006,.03],
          };
          const [slope,start,endArc] = arcs[id] ?? [.16,0,.045];
          const direction = new THREE.Vector3(-side,0,-slope).normalize();
          const edge = samples.filter(p => p.x*side > outer-.045);
          const tip = Math.min(...edge.map(p => p.z));
          for (const offset of [start,endArc]) {
            const seen = edge.some(p => {
              if (Math.abs(p.z-tip-offset) > .012) return false;
              ray.set(point.copy(p).addScaledVector(direction,-1),direction);
              const hit = ray.intersectObject<Part>(body)[0];
              return hit?.object === part && Math.abs(hit.distance-1) < .012;
            });
            assert.ok(seen, id + ' hidden rear quarter light on side ' + side + ' at ' + offset);
          }
        }
        const third = (outer-inner)/3;
        for (const edge of ['inner','outer']) {
          const band = samples.filter((_,i) => edge === 'inner'
            ? widths[i] <= inner + third : widths[i] >= outer - third);
          const stride = Math.max(1,Math.floor(band.length/24));
          const visible = band.some((target,i) => {
            if (i % stride !== 0) return false;
            if (end > 0) point.copy(eye);
            else point.set(target.x,target.y+.12,3*end);
            ray.set(point,target.clone().sub(point).normalize());
            return ray.intersectObject<Part>(body)[0]?.object === part;
          });
          assert.ok(visible, id + ' obscured ' + edge + ' ' + name + ' on side ' + side);
        }
      }
    }
  });
}

test('new competition wraps share the correct chassis, and the road versions remain distinct', () => {
  const variants = {
    gt3r: ['gt3rbox','gt3racid','gt3r75','gt3rtempo','gt3rrex','gt3rworks'],
    m4gt3: ['m4panther','m4gt388','m4helix','m4robo','m4works'],
    r8lms: ['r8rowe','r8snap','r8cat','r8sport15'], f296: ['f296piloti','f296win','f296shell'],
    hevo2: ['hgold','hart','hwar','hpertamina'], nismogt3: ['nismo23','nismosilver'],
    amggt3: ['amgcamo','amg711','amgpudding','amgredsuns','amgpetronas'],
    z06gt3: ['z06gt3'], rcfgt3: ['rcfgt3'], m720gt3: ['m720gt3','m720gulf','m720evo03'],
    vantagegt3: ['vantagegt3','vantageheritage'], bentleygt3: ['bentleygt3'],
  };
  for (const [car, ids] of Object.entries(variants)) for (const id of ids) {
    const vehicle = getVehicle(id);
    assert.equal(vehicle.type, 'GT3');
    assert.equal(vehicle.edition, car);
    assert.equal(roadAssetPath(vehicle), '/editions/' + car);
  }
  assert.notEqual(roadAssetPath(getVehicle('m4gt388')), roadAssetPath(getVehicle('m4clubsport')));
});

test('all BMW M4 liveries retain the complete LMGT3 shell, wheel rig and double wing', async () => {
  const cars = [getVehicle('m4'),...EDITION_VEHICLES.filter(v => v.name.includes(' M4'))];
  assert.equal(cars.length,12);
  const reference = await model(getVehicle('m4lmgt3'));
  const original = reference.scene.getObjectByName('m4gt3_body')!;
  // Artwork may add vertices or split UV seams. Compare every triangle in
  // draw order, including the exact positions of the two blades and mounts.
  function fingerprint(mesh: Part, triangles?: number, outsideQuarter=false) {
    const {index,attributes:{position}} = mesh.geometry;
    const count = triangles ? triangles*3 : index!.count;
    assert.ok(index!.count >= count,mesh.material.name);
    const xyz = new Float32Array(count*3);
    let cursor=0;
    for (let i=0;i<count;i+=3) {
      const face = [index!.getX(i),index!.getX(i+1),index!.getX(i+2)];
      // The solid rear panel and filler cap differ only on road/club cars.
      // Check the rest of those same batches against the racing donor.
      if (outsideQuarter && face.some(k=>Math.abs(position.getX(k))>.55 &&
        position.getZ(k)>.55 && position.getZ(k)<1.41 &&
        position.getY(k)>.5 && position.getY(k)<.87)) continue;
      for (const k of face) {
        xyz[cursor++]=position.getX(k);
        xyz[cursor++]=position.getY(k);
        xyz[cursor++]=position.getZ(k);
      }
    }
    return createHash('sha256').update(xyz.subarray(0,cursor)).digest('hex');
  }
  const glassCount = (original.children as Part[]).find(m => m.material.name==='Tinted glass')!.geometry.index!.count;
  const parts = (body: THREE.Object3D) => new Map((body.children as Part[]).map(m => {
    const paint = m.material.name.startsWith('Paint_');
    if (m.material.name==='Tinted glass') {
      // The road and club models add two fixed rear panes after the shared glass.
      const hasQuarter = body.name==='m4_body' || body.name==='m4clubsport_body';
      const count = m.geometry.index!.count;
      assert.ok(hasQuarter ? count>glassCount : count===glassCount,body.name);
      return [m.material.name,fingerprint(m,glassCount/3)];
    }
    return [paint ? 'shell' : m.material.name,fingerprint(m,paint ? 26692 : undefined)];
  }));
  const expected = parts(original);
  for (const key of ['shell','Tinted glass','Satin carbon','Anodized uprights','Titanium fasteners','Sky','Blue','Red']) {
    assert.ok(expected.has(key),key);
  }
  for (const car of cars) {
    const id = car.edition ?? car.id;
    const {scene} = await model(car);
    try {
      scene.updateMatrixWorld(true);
      const body = scene.getObjectByName(id+'_body')!;
      assert.equal(body.userData.source,'SartheAtlas M4 LMGT3 Evo',car.id);
      assert.ok(body.position.equals(original.position),car.id);
      const actual = parts(body);
      for (const [name,hash] of expected) {
        if ((id==='m4' && ['Graphite','Forged','Recess'].includes(name)) ||
            (id==='m4clubsport' && name==='Recess')) {
          const outside = (o: THREE.Object3D) => fingerprint(
            (o.children as Part[]).find(m=>m.material.name===name)!,undefined,true);
          assert.equal(outside(body),outside(original),car.id+' '+name);
        } else assert.equal(actual.get(name),hash,car.id+' '+name);
      }
      const spec = car.sports!;
      assert.equal(spec.halfBase,1.4585);
      assert.equal(spec.halfTrack,.854);
      for (let i=0;i<4;i++) {
        const hub = scene.getObjectByName(id+'_hub'+i)!;
        const centre = new THREE.Vector3(i%2 ? spec.halfTrack : -spec.halfTrack,spec.radius,i<2 ? -spec.halfBase : spec.halfBase);
        assert.ok(hub.position.distanceTo(centre)<.0001,car.id+' wheel '+i);
        assert.ok(scene.getObjectByName(id+'_caliper'+i),car.id);
      }
    } finally { disposeObject(scene); }
  }
  disposeObject(reference.scene);
});

test('GAHA has a separate M4 body with a passenger-side windscreen number and a full-span wing print', async () => {
  const car = getVehicle('m4gaha');
  assert.equal(roadAssetPath(car), '/editions/m4gaha');
  assert.notEqual(roadAssetPath(car), roadAssetPath(getVehicle('m4gt3')));
  const { scene } = await model(car);
  const body = scene.getObjectByName('m4gaha_body')!;
  const parts = body.children as Part[];
  const paint = parts.find(p => p.material.name === 'Paint_m4gaha')!;
  const { position, uv } = paint.geometry.attributes;
  const number = new THREE.Box3(), wing = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (uv.getX(i)*1536 > 251) continue;
    const row = uv.getY(i)*1664;
    point.fromBufferAttribute(position,i).add(body.position);
    if (row > 1539 && row < 1612 && point.z < 0) number.expandByPoint(point);
    if (row > 1621 && point.z > 2) wing.expandByPoint(point);
  }
  assert.ok(!number.isEmpty() && number.min.x > .4 && number.min.y > 1);
  assert.ok(wing.min.x < -.9 && wing.max.x > .9);
  assert.ok(parts.some(p => p.material.name === 'Tow strap'));
  disposeObject(scene);
});

test('R8 side views expose the headlights and separate the short window and intake blades', async () => {
  const vehicle = getVehicle('r8sport15');
  assert.equal(roadAssetPath(vehicle), roadAssetPath(getVehicle('r8lms')));
  const { scene } = await model(vehicle);
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('r8lms_body')!;
  const ray = new THREE.Raycaster();
  for (const side of [-1,1]) {
    ray.ray.direction.set(-side,0,0);
    for (const [z,y,material] of [
      [-2.072,.535,'Smoked'], [-1.97,.565,'Smoked'],
      [-.591,.946,'Tinted glass'], [.41,1.015,'Tinted glass'], [.677,.968,'Graphite'],
      [.454,.677,'Paint_r8lms'], [.516,.432,'Graphite'], [.79,.513,'Graphite'],
    ] as const) {
      ray.ray.origin.set(2*side,y,z);
      const hit = ray.intersectObject<Part>(body)[0];
      assert.equal(hit?.object.material.name, material, `R8 side ${side}, z=${z}, y=${y}`);
    }
  }
  disposeObject(scene);
});

test('296 GT3 has a short side window, uninterrupted dragon artwork and raised rear shoulders', async () => {
  const { scene } = await model(getVehicle('f296oro'));
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('f296_body')!;
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      function flank(z: number, y: number) {
        ray.ray.origin.set(2*side,y,z);
        ray.ray.direction.set(-side,0,0);
        return ray.intersectObject<Part>(body)[0];
      }
      assert.equal(flank(-.49,.906).object.material.name,'Tinted glass');
      assert.equal(flank(.17,.94).object.material.name,'Tinted glass');
      assert.equal(flank(.58,.94).object.material.name,'Paint_f296');
      assert.equal(flank(.1,.12).object.material.name,'Paint_f296');
      // The old protruding inlet obscured the graphic below the buttress.
      for (const [z,y] of [[.52,.551],[.68,.615],[.76,.65]]) {
        assert.equal(flank(z,y).object.material.name,'Paint_f296');
      }
      ray.ray.origin.set(.85*side,2,1.38);
      ray.ray.direction.set(0,-1,0);
      const crown = ray.intersectObject<Part>(body)[0];
      assert.equal(crown.object.material.name,'Paint_f296');
      assert.ok(crown.point.y > .925 && crown.point.y < .96);
    }
  } finally {
    disposeObject(scene);
  }
});

test('C8 and 720S separate their side intakes from the door artwork and quarter glass', async t => {
  for (const id of ['z06gt3','m720gt3']) {
    const { scene } = await model(getVehicle(id));
    t.after(() => disposeObject(scene));
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id+'_body')!;
    for (const side of [-1,1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
      function panel(z: number,y: number) {
        ray.ray.origin.set(side*2,y,z);
        return ray.intersectObject<Part>(body)[0];
      }
      // The C8 scoop is behind the door. The 720S feeds its duct
      // through the front fender, ahead of the fixed quarter window.
      const corvette = id==='z06gt3';
      assert.equal(panel(.405,.906).object.material.name,corvette ? 'Recess' : 'Tinted glass');
      const inlet = panel(corvette ? .46 : -.32,.52);
      const blade = panel(corvette ? .495 : -.32,corvette ? .52 : .65);
      assert.equal(inlet.object.material.name,corvette ? 'Recess' : 'Paint_m720gt3',id);
      assert.ok(Math.abs(blade.point.x)>Math.abs(inlet.point.x)+.06,id+' intake depth');
      // Both sides of the main sponsor must stay on the original flank UVs.
      for (const z of [-.32,-.18,0,.17,.29]) {
        const hit = panel(z,.482);
        assert.equal(hit.object.material.name,'Paint_'+id,id+' artwork at '+z);
        assert.equal(Math.floor(hit.uv!.y*1664/512),side<0 ? 0 : 1);
      }
    }
  }
});

test('GT3 door numbers stay on visible paint on both doors, clear of the side intakes', async () => {
  // Panel centres on the 1000 × 300 flank artwork, including the mirrored island.
  for (const [id,x,y] of [
    ['gt3rworks',399,184], ['amgpetronas',446,179], ['r8sport15',398,181], ['z4gt3',619,156],
    ['f296oro',376,167], ['f296shell',411,182], ['hpertamina',414,186], ['m4works',403,181], ['m4pixel',362,187], ['m4clubsport',407,176],
    ['m720evo03',378,189], ['m720gt3',396,190], ['m720gulf',592,208], ['z06gt3',442,171],
    ['bentleygt3',403,181], ['vantageheritage',507,177],
    ['nismosilver',417,177], ['gt3rpinky',429,176], ['amgbull3',444,178],
    ['r8azure',405,181], ['m4blue33',399,193], ['m4gaha',371,187], ['mustanggt3',414,162], ['mustang64',427,178],
    ['vantageamr',603,179],
    ['kz1r',412,176], ['exigegt3',448,184], ['venturigt3',438,178],
    ['tlxgt',418,186], ['mcgt3',394,179],
    ['vipergt3r',489,176], ['rs01',661,164], ['f488gt3',401,184],
  ] as const) {
    const vehicle = getVehicle(id);
    const { nose,tail,roofHeight,height } = vehicle.sports!;
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      ray.ray.direction.set(-side,0,0);
      for (const dx of [-24,0,24]) for (const dy of [-14,0,14]) {
        const u = (x+dx)/1000, v = (y+dy)/300;
        // Existing M4 artwork retains the UV dimensions of the original wrap.
        if (id.startsWith('m4')) ray.ray.origin.set(side*2,1.433*(1-v),u*4.942-2.346);
        else ray.ray.origin.set(side*2,(roofHeight ?? height)*(1-v),u*(nose+tail)-nose);
        const hit = ray.intersectObject<Part>(body)[0];
        assert.equal(hit?.object.material.name, 'Paint_'+vehicle.edition, id+' at '+[side,dx,dy]);
        assert.ok(Math.abs(hit.uv!.x-(side < 0 ? u : 1-u)) < .005, id+' mirrored number');
        assert.ok(Math.abs(hit.uv!.y*1664/512-v-(side > 0 ? 1 : 0)) < .01, id+' number height');
      }
    }
    disposeObject(scene);
  }
});

test('only the pink 77 shows the teeth on the shared Porsche intake', async t => {
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => new THREE.Texture());
  for (const id of ['gt3rpinky','gt3rsakura']) {
    const vehicle = getVehicle(id);
    const asset = await model(vehicle);
    const load = t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
    const car = new RoadCar(vehicle);
    new THREE.Group().add(car.group);
    await new Promise(resolve => setImmediate(resolve));
    load.mock.restore();
    const body = car.group.getObjectByName('gt3r_body')!;
    const teeth = (body.children as Part[]).find(m => m.material.name === 'Pinky teeth');
    assert.equal(teeth?.visible, id === 'gt3rpinky');
    disposeObject(car.group);
  }
});

test('wrap loading is atomic, releases late textures and skips ghosts', async t => {
  const vehicle = getVehicle('amgrowe');
  const root = new THREE.Group();
  const next = () => new Promise(resolve => setImmediate(resolve));
  let gltf = await model(vehicle);
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  let finish: (texture: THREE.Texture) => void;
  const loader = t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', (url: string) => {
    assert.equal(url, '/editions/amgrowe.webp');
    return new Promise<THREE.Texture>(resolve => { finish = resolve; });
  });
  for (const discard of [true, false]) {
    const car = new RoadCar(vehicle);
    root.add(car.group);
    await next();
    assert.equal(car.needsPaint, false);
    assert.equal(car.wheels[0].children.length, 0);
    const texture = new THREE.Texture();
    const dispose = t.mock.method(texture, 'dispose');
    if (discard) car.group.removeFromParent();
    finish!(texture);
    await next();
    assert.equal(dispose.mock.callCount(), Number(discard));
    assert.equal(car.needsPaint, !discard);
    if (!discard) {
      const body = car.group.getObjectByName('amggt3_body')!;
      const mesh = (body.children as Part[]).find(m => m.material.name === 'Paint_amggt3')!;
      assert.equal(mesh.material.map, texture);
      assert.equal(texture.flipY, false);
      assert.equal(texture.colorSpace, THREE.SRGBColorSpace);
    }
    disposeObject(car.group);
    gltf = await model(vehicle);
  }
  const ghost = new RoadCar(vehicle, new THREE.MeshBasicMaterial());
  root.add(ghost.group);
  await next();
  assert.equal(ghost.needsPaint, true);
  assert.equal(loader.mock.callCount(), 2);
  disposeObject(ghost.group);
});

test('KITE stock and all three wraps share one central jet', () => {
  for (const id of ['kite', 'kitemiami', 'kitevegas', 'kitepeach']) {
    const flames = roadExhaust(getVehicle(id).racer!);
    assert.equal(flames.group.children.length, 1);
    const pos = flames.group.children[0].position;
    assert.ok(pos.distanceTo(new THREE.Vector3(0, .525, 2.206)) < .0001);
    disposeObject(flames.group);
  }
});

test('KITE specials share the original rig and project paint on both sides and top', async t => {
  const kite = getVehicle('kite');
  const loaded = await model(kite);
  const root = new THREE.Group();
  const texture = new THREE.Texture();
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => loaded);
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async (url: string) => {
    assert.equal(url, '/editions/kitemiami.webp');
    return texture;
  });
  for (const id of ['kitemiami', 'kitevegas', 'kitepeach']) {
    const wrap = getVehicle(id);
    assert.equal(wrap.id, id);
    assert.equal(roadAssetPath(wrap), roadAssetPath(kite));
    assert.deepEqual(driverSeat(wrap), driverSeat(kite));
    assert.equal(wrap.grip, kite.grip);
  }
  const car = new RoadCar(getVehicle('kitemiami'));
  root.add(car.group);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(car.loadError, false);
  const paint = (root.getObjectByName('kite_body')!.children as Part[])
    .find(mesh => mesh.material.name === 'Paint_kite')!;
  const digits = (root.getObjectByName('kite_body')!.children as Part[])
    .find(mesh => mesh.material.name === 'Stock 09')!;
  assert.equal(digits.visible, false);
  assert.equal(paint.material.map, texture);
  assert.equal(paint.material.color.getHex(), 0xffffff);
  const uv = paint.geometry.getAttribute('uv'), islands = new Set<number>();
  for (let i = 0; i < uv.count; i++) {
    assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1);
    assert.ok(uv.getY(i) >= 0 && uv.getY(i) <= 1);
    const island = Math.floor(uv.getY(i) * 1664 / 512);
    assert.equal(island, Math.floor(uv.getY(i - i % 3) * 1664 / 512));
    islands.add(island);
  }
  assert.deepEqual(islands, new Set([0,1,2,3]));
  disposeObject(root);
});

test('rear graphics stay on the fascia and clear the flank artwork', async () => {
  for (const id of ['gt3rbox','m4panther','amg711','f296win','hwar','m720gulf','su7evar']) {
    const car = getVehicle(id);
    const { scene } = await model(car);
    const mesh = (scene.getObjectByName(car.edition + '_body')!.children as Part[])
      .find(child => child.material.name === 'Paint_' + car.edition)!;
    const uv = mesh.geometry.getAttribute('uv'), pos = mesh.geometry.getAttribute('position');
    const regions = new Set<number>();
    const faces = mesh.geometry.index!;
    for (let i = 0; i < faces.count; i += 3) {
      let count = 0;
      for (let j = 0; j < 3; j++) {
        const k = faces.getX(i+j), x = 1536*uv.getX(k), y = 1664*uv.getY(k);
        if (x >= 400 || y >= 132) continue;
        assert.ok(pos.getZ(k) > roadSpec(car)!.halfBase, id + ' rear print on front');
        regions.add(Math.floor(x / 100));
        count++;
      }
      assert.ok(count === 0 || count === 3, id + ' triangle across UV seam');
    }
    assert.deepEqual(regions, new Set([0,1,2,3]), id);
    disposeObject(scene);
  }
});

test('edition accents reach all four wheels and running lights without tinting the brake LEDs', async t => {
  for (const [id, rim, lights] of [
    ['m4pixel',0x28283a,0xffe245],
    ['m4works',0x191b20,undefined], ['m4panther',0xe956a3,0xff67c4], ['gt3racid',0xb4d514,0xd6ff21], ['m4gaha',0x17191b,0xbc27ff],
  ] as const) {
    const car = getVehicle(id), loaded = await model(car);
    const parts: Part[] = [];
    loaded.scene.traverse(o => { if (o instanceof THREE.Mesh) parts.push(o as Part); });
    const brake = parts.find(o => o.material.name === 'Brake')!.material;
    const original = brake.emissive.clone();
    t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => loaded);
    t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => new THREE.Texture());
    const root = new THREE.Group(), road = new RoadCar(car);
    root.add(road.group);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(road.loadError, false);
    const rims = parts.filter(o => o.material.name === 'Carbon rim');
    assert.equal(rims.length,4);
    for (const mesh of rims) assert.equal(mesh.material.color.getHex(),rim);
    if (id==='m4works') {
      const calipers = parts.filter(o => o.material.name.startsWith('Ceramic caliper'));
      assert.equal(calipers.length,4);
      for (const mesh of calipers) assert.equal(mesh.material.color.getHex(),0xc99948);
    } else assert.equal(parts.find(o => o.material.name === 'Daylight')!.material.emissive.getHex(),lights);
    assert.ok(brake.emissive.equals(original));
    disposeObject(root);
    t.mock.restoreAll();
  }
});
