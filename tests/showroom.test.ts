import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTB, OFFROAD_VEHICLES, VEHICLES, getVehicle, roadAssetPath, roadSpec } from '../src/content/vehicles.ts';
import { showroomModels, showroomPage } from '../src/ui/showroom-ui.ts';
import { VehicleShowroom, frameShowroom } from '../src/render/showroom.ts';
import { Driver } from '../src/render/driver.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { buildVehicleBody, createVehicleMaterials } from '../src/render/vehicle-model.ts';

test('the showroom lists every road vehicle exactly once without race selection actions', () => {
  const html = showroomPage();
  const ids = [...html.matchAll(/<button data-model="([^"]+)"[^>]*><img /g)].map(match => match[1]);
  assert.deepEqual(ids, showroomModels.map(model => model.id));
  assert.deepEqual(ids.slice().sort(), [...VEHICLES, ...OFFROAD_VEHICLES, MTB].map(v => v.id).sort());
  assert.doesNotMatch(html, /data-vehicle=|data-action="start"/);
});

test('all corners fit the usable viewport throughout a full orbit on phone and desktop', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const [width, height, top, bottom] of [[390,844,191,94], [812,375,52,54], [1680,945,150,110]]) {
    const stage = { top, height: height - top - bottom };
    for (const [x,y,z] of [[1.1, 1.5, 5.23], [4.08, 3.21, 5.6], [1.16, 1.98, 2.93]]) {
      const bounds = new THREE.Box3(new THREE.Vector3(-x/2, 0, -z/2), new THREE.Vector3(x/2, y, z/2));
      for (const pitch of [0, .07, .24, .51, 1.12, 1.52]) for (let step = 0; step <= 36; step++) {
        frameShowroom(camera, bounds, step * Math.PI / 18, pitch, 1, width, height, stage);
        camera.updateMatrixWorld(true);
        for (const side of [-1,1]) for (const end of [-1,1]) for (const h of [0, y]) {
          const ndc = new THREE.Vector3(side*x/2, h, end*z/2).project(camera);
          const sy = (1 - ndc.y) * height / 2;
          assert.ok(Math.abs(ndc.x) < 1 && Math.abs(ndc.z) < 1);
          assert.ok(sy > top && sy < height-bottom);
        }
      }
    }
  }
});

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, a + ' != ' + b);

test('the two hands follow opposite grips at both locks without stretching elbows or knees', () => {
  const d = new Driver(getVehicle('falcon'));
  for (const turn of [-.55, -.3, 0, .3, .55]) for (const brake of [true, false]) {
    d.update(turn, -.22, 25, brake, !brake, 0);
    for (const { arm, leg, shoulder, grip, foot, hip, side } of d.limbs) {
      near(shoulder.distanceTo(arm.joint), .296);
      near(arm.joint.distanceTo(grip), .296);
      near(hip.distanceTo(leg.joint), .404);
      near(leg.joint.distanceTo(foot.position), .404);
      const localGrip = grip.clone().sub(d.wheel.position).applyQuaternion(d.wheel.quaternion.clone().invert());
      near(localGrip.x, .158 * side); near(localGrip.y, 0); near(localGrip.z, 0);
      assert.equal(Math.sign(grip.y - d.wheel.position.y), Math.sign(turn) * side || 0);
    }
  }
  d.update(0, 0, 20, false, true, 0);
  const accel = d.limbs[1].foot.position.clone(), head = d.head.position.clone();
  d.update(0, 0, 20, true, false, .1);
  assert.ok(d.limbs[1].foot.position.x < accel.x);
  assert.ok(d.head.position.z < head.z);
  d.update(0, 0, -4, true, false, 0);
  near(d.limbs[1].foot.position.x, accel.x);
  d.mesh.skeleton.computeBoneTexture();
  disposeObject(d.mesh);
  assert.equal(d.mesh.skeleton.boneTexture, null);
});

test('the three sports UTVs enclose both boots at rest and under pedal travel', async () => {
  const loader = new GLTFLoader();
  for (const id of ['fennec', 'mantis', 'viper']) {
    const vehicle = getVehicle(id);
    assert.equal(vehicle.id, id);
    assert.ok(OFFROAD_VEHICLES.includes(vehicle));
    const d = new Driver(vehicle);
    const bytes = readFileSync(new URL('../public/offroad/' + id + '.glb', import.meta.url));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    scene.position.y = -vehicle.suspension!.radius;
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName(id + '_body')!;
    // Probe the coachwork alone. An opaque tyre could hide a missing panel.
    for (const input of ['idle', 'brake', 'throttle']) {
      d.update(0, 0, 15, input === 'brake', input === 'throttle', 0);
      d.mesh.updateMatrixWorld(true);
      for (const { foot } of d.limbs) for (const z of [0, -.08, -.15]) {
        const toe = foot.localToWorld(new THREE.Vector3(0, 0, z));
        const ray = new THREE.Raycaster(toe.clone().setX(-2), new THREE.Vector3(1,0,0));
        const panel = ray.intersectObject(body)[0];
        assert.ok(panel && panel.point.x < toe.x - .055, id + ' exposed boot at ' + input);
      }
    }
    disposeObject(d.mesh);
    disposeObject(scene);
  }
});

test('the helmet stays under the roof and behind the windscreen across the fleet', async () => {
  const loader = new GLTFLoader();
  for (const vehicle of showroomModels.filter(v => v.mode === 'car')) {
    const d = new Driver(vehicle);
    const id = vehicle.id;
    let shell: THREE.Group;
    if (roadSpec(vehicle) || vehicle.suspension) {
      const path = vehicle.suspension ? '/offroad/' + id : roadAssetPath(vehicle);
      const bytes = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
      shell = (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
      if (vehicle.suspension) shell.position.y = -vehicle.suspension.radius;
    } else {
      shell = buildVehicleBody(vehicle, createVehicleMaterials('#fff', '#ccc'), 'player', undefined, true);
    }
    shell.updateMatrixWorld(true);
    for (const lock of [-.52, 0, .52]) {
      d.update(lock, .16, 18, true, false, 0);
      d.mesh.updateMatrixWorld(true);
      const head = d.head.getWorldPosition(new THREE.Vector3());
      if (id === 'laurel') {
        const hoop = new THREE.Raycaster(new THREE.Vector3(head.x,4,.514), new THREE.Vector3(0,-1,0)).intersectObject(shell)[0];
        assert.ok(hoop && hoop.point.y > head.y + .16, 'open roadster roll hoop');
        assert.ok(Math.abs(head.x + .34) < .04);
      } else if (id === 'kite') {
        // Open cockpit. The hoop behind the helmet sets the rollover clearance.
        const hoop = new THREE.Raycaster(new THREE.Vector3(0,4,.41), new THREE.Vector3(0,-1,0)).intersectObject(shell)[0];
        assert.ok(hoop && hoop.point.y > head.y + .16);
        assert.ok(Math.abs(head.x) < .04);
      } else if (id !== 'solar') {
        const roof = new THREE.Raycaster(head.clone().setY(4), new THREE.Vector3(0,-1,0)).intersectObject(shell)[0];
        assert.ok(roof && roof.point.y > head.y + .16, id + ' roof');
      }
      if (vehicle.suspension && vehicle.body === 'raid') {
        // Open UTVs have roof protection but no windscreen. Check the
        // sight line through the cage and the headrest behind the driver.
        const forward = new THREE.Raycaster(head, new THREE.Vector3(0,0,-1));
        assert.equal(forward.intersectObject(shell).length, 0, id + ' open sight line');
        const seat = new THREE.Raycaster(head, new THREE.Vector3(0,0,1)).intersectObject(shell)[0];
        assert.ok(seat && seat.distance > .12 && seat.distance < .32, id + ' headrest');
      } else {
        const front = new THREE.Raycaster(head.clone().setZ(-5), new THREE.Vector3(0,0,1)).intersectObject(shell)[0];
        assert.ok(front && front.point.z < head.z - .18, id + ' front');
      }
    }
    disposeObject(d.mesh); disposeObject(shell);
  }
});

test('the studio sleeps when idle, supports touch zoom and releases each preview on exit', () => {
  const gradient = { addColorStop() {} };
  const ctx = { createRadialGradient: () => gradient, fillRect() {}, fillText() {}, beginPath() {},
    arc() {}, stroke() {}, translate() {}, rotate() {} };
  class Element extends EventTarget {
    pressed = false;
    innerHTML = '';
    hidePopover() {}
    focus() {}
    dataset: {view?: string} = {};
    setPointerCapture() {}
    setAttribute(key: string, value: string) { if (key === 'aria-pressed') this.pressed = value === 'true'; }
    getBoundingClientRect() { return { top: 130, height: 550 }; }
    querySelector(selector: string) { return elements.get(selector) ?? new Element(); }
    querySelectorAll(selector: string) { return selector === '[data-model]' ? choices : buttons; }
    fire(type: string, data = {}) { this.dispatchEvent(Object.assign(new Event(type), data)); }
  }
  const stage = new Element(), current = new Element();
  const choices = showroomModels.map(model => Object.assign(new Element(), { innerHTML: model.name }));
  const elements = new Map([['.showroom-stage', stage], ['.showroom-current', current]]);
  const buttons = ['next','demo','driver','reset','auto'].map(view => {
    const button = new Element(); button.dataset.view = view;
    elements.set('[data-view=' + view + ']', button);
    return button;
  });
  const [next, demo, closeUp, reset, auto] = buttons;
  let backdrop: THREE.Texture | undefined;
  let backdropReleases = 0;
  const frames: { fov: number; driver: THREE.SkinnedMesh; wheel: number; eye: THREE.Vector3 }[] = [];
  const renderer = { render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    assert.ok(scene.background instanceof THREE.CanvasTexture);
    if (!backdrop) {
      backdrop = scene.background;
      backdrop.addEventListener('dispose', () => backdropReleases++);
    }
    assert.equal(scene.background, backdrop);
    const driver = scene.getObjectByName('driver') as THREE.SkinnedMesh;
    frames.push({ fov: camera.fov, driver, wheel: driver.getObjectByName('steering-wheel')!.quaternion.z, eye: camera.position.clone() });
  } };
  Object.assign(globalThis, { window: { innerWidth: 1300, innerHeight: 800 },
    document: { createElement: () => ({ getContext: () => ctx }) } });
  try {
    const room = new VehicleShowroom(new Element() as unknown as HTMLDialogElement, 'falcon', 0);
    const draw = (now: number) => room.paint(renderer as unknown as THREE.WebGLRenderer, now, false);
    draw(100); draw(200);
    assert.equal(frames.length, 1);
    const first = frames[0];
    stage.fire('pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    stage.fire('pointerdown', { button: 0, pointerId: 2, clientX: 200, clientY: 100 });
    stage.fire('pointermove', { pointerId: 2, clientX: 300, clientY: 100 });
    draw(300);
    assert.ok(frames[1].fov < first.fov);
    for (const pointerId of [1, 2]) stage.fire('pointerup', { pointerId });
    closeUp.fire('click'); demo.fire('click'); draw(400); draw(450);
    assert.notEqual(frames[2].wheel, frames[3].wheel);
    demo.fire('click'); reset.fire('click'); draw(500); draw(600);
    near(frames[4].fov, first.fov);
    near(frames[4].wheel, 0);
    assert.equal(frames.length, 5);
    auto.fire('click'); draw(700); draw(705); draw(750);
    assert.equal(frames.length, 7);
    let disposed = 0;
    first.driver.geometry.addEventListener('dispose', () => disposed++);
    next.fire('click'); draw(800);
    assert.equal(disposed, 1);
    const index = choices.findIndex(choice => choice.pressed);
    assert.equal(showroomModels[index].id, 'comet');
    assert.equal(current.innerHTML, showroomModels[index].name);
    stage.fire('pointerdown', { button: 1, pointerId: 3, clientX: 100, clientY: 100 });
    stage.fire('pointermove', { pointerId: 3, clientX: 230, clientY: 100 });
    draw(900);
    assert.ok(frames.at(-1)!.eye.distanceTo(frames.at(-2)!.eye) > 1);
    near(frames.at(-1)!.fov, frames.at(-2)!.fov);
    stage.fire('pointermove', { pointerId: 3, clientX: 230, clientY: 170 });
    stage.fire('pointerup', { pointerId: 3 });
    draw(1000);
    assert.ok(frames.at(-1)!.eye.y > frames.at(-2)!.eye.y);
    const rotated = frames.at(-1)!;
    stage.fire('wheel', { deltaY: -100, deltaMode: 0 }); draw(1100);
    const zoomed = frames.at(-1)!.fov;
    assert.ok(zoomed < rotated.fov);
    stage.fire('keydown', { key: 'Enter' }); draw(1200);
    near(frames.at(-1)!.fov, zoomed);
    draw(1425);
    assert.ok(frames.at(-1)!.fov > zoomed && frames.at(-1)!.fov < rotated.fov);
    draw(1650);
    near(frames.at(-1)!.fov, rotated.fov);
    assert.deepEqual(frames.at(-1)!.eye, rotated.eye);
    const count = frames.length;
    draw(1800); assert.equal(frames.length, count);
    frames.at(-1)!.driver.geometry.addEventListener('dispose', () => disposed++);
    choices[0].fire('click');
    assert.equal(current.innerHTML, showroomModels[0].name);
    assert.equal(choices[index].pressed, false);
    assert.equal(disposed, 2);
    room.dispose(); next.fire('click'); choices[index].fire('click');
    assert.equal(backdropReleases, 1);
    assert.equal(disposed, 2);
    assert.equal(choices.findIndex(choice => choice.pressed), 0);
  } finally {
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'window');
  }
});
