import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { proceduralRivals } from './procedural-rivals.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { GhostFleet } from '../src/render/ghost.ts';
import { Driver } from '../src/render/driver.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { capturePose } from '../src/presentation.ts';
import { buildWorld } from '../src/render/world.ts';
import { getStage } from '../src/content/stages.ts';

test('spatial chunks retain every triangle, normal and UV with tight local bounds', () => {
  const geometry = new THREE.PlaneGeometry(4000, 100, 2000, 1).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial();
  const source = new THREE.Mesh(geometry, material); source.name = 'road'; source.position.x = 23;
  const root = new THREE.Group(); root.add(source);
  const original = Array.from(geometry.index!.array);
  new SceneryChunks(root);
  const group = root.getObjectByName('road')!;
  assert.ok(group instanceof THREE.Group && group.children.length > 1);
  assert.equal(group.position.x, 23);
  const moving = new THREE.Object3D();
  root.add(moving);
  moving.position.x = 12;
  const triangles: string[] = [];
  const point = new THREE.Vector3();
  for (const child of group.children) {
    assert.ok(child instanceof THREE.Mesh);
    assert.equal(child.matrixWorld.elements[12], 23);
    child.updateMatrixWorld = () => assert.fail('frozen road chunks should skip frame traversal');
    const chunk = child.geometry as THREE.BufferGeometry;
    for (const name of ['position', 'normal', 'uv']) assert.equal(chunk.getAttribute(name), geometry.getAttribute(name), 'share vertex buffers without duplicating the full stage');
    assert.ok(chunk.boundingBox!.max.x - chunk.boundingBox!.min.x <= 516);
    for (let i = 0; i < chunk.index!.count; i += 3) {
      const ids = [chunk.index!.getX(i), chunk.index!.getX(i + 1), chunk.index!.getX(i + 2)];
      triangles.push(ids.join(','));
      for (const id of ids) assert.ok(chunk.boundingBox!.containsPoint(point.fromBufferAttribute(chunk.getAttribute('position'), id)));
    }
  }
  assert.deepEqual(triangles.sort(), Array.from({ length: original.length / 3 }, (_, i) => original.slice(i * 3, i * 3 + 3).join(',')).sort());
  root.updateMatrixWorld(true);
  assert.equal(moving.matrixWorld.elements[12], 12);
  for (const x of [-1700, -1024, -512, 0, 512, 1024, 1700]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x + 23, 10, 0), new THREE.Vector3(0, -1, 0));
    assert.ok(Math.abs(ray.intersectObject(group)[0].point.y) < 1e-8, 'chunk boundaries must have no road gaps');
  }
  disposeObject(root);
});

test('static strips trim independent camera and shadow draws without dropping edge triangles', () => {
  const root = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(1024, 4, 1024, 1).translate(512, 0, 0);
  const source = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  source.name = 'track-guardrails';
  source.position.set(75, 0, -30);
  source.scale.x = 1.25;
  root.add(source);
  const chunks = new SceneryChunks(root);
  const mesh = root.children[0].children[0] as THREE.Mesh;
  mesh.castShadow = true;
  const cell = mesh.geometry, indices = cell.index!, version = indices.version;
  const camera = new THREE.OrthographicCamera(-30, 30, 10, -10, .1, 100);
  const light = camera.clone();
  light.position.x = 612;
  light.updateMatrixWorld();
  const shadow = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse));
  const point = new THREE.Vector3(), box = new THREE.Box3();
  function check(view: THREE.Frustum) {
    const { start, count } = cell.drawRange;
    assert.equal(start % 3, 0);
    assert.equal(count % 3, 0);
    assert.ok(count > 0 && count < indices.count / 2);
    for (let i = 0; i < indices.count; i += 3) {
      box.makeEmpty();
      for (let j = i; j < i + 3; j++) {
        box.expandByPoint(point.fromBufferAttribute(cell.attributes.position, indices.getX(j)).applyMatrix4(mesh.matrixWorld));
      }
      if (view.intersectsBox(box)) assert.ok(i >= start && i < start + count);
    }
  }
  for (const x of [75, 396, 690, 135]) {
    camera.position.x = x;
    const view = chunks.update(camera, 800, shadow);
    assert.ok(mesh.visible);
    mesh.onBeforeShadow();
    check(shadow);
    mesh.onAfterShadow();
    assert.deepEqual(cell.drawRange, { start: 0, count: Infinity });
    mesh.onBeforeRender();
    check(view);
    mesh.onAfterRender();
    assert.deepEqual(cell.drawRange, { start: 0, count: Infinity });
    assert.equal(indices.version, version);
  }
  disposeObject(root);
});

test('chunk indices preserve the WebGL restart boundary and vertex IDs above it', () => {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(65537 * 3), 3);
  positions.setX(65535, 600);
  positions.setX(65536, 1200);
  geometry.setAttribute('position', positions);
  const ids = [1, 65535, 65536];
  geometry.setIndex(Array.from({ length: 3000 }, (_, i) => ids[Math.floor(i / 3) % 3]));
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  new SceneryChunks(root);
  const parts = root.children[0].children as THREE.Mesh[];
  assert.deepEqual(parts.map(mesh => mesh.geometry.index!.getX(0)), ids);
  assert.deepEqual(parts.map(mesh => mesh.geometry.index!.array.BYTES_PER_ELEMENT), [2, 4, 4]);
  disposeObject(root);
});

test('static instance bounds match Three in one pass for tilted, mirrored and flat props', () => {
  const root = new THREE.Group();
  const geometry = new THREE.BoxGeometry(2, 5, 3).translate(.75, 2, -.2);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 45);
  const pose = new THREE.Object3D();
  for (let i = 0; i < mesh.count; i++) {
    pose.position.set(Math.sin(i) * 180, i * 1.5, Math.cos(i * .42) * 210);
    pose.rotation.set(i * .09, i / 7, -i / 5);
    pose.scale.set(i % 2 ? -.4 : 2, 1 + i / 17, i % 3 ? 1.4 : 0);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  }
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  const bounds = mesh.boundingBox!.clone(), sphere = mesh.boundingSphere!.clone();
  mesh.boundingBox = mesh.boundingSphere = null;
  let reads = 0;
  const getMatrix = mesh.getMatrixAt.bind(mesh);
  mesh.getMatrixAt = (i, matrix) => { reads++; getMatrix(i, matrix); };
  root.add(mesh);
  new SceneryChunks(root);
  assert.equal(reads, mesh.count);
  assert.ok(bounds.equals(mesh.boundingBox!));
  assert.ok(sphere.equals(mesh.boundingSphere!));
  disposeObject(root);
});

test('instanced quality changes retain the same original subset and restore all instances', () => {
  const geometry = new THREE.BoxGeometry(1, 2, 1); const material = new THREE.MeshStandardMaterial();
  const source = new THREE.InstancedMesh(geometry, material, 100); source.name = 'trees';
  const matrix = new THREE.Matrix4(); const color = new THREE.Color();
  for (let i = 0; i < 100; i++) {
    source.setMatrixAt(i, matrix.makeTranslation((i % 10) * 600, i, Math.floor(i / 10) * 600));
    source.setColorAt(i, color.setRGB(i / 100, 0.2, 0.3));
  }
  const root = new THREE.Group(); root.add(source); const chunks = new SceneryChunks(root);
  const group = root.getObjectByName('trees')!;
  for (const count of [58, 0, 100, 37, 100]) {
    chunks.setInstanceCount(source, count);
    const ids: number[] = [];
    for (const object of group.children) {
      assert.ok(object instanceof THREE.InstancedMesh);
      assert.equal(object.geometry, geometry); assert.equal(object.material, material);
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix); object.getColorAt(i, color);
        const id = matrix.elements[13]; ids.push(id);
        assert.ok(Math.abs(color.r - id / 100) < 1e-6);
      }
    }
    assert.deepEqual(ids.sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i));
  }
  let geometryDisposals = 0; let materialDisposals = 0;
  geometry.addEventListener('dispose', () => geometryDisposals++);
  material.addEventListener('dispose', () => materialDisposals++);
  disposeObject(root); assert.equal(geometryDisposals, 1); assert.equal(materialDisposals, 1);
});

test('dense cells share storage and refresh cached visibility on projection, fog and count changes', () => {
  const root = new THREE.Group(), matrix = new THREE.Matrix4(), tint = new THREE.Color();
  const source = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 80);
  for (let i = 0; i < 80; i++) {
    source.setMatrixAt(i, matrix.makeTranslation(i < 40 ? 0 : 600, i, -700));
    source.setColorAt(i, tint.setRGB(i / 128, .5, 1));
  }
  root.add(source);
  const chunks = new SceneryChunks(root);
  const [near, side] = root.children[0].children as THREE.InstancedMesh[];
  for (const part of [near, side]) {
    assert.equal(part.instanceMatrix.array.buffer, source.instanceMatrix.array.buffer);
    assert.equal(part.instanceColor!.array.buffer, source.instanceColor!.array.buffer);
    assert.equal(part.instanceMatrix.count, 40);
  }
  assert.equal(side.instanceColor!.getX(0), 40 / 128);
  const camera = new THREE.PerspectiveCamera(100, 1, .1, 2000);
  const frustum = chunks.update(camera, 800);
  assert.ok(near.visible && side.visible);
  let tests = 0;
  const intersects = frustum.intersectsBox.bind(frustum);
  frustum.intersectsBox = box => { tests++; return intersects(box); };
  chunks.update(camera, 800);
  assert.equal(tests, 0);
  camera.fov = 40; camera.updateProjectionMatrix();
  chunks.update(camera, 800);
  assert.ok(tests > 0 && near.visible && !side.visible);
  chunks.update(camera, 500);
  assert.equal(near.visible, false);
  chunks.update(camera, 800);
  assert.equal(near.visible, true);
  chunks.setInstanceCount(source, 0); chunks.update(camera, 800);
  assert.equal(near.visible, false);
  chunks.setInstanceCount(source, 80); chunks.update(camera, 800);
  assert.equal(near.visible, true);
  disposeObject(root);
});

test('paired scenery shares partitioned transforms without sharing tint, bounds or active count', () => {
  const root = new THREE.Group(), material = new THREE.MeshBasicMaterial();
  const crowns = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 6, 6), material, 100);
  const trunks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 4, 1), material, 100);
  crowns.name = 'crowns'; trunks.name = 'trunks';
  trunks.instanceMatrix = crowns.instanceMatrix;
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  for (let i = 0; i < 100; i++) {
    crowns.setMatrixAt(i, matrix.makeTranslation((i % 2) * 600, 0, i));
    crowns.setColorAt(i, tint.setRGB(0, 1, 0));
    trunks.setColorAt(i, tint.setRGB(1, 0, 0));
  }
  root.add(crowns, trunks);
  const chunks = new SceneryChunks(root);
  const tops = root.getObjectByName('crowns')!.children as THREE.InstancedMesh[];
  const stems = root.getObjectByName('trunks')!.children as THREE.InstancedMesh[];
  assert.equal(tops.length, 2);
  chunks.setInstanceCount(trunks, 20);
  tops.forEach((top, i) => {
    const stem = stems[i];
    assert.equal(stem.instanceMatrix, top.instanceMatrix);
    assert.equal(stem.count, 10); assert.equal(top.count, 50);
    assert.equal(stem.instanceColor!.getX(0), 1); assert.equal(top.instanceColor!.getX(0), 0);
    assert.ok(stem.boundingBox!.max.x < top.boundingBox!.max.x);
  });
  disposeObject(root);
});

test('zero-scale scenery slots never draw or shift the selected quality subset', () => {
  const root = new THREE.Group();
  const source = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 90);
  const empty = new THREE.InstancedMesh(source.geometry, source.material, 90);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    matrix.makeScale(0, 0, 0).setPosition(i * 17, i, 0);
    empty.setMatrixAt(i, matrix);
    if (i % 3) matrix.makeScale(1, 1, 0).setPosition(i * 17, i, 0);
    source.setMatrixAt(i, matrix);
  }
  root.add(source, empty);
  const chunks = new SceneryChunks(root);
  for (const count of [90, 35, 0, 90]) {
    chunks.setInstanceCount(source, count);
    chunks.setInstanceCount(empty, count);
    assert.equal(empty.count, 0);
    const ids: number[] = [];
    root.traverse(mesh => {
      if (!(mesh instanceof THREE.InstancedMesh)) return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        ids.push(matrix.elements[13]);
      }
    });
    assert.deepEqual(ids.sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i).filter(i => i % 3));
  }
  disposeObject(root);
});

test('fog culling follows camera depth and restores scenery after the camera moves', () => {
  const root = new THREE.Group();
  const side = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial()); side.position.set(500, 0, -700);
  const distant = side.clone(); distant.position.set(500, 0, -1000); root.add(side, distant);
  const chunks = new SceneryChunks(root); const camera = new THREE.PerspectiveCamera(100, 1.8, 0.1, 6500);
  chunks.update(camera, 800);
  assert.equal(side.visible, true, 'radial distance must not remove scenery before the fog plane');
  assert.equal(distant.visible, false);
  camera.position.set(500, 0, -900); chunks.update(camera, 800);
  assert.equal(distant.visible, true, 'free-camera movement brings distant chunks back');
  disposeObject(root);
});

test('distant scenery is rejected by region without losing fog-edge details or off-camera casters', () => {
  const root = new THREE.Group();
  const geometry = new THREE.BoxGeometry(2, 5, 6);
  const matrix = new THREE.Matrix4();
  const objects: THREE.InstancedMesh[] = [];
  // Stacked layers along a long course, with a different draw range on each.
  for (let section = -2; section < 14; section++) {
    for (let layer = 0; layer < 16; layer++) {
      const material = new THREE.MeshLambertMaterial();
      if (layer % 3 === 0) material.userData.drawDistance = 180;
      if (layer === 1) material.userData.passRange = 2;
      const mesh = new THREE.InstancedMesh(geometry, material, 1);
      mesh.setMatrixAt(0, matrix.makeTranslation(20 + layer * 3, 0, -section * 1024 - 120));
      root.add(mesh);
      objects.push(mesh);
    }
  }
  const chunks = new SceneryChunks(root);
  objects.forEach((mesh, i) => { mesh.castShadow = i % 2 === 0; });
  const camera = new THREE.PerspectiveCamera(70, 1.8, .1, 16000);
  const view = chunks.update(camera, 800);
  let checks = 0;
  const intersects = view.intersectsBox.bind(view);
  view.intersectsBox = box => { checks++; return intersects(box); };
  const light = new THREE.OrthographicCamera(-100, 100, 100, -100, .1, 250);
  light.position.z = 1024;
  light.updateMatrixWorld();
  const shadow = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse));
  camera.rotation.y = -Math.PI / 2;
  chunks.update(camera, 800);
  assert.ok(checks <= objects.length / 4, `side view needed ${checks} box checks`);
  assert.ok(objects.every(mesh => !mesh.visible));
  for (const [z, yaw, far, shade] of [[-2, 0, 16000, false], [0, 0, 800, true], [0, 0, 800, false],
    [-4100, 0, 800, false], [-4200, Math.PI, 700, true], [0, 0, 800, false]] as const) {
    camera.position.z = z;
    camera.rotation.y = yaw;
    chunks.update(camera, far, shade ? shadow : undefined);
    for (const mesh of objects) {
      const box = mesh.boundingBox!, data = mesh.material.userData;
      const inRange = box.distanceToPoint(camera.position) <= (data.drawDistance ?? Infinity);
      const depth = yaw ? box.min.z - z : z - box.max.z;
      const visible = depth <= far * (data.passRange ?? 1) && intersects(box);
      const caster = shade && mesh.castShadow && shadow.intersectsBox(box);
      assert.equal(mesh.visible, inRange && (visible || caster));
    }
  }
  disposeObject(root);
});

test('all visible rival cabins retain full detail with shared geometry and independent poses', () => {
  const race = new Race(new Track()); race.phase = 'racing';
  const fleet = proceduralRivals(); const poses = capturePose(race).rivals;
  assert.equal(fleet.group.getObjectByName('driver'), undefined);
  fleet.update(race, poses, 1 / 60);
  const drivers = fleet.group.children.map(car => car.getObjectByName('driver') as THREE.SkinnedMesh);
  assert.equal(drivers.length, 5);
  assert.ok(drivers.every(driver => driver instanceof THREE.SkinnedMesh && driver.visible));
  const { geometry, material } = drivers[0];
  assert.ok(drivers.every(driver => driver.geometry === geometry && driver.material === material));
  assert.equal(new Set(drivers.map(driver => driver.skeleton.bones[0])).size, drivers.length);
  const reference = new Driver(fleet.lineup![0].vehicle);
  assert.deepEqual(geometry.index!.array, reference.mesh.geometry.index!.array);
  for (const key of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) {
    assert.deepEqual(geometry.getAttribute(key).array, reference.mesh.geometry.getAttribute(key).array);
  }
  let vehicleTriangles = 0, driverTriangles = 0, meshes = 0;
  const buffers = new Set<THREE.BufferGeometry>();
  fleet.group.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    meshes++;
    buffers.add(node.geometry);
    const triangles = (node.geometry.index?.count ?? node.geometry.getAttribute('position').count) / 3
      * (node instanceof THREE.InstancedMesh ? node.count : 1);
    if (node instanceof THREE.SkinnedMesh) driverTriangles += triangles;
    else vehicleTriangles += triangles;
  });
  assert.ok(meshes <= 40 && vehicleTriangles < 24000);
  assert.equal(driverTriangles, drivers.length * reference.mesh.geometry.index!.count / 3);
  assert.ok(driverTriangles <= 19640, 'count the cost of drawing every animated driver');
  assert.ok(buffers.size <= 34, 'matching wheel sets and driver geometry are shared');
  const weights = geometry.getAttribute('skinWeight'), indices = geometry.getAttribute('skinIndex');
  assert.ok(weights.normalized && weights.array instanceof Uint8Array && indices.array instanceof Uint8Array);
  for (let i = 0; i < weights.count; i++) {
    assert.equal(weights.getX(i), 1);
    assert.equal(weights.getY(i) + weights.getZ(i) + weights.getW(i), 0);
    assert.ok(indices.getX(i) < drivers[0].skeleton.bones.length);
  }
  const shader = { ...THREE.ShaderLib.standard } as THREE.WebGLProgramParametersWithUniforms;
  assert.ok(material instanceof THREE.MeshStandardMaterial);
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.equal(shader.vertexShader.match(/getBoneMatrix\(/g)?.length, 1);
  assert.doesNotMatch(shader.vertexShader, /#include <(?:skinbase|skinnormal|skinning)_vertex>/);
  let disposed = 0;
  geometry.addEventListener('dispose', () => disposed++);
  disposeObject(reference.mesh);
  disposeObject(fleet.group);
  assert.equal(disposed, 1);
});

test('a cabin entering the camera frustum resumes the same pose as a continuously animated driver', () => {
  const race = new Race(new Track()); race.phase = 'racing';
  const fleet = proceduralRivals(), poses = capturePose(race).rivals;
  const car = fleet.group.children[0], rival = race.opponents.cars[0];
  const reference = new Driver(fleet.lineup![0].vehicle);
  const camera = new THREE.PerspectiveCamera(65, 1, .1, 100);
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  const pose = poses[0];
  pose.speed = 24; pose.driftAngle = .2; pose.steering = .5;
  camera.position.copy(pose.position).add(new THREE.Vector3(0, 1, 10));
  let previous: THREE.SkinnedMesh | undefined;
  for (const visible of [false, false, true, false, true]) {
    camera.rotation.y = visible ? 0 : Math.PI;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    rival.braking = !visible;
    reference.update(-pose.steering * .28, pose.driftAngle, pose.speed, rival.braking, false, 1 / 60);
    fleet.update(race, poses, 1 / 60, false, frustum);
    const pilot = car.getObjectByName('driver') as THREE.SkinnedMesh | undefined;
    if (!visible) {
      assert.equal(pilot, previous);
      if (pilot) assert.equal(pilot.visible, false);
      continue;
    }
    assert.ok(pilot?.visible);
    if (previous) assert.equal(pilot, previous);
    previous = pilot;
    pilot.skeleton.bones.forEach((bone, i) => {
      assert.ok(bone.position.equals(reference.mesh.skeleton.bones[i].position));
      assert.ok(bone.quaternion.equals(reference.mesh.skeleton.bones[i].quaternion));
    });
  }
  disposeObject(reference.mesh);
  disposeObject(fleet.group);
});

test('hidden rivals and ghosts skip matrix traversal and resume in the current world transform', () => {
  for (const fleet of [new RivalCars('car', false, false, []), new GhostFleet()]) {
    const root = new THREE.Group(), car = new THREE.Group(), wheel = new THREE.Object3D();
    root.add(fleet.group);
    fleet.group.add(car);
    car.add(wheel);
    let visits = 0;
    const update = wheel.updateMatrixWorld.bind(wheel);
    wheel.updateMatrixWorld = force => { visits++; update(force); };
    root.updateMatrixWorld();
    assert.equal(visits, 1);
    car.visible = false;
    root.position.x = 10;
    fleet.group.position.x = 4;
    car.position.x = 2;
    wheel.position.x = 1;
    root.updateMatrixWorld(true);
    car.visible = true;
    fleet.group.visible = false;
    root.updateMatrixWorld();
    assert.equal(visits, 1);
    fleet.group.visible = true;
    root.updateMatrixWorld();
    assert.equal(visits, 2);
    assert.equal(wheel.matrixWorld.elements[12], 17);
  }
});

test('offscreen rivals skip wheel uploads unless the shadow pass or damage effects need them', () => {
  const race = new Race(new Track()); race.phase = 'racing';
  const fleet = proceduralRivals(), poses = capturePose(race).rivals;
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 200);
  const view = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const light = new THREE.Frustum().setFromProjectionMatrix(
    camera.projectionMatrix.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  race.position.x = race.position.z = 0;
  const wheels = fleet.group.children.map(car => car.children.find(node => node instanceof THREE.InstancedMesh) as THREE.InstancedMesh);
  for (const pose of poses) {
    Object.assign(pose.position, { x: 0, y: 0, z: 35 });
    pose.speed = 30;
  }
  const update = (shadow?: THREE.Frustum) => fleet.update(race, poses, 1/60, false, view, 1, camera.position, undefined, shadow);
  try {
    const versions = wheels.map(w => w.instanceMatrix.version);
    update();
    assert.ok(fleet.group.children.every(car => !car.visible));
    assert.deepEqual(wheels.map(w => w.instanceMatrix.version), versions);
    update(light);
    assert.ok(fleet.group.children.every(car => car.visible));
    assert.ok(wheels.every((w, i) => w.instanceMatrix.version > versions[i]));
    const rival = race.opponents.cars[0];
    race.damage.wall(rival.id, fleet.lineup![0].vehicle, 1, 60, 0, -1);
    poses[1].position.z = -35;
    update();
    assert.deepEqual(fleet.group.children.map(car => car.visible), [true, true, false, false, false]);
    assert.equal(fleet.group.children[1].position.z, -35);
  } finally { disposeObject(fleet.group); }
});

test('hidden rivals skip wheel updates and resume using the current pose when visible', () => {
  const race = new Race(new Track()); race.phase = 'racing';
  const fleet = proceduralRivals(); const poses = capturePose(race).rivals;
  const car = fleet.group.children[0];
  const wheels = car.children.filter((object): object is THREE.InstancedMesh => object instanceof THREE.InstancedMesh);
  assert.equal(wheels.length, 2);
  assert.equal(wheels[0].instanceMatrix, wheels[1].instanceMatrix);
  fleet.update(race, poses, 1 / 60);
  const versions = wheels.map(wheel => wheel.instanceMatrix.version);
  poses[0].position.x += 1000;
  fleet.update(race, poses, 1 / 60);
  assert.equal(car.visible, false); assert.deepEqual(wheels.map(wheel => wheel.instanceMatrix.version), versions);
  poses[0].position.x -= 1000; poses[0].position.z -= 1;
  fleet.update(race, poses, 1 / 60);
  assert.equal(car.visible, true); assert.equal(car.position.z, poses[0].position.z);
  wheels.forEach((wheel, i) => assert.ok(wheel.instanceMatrix.version > versions[i]));
  const matrix = wheels[0].instanceMatrix, stopped = matrix.version;
  fleet.update(race, poses, 0);
  assert.equal(matrix.version, stopped, 'unchanged wheels do not trigger an upload');
  poses[0].steering = .35;
  fleet.update(race, poses, 0);
  assert.equal(matrix.version, stopped + 1);
  const left = new THREE.Matrix4(), right = new THREE.Matrix4();
  wheels[0].getMatrixAt(0, left);
  wheels[0].getMatrixAt(1, right);
  assert.deepEqual(left.elements.slice(0, 12), right.elements.slice(0, 12));
  assert.ok(left.elements[12] < 0 && right.elements[12] > 0);
  poses[0].ride!.travel[1] += .03;
  fleet.update(race, poses, 0);
  assert.equal(matrix.version, stopped + 2);
  const moved = new THREE.Matrix4();
  wheels[0].getMatrixAt(1, moved);
  assert.ok(moved.elements[13] > right.elements[13]);
  wheels[0].getMatrixAt(0, moved);
  assert.ok(moved.equals(left));
  disposeObject(fleet.group);
});

test('representative long-course views submit less than half the scene geometry within a bounded batch budget', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } as unknown as Document;
  const triangles = (mesh: THREE.Mesh) => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3
    * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
  try {
    for (const id of ['pine', 'crescent-dunes', 'jade-serpent', 'ridge-descent'] as const) {
      const root = new THREE.Group(); const track = new Track(getStage(id)); const scenery = buildWorld(root, track);
      root.updateMatrixWorld(true);
      let total = 0;
      root.traverse(object => { if (object instanceof THREE.Mesh) total += triangles(object); });
      try {
        for (const fraction of [0, 0.25, 0.5]) {
          const p = track.sample(track.length * fraction); const ahead = track.position(track.length * fraction + 30);
          const camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.12, 6500);
          camera.position.set(p.x - p.tx * 9.5, p.y + 3.9, p.z - p.tz * 9.5);
          camera.lookAt(ahead.x, p.y + 1.1, ahead.z); scenery.chunks!.update(camera, 800);
          const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
          let submitted = 0; let batches = 0;
          root.traverseVisible(object => {
            if (object instanceof THREE.Mesh && frustum.intersectsObject(object)) { submitted += triangles(object); batches++; }
          });
          assert.ok(submitted < total / 2, `${id}/${fraction}: distant geometry was not culled`);
          assert.ok(batches <= 110, `${id}/${fraction}: excessive spatial batches`);
        }
      } finally { disposeObject(root); }
    }
  } finally { globalThis.document = original; }
});

test('near grass submits only local patches and keeps the selected subset when the camera moves', () => {
  const root = new THREE.Group(), material = new THREE.MeshLambertMaterial();
  Object.assign(material.userData, { blades: true, drawDistance: 26 });
  const grass = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, 512);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < grass.count; i++) grass.setMatrixAt(i, matrix.makeTranslation(0, 0, -i - .5));
  root.add(grass);
  const chunks = new SceneryChunks(root), camera = new THREE.PerspectiveCamera();
  for (const count of [512, 256, 512]) {
    chunks.setInstanceCount(grass, count);
    for (const z of [0, 60, 128, 245, 410]) {
      camera.position.z = -z;
      chunks.update(camera, 800);
      const submitted = new Set<number>();
      root.traverseVisible(part => {
        if (!(part instanceof THREE.InstancedMesh)) return;
        for (let i = 0; i < part.count; i++) {
          part.getMatrixAt(i, matrix);
          submitted.add(-matrix.elements[14] - .5);
        }
      });
      assert.ok(submitted.size <= 128, `submitted ${submitted.size} grass patches at ${z}`);
      for (let i = z; i < Math.min(z + 23, count); i++) assert.ok(submitted.has(i));
      for (const i of submitted) assert.ok(i < count);
    }
  }
  disposeObject(root);
});

test('short-range spray skips distant draws and reappears near the falls', () => {
  const root = new THREE.Group();
  const spray = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshLambertMaterial());
  spray.material.userData.drawDistance = 145;
  spray.position.z = -180;
  root.add(spray);
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, .1, 3000);
  const chunks = new SceneryChunks(root);
  chunks.update(camera, 800);
  assert.equal(spray.visible, false);
  camera.position.z = -50;
  chunks.update(camera, 800);
  assert.equal(spray.visible, true);
  disposeObject(root);
});

test('short-range hillside patches are culled behind the camera and restored when turning', () => {
  const root = new THREE.Group();
  const material = new THREE.MeshLambertMaterial();
  material.userData.drawDistance = 150;
  const cliffs = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 4, 5), material, 2);
  cliffs.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-98, 0, 32));
  cliffs.setMatrixAt(1, new THREE.Matrix4().makeTranslation(98, 0, 32));
  root.add(cliffs);
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, .1, 3000);
  const chunks = new SceneryChunks(root);
  chunks.update(camera, 800);
  assert.equal(cliffs.visible, false);
  camera.rotation.y = Math.PI;
  chunks.update(camera, 800);
  assert.equal(cliffs.visible, true);
  camera.position.z = -164;
  chunks.update(camera, 800);
  assert.equal(cliffs.visible, false);
  disposeObject(root);
});
