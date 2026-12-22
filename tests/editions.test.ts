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

test('SU7 Ultra wing clears the boot and both pairs of Bugatti outlets face rearward', async () => {
  const { scene: ultra } = await model(getVehicle('su7ultra'));
  const { scene: bugatti } = await model(getVehicle('bugattivgt'));
  ultra.updateMatrixWorld(true);
  bugatti.updateMatrixWorld(true);
  try {
    for (const side of [-1, 1]) {
      const above = new THREE.Raycaster(new THREE.Vector3(side*.65,2,2.31),new THREE.Vector3(0,-1,0));
      const wing = above.intersectObject<Part>(ultra)[0];
      assert.ok(wing && wing.point.y > 1.16 && wing.object.material.name === 'Graphite');
      const gap = new THREE.Raycaster(new THREE.Vector3(side*.65,1.086,3),new THREE.Vector3(0,0,-1),0,.86);
      assert.equal(gap.intersectObject(ultra).length, 0);
      for (const x of [.07,.21]) {
        const rear = new THREE.Raycaster(new THREE.Vector3(side*x,.266,3),new THREE.Vector3(0,0,-1));
        assert.equal(rear.intersectObject<Part>(bugatti)[0]?.object.material.name, 'Recess');
        rear.ray.origin.x += side*.053;
        assert.equal(rear.intersectObject<Part>(bugatti)[0]?.object.material.name, 'Polished chrome');
      }
    }
  } finally {
    disposeObject(ultra);
    disposeObject(bugatti);
  }
});

test('Valkyrie has two nine-cell lamps and Ferrari Vision has a continuous brake strip', async () => {
  for (const id of ['valkyrie', 'fvision', 'fvision75']) {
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
        if (id === 'valkyrie') {
          for (const y of [.482,.522,.562]) {
            for (const x of [.67,.75,.83]) assert.ok(brake(side*x,y), 'cell at ' + side*x + ', ' + y);
            for (const x of [.71,.79]) assert.ok(!brake(side*x,y), 'gap at ' + side*x + ', ' + y);
          }
        } else {
          for (const x of [.01,.21,.42,.61,.78,.91,.997,1.026]) assert.ok(brake(side*x,.644), 'strip at ' + side*x);
          const top = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
          for (const z of [-.98,-.927,-.862]) {
            top.ray.origin.set(side*.49,2,z);
            assert.equal(top.intersectObject<Part>(body)[0]?.object.material.name, 'Paint_' + id, id + ' dashboard');
          }
        }
      }
    } finally {
      disposeObject(scene);
    }
  }
});

test('silver single-seater keeps both light guides clear and its aero surfaces within the specified width', async () => {
  const vehicle = getVehicle('mclarenvgt');
  const { scene } = await model(vehicle);
  scene.updateMatrixWorld(true);
  try {
    const body = scene.getObjectByName('mclarenvgt_body')!;
    const bounds = new THREE.Box3().setFromObject(body, true);
    const ray = new THREE.Raycaster();
    for (const side of [-1, 1]) {
      assert.ok((side < 0 ? -bounds.min.x : bounds.max.x) <= vehicle.sports!.bodyWidth / 2 + .001);
      for (const [x,y] of [[.451,.414],[.54,.419],[.625,.43]]) {
        ray.set(new THREE.Vector3(side*x,y,-3), new THREE.Vector3(0,0,1));
        assert.equal(ray.intersectObject<Part>(body)[0].object.material.name, 'Daylight');
      }
      for (const [x,y] of [[.227,.616],[.466,.62],[.634,.638],[.744,.663]]) {
        ray.set(new THREE.Vector3(side*x,y,3), new THREE.Vector3(0,0,-1));
        assert.equal(ray.intersectObject<Part>(body)[0].object.material.name, 'Brake');
      }
    }
  } finally {
    disposeObject(scene);
  }
});

test('show cars keep clear exhaust bores, central Ferrari seats and separate Mission X lenses', async () => {
  const rear = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1));
  for (const id of ['fvision','fvision75','corvettecxr','missionx','mclarenvgt']) {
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
  assert.notEqual(roadAssetPath(getVehicle('tomahawkx')), roadAssetPath(getVehicle('tomahawkr')));
});

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
test('coupe meshes and mounted wheels match the millimetre targets in vehicle-dimensions.md', async t => {
  const r35 = { shape: [4710,1895,1370,2780,940,990], front: [1590,255,712], rear: [1600,285,707.5] };
  const targets = {
    gtr: r35, r35zero: r35,
    gt3rs: { shape: [4572,1900,1322,2457,1021.5,1093.5], front: [1630,275,700.5], rear: [1582,335,734.4] },
    brzstars:   { shape: [4265,1775,1310,2575,860,830],  front: [1520,215,629.2], rear: [1550,215,629.2] },
    suprasanyo: { shape: [4379,1854,1299,2470,958,951],  front: [1594,255,661.1], rear: [1589,275,675.1] },
    // GT500 track and overhang split are fit targets, not factory measurements.
    supradenso: { shape: [4955,1950,1150,2750,1050,1155], front: [1620,300,680], rear: [1590,330,710] },
  };
  assert.notEqual(roadAssetPath(getVehicle('suprasanyo')),roadAssetPath(getVehicle('supradenso')));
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

test('911 GT3 four-point running lights sit flush with the curved lenses', async () => {
  for (const [id, centre, spacing, z] of [
    ['gt3rconspit', .664, .065, -1.7445], ['gt3rsmist', .620, .062, -1.7205],
  ] as const) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    for (const side of [-1,1]) {
      for (const x of [centre-spacing,centre+spacing]) {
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

test('GT3 R and RS have a continuous sill, exposed quarter glass and raised tail lights', async () => {
  for (const id of ['gt3rconspit','gt3rsmist']) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    const paint = 'Paint_' + vehicle.edition;
    for (const side of [-1,1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
      for (const [z,y,finish] of [
        [-1.84,.312,paint], [-1.128,.79,'Recess'],
        [-.595,.222,paint], [-.52,.215,paint], [-.365,.219,paint], [-.5,.16,'Graphite'],
        [1.1,.968,'Tinted glass'], [1.15,.995,'Tinted glass'], [1.088,.929,paint],
        [1.6,.835,paint], [1.91,.738,'Garnet lens'], [2,.739,'Brake'], [1.93,.675,paint],
        [2.05,.739,'Brake'], [2.10,.739,'Brake'], [2.18,.739,'Brake'],
      ] as const) {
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
    assert.ok(lowest > .12 && lowest < .145, id+' rear floor height '+lowest);
    disposeObject(scene);
  }
});

test('coupe lenses wrap onto both wings without the body covering the light guides', async () => {
  // Longitudinal stations on the flanks, clear of the end faces.
  for (const [id, frontZ, frontY, rearZ, rearY] of [
    ['brzstars', -1.735, .580, 1.790, .785],
    ['suprasanyo', -1.780, .545, 1.840, .775],
    ['supradenso', -1.940, .540, 2.140, .715],
  ] as const) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    for (const side of [-1,1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-side,0,0));
      const surface = (z: number, y: number) => {
        ray.ray.origin.set(2*side,y,z);
        return ray.intersectObject<Part>(body)[0]?.object.material.name;
      };
      assert.equal(surface(frontZ,frontY),'Daylight',id + ' front ' + side);
      assert.equal(surface(rearZ,rearY),'Brake',id + ' rear ' + side);
      assert.equal(surface(rearZ,rearY-.025),'Garnet lens',id + ' lens ' + side);
    }
    disposeObject(scene);
  }
});

test('GT500 retains a low swept canopy and twin recessed bonnet outlets', async () => {
  const { scene } = await model(getVehicle('supradenso'));
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('supragt500_body')!;
  const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const top = (x: number, z: number) => {
    ray.ray.origin.set(x,2,z);
    return ray.intersectObject<Part>(body)[0];
  };
  for (const x of [-.32,.32]) {
    const outlet = top(x,-1.8);
    assert.ok(outlet && top(.035,-1.8).point.y - outlet.point.y > .055);
    assert.ok(top(x,-1.8).point.y < top(x,-1.4).point.y - .075);
  }
  for (const [z,y] of [[-.9,.774],[-.5,.996],[.2,1.15],[1.1,1.013],[1.7,.880],[1.8,.870]]) {
    assert.ok(Math.abs(top(.035,z).point.y-y)<.015, 'GT500 profile at ' + z);
  }
  disposeObject(scene);
});

test('BRZ has a shallow roof and the GR Supra has two distinct crowns', async () => {
  for (const id of ['brzstars','suprasanyo']) {
    const vehicle = getVehicle(id);
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(vehicle.edition + '_body')!;
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    const height = (x: number, z: number) => {
      ray.ray.origin.set(x,2,z);
      return ray.intersectObject(body)[0].point.y;
    };
    if (id === 'brzstars') {
      // Keep some camber across the central 600 mm, including both roof rails.
      for (const x of [-.48,.035,.48]) {
        const top = height(x,.3);
        for (const z of [0,.6]) {
          const fall = top - height(x,z);
          assert.ok(fall > .006 && fall < .020, 'BRZ roof at ' + [x,z]);
        }
      }
    } else {
      const channel = height(.005,.27);
      for (const x of [-.25,.25]) {
        const rise = height(x,.27) - channel;
        assert.ok(rise > .010 && rise < .017, 'Supra roof at ' + x);
      }
    }
    disposeObject(scene);
  }
});

test('BRZ and R35 keep short quarter windows and distinct spoiler heights', async () => {
  assert.equal(roadAssetPath(getVehicle('brzsilver')), roadAssetPath(getVehicle('brzstars')));
  for (const id of ['brzsilver','gtr','r35zero']) {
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
      assert.equal(material(key === 'brz' ? .92 : 1.12),'Paint_' + key,id);
    }
    ray.set(new THREE.Vector3(.2,2,2.055),new THREE.Vector3(0,-1,0));
    const height = ray.intersectObject(body)[0].point.y;
    assert.ok(key === 'brz' ? height < 1 : height > 1.22,id);
    disposeObject(scene);
  }
});

test('BRZ fastback flows across the lower glass seal and levels out before the lip', async () => {
  const { scene } = await model(getVehicle('brzstars'));
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('brz_body')!;
  const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  // The glass ends further forward at its sides. Check both shoulders as
  // well as the centre, stopping before the raised lip and clear of the posts.
  for (const x of [-.47,-.30,.035,.30,.47]) {
    const heights = Array.from({length: 30}, (_, i) => {
      const z = .4 + i*.05;
      ray.ray.origin.set(x,z >= 1.7 ? 1.12 : 2,z);
      const hit = ray.intersectObject<Part>(body)[0];
      assert.ok(hit, 'missing surface at ' + [x,z]);
      if (i === 14) assert.equal(hit.object.material.name,'Tinted glass');
      if (i === 29) assert.equal(hit.object.material.name,'Paint_brz');
      return hit.point.y;
    });
    const drops = heights.slice(1).map((y,i) => heights[i]-y);
    for (const [i,drop] of drops.entries()) {
      assert.ok(drop > 0 && drop < .020, 'hatch slope at ' + [x,i]);
      if (i) assert.ok(Math.abs(drop-drops[i-1]) < .006, 'hatch kink at ' + [x,i]);
    }
    assert.ok(drops[0] < drops[14] && drops[28] < drops[14]);
  }
  disposeObject(scene);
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
    const rise = heights[20]-heights[0];
    assert.ok(rise >= 0 && rise < .045, 'excessive shoulder slope on side ' + side);
    heights.forEach((y,i) => assert.ok(Math.abs(y-heights[0]-rise*i/20) < .01,
      'shoulder deviation at ' + [side,i]));
  }
  disposeObject(scene);
});

test('coupe door shoulders stay close to or above the front wheel crown', async () => {
  for (const id of ['gt3r','f296','m720gt3','senna','z06gt3','z4gt3','vantagegt3',
                    'supragt500','missionx','bugattivgt']) {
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
      assert.ok(top(0) >= top(-halfBase)-.015, id + ' shoulder dips on side ' + side);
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
  assert.ok(Math.abs(inset(-1,.01,.4)-.104) < .02, 'front splitter overhang');
  for (const end of [-1,1]) for (const side of [-1,1]) {
    const gap = inset(end,side*.85,.505);
    assert.ok(gap > .15 && gap < .25, 'bumper corner inset ' + [end,side,gap]);
  }
  disposeObject(scene);
});

test('AMG GT3 bonnet ducts and blades sit below the painted shoulders', async () => {
  const { scene } = await model(getVehicle('amgblk'));
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('amggt3_body')!;
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
  for (const side of [-1,1]) for (const z of [-1.53,-1.33,-1.17,-.97]) {
    const sample = (x: number) => {
      ray.ray.origin.set(side*x,2,z);
      return ray.intersectObject<Part>(body)[0];
    };
    const shoulder = Math.min(sample(.27).point.y, sample(.69).point.y);
    for (const x of [.38,.49,.55]) {
      const hit = sample(x);
      assert.ok(['Graphite','Recess'].includes(hit.object.material.name));
      assert.ok(shoulder - hit.point.y > .035, 'raised duct at ' + ray.ray.origin.toArray());
    }
  }
  disposeObject(scene);
});

test('twin diffuser tunnels cover the curved bumper below the rear light shelf', async () => {
  // Rear elevation, in metres. A flat chord can hide behind the bumper
  // between two correct edges, so probe inside each mouth at four heights.
  const centres = {
    valkyrie: .48, senna: .406, bugattivgt: .515, jaguarsv: .57, tomahawkx: .44,
    tomahawkr: .44, fvision: .49, corvettecx: .4, corvettecxr: .43, missionx: .5, mclarenvgt: .56,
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
    const club = id === 'brz' || id === 'grsupra' || id === 'supragt500';
    const panels = vehicle.type === 'GT3' ? [3,4,5,6,7,8,9] : club ? [8] : id === 'm4clubsport' ? [6] : [];
    assert.deepEqual(rows, new Set([0,1,2,...panels]), id);
    for (const a of [new THREE.Vector3(0,0,1), new THREE.Vector3(1,0,0), new THREE.Vector3(-1,0,0)]) {
      const ray = new THREE.Raycaster(driverSeat(vehicle).addScaledVector(a,-4),a,0,4);
      assert.equal(ray.intersectObject<Part>(body)[0]?.object.material.name, 'Tinted glass', id);
    }
    if (['fvision','fvision75','missionx','corvettecx','corvettecxr','jaguarsv','mclarenvgt'].includes(id)) {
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
      ['ae86',668], ['senna',684], ['mustanggt3',815],
      ['r8lms',701], ['huracan',658], ['gt3r',638],
      ['m720gt3',696], ['z06gt3',655], ['hevo2',641], ['nismogt3',800],
    ]).get(id);
    const checkHeight = (z: number, mm: number, x = .035) => {
      const down = new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0));
      const hit = down.intersectObject(body)[0];
      assert.ok(hit && Math.abs(hit.point.y * 1000 - mm) < 15, id + ' height at z=' + z);
    };
    if (noseMm) checkHeight(-1.92, noseMm);
    if (id === 'mustanggt3') {
      // No. 65 side reference, registered at x=182 and 475 over 2.72 m.
      // Keep the bonnet below the cowl and the sloping glass above the deck.
      checkHeight(-1.36,886);
      checkHeight(-.40,1094);
      checkHeight(.42,1277);
      checkHeight(1.40,1084);
      checkHeight(1.92,940);
    }
    if (id === 'brz') {
      // Shape targets in mm, separate from the factory envelope. Probe both
      // the fender crest and the glass so a flat hood cannot hide a steep pillar.
      checkHeight(-1.7,703,.66);
      checkHeight(-1.29,757,.66);
      checkHeight(-.9,796,.66);
      checkHeight(-.8,878);
      checkHeight(-.5,1067);
      checkHeight(-.2,1240);
      checkHeight(0,1295);
      checkHeight(.6,1298);
    }
    if (id === 'grsupra') {
      checkHeight(-1.7,616);
      checkHeight(-.8,857);
      checkHeight(-.35,1145);
      checkHeight(1.3,1054);
    }
    if (id === 'r35zero') {
      checkHeight(-1,937);
      checkHeight(-.5,1207);
      checkHeight(.6,1361);
      checkHeight(1.3,1185);
    }
    if (id === 'm720gt3') checkHeight(-1.43, 770);
    if (id === 'z06gt3') {
      checkHeight(-.7, 1050);
      checkHeight(1.65, 932);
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
    temerario: [[551,696]], grgt3: [[125,755]], nsxgt3: [[108,737]],
    kz1r: [[439,499],[675,738]], exigegt3: [[491,539],[693,741]],
    xkrgt3: [[395,761]], c7gt3r: [[442,506],[709,785]], scg003c: [[372,851]],
    venturigt3: [[567,707]], g55gt3: [[437,493],[682,737]],
    tlxgt: [[367,766]], atsvr: [[591,751]], b6gt3: [[367,787]],
    mcgt3: [[392,748]], slsgt3: [[349,777]], vipergt3r: [[390,774]],
    rs01: [[123,265],[384,502],[669,817]], f488gt3: [[639,747]], morgangt3: [[476,531]],
    bentleygt3: [[604,803]],
    m4gt3: [[340,770]], m4gaha: [[340,770]], amggt3: [[380,804]], gt3r: [[90,800]],
    nismogt3: [[440,517],[678,776]], r8lms: [[409,796]], f296: [[490,790]],
    z06gt3: [[413,528],[724,835]], rcfgt3: [[339,540],[622,870]],
    hevo2: [[404,463],[603,644],[785,824]], z4gt3: [[369,827]],
    m720gt3: [[445,843]], vantagegt3: [[20,871]], mustanggt3: [[575,780]],
  };
  // Scan the Renault's three slopes independently of the intentional elbows.
  // On the Ford and Cadillac scan vertically along the outermost light.
  const vertical = id === 'mustanggt3' || id === 'atsvr';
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
  const circular = ['nismogt3','kz1r','exigegt3','g55gt3','f488gt3','morgangt3'];
  const tolerance = vertical || circular.includes(id) ? 1.8 : .55;
  // Distinguish a single pod from the old two-pair template, and keep the
  // separate lenses clear where the housing turns around the outer ring.
  const darkSpans: Record<string, number[]> = {
    morgangt3: [681,711], exigegt3: [611], kz1r: [581], g55gt3: [591],
    venturigt3: [461], c7gt3r: [601], f488gt3: [461,521],
  };
  for (const x of darkSpans[id] ?? []) {
    assert.equal(edge[bin(x)],-Infinity,id + ' unexpected brake lens at ' + x + ' mm');
  }
  assert.ok(spans[id]?.length, id + ' needs rear light inspection spans');
  for (const [lo,hi] of spans[id]) {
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

// Shoot from the close follow position, including both rims of each row.
function checkRainLight(id: string, body: THREE.Object3D, brake: Part, eye: THREE.Vector3) {
  const pos = brake.geometry.getAttribute('position');
  const box = new THREE.Box3(), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos,i).applyMatrix4(brake.matrixWorld);
    if (Math.abs(p.x) < .08 && p.z > 1.65 && p.y < .62) box.expandByPoint(p);
  }
  assert.ok(!box.isEmpty(), id + ' missing rain light');
  const centre = box.getCenter(new THREE.Vector3());
  const ray = new THREE.Raycaster();
  for (const x of [-.058,0,.058]) {
    for (const y of [-.021,-.015,-.009,.009,.015,.021]) {
      // Avoid the tiny opening at the pole of a domed diode.
      p.set(x+.001,centre.y+y,box.max.z);
      ray.set(eye,p.sub(eye).normalize());
      const first = ray.intersectObject<Part>(body)[0];
      assert.equal(first?.object.material.name,'Brake',id + ' rain light occluded at ' + x + ', ' + y);
    }
  }
}

function checkDiffuser(id: string, body: THREE.Object3D, tail: number) {
  // Read the trailing edge just above its lower face, below the bumper.
  // A detached fence or a second road-car floor should not interrupt the
  // sweep from the centre to the outer channels on either side.
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,0,-1),0,.3);
  let last = tail;
  for (let i = 0; i <= 12; i++) {
    const x = .002 + i * .045;
    const depths = [-1,1].map(side => {
      const height = id === 'gt3r' ? .154+.046*(x/.866)**2 : .078+.043*(x/.74)**3;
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
      assert.ok(Math.abs(error + exhaustInset) < .004, vehicle.id + ' bore depth ' + j);
    }
  }
}

test('GT3 and GT500 side pipes match their boost jets across liveries', async () => {
  const models = ['xkrgt3','slsgt3','vipergt3r','morgangt3','amggt3','bentleygt3','vantagegt3','supragt500','m4gt3','rcfgt3','nismogt3','mustanggt3'];
  const checked = new Set<string>();
  for (const vehicle of EDITION_VEHICLES) {
    const id = vehicle.edition!;
    if (!models.includes(id)) continue;
    const spec = vehicle.sports!;
    const rightOnly = id === 'supragt500' || id === 'm4gt3';
    const flames = roadExhaust(spec);
    assert.deepEqual(flames.group.children.map(j => Math.sign(j.position.x)), rightOnly ? [1] : [-1,1]);
    for (const jet of flames.group.children) {
      const side = Math.sign(jet.position.x);
      const direction = new THREE.Vector3(0,0,1).applyQuaternion(jet.quaternion);
      assert.ok(direction.x * side > .999);
      assert.ok(Math.abs(side * jet.position.x - (spec.exhaustX - spec.exhaustInset)) < .001);
      assert.equal(jet.position.y, spec.exhaustY);
      assert.equal(jet.position.z, spec.sideExhaust!.z);
      assert.ok(id === 'vantagegt3' || id === 'slsgt3' || id === 'm4gt3' ? jet.position.z < -.5 : jet.position.z > 0);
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

test('narrow, wide, slotted and top-mounted GT wings retain paired pylons and open centres', async () => {
  // Inspect both webs below the foil, above the deck and inside the endplates.
  // A universal pair of posts at half a metre must not pass for these cars.
  for (const [id, halfSpacing] of [
    ['gt3r',.642], ['c7gt3r',.374], ['scg003c',.719], ['rs01',.379],
    ['exigegt3',.561], ['temerario',.519], ['grgt3',.594], ['morgangt3',.518],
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

test('GT3 light guides are smooth and symmetric, with visible numbers, rain lights and exhaust bores', async () => {
  const models = new Map(EDITION_VEHICLES.filter(v => v.type === 'GT3').map(v => [roadAssetPath(v),v]));
  const point = new THREE.Vector3();
  for (const vehicle of models.values()) {
    const id = vehicle.edition!;
    const { tail } = vehicle.sports!;
    const { scene } = await model(vehicle);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    const ray = new THREE.Raycaster();
    // Tail measures the wing on cars whose endplates overhang the diffuser.
    const overhang = vehicle.id === 'm4pixel' || vehicle.id === 'm4gaha' ? .215 : id === 'mustanggt3' ? .1 : 0;
    checkDiffuser(id,body,tail-overhang);
    checkExhaust(body,vehicle);
    const eye = new THREE.Vector3();
    frameVehicleFollow(vehicle,true,16/9,1,{ x: 0, z: 0 },0,0,-1,eye,new THREE.Vector3());
    // Compare the actual light pipes in axle coordinates. A kink inside a
    // guide need not change its bounds. Ignore duplicate glTF seam vertices.
    const left = new Map<string, THREE.Vector3[]>();
    const wrapsAround = ['amggt3','f296','r8lms','m720gt3','rcfgt3','vantagegt3','z4gt3','z06gt3'].includes(id);
    for (const side of [-1,1]) {
      for (const end of [-1,1]) {
        const name = end > 0 ? 'Brake' : id === 'mustanggt3' ? 'Endurance lamps' : 'Daylight';
        const part = (body.children as Part[]).find(m => m.material.name === name)!;
        if (end > 0 && side > 0) {
          checkRearGuides(id,part);
          checkRainLight(id,body,part,eye);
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
          const direction = new THREE.Vector3(-side,0,-.16).normalize();
          const edge = samples.filter(p => p.x*side > outer-.045);
          const tip = Math.min(...edge.map(p => p.z));
          for (const offset of [0,.045]) {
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
    disposeObject(scene);
  }
});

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

for (const modelId of ['m4pixel','m4gaha'] as const) {
  test(modelId + ' keeps the EVO axles and follows the nose, canopy and wing of the side photo', async () => {
    const car = getVehicle(modelId);
    assert.equal(car.edition, modelId === 'm4pixel' ? 'm4gt3' : 'm4gaha');
    assert.equal(roadAssetPath(car), '/editions/' + modelId);
    assert.equal(roadAssetPath(getVehicle('m4works')), '/editions/m4gt3');
    assert.equal(car.sports!.halfBase, getVehicle('m4gt3').sports!.halfBase);
    const { scene } = await model(car);
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(car.edition + '_body')!;
    // Photo wheel centres at 154 and 610, ground at 316. Sample the upper
    // silhouette on both sides of the centreline, including the wing tips.
    const scale = 456 / 2.917;
    const bounds = new THREE.Box3().setFromObject(body, true);
    assert.ok(Math.abs(382 + bounds.min.z*scale - 47) < 2);
    assert.ok(Math.abs(382 + bounds.max.z*scale - 791) < 2);
    for (const [x, y] of [[112,201], [202,190], [315,157], [451,122], [560,137], [738,105]]) {
      let top = Infinity;
      for (const part of body.children as Part[]) {
        const p = part.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          if (Math.abs(382+p.getZ(i)*scale-x) < 6) top = Math.min(top, 316-(p.getY(i)+body.position.y)*scale);
        }
      }
      assert.ok(Math.abs(top-y) < 7, `top at ${x} is ${top}, expected near ${y}`);
    }
    disposeObject(scene);
  });
}

test('m4pixel side glass follows the photographed A-pillar and rear quarter window on both sides', async () => {
  const { scene } = await model(getVehicle('m4pixel'));
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('m4gt3_body')!;
    const glass = (body.children as Part[]).find(p => p.material.name === 'Tinted glass')!;
    const scale = 456/2.917;
    for (const side of [-1, 1]) {
      // Cast through the pane itself, even where the mirror covers it.
      // The sloping windscreen sits inboard of the side glass at its foot.
      const inPane = (u: number, v: number) => {
        const origin = new THREE.Vector3(side*2, (316-v)/scale, (u-382)/scale);
        const hit = new THREE.Raycaster(origin, new THREE.Vector3(-side,0,0)).intersectObject(glass)[0];
        return !!hit && side*hit.point.x > (u < 310 ? .81 : .65);
      };
      assert.ok(!inPane(278,183) && inPane(292,184), 'A-pillar foot');
      // Bracket the top seal, including the progressively steeper rear return.
      for (const [u, above, inside] of [[302,175,180], [335,158,164], [351,150,155],
        [550,142,148], [570,147,153], [580,150,154], [590,155,159], [597,160,165]]) {
        assert.ok(!inPane(u,above) && inPane(u,inside), `window edge at ${side}, ${u}`);
      }
      assert.ok(inPane(590,166) && !inPane(597,168) && !inPane(603,165), 'rear corner');
    }
  } finally {
    disposeObject(scene);
  }
});

test('m4pixel backlight has a smooth descent and the diffuser side walls join the bumper', async () => {
  const { scene } = await model(getVehicle('m4pixel'));
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('m4gt3_body')!;
    const scale = 456/2.917;
    const ray = new THREE.Raycaster();
    for (const side of [-1,1]) {
      // Keep clear of the centre timing panel and the outer trim.
      for (const x of [.2,.52]) {
        const heights: number[] = [];
        for (let u = 574; u <= 654; u += 10) {
          ray.set(new THREE.Vector3(side*x,2,(u-382)/scale),new THREE.Vector3(0,-1,0));
          const hit = ray.intersectObject<Part>(body)[0];
          assert.equal(hit.object.material.name, 'Tinted glass');
          heights.push(316-hit.point.y*scale);
        }
        for (let i = 1; i < heights.length; i++) {
          const drop = heights[i]-heights[i-1];
          assert.ok(drop > 2.6 && drop < 3.8, `rear screen kink at ${side*x}, ${574+i*10}`);
        }
      }
      // At the blade and below it the side view should meet the outer
      // carbon return, never the inner fins or the opposite side.
      for (const v of [270,286,295]) {
        let last = Infinity;
        for (let u = 700; u <= 750; u += 5) {
          ray.set(new THREE.Vector3(side*2,(316-v)/scale,(u-382)/scale),new THREE.Vector3(-side,0,0));
          const hit = ray.intersectObject<Part>(body)[0];
          assert.equal(hit.object.material.name,'Graphite');
          const width = side*hit.point.x;
          assert.ok(width > .56 && width <= last+.003, `diffuser wall at ${side}, ${u}, ${v}`);
          last = width;
        }
      }
    }
  } finally {
    disposeObject(scene);
  }
});

test('m4pixel preserves both door edges and a continuous roof crown across the cabin', async () => {
  const { scene: donor } = await model(getVehicle('m4gt3'));
  const { scene } = await model(getVehicle('m4pixel'));
  try {
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('m4gt3_body')!;
    const seams = (b: THREE.Object3D) => (b.children as Part[])
      .find(p => p.material.name === 'Recess')!.geometry.attributes.position;
    // The fit preserves vertex order. Compare the longitudinal position
    // of each hinge and latch edge to the donor, including above the handle.
    const before = seams(donor.getObjectByName('m4gt3_body')!), after = seams(body);
    assert.equal(after.count, before.count);
    for (const side of [-1, 1]) {
      for (const [start, end] of [[-.79,-.72], [.54,.64]]) {
        let sampled = 0;
        for (let i = 0; i < before.count; i++) {
          const y = before.getY(i) + body.position.y, z = before.getZ(i);
          if (side*before.getX(i) <= .85 || y <= .36 || y >= .906 || z <= start || z >= end) continue;
          assert.ok(Math.abs(after.getZ(i)-z) < .005, `bent door edge at ${side}, ${y}, ${z}`);
          sampled++;
        }
        assert.ok(sampled >= 40);
      }
      // Deepening the rocker must not bend the horizontal seam above it.
      let sillSamples = 0;
      for (let i = 0; i < before.count; i++) {
        const y = before.getY(i) + body.position.y, z = before.getZ(i);
        if (side*before.getX(i) <= .92 || y <= .19 || y >= .21 || z <= -.72 || z >= .54) continue;
        assert.ok(Math.abs(after.getY(i)-before.getY(i)) < .001, `bent lower door edge at ${side}, ${z}`);
        sillSamples++;
      }
      assert.ok(sillSamples >= 50);
      // Sample actual triangles every ten photo pixels, clear of the
      // antenna and drip rails. The slope should change gradually in one direction.
      const scale = 456/2.917;
      for (const x of [.1, .54]) {
        const profile: number[] = [];
        for (let u = 390; u <= 550; u += 10) {
          const ray = new THREE.Raycaster(new THREE.Vector3(side*x, 2, (u-382)/scale), new THREE.Vector3(0,-1,0));
          profile.push(316-ray.intersectObject(body)[0].point.y*scale);
        }
        for (let i = 1; i < profile.length-1; i++) {
          const bend = profile[i-1] - 2*profile[i] + profile[i+1];
          assert.ok(bend > -.08 && bend < .75, `roof kink at ${side*x}, ${390+i*10}`);
        }
      }
    }
  } finally {
    disposeObject(scene);
    disposeObject(donor);
  }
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

test('G82 M4 aligns the wheels, side exits, roof and high wing with the 683 × 292 profile', async () => {
  const vehicle = getVehicle('m4clubsport');
  const { scene } = await model(vehicle);
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('m4clubsport_body')!;
  // Measure the delivered mesh in reference pixels, independent of preview scale.
  const scale = 386 / 2.856;
  const x = (z: number) => 318.5 + scale*z;
  const y = (h: number) => 261 - scale*h;
  try {
    for (let i=0; i<4; i++) {
      const hub = scene.getObjectByName('m4clubsport_hub'+i)!;
      const tyre = new THREE.Box3().setFromObject(hub,true);
      assert.ok(Math.abs(x(hub.position.z) - (i<2 ? 125.5 : 511.5)) < 1);
      assert.ok(Math.abs(y(hub.position.y)-209) < 1);
      assert.ok(Math.abs(y(tyre.min.y)-261) < 1 && Math.abs(y(tyre.max.y)-157) < 1);
    }
    const bounds = new THREE.Box3().setFromObject(body,true);
    assert.ok(Math.abs(x(bounds.min.z)-9)<1 && Math.abs(x(bounds.max.z)-662)<1);
    const down = new THREE.Raycaster(new THREE.Vector3(0,2,.47),new THREE.Vector3(0,-1,0));
    assert.ok(Math.abs(y(down.intersectObject(body)[0].point.y)-72) < 2);
    for (const side of [-1,1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(2*side,1.33,2.32),new THREE.Vector3(-side,0,0));
      const end = ray.intersectObject<Part>(body)[0];
      assert.equal(end.object.material.name,'Paint_m4clubsport');
      assert.ok(end.uv!.y*1664 > 1542 && end.uv!.y*1664 < 1607);
      ray.ray.origin.set(2*side,1.105,2.34);
      assert.equal(ray.intersectObject(body).length,0,'open space beneath the rear wing');
    }
    checkExhaust(body,vehicle);
  } finally {
    disposeObject(scene);
  }
});

test('GT3 door numbers stay on visible paint on both doors, clear of the side intakes', async () => {
  // Panel centres on the 1000 × 300 flank artwork, including the mirrored island.
  for (const [id,x,y] of [
    ['gt3rworks',399,184], ['amgpetronas',446,179], ['r8sport15',398,181],
    ['f296shell',411,182], ['hpertamina',414,186], ['m4works',403,181], ['m4pixel',362,187], ['m4clubsport',407,176],
    ['m720evo03',378,189], ['bentleygt3',403,181], ['vantageheritage',507,177],
    ['nismosilver',417,177], ['gt3rpinky',429,176], ['amgbull3',444,178],
    ['r8azure',405,181], ['m4blue33',399,193], ['m4gaha',371,187], ['mustanggt3',414,162], ['mustang64',427,178],
    ['vantageamr',603,179], ['temerario',381,186], ['nsxgt3',423,192],
    ['kz1r',412,176], ['exigegt3',448,184], ['venturigt3',438,178],
    ['tlxgt',418,186], ['atsvr',418,187], ['mcgt3',394,179],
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
        ray.ray.origin.set(side*2,(roofHeight ?? height)*(1-v),u*(nose+tail)-nose);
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
  for (const id of ['gt3rbox','m4panther','amg711','f296win','hwar','m720gulf','brzstars','brzsilver','suprasanyo','supradenso','su7evar']) {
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
