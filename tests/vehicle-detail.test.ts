import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VEHICLES, AUDI_VEHICLES, ELECTRIC_VEHICLES, OFFROAD_VEHICLES, PROCEDURAL_VEHICLES, RACING_VEHICLES, SPORTS_VEHICLES, fuelRoadSpec, roadAssetPath } from '../src/content/vehicles.ts';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, REAR_PLATE, wheelLayout } from '../src/render/vehicle-model.ts';
import { rimMaterial } from '../src/render/tyre-surface.ts';
import { frameSideCamera, SIDE_FOV } from '../src/render/side-camera.ts';
import { CHASE_FOV, LOOK_AHEAD, ROAD_SURFACE_OFFSET, chaseLift, chaseHeight, chaseDistance, chaseTarget } from '../src/render/chase-camera.ts';
import { driverSeat } from '../src/render/driver.ts';
import { turnRoadWheels } from '../src/render/road-car.ts';
import { contactShadow } from '../src/render/ground-shadow.ts';
import { disposeObject } from '../src/render/dispose.ts';

function fromBehind(body: THREE.Object3D, x: number, y: number) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1));
  const hit = ray.intersectObject(body)[0];
  assert.ok(hit, `${body.name} missing rear surface at ${x}, ${y}`);
  return { z: hit.point.z, material: (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name };
}

test('road car plates sit inside the stamping and both rear lamps and outlets remain visible', async () => {
  // Heights in metres from the ground. Sample the A6L's lower light guide
  // rather than the gaps between its individual LED segments.
  const heights: Record<string, [number, number]> = {
    model3: [.529, .858], su7: [.408, .78], g6: [.586, .913],
    mega: [.534, .84], a6l: [.585, .724], a7: [.536, .772],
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

test('competition and sports models share wheel geometry, fit collision bounds and expose both outlets', async () => {
  for (const v of [...RACING_VEHICLES, ...SPORTS_VEHICLES]) {
    const bytes = readFileSync(new URL('../public' + roadAssetPath(v) + '.glb', import.meta.url));
    assert.ok(bytes.length < 1024 * 1024, v.id);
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
      const hit = fromBehind(body, side * exhaustX, exhaustY);
      assert.equal(hit.material, 'Recess', v.id);
      assert.ok(Math.abs(hit.z - (tail - exhaustInset)) < .004, v.id);
      // The dark panel behind the lights must follow the curved bumper.
      if (['aventador', 'p1', 'veyron'].includes(v.id)) {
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

test('each sports projector is visible through its housing head-on and from both front quarters', async () => {
  // Sample the optical centres in metres from the axle midpoint at road height.
  // A visible running light alone would mask a buried main beam.
  await checkSportsLights('Daylight', {
    m4: [[.501,.599,-2.233], [.655,.622,-2.173]],
    amggt: [[.541,.536,-2.125], [.632,.559,-2.087], [.728,.591,-2.037]],
    p911: [[.656,.641,-2.067]],
    gtr: [[.543,.564,-2.241], [.705,.663,-2.171]],
    f458: [[.629,.647,-2.031]],
    aventador: [[.769,.638,-2.024]],
    p1: [[.737,.706,-1.883]],
    veyron: [[.463,.528,-2.159], [.607,.539,-2.119], [.753,.554,-2.051]],
  });
});

test('sports brake light segments remain visible from behind and both rear quarters', async () => {
  // Probe the luminous elements, including the central bridges, individual
  // circles, three Y stems and the return under each P1 extractor.
  await checkSportsLights('Brake', {
    m4: [[.39,.816,2.454], [.58,.740,2.413], [.716,.827,2.363]],
    amggt: [[.44,.615,2.288], [.69,.640,2.204]],
    p911: [[0,.649,2.284], [.41,.648,2.264], [.67,.620,2.171]],
    gtr: [[.435,.765,2.367], [.435,.893,2.367], [.662,.751,2.306], [.662,.904,2.306]],
    f458: [[0,.801,2.160], [.668,.655,2.176], [.668,.796,2.176]],
    aventador: [[.455,.701,2.389], [.629,.693,2.356], [.793,.685,2.296]],
    p1: [[.36,.660,2.315], [.769,.495,2.154], [.602,.379,2.223]],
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
    ['m4', 2.21, [1.28]],
    ['amggt', 2.124, [1.18, .97]],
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
          (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name === 'Graphite'),
          `${id} missing wing at x=${x}, y=${y}`);
      }
    }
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
    // Sample the glazing as well as the roof, clear of the wipers and rear wing.
    const roof = Array.from({ length: 21 }, (_, i) => height(0, -.8 + .1 * i));
    const crest = roof.indexOf(Math.max(...roof));
    for (let i = 1; i < roof.length; i++) {
      const rise = roof[i] - roof[i - 1];
      assert.ok(i <= crest ? rise >= -.001 : rise <= .001, id + ' roof reversal');
    }
    if (id === 'spire') {
      assert.ok(height(0, 1.04) > 1.36, 'extended hatch roof');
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
    assert.ok(centre - last > .003 && centre - last < .04, id + ' deck crown');
  }
}

test('painted boot lids rise gently towards the centre below the rear glass', async () => {
  // Longitudinal stations in metres, clear of wing pylons and window trim.
  const stations: Record<string, number> = {
    quartz: 1.735, chisel: 2.09, anvil: 2.26, clipper: 2.345, spire: 1.78, laurel: 1.625,
    model3: 2.15, su7: 2.16, g6: 2.04, a6l: 2.22, a7: 2.13,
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
    for (const side of [-1, 1]) assert.ok(fromBehind(body, side * .68, .445).z > 2.20, v.id);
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
    const disc = hub.children.find(o => o instanceof THREE.Mesh && o.material.name.startsWith('Ground steel'))!;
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
    if (front && v.id === 'kite') continue; // No headlamps on the single-seater.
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
      const match = front ? o.name === 'vehicle-light' || ['Beam', 'Daylight'].includes(o.material.name)
        : o.name === 'vehicle-brake' || o.material.name === 'Brake';
      if (match) lamps.push(o);
    });
    // The open-wheel car carries a single central rain light.
    const remaining = new Set(v.id === 'kite' ? [0] : [-1, 1]);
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
