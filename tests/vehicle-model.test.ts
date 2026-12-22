import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PROCEDURAL_VEHICLES as VEHICLES, getVehicle } from '../src/content/vehicles.ts';
import { buildVehicleBody, buildWheelGeometry, buildDoorDecalGeometry, createVehicleMaterials,
  sportsNoseJoint, wheelLayout, playerWheelYaw, halfTrack, WHEEL_RADIUS } from '../src/render/vehicle-model.ts';
import { sportsBody } from '../src/render/sports-body.ts';
import { classicBody, classicSection } from '../src/render/classic-body.ts';
import { sportsNose } from '../src/render/blender-parts.ts';
import { driverSeat } from '../src/render/driver.ts';
import { createVehicleEnvironment } from '../src/render/vehicle-environment.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { mergeVehicleGeometry, tintGeometry } from '../src/render/vehicle-geometry.ts';

// Pure geometry/material checks: no browser, game loop or WebGL context.
test('indexed material batches preserve triangle attributes, UV seams, tint and resource ownership', () => {
  const box = new THREE.BoxGeometry(), flatBox = box.toNonIndexed(); box.dispose();
  const parts = [new THREE.SphereGeometry(0.4, 12, 8), tintGeometry(flatBox, '#789ab0')];
  const attributes = ['position', 'normal', 'uv', 'color'];
  const expand = (geometry: THREE.BufferGeometry, name: string) => {
    const attribute = geometry.getAttribute(name), size = name === 'uv' ? 2 : 3;
    return Array.from({ length: geometry.index?.count ?? geometry.getAttribute('position').count }, (_, i) => {
      const vertex = geometry.index?.getX(i) ?? i;
      return Array.from({ length: size }, (_, c) => attribute ? attribute.array[vertex * size + c] : 1);
    }).flat();
  };
  const expected = attributes.map(name => parts.flatMap(part => expand(part, name)));
  let disposed = 0; parts.forEach(part => part.addEventListener('dispose', () => disposed++));
  const merged = mergeVehicleGeometry(parts);
  assert.equal(disposed, 2);
  assert.ok(merged.index && merged.getAttribute('position').count < merged.index.count / 2, 'shared vertices remain indexed');
  attributes.forEach((name, i) => assert.deepEqual(expand(merged, name), expected[i], `${name}: batching preserves every rendered triangle`));
  merged.dispose();
});

test('vehicle batches retain large indices and omit only attributes unused by each finish', () => {
  for (const layout of ['textured', 'solid', 'silhouette'] as const) {
    const panel = new THREE.BufferGeometry();
    panel.setAttribute('position', new THREE.BufferAttribute(new Float32Array(65535 * 3), 3));
    panel.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(65535 * 3), 3));
    panel.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(65535 * 2), 2));
    panel.setIndex([0, 1, 65534]);
    const lens = tintGeometry(new THREE.PlaneGeometry(), '#ff0000');
    const merged = mergeVehicleGeometry([panel, lens], layout);
    try {
      assert.ok(merged.index!.array instanceof Uint32Array);
      assert.deepEqual([...merged.index!.array], [0, 1, 65534, 65535, 65537, 65536, 65537, 65538, 65536]);
      assert.equal(merged.hasAttribute('uv'), layout === 'textured');
      assert.equal(merged.hasAttribute('normal'), layout !== 'silhouette');
      assert.equal(merged.hasAttribute('color'), layout !== 'silhouette');
      if (layout !== 'silhouette') {
        assert.equal(merged.attributes.color.getY(65534), 1);
        assert.equal(merged.attributes.color.getY(65535), 0);
      }
    } finally { merged.dispose(); }
  }
});

test('curved wings have visible upper and lower skins and supercar intake panels stay outside the body', () => {
  for (const detail of ['player', 'rival'] as const) {
    for (const id of ['comet', 'vortex']) {
      const vehicle = getVehicle(id), materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
      const body = buildVehicleBody(vehicle, materials, detail); body.updateMatrixWorld(true);
      const trim = body.getObjectByName('vehicle-trim')!;
      const wingY = id === 'comet' ? 1.52 : 1.76;
      const above = new THREE.Raycaster(new THREE.Vector3(0, wingY + 0.2, 1.85), new THREE.Vector3(0, -1, 0), 0, 0.4).intersectObject(trim)[0];
      const below = new THREE.Raycaster(new THREE.Vector3(0, wingY - 0.2, 1.85), new THREE.Vector3(0, 1, 0), 0, 0.4).intersectObject(trim)[0];
      assert.ok(above && below && above.point.y > below.point.y + 0.03, `${id}/${detail}: closed airfoil skins`);
      if (id === 'vortex') for (const side of [-1, 1]) for (const z of [0.4, 0.55, 0.7]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(side * 1.5, 1.035, z), new THREE.Vector3(-side, 0, 0), 0, 0.7);
        const intake = ray.intersectObject(trim)[0], shell = ray.intersectObject(body.getObjectByName('vehicle-paint')!)[0];
        assert.ok(intake && shell && intake.distance < shell.distance, `${detail}/${side}/${z}: intake buried in the side panel`);
        assert.ok(shell.distance - intake.distance < 0.035, 'intake follows the recessed body instead of floating');
      }
      disposeObject(body); Object.values(materials).forEach(material => material.dispose());
    }
  }
});

test('wheel spoke bevels face out on both sides of the wheel', () => {
  const wheel = buildWheelGeometry('player', 'muscle');
  const material = new THREE.MeshBasicMaterial(), mesh = new THREE.Mesh(wheel.rim, material);
  for (const side of [-1, 1]) for (const edge of [-1, 1]) {
    mesh.rotation.y = playerWheelYaw(new THREE.Vector3(side, 0, 0));
    mesh.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(side * 0.138, 0.18, edge * 0.08), new THREE.Vector3(0, 0, -edge), 0, 0.15);
    const hit = ray.intersectObject(mesh)[0];
    assert.ok(hit && hit.point.z * edge > 0.015, 'visible bevel must be the near side, not the back of the opposite edge');
  }
  wheel.tyre.dispose(); wheel.rim.dispose(); material.dispose();
});

test('all four player rims present the machined face to the road side through spin and steering', () => {
  for (const car of VEHICLES.filter(v => v.mode === 'car')) {
    const wheel = buildWheelGeometry('player', car.body);
    wheel.rim.computeBoundingBox();
    const bounds = wheel.rim.boundingBox!;
    assert.ok(bounds.max.x > 0.17 && bounds.min.x > -0.13, car.id);
    for (const center of wheelLayout(car).centers) {
      const steering = new THREE.Group(), hub = new THREE.Group();
      steering.add(hub);
      steering.rotation.y = center.z < 0 ? 0.48 : 0;
      hub.rotation.set(1.13, playerWheelYaw(center), 0);
      const outer = hub.localToWorld(new THREE.Vector3(bounds.max.x, 0, 0));
      assert.ok(Math.sign(center.x) * outer.x > 0.149, car.id);
      assert.ok(Math.abs(outer.y) < 1e-6, 'spin stays coaxial');
    }
    wheel.tyre.dispose(); wheel.rim.dispose();
  }
});

test('new cars keep distinct hood, cabin and roof silhouettes in player and opponent models', () => {
  for (const detail of ['player', 'rival'] as const) {
    const heights = new Map<string, number>();
    for (const id of ['thunder', 'vortex', 'summit']) {
      const vehicle = getVehicle(id), materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
      const body = buildVehicleBody(vehicle, materials, detail); body.updateMatrixWorld(true);
      const topAt = (z: number) => new THREE.Raycaster(new THREE.Vector3(0, 3, z), new THREE.Vector3(0, -1, 0)).intersectObject(body)[0].point.y;
      heights.set(id, topAt(0) * vehicle.scale[1]);
      if (id === 'thunder') assert.ok(topAt(-1.3) > 1.35, 'raised hood scoop is visible');
      if (id === 'summit') assert.ok(topAt(1.1) > 1.9, 'SUV has a full-height rear cabin');
      if (id === 'vortex') assert.ok(topAt(1.1) < 1.3, 'mid-engine coupe has a short cabin and low rear deck');
      disposeObject(body); Object.values(materials).forEach(material => material.dispose());
    }
    assert.ok(heights.get('thunder')! > heights.get('vortex')! + 0.25, 'muscle car sits above the GT');
    assert.ok(heights.get('summit')! > heights.get('thunder')! + 0.4, 'SUV retains its taller profile');
  }
});

test('road-only variants keep their defining parts visible on both player and replay bodies', () => {
  for (const id of ['neon', 'coast', 'dune']) {
    const car = getVehicle(id);
    assert.equal(car.id, id);
    for (const detail of ['player', 'rival'] as const) {
      const materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
      const body = buildVehicleBody(car, materials, detail);
      body.updateMatrixWorld(true);
      const front = (x: number, y: number) => new THREE.Raycaster(new THREE.Vector3(x, y, -3),
        new THREE.Vector3(0, 0, 1)).intersectObject(body)[0];
      const top = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 3, z),
        new THREE.Vector3(0, -1, 0)).intersectObject(body)[0];
      if (id === 'neon') {
        for (const x of [-0.608, 0.608]) assert.equal(front(x, 1.24).object.name, 'vehicle-light');
        assert.equal(top(0, 0.72).object.name, 'vehicle-trim', 'louvre over rear glass');
      } else if (id === 'coast') {
        assert.ok(top(0, 0.38).point.y > 1.91, 'board above the roof');
        assert.ok(top(0, 1.32).point.y > 2.04, 'fin above the board');
        assert.ok(top(0.51, 1.29).point.y > 1.67, 'extended passenger cell');
      } else {
        for (const x of [-0.398, -0.133, 0.133, 0.398]) {
          assert.equal(front(x + 0.04, 1.99).object.name, 'vehicle-light');
        }
        for (const side of [-1,1]) {
          const rail = Array.from({length:9},(_,i) => top(side*.738,.771+i*.106).point.y);
          assert.ok(rail[0]>1.7 && rail[8]<1.4,'rear cage slopes down over the radiator');
          rail.forEach((y,i) => assert.ok(Math.abs(y-THREE.MathUtils.lerp(rail[0],rail[8],i/8))<.001,
            'straight rear stay on both sides'));
        }
        assert.ok(top(0, 1.52).point.y < 1.48, 'short cabin with exposed rear deck');
      }
      disposeObject(body);
      Object.values(materials).forEach(material => material.dispose());
    }
  }
});

test('all vehicle silhouettes leave open wheel wells and face their glazing outward', () => {
  for (const vehicle of VEHICLES.filter(vehicle => vehicle.mode === 'car')) for (const detail of ['player', 'rival'] as const) {
    const materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
    const body = buildVehicleBody(vehicle, materials, detail); body.updateMatrixWorld(true);
    const paint = body.getObjectByName('vehicle-paint')!;
    const glass = body.getObjectByName('vehicle-glass')!;
    for (const side of [-1, 1]) {
      for (const z of [-1.3, 1.29]) for (const offset of [-0.25, 0, 0.25]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(side * 1.5, 0.77, z + offset), new THREE.Vector3(-side, 0, 0), 0, 0.7);
        assert.equal(ray.intersectObject(paint).length, 0, `${vehicle.id}/${detail}: blocked wheel well`);
      }
      const window = new THREE.Raycaster(new THREE.Vector3(side * 1.5, 1.4, 0), new THREE.Vector3(-side, 0, 0), 0, 1);
      if (vehicle.body === 'roadster') {
        if (vehicle.id==='solar') assert.ok(window.intersectObject(glass).length>0, 'side pane beneath the fabric top');
        else assert.equal(window.intersectObject(glass).length, 0, 'open side above the roadster door');
        const windshield = new THREE.Raycaster(new THREE.Vector3(side * 0.43, 1.4, -2), new THREE.Vector3(0, 0, 1));
        assert.ok(windshield.intersectObject(glass)[0].point.z < -0.26);
      } else assert.ok(window.intersectObject(glass).length > 0, `${vehicle.id}/${detail}: inward-facing side glass`);
      const door = new THREE.Raycaster(new THREE.Vector3(side * 1.5, 0.8, 0), new THREE.Vector3(-side, 0, 0), 0, 1);
      assert.ok(door.intersectObject(paint).length > 0, `${vehicle.id}/${detail}: missing door skin`);
    }
    const roof = new THREE.Raycaster(new THREE.Vector3(0, 3, 0), new THREE.Vector3(0, -1, 0));
    if (vehicle.body === 'roadster' && vehicle.id!=='solar') {
      assert.ok(roof.intersectObject(body)[0].point.y < 1.1, 'open cockpit above the centre console');
    } else if (vehicle.id==='solar') {
      const fabric = roof.intersectObject(body)[0];
      assert.equal(fabric.object.name, 'vehicle-trim');
      assert.ok(fabric.point.y > 1.64 && fabric.point.y < 1.69, 'soft top above the helmet');
      const backlight = new THREE.Raycaster(new THREE.Vector3(0,1.44,2),new THREE.Vector3(0,0,-1));
      assert.equal(backlight.intersectObject(body)[0].object.name, 'vehicle-glass');
    } else assert.ok(roof.intersectObject(paint)[0].point.y > 1.58);
    disposeObject(body); Object.values(materials).forEach(material => material.dispose());
  }
});

test('new silhouettes retain their cockpit, cargo roof and aero parts at both detail levels', () => {
  for (const id of ['solar', 'relay', 'pulse']) {
    const car = getVehicle(id);
    assert.equal(car.id, id);
    for (const detail of ['player', 'rival'] as const) {
      const materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
      const body = buildVehicleBody(car, materials, detail);
      body.updateMatrixWorld(true);
      const top = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 3, z),
        new THREE.Vector3(0, -1, 0)).intersectObject(body)[0].point.y;
      if (id === 'solar') assert.ok(top(-0.346, 0.132) > 1.55, 'closed helmet crown');
      for (const side of [-1, 1]) {
        if (id === 'solar') {
          assert.ok(top(side * 0.348, 0.58) > 1.5, 'twin roll hoops');
          assert.ok(top(side * 0.348, 0.4) > 1.39, 'seat headrest');
        } else if (id === 'relay') {
          assert.ok(top(side * 0.65, 1.87) > 2.16, 'full-height cargo area');
          const rear = new THREE.Raycaster(new THREE.Vector3(side * 0.42, 1.74, 3), new THREE.Vector3(0, 0, -1));
          assert.equal(rear.intersectObject(body)[0].object.name, 'vehicle-glass', 'split rear door glazing');
        } else {
          assert.ok(top(0, 1.09) > top(side * 0.35, 1.09) + 0.22, 'fin above engine cover');
          assert.ok(top(side * 1.06, 1.91) > 1.8, 'outer endplate');
        }
      }
      disposeObject(body);
      Object.values(materials).forEach(material => material.dispose());
    }
  }
});

test('body scaling preserves round tyres, road contact and axle positions through steering and spin', () => {
  for (const car of VEHICLES.filter(v => v.mode === 'car')) {
    const { scale, centers } = wheelLayout(car);
    const root = new THREE.Group(), axles = new THREE.Group(), wheel = new THREE.Group();
    root.scale.set(...car.scale); axles.scale.copy(scale);
    root.add(axles); axles.add(wheel);
    assert.equal(centers.length, 4);
    for (const [i, center] of centers.entries()) {
      wheel.position.copy(center);
      wheel.rotation.set(0.83, i < 2 ? 0.52 : 0, 0, 'YXZ');
      root.updateMatrixWorld(true);
      const hub = wheel.getWorldPosition(new THREE.Vector3());
      const radius = car.scale[1] * WHEEL_RADIUS;
      assert.ok(Math.abs(hub.y - radius) < 1e-6);
      assert.ok(Math.abs(hub.x - (i % 2 ? 1 : -1) * halfTrack(car) * car.scale[0]) < 1e-6);
      assert.ok(Math.abs(hub.z - (i < 2 ? -1.30 : 1.29) * car.scale[2]) < 1e-6);
      for (let j = 0; j < 12; j++) {
        const angle = j * Math.PI / 6;
        const tread = new THREE.Vector3(0, Math.cos(angle), Math.sin(angle)).multiplyScalar(WHEEL_RADIUS);
        assert.ok(Math.abs(wheel.localToWorld(tread).distanceTo(hub) - radius) < 1e-6, car.id);
      }
    }
  }
});

test('rounded models keep bounded geometry, vehicle clearance and the original tyre contact radius', () => {
  for (const vehicle of VEHICLES.filter(vehicle => vehicle.mode === 'car')) for (const detail of ['player', 'rival'] as const) {
    const materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
    const body = buildVehicleBody(vehicle, materials, detail);
    const wheels = buildWheelGeometry(detail, vehicle.body);
    const geometries = [...body.children.map(child => (child as THREE.Mesh).geometry), wheels.tyre, wheels.rim];
    for (const mesh of body.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]) {
      if (mesh.material.vertexColors) assert.equal(mesh.geometry.getAttribute('color')?.count, mesh.geometry.getAttribute('position').count, 'alloy batch supplies a color for every vertex');
    }
    assert.equal(wheels.rim.getAttribute('color')?.count, wheels.rim.getAttribute('position').count);
    let triangles = 0, bytes = 0;
    for (const geometry of geometries) {
      assert.ok(geometry.index, `${vehicle.id}/${detail}: retain indexed geometry`);
      bytes += geometry.index!.array.byteLength + Object.values(geometry.attributes).reduce((sum, attribute) => sum + attribute.array.byteLength, 0);
      for (const attribute of ['position', 'normal', 'uv']) assert.ok(Array.from(geometry.getAttribute(attribute).array).every(Number.isFinite));
      const normals = geometry.getAttribute('normal');
      if (detail === 'player') assert.ok(normals.normalized && normals.array instanceof Int16Array);
      for (let i = 0; i < normals.count; i++) {
        const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
        assert.ok(Math.abs(length - 1) < 0.00004, vehicle.id + ': decoded normal');
      }
      const colors = geometry.getAttribute('color');
      // Read the same normalized values as the shader, including packed glass alpha.
      if (colors) for (let i = 0; i < colors.count; i++) for (let c = 0; c < colors.itemSize; c++) {
        const value = colors.getComponent(i, c);
        assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);
      }
      triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3 * (geometry === wheels.tyre || geometry === wheels.rim ? 4 : 1);
    }
    assert.ok(triangles < (detail === 'player' ? 19000 : 4800), `${vehicle.id}/${detail}: triangle budget`);
    assert.ok(bytes < (detail === 'player' ? 600000 : 180000), `${vehicle.id}/${detail}: shared geometry buffer budget`);
    assert.ok(body.children.length <= (detail === 'player' ? 8 : 5));
    const bounds = new THREE.Box3().setFromObject(body);
    assert.ok(bounds.min.x > -1.25 && bounds.max.x < 1.25, 'mirrors must fit inside collision width');
    assert.ok(bounds.min.z > -2.4 && bounds.max.z < 2.4);
    // Evaluate the assembled silhouette including roof accessories, in world units.
    const [sx, sy, sz] = vehicle.scale;
    const length = (bounds.max.z - bounds.min.z) * sz;
    const width = (bounds.max.x - bounds.min.x) * sx;
    if (vehicle.body === 'truck' && detail === 'player') {
      const spare = new THREE.Box3().setFromObject(body.getObjectByName('vehicle-rubber')!);
      const size = spare.getSize(new THREE.Vector3());
      const diameter = WHEEL_RADIUS * 2 * sy;
      assert.ok(Math.abs(size.x * sx - diameter) < 1e-5 && Math.abs(size.z * sz - diameter) < 1e-5,
        'horizontal spare keeps the same round profile as the running wheels');
    }
    const tall = ['suv', 'raid', 'truck', 'van'].includes(vehicle.body);
    assert.ok(width / length < 0.50, vehicle.id + ': width including mirrors');
    assert.ok(bounds.max.y * sy / length < (tall ? 0.44 : 0.39), vehicle.id + ': height including attachments');
    wheels.tyre.computeBoundingBox();
    assert.ok(Math.abs(wheels.tyre.boundingBox!.min.y + 0.46) < 1e-6);
    assert.ok(Math.abs(wheels.tyre.boundingBox!.max.y - 0.46) < 1e-6);
    disposeObject(body); wheels.tyre.dispose(); wheels.rim.dispose(); Object.values(materials).forEach(material => material.dispose());
  }
});

test('pickup bed, long SUV roof and forward van cab retain their proportions at both detail levels', () => {
  for (const detail of ['player', 'rival'] as const) for (const id of ['nomad', 'summit', 'relay']) {
    const car = getVehicle(id), materials = createVehicleMaterials('#eee', '#222', detail);
    const body = buildVehicleBody(car, materials, detail);
    body.updateMatrixWorld(true);
    const paint = body.getObjectByName('vehicle-paint')!;
    const top = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 3, z),
      new THREE.Vector3(0, -1, 0)).intersectObject(paint)[0].point.y;
    const rear = (y: number) => new THREE.Raycaster(new THREE.Vector3(.42, y, 3),
      new THREE.Vector3(0, 0, -1)).intersectObject(body)[0];
    for (const side of [-1, 1]) {
      const panel = (z: number) => new THREE.Raycaster(new THREE.Vector3(1.5*side, 1.56, z),
        new THREE.Vector3(-side, 0, 0), 0, .8).intersectObject(body)[0]?.object.name;
      if (id === 'nomad') {
        const floor = top(0, 1.29), tub = top(.805*side, 1.29), rail = top(.89*side, 1.29);
        assert.ok(tub > floor + .19 && rail > tub + .2, 'wheel tubs stand above a recessed bed');
        assert.ok(rear(1.56).point.z < .55, 'the cab ends before the load floor');
        if (detail === 'player') {
          const spare = new THREE.Box3().setFromObject(body.getObjectByName('vehicle-rubber')!);
          assert.ok(spare.max.y < rail && spare.min.y > floor, 'spare stays inside the box');
        }
      } else if (id === 'summit') {
        for (const z of [-.28, .59, 1.45]) assert.equal(panel(z), 'vehicle-glass');
        assert.ok(top(.46*side, 1.74) > 1.86, 'roof continues above the rear quarter');
        assert.ok(rear(1.45).point.z - rear(1.74).point.z < .12, 'upright tailgate');
      } else {
        assert.ok(driverSeat(car).z < -.39, 'driver sits ahead of the centre of the van');
        assert.equal(panel(-.55), 'vehicle-glass');
        assert.equal(panel(.59), 'vehicle-paint');
        const heights = [-.55, 0, .19, .59, 1.74].map(z => top(.46*side, z));
        assert.ok(Math.max(...heights) - Math.min(...heights) < .045, 'continuous cargo roof');
      }
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('classic shoulder lines rise smoothly across both wheel arches and end in convex caps', () => {
  for (const car of VEHICLES.filter(classicBody)) {
    for (const z of [-2.16,2.12]) {
      const end = classicSection(z,car,.304,1);
      for (let j=1; j<=8; j++) {
        assert.ok(end[j][1]>end[j-1][1],car.id+' folded end panel at '+z);
      }
    }
    const heights = Array.from({length:57},(_,i) => {
      const z = (i-28)*.05;
      const row = classicSection(z,car,.304,1);
      assert.equal(row[3][1],row[13][1]);
      return row[3][1];
    });
    const slopes = heights.slice(1).map((y,i) => (y-heights[i])/.05);
    for (const [i,slope] of slopes.entries()) {
      assert.ok(slope>=0 && slope<.12,car.id+' reversed shoulder');
      if (i) assert.ok(Math.abs(slope-slopes[i-1])<.022,car.id+' abrupt change in shoulder slope');
    }
  }
});

test('classic cabins and rear fairings keep their profiles in both detail levels', () => {
  for (const id of ['thunder','neon','solar']) for (const detail of ['player','rival'] as const) {
    const materials = createVehicleMaterials('#fff','#abc',detail);
    const body = buildVehicleBody(getVehicle(id),materials,detail);
    body.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const front = new THREE.Raycaster(new THREE.Vector3(side*.36,1.4,-3),new THREE.Vector3(0,0,1));
      const hit = front.intersectObject(body)[0];
      assert.equal(hit.object.name,'vehicle-glass',id+' clear windshield');
      if (id === 'thunder') assert.ok(hit.point.z>-.45,'long hood');
      if (id === 'neon') assert.ok(hit.point.z<-.49,'raked screen');
      if (id === 'solar') {
        const top = (z: number) => new THREE.Raycaster(new THREE.Vector3(side*.348,3,z),
          new THREE.Vector3(0,-1,0)).intersectObject(body)[0].point.y;
        assert.ok(top(.89)>1.35 && top(.89)>top(1.12) && top(1.12)>top(1.34),'taper behind each hoop');
      }
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('hatches keep different windshield positions, roof lengths and quarter windows at both detail levels', () => {
  for (const detail of ['player', 'rival'] as const) {
    for (const [id,screenZ] of [['swift',-1],['falcon',-.81],['coast',-.61]] as const) {
      const materials = createVehicleMaterials('#fff','#abc',detail);
      const body = buildVehicleBody(getVehicle(id),materials,detail);
      body.updateMatrixWorld(true);
      const front = new THREE.Raycaster(new THREE.Vector3(.36,1.4,-3),new THREE.Vector3(0,0,1));
      const windscreen = front.intersectObject(body)[0];
      assert.equal(windscreen.object.name,'vehicle-glass',id);
      assert.ok(Math.abs(windscreen.point.z-screenZ)<.055,id+' windshield rake');
      const down = new THREE.Raycaster(new THREE.Vector3(.34,3,1.36),new THREE.Vector3(0,-1,0));
      const roof = down.intersectObject(body.getObjectByName('vehicle-paint')!)[0].point.y;
      if (id === 'swift') assert.ok(roof>1.74,'full-height rear seats');
      if (id === 'coast') assert.ok(roof>1.67 && roof<1.74,'long, low load bay');
      if (id === 'falcon') assert.ok(roof<1.4,'roof rolls into the backlight ahead of the wing');
      for (const side of [-1,1]) {
        const windowAt = (z: number) => new THREE.Raycaster(new THREE.Vector3(side*2,1.401,z),
          new THREE.Vector3(-side,0,0)).intersectObject(body)[0].object.name;
        assert.equal(windowAt(.755),'vehicle-glass',id);
        assert.equal(windowAt(1.358),id === 'falcon' ? 'vehicle-paint' : 'vehicle-glass',id);
        if (id === 'coast') assert.equal(windowAt(1.016),'vehicle-trim','separate cargo window');
        if (id === 'falcon') {
          const back = new THREE.Raycaster(new THREE.Vector3(side*.68,1.414,3),new THREE.Vector3(0,0,-1));
          const hits = back.intersectObject(body);
          assert.equal(hits[0].object.name,'vehicle-trim','wing mount');
          assert.ok(hits.some(hit => hit.object.name==='vehicle-paint' && hit.distance-hits[0].distance<.12),
            'mount overlaps the rear pillar');
        }
      }
      disposeObject(body);
      Object.values(materials).forEach(material => material.dispose());
    }
  }
});

test('each Blender front clip meets the wheel housing on the full section', () => {
  for (const car of VEHICLES.filter(sportsBody)) for (const mirror of [false,true]) {
    const nose = sportsNose(car.body,mirror);
    const position = nose.paint.getAttribute('position');
    const vertices = Array.from({length:position.count},(_,i) => new THREE.Vector3().fromBufferAttribute(position,i));
    for (const [x,y,z] of sportsNoseJoint(car)) {
      const joint = new THREE.Vector3(mirror ? -x : x,y,z);
      assert.ok(vertices.some(v => v.distanceTo(joint) < 1e-6), car.id+' missing joint '+joint.toArray());
    }
    Object.values(nose).forEach(part => part?.dispose());
  }
});

test('closed sports, hatchback and utility windscreens and side glazing clear the driver at eye height', () => {
  for (const car of VEHICLES.filter(v => sportsBody(v) || ['nomad', 'relay', 'summit', 'dune', 'swift', 'falcon', 'coast', 'neon', 'thunder'].includes(v.id))) {
    const materials = createVehicleMaterials('#fff', '#abc');
    const body = buildVehicleBody(car, materials, 'player', undefined, true);
    body.updateMatrixWorld(true);
    const eye = driverSeat(car);
    for (const direction of [new THREE.Vector3(0,0,1), new THREE.Vector3(1,0,0), new THREE.Vector3(-1,0,0)]) {
      const from = eye.clone().addScaledVector(direction, -4);
      const first = new THREE.Raycaster(from, direction, 0, 4).intersectObject(body)[0];
      assert.equal(first?.object.name, 'vehicle-glass', car.id + ' ' + direction.toArray());
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('sports noses have distinct profiles, recessed ducts and exposed fender lamps at both detail levels', () => {
  for (const detail of ['player','rival'] as const) {
    const heights: number[] = [];
    for (const [id,x,opening,brow,lamp] of [
      ['pulse',.42,.366,.534,.79], ['vortex',.13,.426,.738,.845], ['comet',.13,.55,.74,.98],
    ] as const) {
      const car = getVehicle(id);
      const materials = createVehicleMaterials('#fff','#abc',detail);
      const body = buildVehicleBody(car,materials,detail);
      body.updateMatrixWorld(true);
      const front = (x: number,y: number) => new THREE.Raycaster(new THREE.Vector3(x,y,-3),
        new THREE.Vector3(0,0,1),0,1.3).intersectObject(body)[0];
      const top = (x: number,z: number) => new THREE.Raycaster(new THREE.Vector3(x,3,z),
        new THREE.Vector3(0,-1,0)).intersectObject(body)[0].point.y;
      heights.push(top(0,-1.95)*car.scale[1]);
      for (const side of [-1,1]) {
        const core = front(side*x,opening), lip = front(side*x,brow);
        assert.equal(core?.object.name,'vehicle-trim',id);
        assert.equal(lip?.object.name,'vehicle-paint',id);
        assert.ok(core.distance > lip.distance+.08, id+' intake returns behind the leading edge');
        assert.equal(front(side*.78,lamp)?.object.name,'vehicle-light',id);
        assert.ok(top(side*.9,-1.6) > top(0,-1.6)+.06, id+' raised wheel pod');
      }
      disposeObject(body);
      Object.values(materials).forEach(material => material.dispose());
    }
    assert.ok(heights[1] > heights[0]+.04 && heights[2] > heights[1]+.12, detail+' nose height separation');
  }
});

test('three sports tails keep separate cooling exits, rear lamps and plate openings', () => {
  for (const id of ['comet','vortex','pulse']) for (const detail of ['player','rival'] as const) {
    const materials = createVehicleMaterials('#fff','#abc',detail);
    const body = buildVehicleBody(getVehicle(id),materials,detail);
    body.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const rear = (x: number,y: number) => new THREE.Raycaster(
        new THREE.Vector3(x*side,y,3),new THREE.Vector3(0,0,-1)).intersectObject(body)[0].object.name;
      assert.equal(rear(.495,.831) === 'vehicle-paint',id==='comet',id+' painted boot or cooling grille');
      assert.equal(rear(.843,.72) === 'vehicle-brake',id==='pulse',id+' vertical lamp');
      assert.equal(rear(.58,.936) === 'vehicle-brake',id==='vortex',id+' lower horizontal guide');
      assert.equal(rear(.895,.791) === 'vehicle-trim',id==='comet',id+' outer vent');
      assert.notEqual(rear(.16,.997),'vehicle-brake',id+' split lamps');
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('radiator blades and grille inserts stay level and centred across the curved nose', () => {
  for (const vehicle of VEHICLES.filter(v => v.mode === 'car' && !sportsBody(v))) {
    const body = buildVehicleBody(vehicle, createVehicleMaterials('#fff', '#abc'));
    const metal = body.getObjectByName('vehicle-alloy') as THREE.Mesh;
    const position = metal.geometry.getAttribute('position');
    // Bespoke intakes have staggered mesh or unequal-length fins. Compare
    // every metal insert inside the ducts, collapsing repeated UV seams.
    const inserts = new Map([['swift',215],['falcon',47],['coast',234],['solar',25]]);
    const count = inserts.get(vehicle.id);
    if (count) {
      const halves = [-1,1].map(side => {
        const points = new Set<string>();
        for (let i=0; i<position.count; i++) {
          const x = side*position.getX(i), y = position.getY(i), z = position.getZ(i);
          if (x>.001 && x<.64 && y<.814 && z < -2.16) points.add([x,y,z].map(n=>n.toFixed(5)).join());
        }
        return points;
      });
      assert.equal(halves[0].size,count,vehicle.id);
      assert.deepEqual(halves[0],halves[1],vehicle.id);
      disposeObject(body);
      continue;
    }
    // Each blade has four vertices per end. Pair by height on each
    // side, ignoring the diagonals connecting the bevel faces.
    const ends = [-1, 1].map(side => {
      const points = [];
      for (let i=0; i<position.count; i++) {
        const x = position.getX(i)*side, y = position.getY(i), z = position.getZ(i);
        // The raised upper rails of the pickup and SUV reach the lamp
        // line. Keep the desert car's outboard auxiliary optics separate.
        const limit = vehicle.body === 'raid' ? .5 : .71;
        if (x > .43 && x < limit && y < 1 && Math.abs(z + 2.189) < 1e-6) {
          points.push([x,y,z]);
        }
      }
      return points.sort((a,b) => a[1]-b[1]);
    });
    const expected = ['truck','suv','raid','muscle'].includes(vehicle.body) ? 3 : 4;
    assert.equal(ends[0].length, expected, vehicle.id);
    assert.deepEqual(ends[0], ends[1], vehicle.id);
    disposeObject(body);
  }
});

test('grilles and LED signatures stay ahead of the curved bumper on both sides', () => {
  for (const vehicle of VEHICLES.filter(vehicle => vehicle.mode === 'car' && !sportsBody(vehicle))) for (const detail of ['player', 'rival'] as const) {
    const materials = createVehicleMaterials('#dedbd0', '#d77c35', detail);
    const body = buildVehicleBody(vehicle, materials, detail); body.updateMatrixWorld(true);
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 0.63, -3), new THREE.Vector3(0, 0, 1));
      const trim = ray.intersectObject(body.getObjectByName('vehicle-trim')!)[0];
      const paint = ray.intersectObject(body.getObjectByName('vehicle-paint')!)[0];
      assert.ok(trim && paint && trim.distance < paint.distance, `${vehicle.id}/${detail}: grille buried at x=${x}`);
    }
    for (const side of [-1, 1]) {
      const y = vehicle.body === 'muscle' ? 0.93 : ['truck', 'suv'].includes(vehicle.body) ? 0.99 : 0.965;
      const ray = new THREE.Raycaster(new THREE.Vector3(side * 0.74, y, -3), new THREE.Vector3(0, 0, 1));
      assert.equal(ray.intersectObject(body)[0]?.object.name, 'vehicle-light', `${vehicle.id}/${detail}: LED hidden by its housing`);
    }
    disposeObject(body); Object.values(materials).forEach(material => material.dispose());
  }
});

test('four street cars retain their intake shoulders and distinct rear optics at both detail levels', () => {
  for (const id of ['swift','falcon','coast','solar'] as const) for (const detail of ['player','rival'] as const) {
    const materials = createVehicleMaterials('#ddd','#bbb',detail);
    const body = buildVehicleBody(getVehicle(id),materials,detail);
    body.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const material = (x: number, y: number, z: number) => {
        const ray = new THREE.Raycaster(new THREE.Vector3(side*x,y,3*z),new THREE.Vector3(0,0,-z));
        return ray.intersectObject(body)[0]?.object.name;
      };
      // Test the upper shoulder, side wall and lower corner independently.
      const exposed = [[.598,.71],[.591,.647],[.421,.44]].map(([x,y]) => material(x,y,-1) === 'vehicle-paint');
      const expected = { swift:[true,true,false], falcon:[false,true,false],
        coast:[false,false,false], solar:[true,true,true] };
      assert.deepEqual(exposed,expected[id],id+' / '+detail);
      assert.equal(material(.71,1.075,1) === 'vehicle-brake',id==='swift','tall upper chamber');
      assert.equal(material(.15,.934,1) === 'vehicle-brake',id==='falcon','tailgate light guide');
      assert.equal(material(.19,.98,1) === 'vehicle-trim',id==='falcon' || id==='coast','smoked panel');
      if (id==='solar') {
        assert.equal(material(.67,.978,1),'vehicle-brake','annular light');
        assert.notEqual(material(.605,.946,1),'vehicle-brake','separate inner lens');
      }
      if (detail === 'player' && id==='swift') assert.equal(material(.765,.54,-1),'vehicle-light','fog lamp');
      if (detail === 'player' && id==='falcon') assert.equal(material(.31,.486,1),'vehicle-alloy','lower slats');
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('four utility lamp layouts stay distinct around the plate, tailgate and window pillars', () => {
  for (const id of ['nomad','summit','dune','relay']) for (const detail of ['player','rival'] as const) {
    const materials = createVehicleMaterials('#eee','#888',detail);
    const body = buildVehicleBody(getVehicle(id),materials,detail);
    body.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const lit = (x: number,y: number) => new THREE.Raycaster(
        new THREE.Vector3(side*x,y,3),new THREE.Vector3(0,0,-1))
        .intersectObject(body)[0]?.object.name === 'vehicle-brake';
      assert.equal(lit(.86,.843),id==='nomad','vertical pickup lamp');
      assert.equal(lit(.573,.945),id==='summit','wide horizontal cluster');
      assert.equal(lit(.365,.953),id==='dune','segmented strip');
      assert.equal(lit(.857,1.293),id==='relay','door pillar stack');
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('classic rear optics and exhaust tips retain the distinct coupe and muscle profiles', () => {
  for (const id of ['thunder','neon']) {
    const materials = createVehicleMaterials('#ddd','#999');
    const body = buildVehicleBody(getVehicle(id),materials);
    body.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const rear = (x: number,y: number) => new THREE.Raycaster(
        new THREE.Vector3(x*side,y,3),new THREE.Vector3(0,0,-1)).intersectObject(body)[0];
      assert.equal(rear(.676,.95).object.name,id==='neon' ? 'vehicle-brake' : 'vehicle-alloy');
      assert.equal(rear(.775,.472).point.z>2.17,id==='thunder','wide exhaust throat');
      assert.equal(rear(.815,.445).object.name,id==='thunder' ? 'vehicle-alloy' : 'vehicle-paint');
    }
    disposeObject(body);
    Object.values(materials).forEach(material => material.dispose());
  }
});

test('race number decals follow the door skin and read in the same direction on both sides', () => {
  for (const vehicle of VEHICLES.filter(vehicle => vehicle.mode === 'car')) {
    const materials = createVehicleMaterials('#dedbd0', '#d77c35');
    const body = buildVehicleBody(vehicle, materials); body.updateMatrixWorld(true);
    const paint = body.getObjectByName('vehicle-paint')!;
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(buildDoorDecalGeometry(vehicle, side), materials.paint); decal.updateMatrixWorld(true);
      for (const y of [0.76, 0.87, 0.98]) for (const z of [-0.19, 0, 0.16]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(side * 2, y, z), new THREE.Vector3(-side, 0, 0));
        const label = ray.intersectObject(decal)[0], panel = ray.intersectObject(paint)[0];
        assert.ok(label && panel && label.distance < panel.distance && panel.distance - label.distance < 0.014, `${vehicle.id}: decal sits just outside the door`);
      }
      const positions = decal.geometry.getAttribute('position');
      const uv = decal.geometry.getAttribute('uv');
      const left = new THREE.Vector3().fromBufferAttribute(positions, 0), right = new THREE.Vector3().fromBufferAttribute(positions, 8);
      assert.equal(uv.getX(0), 0); assert.equal(uv.getX(8), 1);
      assert.ok(right.sub(left).dot(new THREE.Vector3(0, 0, -side)) > 0, 'UV right points right when viewed from outside');
      decal.geometry.dispose();
    }
    disposeObject(body); Object.values(materials).forEach(material => material.dispose());
  }
});

test('vehicle swaps own their materials and reflection sources can be released independently', () => {
  const first = createVehicleMaterials('#dedbd0', '#d77c35');
  const second = createVehicleMaterials('#ae4133', '#efebe0');
  const body = buildVehicleBody(VEHICLES[1], first);
  let disposed = 0; let replacementDisposed = false;
  first.paint.addEventListener('dispose', () => { disposed++; });
  second.paint.addEventListener('dispose', () => { replacementDisposed = true; });
  disposeObject(body);
  assert.equal(disposed, 1); assert.equal(replacementDisposed, false);
  const outdoor = createVehicleEnvironment('#8bafc4', '#e1e3d9', '#536348');
  const indoor = createVehicleEnvironment('#273040', '#818690', '#3c4147', true);
  assert.equal(outdoor.image.data.length, 1024 * 512 * 4);
  assert.notDeepEqual(outdoor.image.data, indoor.image.data);
  assert.equal(outdoor.mapping, THREE.EquirectangularReflectionMapping);
  assert.equal(outdoor.colorSpace, THREE.LinearSRGBColorSpace);
  assert.equal(outdoor.type, THREE.HalfFloatType);
  assert.ok(indoor.image.data.some(v => THREE.DataUtils.fromHalfFloat(v) > 1));
  outdoor.dispose(); indoor.dispose(); Object.values(second).forEach(material => material.dispose());
});
