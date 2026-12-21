import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { settings, weatherLabel } from '../src/settings.ts';
import { Rain } from '../src/render/rain.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { RallyRenderer } from '../src/render/renderer.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('switching conditions restores the original light, horizon, road and visibility without rebuilding scenery', () => {
  const previous = { rain: settings.rain, night: settings.night };
  const stage = getStage('pine');
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 1, 100);
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), hemisphere = new THREE.HemisphereLight();
  const sceneryRoot = new THREE.Group();
  const road = new THREE.MeshStandardMaterial({ name: 'road', color: stage.theme.road });
  sceneryRoot.add(new THREE.Mesh(new THREE.PlaneGeometry(), road));
  scene.add(sky, sceneryRoot);
  // Only configure the scene graph. No WebGL context or frame loop.
  const view = Object.assign(Object.create(RallyRenderer.prototype), {
    track: { definition: stage }, scene, scenery: {}, sceneryRoot, sky, sun, hemisphere, camera: new THREE.PerspectiveCamera(),
  });
  const ridge = sky.children[0] as THREE.Mesh;
  const colors = () => ridge.geometry.getAttribute('color').array.slice();
  try {
    settings.night = settings.rain = false;
    view.applyTheme();
    const day = { sun: sun.intensity, fog: scene.fog.far, colors: colors(), road: road.color.clone() };
    const reflections = scene.environment;
    assert.ok(reflections);
    view.setWeather();
    assert.equal(scene.environment, reflections);
    assert.equal(weatherLabel(stage), stage.weather);
    assert.equal(scene.getObjectByName('rain'), undefined);

    settings.night = true;
    view.setWeather();
    assert.notEqual(scene.environment, reflections);
    assert.equal(weatherLabel(stage), '夜晚');
    assert.ok(sun.intensity < day.sun);
    assert.ok(view.headlight.visible);
    assert.notDeepEqual(colors(), day.colors);
    assert.equal(road.roughness, 1);

    settings.rain = true;
    view.setWeather();
    const rain = scene.getObjectByName('rain') as Rain;
    assert.equal(weatherLabel(stage), '夜晚 · 下雨');
    assert.ok(rain.visible && rain.material.uniforms.night.value);
    assert.ok(scene.fog.far < day.fog);
    assert.ok(road.roughness < 1);
    const wet = road.color.clone();

    settings.night = false;
    view.setWeather();
    assert.equal(weatherLabel(stage), '下雨');
    assert.equal(view.headlight.visible, false);
    assert.equal(rain.material.uniforms.night.value, false);
    assert.ok(road.color.equals(wet));

    settings.night = true;
    const indoor = getStage('dome');
    view.track.definition = indoor;
    view.applyTheme();
    assert.equal(weatherLabel(indoor), indoor.weather);
    assert.ok(!rain.visible && !view.headlight.visible && !sky.visible);
    assert.ok(settings.night && settings.rain);

    view.track.definition = getStage('cloud-gates');
    view.applyTheme();
    assert.ok(rain.visible && !view.headlight.visible && sky.visible);
    assert.equal(scene.getObjectByName('rain'), rain);
    settings.night = settings.rain = false;
    view.track.definition = stage;
    view.applyTheme();
    assert.equal(rain.visible, false);
    assert.equal(sun.intensity, day.sun);
    assert.equal(scene.fog.far, day.fog);
    assert.deepEqual(colors(), day.colors);
    assert.ok(road.color.equals(day.road));
    assert.equal(road.roughness, 1);
  } finally {
    Object.assign(settings, previous);
    scene.environment?.dispose();
    disposeObject(scene);
  }
});

test('rain follows the camera, pauses and reduces particle count without replacing buffers', () => {
  const rain = new Rain(), camera = new THREE.PerspectiveCamera();
  const buffer = rain.geometry.getAttribute('seed');
  try {
    rain.update(camera, 0.1, false, false);
    assert.ok(buffer instanceof THREE.InstancedBufferAttribute);
    assert.equal(buffer.count, 6400);
    assert.equal(rain.geometry.instanceCount, buffer.count);
    const ends = rain.geometry.getAttribute('position');
    assert.deepEqual([...ends.array], [0, 0, 0, 1, 0, 0]);
    assert.ok(buffer.array.every(value => value >= 0 && value <= 32));
    camera.position.set(4030, 300, -25);
    rain.update(camera, 0, true, false);
    assert.ok(rain.position.equals(camera.position));
    assert.equal(rain.material.uniforms.time.value, 0.1);
    assert.equal(rain.geometry.instanceCount, 2400);
    rain.update(camera, 0.1, false, true);
    assert.equal(rain.geometry.instanceCount, 1200);
    assert.equal(rain.geometry.getAttribute('seed'), buffer);
    assert.equal(rain.geometry.getAttribute('position'), ends);
  } finally { disposeObject(rain); }
});
