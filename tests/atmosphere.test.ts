import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { Ambience } from '../src/ambience.ts';
import { AmbientAudio } from '../src/ambient-audio.ts';
import { SeasonDrift, driftFor } from '../src/render/season-drift.ts';
import { buildChalets } from '../src/render/waystations.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { bindRoadSurface, surfaceTile } from '../src/render/road-surface.ts';
import { roadShade } from '../src/render/road-shade.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { ribbon } from '../src/render/road.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Inspect material hooks against Three's shader templates, without a WebGL context.
test('road and terrain share the cloud field and leave wet, night and lightweight scenes alone', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const track = new Track(getStage('akina'));
  const road = new THREE.MeshStandardMaterial({ name: 'road' });
  const ground = new THREE.MeshStandardMaterial({ name: 'landscape' });
  const mesh = ribbon(track, -6, 6, .04, road);
  try {
    sky.configure(track.definition, sun, ambient);
    sky.update(0, false);
    const light = sky.cloudLight.value;
    const first = light.clone();
    assert.ok(first.z > 0 && sky.material.uniforms.warmSky.value);
    sky.update(10, false);
    assert.ok(light.x > first.x);
    sky.bindSurfaces(new Set([ground]));
    roadShade(track, passSites(track)).bind(mesh.geometry, road);
    bindRoadSurface(track, road, surfaceTile(), 'road');
    Object.assign(road.userData, { cloudLight: sky.cloudLight, cloudNoise: sky.material.uniforms.weather });
    for (const mat of [ground, road]) {
      const program = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      mat.onBeforeCompile(program, {} as THREE.WebGLRenderer);
      assert.equal(program.uniforms.cloudLight.value, light);
      assert.equal(program.uniforms.weather, sky.material.uniforms.weather);
      assert.equal(program.fragmentShader.match(/uniform sampler2D weather;/g)?.length, 1);
      assert.match(program.fragmentShader, /shadePoint \/ 1024/);
      if (mat === road) {
        assert.match(program.fragmentShader, /ambientOcclusion/);
        assert.match(program.fragmentShader, /float speckle/);
        assert.match(program.vertexShader, /shadeXZ =/);
      }
    }
    sky.update(12, true);
    assert.equal(light.z, 0);
    for (const weather of [{ rain: true, night: false }, { rain: false, night: true }]) {
      sky.configure(track.definition, sun, ambient, weather);
      sky.update(12, false);
      assert.equal(light.z, 0);
      assert.equal(sky.material.uniforms.warmSky.value, false);
    }
  } finally { disposeObject(mesh); ground.dispose(); disposeObject(sky); }
});

test('petals, leaves and snow share a single bounded pool and respect landscape changes', () => {
  const drift = new SeasonDrift(), camera = new THREE.PerspectiveCamera();
  const seed = drift.geometry.getAttribute('seed');
  try {
    for (const [id, type] of [['akina','maple'], ['kirisame','maple'], ['tsukuba','cherry'], ['kelo','snow']] as const) {
      assert.equal(driftFor(getStage(id)), type);
      drift.configure(type);
      assert.ok(drift.geometry.instanceCount > 0 && drift.geometry.instanceCount <= seed.count);
      assert.equal(drift.geometry.getAttribute('seed'), seed);
    }
    assert.equal(driftFor(landscapeStage(getStage('akina'), 'desert')), undefined);
    assert.equal(driftFor(getStage('dome')), undefined);
    camera.position.set(18, 4, -95);
    drift.follow(camera, 2, false, 0);
    assert.ok(drift.position.equals(camera.position));
    const daylight = drift.material.uniforms.brightness.value;
    drift.follow(camera, 2, true, .5);
    assert.ok(drift.material.uniforms.brightness.value < daylight / 2);
    assert.equal(drift.material.uniforms.time.value, 2);
  } finally { disposeObject(drift); }
});

test('a small group of chalets avoids switchbacks and rejects steep sites', () => {
  const root = new THREE.Group(), track = new Track(getStage('pine'));
  const distance = (x: number, z: number) => Math.abs(track.project(x, z).lane);
  try {
    assert.equal(buildChalets(root, track, (x, z) => x + z, distance, () => {}), undefined);
    const sites = buildChalets(root, track, () => 4, distance, () => {});
    assert.ok(sites);
    const mesh = root.getObjectByName('roadside-chalets') as THREE.InstancedMesh;
    assert.ok(mesh.count > 0 && mesh.count <= 4);
    const m = new THREE.Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      const p = new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(sites.reserved(p.x, p.z));
      assert.ok(distance(p.x, p.z) >= track.shoulderEdge + 15.99);
    }
  } finally { disposeObject(root); }
});

test('pass sounds follow the listener across a rebased bridge, tunnel and open road', () => {
  const track = new Track(getStage('akagi')), sites = passSites(track);
  const sources = { tunnel: sites.tunnel, entrance: track.position(sites.tunnel), falls: track.position(sites.bridge, 20 * sites.uphill) };
  const scene = new Ambience(), camera = new THREE.PerspectiveCamera();
  scene.configure(track.definition, { rain: true, night: false });
  assert.ok(scene.rain && !scene.birds);
  const listen = (d: number, h = 3) => {
    const p = track.position(d);
    camera.position.set(p.x + 4096, p.y + h, p.z);
    scene.listen(camera, track, sources, 4096, 0);
  };
  listen(sites.tunnel);
  assert.equal(scene.tunnel, 1);
  listen(sites.tunnel, 20);
  assert.equal(scene.tunnel, 0);
  listen(sites.tunnel - 33);
  assert.ok(scene.tunnel > 0 && scene.tunnel < 1);
  camera.rotation.y = track.sample(sites.bridge).heading;
  listen(sites.bridge);
  assert.ok(scene.water > .98 && scene.pan * sites.uphill > .77);
  camera.rotateY(Math.PI);
  listen(sites.bridge);
  assert.ok(scene.pan * sites.uphill < -.77);
  scene.configure(getStage('pine'), { rain: false, night: false });
  assert.ok(scene.birds && !scene.rain && !scene.water && !scene.tunnel);
});

test('rain, water and tunnel returns are lazy, muted together and detached on reset', () => {
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const outputs = new Set<unknown>();
  const node = { connect(to: unknown) { return to; }, disconnect() {} };
  const bus = { connect(to: unknown) { outputs.add(to); return to; }, disconnect(to: unknown) { outputs.delete(to); } } as AudioNode;
  const gains: ReturnType<typeof param>[] = [];
  const context = {
    currentTime: 0,
    createBiquadFilter: () => ({ ...node, Q: param(), frequency: param() }),
    createGain() { const gain = param(); gains.push(gain); return { ...node, gain }; },
    createStereoPanner: () => ({ ...node, pan: param() }),
    createDelay: () => ({ ...node, delayTime: param() }),
  } as unknown as AudioContext;
  const state = new Ambience(), audio = new AmbientAudio(context, bus, bus, bus, bus);
  audio.update(state, 20);
  assert.equal(gains.length, 0);
  state.rain = true; state.water = 1;
  audio.update(state, 20);
  const rain = gains[0].value;
  assert.ok(rain > 0 && gains[1].value > 0);
  state.water = 0; state.tunnel = 1;
  audio.update(state, 20);
  assert.ok(gains[0].value < rain && !gains[1].value && gains[2].value > 0);
  audio.silence();
  assert.ok(gains.every(g => g.value === 0));
  audio.dispose();
  assert.equal(outputs.size, 0);
});

test('the default Pine Ridge layout has occupied, lit windows on its sampled terrain', async () => {
  const { buildWorld } = await import('../src/render/world.ts');
  const previous = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  const root = new THREE.Group(), track = new Track(getStage('pine'));
  try {
    const scenery = buildWorld(root, track);
    const group = root.getObjectByName('roadside-chalets');
    assert.ok(group && scenery.chaletLights);
    let buildings = 0;
    group.traverse(object => {
      if (!(object instanceof THREE.InstancedMesh)) return;
      const program = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      object.material.onBeforeCompile(program, {} as THREE.WebGLRenderer);
      assert.equal(program.uniforms.windowLight, scenery.chaletLights);
      const colors = object.geometry.getAttribute('color');
      assert.ok(Array.from({ length: colors.count }, (_, i) => colors.getX(i)).some(r => r > .95));
      buildings += object.count;
    });
    assert.ok(buildings > 0 && buildings <= 4);
  } finally { globalThis.document = previous; disposeObject(root); }
});
