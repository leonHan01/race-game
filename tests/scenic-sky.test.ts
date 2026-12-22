import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { STAGES, DOWNHILL_STAGES, getStage } from '../src/content/stages.ts';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { freeStage, MOUNTAIN, MUD_FLATS } from '../src/content/free-roam.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { panoramaFor, valleyFor } from '../src/render/horizon.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';

const stages = [...STAGES, ...DOWNHILL_STAGES, ...FLIGHT_STAGES, MOUNTAIN, MUD_FLATS, freeStage(true), freeStage(false)];

test('every outdoor route has an alpha panorama at the angular resolution expected by the sky', () => {
  const ranges = new Set<string>();
  for (const stage of stages) {
    for (const setting of ['auto', 'original'] as const) {
      const name = panoramaFor(landscapeStage(stage, setting));
      if (stage.venue) assert.equal(name, undefined);
      else {
        assert.ok(name, stage.id);
        ranges.add(name);
      }
    }
  }
  for (const name of ranges) {
    const image = readFileSync(new URL('../public/scenery/' + name + '.webp', import.meta.url));
    assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X', name);
    assert.ok(image[20] & 0x10, name + ' has alpha');
    assert.equal(image.readUIntLE(24, 3) + 1, 4096);
    assert.equal(image.readUIntLE(27, 3) + 1, 416);
  }
  for (const id of ['canyon', 'canyon-descent', 'canyon-wings', 'red-mesa', 'quarry']) {
    assert.equal(panoramaFor(getStage(id)), 'wasteland', id);
  }
  assert.equal(panoramaFor(getStage('maple-descent')), 'autumn');
  assert.equal(panoramaFor(getStage('jade-serpent')), 'woods');
  assert.equal(panoramaFor(MUD_FLATS), 'coast');
  assert.equal(panoramaFor(landscapeStage(getStage('maple-descent'), 'desert')), 'desert');
});

test('free-roam hills reuse a grid, follow the selected landscape and stay out of other modes', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const prairie = landscapeStage(freeStage(false), 'auto');
  let released = 0;
  try {
    sky.configure(prairie, sun, ambient);
    const hills = sky.getObjectByName('prairie-hills') as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    assert.ok(hills.visible && hills.renderOrder < sky.renderOrder);
    hills.geometry.addEventListener('dispose', () => released++);
    const u = hills.material.uniforms;
    for (const key of ['weather', 'haze', 'sunDirection', 'night', 'rain']) {
      assert.equal(u[key], sky.material.uniforms[key]);
    }
    const styles = new Set<number>();
    for (const name of ['prairie', 'mountains', 'fields', 'desert', 'wasteland'] as const) {
      sky.configure(landscapeStage(freeStage(false), name), sun, ambient);
      assert.equal(sky.getObjectByName(name + '-hills'), hills);
      assert.ok(hills.visible);
      assert.equal(sky.material.uniforms.rangeParallax.value, 0);
      styles.add(u.biome.value);
    }
    assert.equal(styles.size, 5);
    for (const stage of [freeStage(false), landscapeStage(getStage('ridge-descent'), 'prairie'), freeStage(true), MOUNTAIN, MUD_FLATS]) {
      sky.configure(stage, sun, ambient);
      assert.equal(hills.visible, false);
    }
    sky.configure(prairie, sun, ambient, { rain: true, night: true });
    assert.equal(sky.getObjectByName('prairie-hills'), hills);
    assert.ok(hills.visible && u.rain.value && u.night.value);
  } finally { disposeObject(sky); }
  assert.equal(released, 1);
});

test('bounded routes have slower skyline motion than the valley and coastlines clear the fog', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  try {
    sky.configure(getStage('ridge-descent'), sun, ambient);
    const fade = u.horizonFade.value;
    assert.ok(u.rangeParallax.value > 0 && u.rangeParallax.value < 1 / 52000);
    sky.configure(freeStage(true), sun, ambient);
    assert.equal(u.rangeParallax.value, 0);
    assert.ok(u.horizonFade.value < fade);
    sky.configure(getStage('pine'), sun, ambient);
    assert.equal(u.horizonFade.value, fade);
    assert.ok(u.rangeParallax.value > 0);
  } finally { disposeObject(sky); }
});

test('mountain pass valleys match the selected landscape and stay off other routes', () => {
  const names = new Set<string>();
  for (const stage of stages) {
    for (const setting of ['auto', 'original', 'fields', 'mountains', 'prairie', 'desert', 'wasteland'] as const) {
      const name = valleyFor(landscapeStage(stage, setting));
      if (stage.downhill || stage.mountainPass) {
        assert.ok(name, stage.id);
        names.add(name);
        if (setting === 'desert' || setting === 'wasteland') assert.equal(name, 'valley-rock');
      } else assert.equal(name, undefined);
    }
  }
  assert.equal(valleyFor(getStage('akina')), 'valley-amber');
  assert.equal(valleyFor(getStage('akagi')), 'valley-pine');
  assert.equal(valleyFor(getStage('myogi')), 'valley-pine');
  assert.equal(valleyFor(getStage('usui')), 'valley-pine');
  assert.equal(valleyFor(getStage('maple-descent')), 'valley-amber');
  assert.equal(valleyFor(getStage('sunset-descent')), 'valley-gold');
  assert.equal(valleyFor(getStage('ridge-descent')), 'valley-pine');
  for (const name of names) {
    const image = readFileSync(new URL('../public/scenery/' + name + '.webp', import.meta.url));
    assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X', name);
    assert.ok(image[20] & 0x10, name + ' has alpha');
    assert.equal(image.readUIntLE(24, 3) + 1, 4096);
    assert.equal(image.readUIntLE(27, 3) + 1, 256);
  }
});

test('late or missing valleys cannot hide the peaks or leak into another mode', () => {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  const requests = new Map<string, { finish(): void; fail(): void }>();
  let releases = 0;
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done, _progress, error) => {
      const texture = new THREE.Texture();
      if (url.includes('valley-')) texture.addEventListener('dispose', () => releases++);
      requests.set(url.split('/').pop()!, { finish: () => done?.(texture), fail: () => error?.(new Error(url)) });
      return texture;
    };
    const stage = getStage('ridge-descent');
    sky.configure(stage, sun, ambient);
    requests.get('mountains.webp')!.finish();
    assert.ok(u.clearPass.value > 0);
    assert.equal(u.hasValley.value, false);
    assert.equal(sky.children[0].visible, false);
    const late = requests.get('valley-pine.webp')!;
    sky.configure(landscapeStage(stage, 'fields'), sun, ambient);
    requests.get('fields.webp')!.finish();
    late.finish();
    assert.equal(u.valley.value, null);
    requests.get('valley-gold.webp')!.fail();
    assert.equal(u.hasPanorama.value, true);
    assert.equal(u.hasValley.value, false);
    assert.equal(releases, 2);
    sky.configure(stage, sun, ambient, { rain: true, night: false });
    requests.get('valley-pine.webp')!.finish();
    requests.get('mountains.webp')!.finish();
    assert.equal(u.clearPass.value, 0);
    assert.equal(u.valley.value.wrapS, THREE.RepeatWrapping);
    assert.ok(u.hasValley.value);
    sky.configure(landscapeStage(getStage('pine'), 'mountains'), sun, ambient);
    assert.ok(u.hasPanorama.value);
    assert.equal(u.valley.value, null);
    assert.equal(u.hasValley.value, false);
    assert.equal(releases, 3);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    globalThis.Image = original;
    disposeObject(sky);
  }
});

test('each outdoor horizon surrounds the camera, fits inside the sky and survives indoor transitions', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const ridges = sky.children[0] as THREE.Mesh;
  const ray = new THREE.Raycaster();
  const surfaces = new Set<number>();
  const texture = sky.material.uniforms.weather.value as THREE.DataTexture;
  let disposals = 0, releases = 0;
  texture.addEventListener('dispose', () => releases++);
  try {
    for (const stage of stages) {
      sky.configure(stage, sun, ambient);
      assert.equal(sky.visible, !stage.venue);
      if (stage.venue) {
        assert.equal(sun.color.getHex(), new THREE.Color(stage.venue.light).getHex());
        continue;
      }
      const u = sky.material.uniforms;
      assert.equal(u.weather.value, texture);
      assert.equal(u.aurora.value, stage.id === 'aurora-ring');
      assert.ok(u.sunDirection.value.distanceTo(sun.position.clone().normalize()) < 1e-6);
      const geo = ridges.geometry;
      geo.addEventListener('dispose', () => disposals++);
      const vertices = geo.getAttribute('position');
      surfaces.add(vertices.getY(3));
      assert.ok(geo.index!.count / 3 < 10000);
      for (let i = 0; i < vertices.count; i++) {
        assert.ok(Math.hypot(vertices.getX(i), vertices.getY(i), vertices.getZ(i)) < sky.geometry.parameters.radius);
      }
      for (let i = 0; i < 8; i++) {
        const angle = (i + 0.1) * Math.PI / 4;
        ray.ray.direction.set(Math.sin(angle), 0.003, Math.cos(angle)).normalize();
        assert.equal(ray.intersectObject(ridges).length, 3, stage.id);
      }
    }
    assert.equal(surfaces.size, stages.filter(stage => !stage.venue).length);
    assert.equal(disposals, surfaces.size - 1);
    assert.equal(releases, 0);
  } finally { disposeObject(sky); }
  assert.equal(disposals, surfaces.size);
  assert.equal(releases, 1);
});

test('returning to a map restores its landscape and lighting, with shared time and quality controls', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const uniforms = sky.material.uniforms;
  const ridge = sky.children[0] as THREE.Mesh;
  try {
    sky.configure(getStage('alpine'), sun, ambient);
    const colors = ridge.geometry.getAttribute('color').array.slice();
    sky.configure(getStage('dome'), sun, ambient);
    sky.configure(getStage('alpine'), sun, ambient);
    assert.deepEqual(ridge.geometry.getAttribute('color').array, colors);
    assert.equal(uniforms.valleyMist.value, 0);
    sky.configure(getStage('ridge-descent'), sun, ambient);
    const clear = uniforms.valleyMist.value;
    sky.configure(getStage('ridge-descent'), sun, ambient, { night: false, rain: true });
    assert.ok(clear > 0 && uniforms.valleyMist.value > clear);
    for (const name of ['water', 'landscape', 'foliage', 'road-cut', 'pass-stone']) {
      const material = new THREE.MeshStandardMaterial({ name });
      sky.bindSurface(material);
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.match(shader.vertexShader, name === 'foliage' ? /float gust/ : /landscapePosition =/);
      if (name !== 'foliage') assert.match(shader.fragmentShader, name === 'water' ? /float sparkle/ : /float patchTint/);
      if (name === 'road-cut') {
        assert.match(shader.vertexShader, /bedrock = uv.x/);
        assert.match(shader.fragmentShader, /amount \* crack/);
      }
      assert.equal(shader.uniforms.valleyMist, uniforms.valleyMist);
      assert.match(shader.fragmentShader, /cameraPosition.y - /);
      assert.equal(shader.uniforms.clockTime, uniforms.clockTime);
      assert.equal(shader.uniforms.lightweight, uniforms.lightweight);
      material.dispose();
    }
    sky.update(32, false); assert.equal(uniforms.clockTime.value, 32);
    sky.update(0, true); assert.equal(uniforms.clockTime.value, 0); assert.equal(uniforms.lightweight.value, true);
  } finally { disposeObject(sky); }
});

test('bank, hillside and terrain share a single detail map, including a late load', () => {
  const original = globalThis.Image;
  const loader = THREE.TextureLoader.prototype.load;
  const sky = new ScenicSky();
  const tile = new THREE.Texture();
  let loads = 0, disposals = 0;
  let finish: () => void = () => assert.fail('texture was not requested');
  tile.addEventListener('dispose', () => disposals++);
  const surfaces = ['landscape', 'road-cut', 'bedrock'].map(name => new THREE.MeshStandardMaterial({ name }));
  surfaces[0].userData.terrainDetail = true;
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      loads++;
      assert.match(url, /scenery\/ground.png$/);
      finish = () => done?.(tile);
      return tile;
    };
    sky.bindSurfaces(surfaces);
    const shaders = surfaces.map(material => {
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.equal(shader.uniforms.groundTile.value, tile);
      assert.equal(shader.uniforms.detailReady.value, false);
      assert.match(shader.fragmentShader, /if \(!lightweight\)[\s\S]*if \(detailReady\)/);
      assert.match(shader.vertexShader, /groundAxis =/);
      if (material.name === 'bedrock') assert.match(shader.vertexShader, /modelMatrix \* instanceMatrix/);
      return shader;
    });
    assert.equal(loads, 1);
    finish();
    assert.ok(shaders.every(shader => shader.uniforms.detailReady.value));
    assert.equal(tile.wrapS, THREE.RepeatWrapping);
    assert.equal(tile.wrapT, THREE.RepeatWrapping);
    assert.ok(sky.needsPaint);
    sky.bindSurfaces([surfaces[1]]);
    assert.equal(loads, 1);
    assert.equal(disposals, 0);
    sky.bindSurfaces([]);
    assert.equal(disposals, 1);
    finish();
    assert.ok(shaders.every(shader => !shader.uniforms.detailReady.value));
  } finally {
    THREE.TextureLoader.prototype.load = loader;
    globalThis.Image = original;
    surfaces.forEach(m => m.dispose());
    disposeObject(sky);
  }
  assert.equal(disposals, 1);
});

test('spruce crowns and distant forest share a single needle atlas without changing plain foliage', () => {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const sky = new ScenicSky(), atlas = new THREE.Texture();
  let requests = 0, releases = 0;
  let finish: () => void = () => assert.fail('no atlas request');
  const surfaces = [new THREE.MeshStandardMaterial(), new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial()];
  atlas.addEventListener('dispose', () => releases++);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      requests++;
      assert.match(url, /scenery\/conifers.png$/);
      finish = () => done?.(atlas);
      return atlas;
    };
    const shaders = surfaces.map((material, i) => {
      material.name = 'foliage';
      material.userData.conifers = i < 2;
      sky.bindSurface(material);
      const base = i ? THREE.ShaderLib.lambert : THREE.ShaderLib.standard;
      const shader = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      return shader;
    });
    assert.equal(requests, 1);
    assert.notEqual(surfaces[1].customProgramCacheKey(), surfaces[2].customProgramCacheKey());
    assert.doesNotMatch(shaders[2].fragmentShader, /needleAtlas/);
    assert.equal(shaders[0].uniforms.needlesReady.value, false);
    finish();
    for (const shader of shaders.slice(0, 2)) {
      assert.match(shader.vertexShader, /needleUV = uv/);
      assert.match(shader.fragmentShader, /texture2D\(needleAtlas, needleUV\)/);
      assert.equal(shader.uniforms.needleAtlas.value, atlas);
      assert.equal(shader.uniforms.needlesReady.value, true);
    }
    assert.equal(atlas.colorSpace, THREE.SRGBColorSpace);
    assert.ok(sky.needsPaint);
  } finally {
    globalThis.Image = original;
    THREE.TextureLoader.prototype.load = load;
    surfaces.forEach(m => m.dispose());
    disposeObject(sky);
  }
  assert.equal(releases, 1);
});

test('two-tier cascade loads one repeating flow texture and shares the sky clock with its spray', () => {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const sky = new ScenicSky(), tile = new THREE.Texture();
  const materials = [false, true].map(spray => {
    const mat = new THREE.MeshLambertMaterial({ name: 'water' });
    mat.userData = { creek: true, cascade: true, spray };
    return mat;
  });
  let loads = 0, releases = 0;
  let finish: () => void = () => assert.fail('missing flow texture');
  tile.addEventListener('dispose', () => releases++);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      assert.match(url, /scenery\/cascade.png$/);
      loads++;
      finish = () => done?.(tile);
      return tile;
    };
    const [water, mist] = materials.map(mat => {
      sky.bindSurface(mat);
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      return shader;
    });
    assert.equal(loads, 1);
    assert.equal(water.uniforms.clockTime, mist.uniforms.clockTime);
    assert.notEqual(materials[0].customProgramCacheKey(), materials[1].customProgramCacheKey());
    assert.match(mist.vertexShader, /attribute float sprayOpacity/);
    assert.match(water.fragmentShader, /texture2D\(flowMap, sprayUV\)/);
    finish();
    assert.equal(water.uniforms.flowMap.value, tile);
    assert.equal(tile.wrapT, THREE.RepeatWrapping);
    assert.equal(tile.wrapS, THREE.RepeatWrapping);
  } finally {
    globalThis.Image = original;
    THREE.TextureLoader.prototype.load = load;
    materials.forEach(m => m.dispose());
    disposeObject(sky);
  }
  assert.equal(releases, 1);
});
