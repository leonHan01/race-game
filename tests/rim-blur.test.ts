import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RimBlur, watchRim } from '../src/render/rim-blur.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { Offroader } from '../src/render/offroader.ts';
import { RoadCar } from '../src/render/road-car.ts';
import { applyPlayerRims } from '../src/render/player-rims.ts';

function fixture() {
  const blur = new RimBlur();
  const size = new THREE.Vector2(1280, 720);
  const camera = new THREE.PerspectiveCamera(58, size.x/size.y, .1, 100);
  camera.position.set(6, .5, 0);
  camera.lookAt(0, .5, 0);
  const renderer = {
    getRenderTarget: () => null,
    getDrawingBufferSize: (out: THREE.Vector2) => out.copy(size),
  } as THREE.WebGLRenderer;
  const root = new THREE.Group();
  function frame(dt = 1/60) {
    root.updateMatrixWorld();
    camera.updateMatrixWorld();
    blur.begin(renderer, camera, dt, false);
    blur.collect(root);
    blur.finish();
    return blur.mesh.geometry.instanceCount;
  }
  return { blur, camera, frame, root, size };
}

test('rim exposure follows angular speed in either direction, independent of frame rate', () => {
  const { blur, root, frame } = fixture();
  const wheel = new THREE.Group();
  root.add(wheel);
  watchRim(wheel, .26, .14);
  const sweep = blur.mesh.geometry.attributes.sweep;
  assert.equal(frame(), 0);
  wheel.rotation.x -= .3;
  assert.equal(frame(), 0);
  wheel.rotation.x -= 1;
  assert.equal(frame(), 1);
  for (const name of ['hub', 'axisY', 'axisZ', 'sweep']) {
    const attribute = blur.mesh.geometry.getAttribute(name) as THREE.InstancedBufferAttribute;
    assert.deepEqual(attribute.updateRanges, [{ start: 0, count: attribute.itemSize }]);
  }
  const strength = sweep.getZ(0), arc = sweep.getY(0);
  assert.ok(strength > 0 && strength < .72);
  wheel.rotation.x += 2;
  assert.equal(frame(1/30), 1);
  assert.equal(sweep.getZ(0), strength);
  assert.equal(sweep.getY(0), arc);
  wheel.rotation.x += 3;
  assert.equal(frame(), 1);
  assert.ok(sweep.getZ(0) > strength && sweep.getY(0) > arc);
  assert.equal(frame(), 0, 'locked wheel');
  assert.equal(frame(0), 0);
  wheel.rotation.x += 30;
  assert.equal(frame(), 0, 'skip discontinuity after pause');
  assert.equal(blur.mesh.visible, false);
  disposeObject(blur.mesh);
});

test('rim collection skips unrelated subtrees and follows late, hidden and reparented axles', () => {
  const { root, frame, blur } = fixture();
  const body = new THREE.Group(), axle = new THREE.Group(), wheel = new THREE.Group();
  body.traverseVisible = () => assert.fail('body traversal is independent of wheel count');
  root.add(body);
  assert.equal(frame(), 0);
  watchRim(wheel, .26, .14);
  axle.add(wheel);
  root.add(axle);
  assert.equal(frame(), 0);
  wheel.rotation.x += 2;
  assert.equal(frame(), 1);
  axle.visible = false;
  wheel.rotation.x += 2;
  assert.equal(frame(), 0);
  axle.visible = true;
  axle.removeFromParent();
  wheel.rotation.x += 2;
  assert.equal(frame(), 0);
  body.add(axle);
  assert.equal(frame(), 0);
  wheel.rotation.x += 2;
  assert.equal(frame(), 1);
  disposeObject(blur.mesh);
  disposeObject(root);
});

test('only visible rim faces contribute to one bounded copy, even near a screen edge', () => {
  const { blur, root, frame, size, camera } = fixture();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  const angles = [0, 0];
  root.add(mesh);
  for (const i of [0,1]) {
    const side = i ? 1 : -1;
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(side, .5, 4.7));
    watchRim(mesh, .27, side * .14, false, () => angles[i], i);
  }
  frame();
  angles[0] = angles[1] = 2;
  assert.equal(frame(), 1);
  const texture = blur.mesh.material.uniforms.snapshot.value as THREE.FramebufferTexture;
  const crop = blur.mesh.material.uniforms.crop.value as THREE.Vector4;
  assert.ok(texture.image.width < size.x && texture.image.height < size.y);
  assert.ok(crop.x - crop.z >= 0 && crop.y - crop.w >= 0);
  assert.ok((crop.x - crop.z + 1) * texture.image.width <= size.x);
  assert.equal(blur.mesh.material.depthWrite, false);
  assert.equal(blur.mesh.material.depthTest, true);
  mesh.visible = false;
  assert.equal(frame(), 0);
  mesh.visible = true;
  angles[1] = 10;
  assert.equal(frame(), 0);
  camera.position.set(0, .5, 80);
  camera.lookAt(0, .5, 0);
  angles[1] += 2;
  assert.equal(frame(), 0);
  let disposed = false;
  texture.addEventListener('dispose', () => { disposed = true; });
  disposeObject(blur.mesh);
  disposeObject(root);
  assert.ok(disposed);
});

test('six-wheel truck keeps the handbraked axles sharp after swapping rims', async t => {
  const bytes = readFileSync(new URL('../public/offroad/behemoth.glb', import.meta.url));
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
  const { root, frame, blur } = fixture();
  const car = new Offroader(getVehicle('behemoth'));
  root.add(car.group);
  t.after(() => { disposeObject(root); disposeObject(blur.mesh); });
  await Promise.resolve();
  assert.equal(car.loadError, false);
  car.articulate({ position: {x:0,y:0,z:0}, airHeight:0 }, () => 0);
  frame();
  car.update(45, 0, 0, false, false, 1/60);
  assert.equal(frame(), 3);
  applyPlayerRims(car, 'star', 'gold');
  car.update(45, 0, 0, true, true, 1/60);
  assert.equal(frame(), 1);
  car.update(45, 0, 0, false, false, 1/60);
  assert.equal(frame(), 3);
});

test('a projected road wheel stays centred on its axle and only rotating faces are sampled', async t => {
  const bytes = readFileSync(new URL('../public/sports/m4.glb', import.meta.url));
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => asset);
  const { root, frame, blur, camera } = fixture();
  const car = new RoadCar(getVehicle('m4'));
  root.add(car.group);
  t.after(() => { disposeObject(root); disposeObject(blur.mesh); });
  await Promise.resolve();
  assert.equal(car.loadError, false);
  frame();
  car.update(36, .5, 0, false, true, 1/60);
  assert.equal(frame(), 1);
  const wheel = car.wheels[1];
  const hub = blur.mesh.geometry.attributes.hub;
  const centre = new THREE.Vector3(hub.getX(0), hub.getY(0), hub.getZ(0)).divideScalar(hub.getW(0));
  wheel.worldToLocal(centre.unproject(camera));
  assert.ok(centre.x > .12 && centre.x < .17 && Math.hypot(centre.y, centre.z) < .0001);
  car.update(36, .5, 0, false, false, 1/60);
  assert.equal(frame(), 2);
  const copy = t.mock.fn();
  const renderer = { copyFramebufferToTexture: copy } as unknown as THREE.WebGLRenderer;
  blur.mesh.onBeforeRender(renderer, new THREE.Scene(), camera, blur.mesh.geometry, blur.mesh.material, new THREE.Group());
  assert.equal(copy.mock.callCount(), 1);
});
