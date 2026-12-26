import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bindSceneryShadows, bindVehicleShadows, SunShadows } from '../src/render/sun-shadows.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { RallyRenderer } from '../src/render/renderer.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { settings } from '../src/settings.ts';
import { getStage } from '../src/content/stages.ts';

// Only exercise camera matrices and shader construction. No WebGL or frame loop.
test('shadow texels stay fixed on the road and weather resets the light direction', () => {
  const sun = new THREE.DirectionalLight(), rig = new SunShadows(sun, 8192);
  const camera = new THREE.PerspectiveCamera();
  const sky = new ScenicSky(), fill = new THREE.HemisphereLight();
  const stage = getStage('pine');
  for (const rain of [false, true, false]) {
    const weather = { rain, night: false };
    sky.configure(stage, sun, fill, weather);
    rig.configure(weather, false);
    assert.ok(sun.target.position.length() === 0);
    assert.equal(sun.shadow.mapSize.x, 4096);
    const anchor = new THREE.Vector3(-400, 200, -6000);
    camera.position.copy(anchor).z += 18;
    assert.ok(rig.follow(camera).containsPoint(anchor));
    assert.ok(sun.position.clone().sub(sun.target.position).normalize()
      .distanceTo(sky.material.uniforms.sunDirection.value) < 1e-10);
    const uv = anchor.clone().applyMatrix4(sun.shadow.matrix);
    camera.position.x += .003;
    rig.follow(camera);
    const delta = anchor.clone().applyMatrix4(sun.shadow.matrix).sub(uv).multiplyScalar(sun.shadow.mapSize.x);
    for (const d of [delta.x, delta.y]) assert.ok(Math.abs(d - Math.round(d)) < 1e-6);
  }
  disposeObject(sky);
  sun.dispose();
});

test('offscreen casters stay in the light frustum only while shadows are enabled', () => {
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const tree = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  tree.position.z = 6;
  root.add(tree);
  const chunks = new SceneryChunks(root);
  bindSceneryShadows(root, false, () => assert.fail());
  const sun = new THREE.DirectionalLight();
  sun.position.set(2, 3, 4);
  const rig = new SunShadows(sun, 2048);
  rig.configure({ rain: false, night: false }, false);
  chunks.update(camera, 400);
  assert.equal(tree.visible, false);
  chunks.update(camera, 400, rig.follow(camera));
  assert.equal(tree.visible, true);
  chunks.update(camera, 400);
  assert.equal(tree.visible, false);
  disposeObject(root);
  sun.dispose();
});

test('crowns share wind, alpha cutouts and one depth material across cells', () => {
  const sky = new ScenicSky(), root = new THREE.Group();
  const crown = new THREE.MeshStandardMaterial({ name: 'foliage' });
  crown.userData.conifers = true;
  sky.bindSurface(crown);
  const first = new THREE.Mesh(new THREE.PlaneGeometry(), crown), second = first.clone();
  const road = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial({ name: 'road' }));
  root.add(first, second, road);
  bindSceneryShadows(root, false, m => sky.crownDepth(m));
  assert.ok(road.receiveShadow && !road.castShadow);
  assert.ok(first.castShadow && first.customDepthMaterial);
  assert.equal(first.customDepthMaterial, second.customDepthMaterial);
  const depth = { ...THREE.ShaderLib.depth, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  first.customDepthMaterial.onBeforeCompile(depth, {} as THREE.WebGLRenderer);
  assert.match(depth.fragmentShader, /texture2D\(crownAtlas, crownUV\).a < .34/);
  assert.match(depth.vertexShader, /float gust/);
  assert.equal(depth.uniforms.clockTime, sky.material.uniforms.clockTime);
  const color = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  crown.onBeforeCompile(color, {} as THREE.WebGLRenderer);
  assert.match(color.fragmentShader, /directionalLightShadow.shadowIntensity \*/);
  assert.match(color.fragmentShader, /needleAtlas/);
  let releases = 0;
  first.customDepthMaterial.addEventListener('dispose', () => releases++);
  disposeObject(root);
  disposeObject(sky);
  assert.equal(releases, 1);
});

test('vehicle shadow bindings reuse a stable hierarchy and refresh late mounts and material changes', () => {
  const vehicle = new THREE.Group(), axle = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  vehicle.add(axle);
  let visits = 0;
  const traverse = vehicle.traverse.bind(vehicle);
  vehicle.traverse = callback => { visits++; traverse(callback); };
  bindVehicleShadows(vehicle);
  axle.add(panel);
  bindVehicleShadows(vehicle);
  assert.ok(panel.castShadow && panel.receiveShadow);
  panel.material.transparent = true;
  bindVehicleShadows(vehicle);
  assert.ok(!panel.castShadow && !panel.receiveShadow);
  panel.material.transparent = false;
  bindVehicleShadows(vehicle);
  assert.ok(panel.castShadow && panel.receiveShadow);
  assert.equal(visits, 2);
  axle.remove(panel);
  panel.castShadow = false;
  bindVehicleShadows(vehicle);
  assert.equal(panel.castShadow, false);
  assert.equal(visits, 3);
  disposeObject(panel);
});

test('quality switch toggles ground shadows, excluding flight and transparent vehicle effects', () => {
  const quality = settings.quality;
  const view = Object.assign(Object.create(RallyRenderer.prototype), {
    sun: new THREE.DirectionalLight(), renderer: { shadowMap: {} }, track: { definition: getStage('pine') },
    scenery: {}, resize() {},
  });
  try {
    let releases = 0;
    for (const mode of ['standard', 'low', 'standard'] as const) {
      settings.quality = mode;
      view.setQuality();
      assert.equal(view.sun.castShadow, mode === 'standard');
      assert.equal(view.renderer.shadowMap.enabled, view.sun.castShadow);
      if (mode === 'standard') {
        view.sun.shadow.map = new THREE.WebGLRenderTarget(1, 1);
        view.sun.shadow.map.addEventListener('dispose', () => releases++);
        const before = releases;
        view.setQuality();
        assert.equal(releases, before);
      } else {
        view.setQuality();
        assert.equal(releases, 1);
        assert.equal(view.sun.shadow.map, null);
      }
    }
    view.track.definition = getStage('cloud-gates');
    view.setQuality();
    assert.equal(view.renderer.shadowMap.enabled, false);
    assert.equal(releases, 2);
    assert.equal(view.sun.shadow.map, null);
    const vehicle = new THREE.Group();
    const mask = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ transparent: true }));
    vehicle.add(mask);
    bindVehicleShadows(vehicle);
    const paint = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshPhysicalMaterial());
    vehicle.add(paint);
    bindVehicleShadows(vehicle);
    assert.ok(paint.castShadow && paint.receiveShadow);
    assert.ok(!mask.castShadow && !mask.receiveShadow);
    disposeObject(vehicle);
  } finally { settings.quality = quality; view.sun.dispose(); }
});
