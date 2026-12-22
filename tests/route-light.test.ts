import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FREE_MAPS } from '../src/content/free-maps.ts';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { stageWeather, settings } from '../src/settings.ts';
import { Track } from '../src/simulation/track.ts';
import { exposures, routeLight } from '../src/render/route-light.ts';
import { Rain } from '../src/render/rain.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { RallyRenderer } from '../src/render/renderer.ts';
import { SunShadows } from '../src/render/sun-shadows.ts';
import { buildIndoorVenue } from '../src/render/venue.ts';
import { buildCity } from '../src/render/city.ts';
import { bindRoadSurface, surfaceTile } from '../src/render/road-surface.ts';
import { disposeObject } from '../src/render/dispose.ts';

const day = { night: false, rain: false };
const showers = { night: false, rain: true };
const night = { night: true, rain: false };
const wetNight = { night: true, rain: true };

test('the full catalogue preserves the light and visibility of each weather state across switches', () => {
  assert.deepEqual(Object.keys(exposures).sort(), FREE_MAPS.map(m => m.id).sort());
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  const shadows = new SunShadows(sun, 1024);
  const weatherMap = u.weather.value;
  const nights = new Set<string>(), storms = new Set<string>();
  try {
    for (const map of FREE_MAPS) {
      const stage = landscapeStage(getStage(map.id), 'auto');
      if (stage.venue) continue;
      function snapshot(preference: typeof day) {
        const weather = stageWeather(stage, preference);
        const { light, sky: top, horizon, fog } = sky.configure(stage, sun, fill, weather);
        shadows.configure(weather, false, light.shadow);
        assert.equal(weatherMap, u.weather.value);
        assert.equal(u.rain.value, weather.rain);
        assert.equal(u.night.value, weather.night);
        assert.equal(fog, '#' + u.haze.value.getHexString(), stage.id);
        assert.ok(Math.abs(u.skyLight.value.x ** 2 + u.skyLight.value.y ** 2 - 1) < 1e-6);
        assert.ok(shadows.direction.distanceTo(u.sunDirection.value) < 1e-6);
        assert.ok(light.visibility > .59 && light.visibility <= 1);
        assert.ok(light.shadow > 0 && light.shadow <= 1);
        return {
          top, horizon, fog, sun: sun.color.getHex(), direct: sun.intensity, fill: fill.color.getHex(),
          ground: fill.groundColor.getHex(), ambient: fill.intensity, visibility: light.visibility, shadow: sun.shadow.intensity,
          cover: u.cover.value, disc: u.skyLight.value.toArray(), direction: u.sunDirection.value.toArray()
        };
      }
      const original = snapshot(day), storm = snapshot(showers), dark = snapshot(night), wet = snapshot(wetNight);
      if (stage.city === 'gotham') {
        assert.deepEqual(original, dark);
        assert.deepEqual(storm, wet);
      } else {
        assert.equal(new Set([original, storm, dark, wet].map(p => p.top + p.horizon + p.fog)).size, 4, stage.id);
        assert.ok(storm.direct < original.direct && dark.direct < original.direct, stage.id);
        assert.ok(storm.shadow < original.shadow, stage.id);
      }
      assert.ok(wet.direct < dark.direct && wet.visibility < dark.visibility, stage.id);
      assert.deepEqual(snapshot(day), original, stage.id);
      assert.deepEqual(routeLight(landscapeStage(map, 'auto'), wetNight), routeLight(stage, wetNight));
      nights.add(dark.top + dark.horizon + dark.fog);
      storms.add(storm.top + storm.horizon + storm.fog);
    }
    assert.ok(nights.size >= 35 && storms.size >= 35);
  } finally { disposeObject(sky); sun.dispose(); }
});

test('rain uses the local wind and scales an existing drop buffer within its quality budget', () => {
  const rain = new Rain(), camera = new THREE.PerspectiveCamera();
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight();
  const seed = rain.geometry.attributes.seed, u = rain.material.uniforms;
  try {
    const counts = [];
    for (const id of ['crescent-dunes', 'jade-serpent']) {
      const stage = landscapeStage(getStage(id), 'auto');
      const { light } = sky.configure(stage, sun, fill, showers);
      const { routeWind, sunDirection } = sky.material.uniforms;
      rain.configure(light, routeWind.value, sunDirection.value);
      assert.ok(u.source.value.equals(sunDirection.value));
      assert.ok(Math.abs(u.rainWind.value.x * routeWind.value.y - u.rainWind.value.y * routeWind.value.x) < 1e-7);
      rain.update(camera, 0, false, false);
      counts.push(rain.geometry.instanceCount);
      assert.ok(rain.geometry.instanceCount <= 6400);
      rain.update(camera, 0, true, false);
      assert.ok(rain.geometry.instanceCount <= 2400);
      rain.update(camera, 0, false, true);
      assert.ok(rain.geometry.instanceCount <= 1200);
      assert.equal(seed, rain.geometry.attributes.seed);
    }
    assert.ok(counts[0] < counts[1]);
    assert.equal(u.time.value, 0);
  } finally { disposeObject(rain); disposeObject(sky); sun.dispose(); }
});

test('road, shadow and reflection settings reset on asphalt, gravel and snow without running the game', () => {
  const saved = { night: settings.night, rain: settings.rain, landscape: settings.landscape };
  const scene = new THREE.Scene(), sky = new ScenicSky(), sun = new THREE.DirectionalLight();
  scene.fog = new THREE.Fog('#ffffff', 10, 500);
  const road = new THREE.MeshStandardMaterial({ name: 'road' });
  const view = Object.assign(Object.create(RallyRenderer.prototype), {
    scene, sky, sun, hemisphere: new THREE.HemisphereLight(), shadows: new SunShadows(sun, 1024),
    scenery: {}, roadMaterials: new Set([road]),
  });
  const finish = [];
  try {
    settings.landscape = 'auto';
    for (const id of ['silverstone', 'valley', 'kelo']) {
      view.track = new Track(getStage(id));
      const snapshot = (mode: typeof day) => {
        Object.assign(settings, mode);
        view.setWeather();
        return [road.roughness, road.color.getHex(), sun.shadow.intensity, scene.fog!.color.getHex(), scene.environmentIntensity];
      };
      const dry = snapshot(day);
      finish.push(snapshot(wetNight)[0]);
      assert.ok(view.rain.visible);
      assert.deepEqual(snapshot(day), dry);
      assert.ok(!view.rain.visible);
    }
    assert.ok(finish[0] < finish[1] && finish[1] < finish[2]);
  } finally {
    Object.assign(settings, saved); scene.environment?.dispose(); disposeObject(scene); road.dispose(); disposeObject(sky); sun.dispose();
  }
});

test('indoor windows and fixtures follow the exterior, while the course remains dry', () => {
  for (const id of ['hangar', 'dome']) {
    const stage = getStage(id);
    const root = new THREE.Group();
    const hall = buildIndoorVenue(root, new Track(stage));
    const window = (hall.getObjectByName('venue-windows') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material;
    const lamp = (hall.getObjectByName('ceiling-lamps') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material;
    const snapshot = (mode: typeof day) => {
      hall.setWeather(mode.night, mode.rain);
      assert.deepEqual(stageWeather(stage, mode), day);
      return [window.color.getHexString(), lamp.color.toArray().join(',')].join('/');
    };
    try {
      const original = snapshot(day);
      assert.equal(new Set([original, snapshot(showers), snapshot(night), snapshot(wetNight)]).size, 4);
      assert.equal(snapshot(day), original);
    } finally { disposeObject(root); }
  }
});

test('wet harbour streets and moonlit water reuse live sky inputs on the original batches', () => {
  const sky = new ScenicSky(), root = new THREE.Group();
  try {
    buildCity(root, 'hikari');
    const material = (root.getObjectByName('hikari-box') as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>).material;
    const water = new THREE.MeshStandardMaterial({ name: 'water' });
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(), water));
    sky.bindSurfaces([material, water]);
    for (const m of [material, water]) {
      const program = { ...THREE.ShaderLib[m === water ? 'standard' : 'lambert'], uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      m.onBeforeCompile(program, {} as THREE.WebGLRenderer);
      const u = sky.material.uniforms;
      assert.equal(program.uniforms[m === water ? 'wetWater' : 'wetStreet'], u.rain);
      assert.equal(program.uniforms[m === water ? 'moonlit' : 'litWindows'], u.night);
      assert.equal(program.uniforms.lightweight, u.lightweight);
      assert.match(program.fragmentShader, m === water ? /moonlit && !lightweight/ : /litWindows && harbour/);
    }
  } finally { disposeObject(root); disposeObject(sky); }
});

test('puddles use the active sky, with a cheap path for low quality and distant fragments', () => {
  const sky = new ScenicSky(), road = new THREE.MeshStandardMaterial({ name: 'road' });
  const track = new Track(getStage('silverstone')), scene = new THREE.Scene(), sceneryRoot = new THREE.Group();
  scene.fog = new THREE.Fog('#ffffff', 140, 800);
  scene.add(sceneryRoot);
  const sun = new THREE.DirectionalLight();
  try {
    bindRoadSurface(track, road, surfaceTile(), 'road');
    sceneryRoot.add(new THREE.Mesh(new THREE.BufferGeometry(), road));
    const view = Object.assign(Object.create(RallyRenderer.prototype), {
      scene, sky, sun, track, sceneryRoot, scenery: {}, hemisphere: new THREE.HemisphereLight(), camera: new THREE.PerspectiveCamera(),
    });
    view.applyTheme();
    const program = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    road.onBeforeCompile(program, {} as THREE.WebGLRenderer);
    const u = sky.material.uniforms;
    assert.equal(program.uniforms.rainSky, u.bottom);
    assert.equal(program.uniforms.rainLow, u.lightweight);
    assert.equal(program.uniforms.rainProfile, u.skyLight);
    assert.match(program.fragmentShader, /if \(!rainLow && pool > .01 && dropFade > 0.\)/);
    assert.ok(program.fragmentShader.indexOf('float skyPool') < program.fragmentShader.indexOf('if (skyPool'));
    sky.update(1, true);
    assert.equal(program.uniforms.rainLow.value, true);
  } finally { scene.environment?.dispose(); disposeObject(scene); disposeObject(sky); sun.dispose(); }
});
