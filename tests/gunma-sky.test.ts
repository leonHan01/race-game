import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { projection } from '../src/render/gunma-air.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';

const passes = ['akina', 'akagi', 'myogi', 'usui'] as const;

test('each DEM layer has alpha, matches its angular projection and fits the download budget', () => {
  let bytes = 0;
  const files: Buffer[] = [];
  for (const id of passes) for (const layer of ['far', 'near'] as const) {
    const file = new URL(`../public/scenery/gunma/${id}-${layer}.webp`, import.meta.url);
    const data = readFileSync(file);
    assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X');
    assert.ok(data[20] & 0x10);
    assert.equal(data.readUIntLE(24, 3) + 1, projection.width);
    assert.equal(data.readUIntLE(27, 3) + 1, projection[layer].rows);
    bytes += data.length;
    assert.ok(!files.some(file => file.equals(data)));
    files.push(data);
  }
  assert.ok(bytes < 2 * 1024 * 1024);
});

test('switching passes discards late images, reuses both layers at night and releases them on exit', () => {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  const pending = new Map<string, () => void>();
  let loads = 0, releases = 0;
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      const texture = new THREE.Texture();
      loads++;
      texture.addEventListener('dispose', () => releases++);
      pending.set(url, () => done?.(texture));
      return texture;
    };
    let late: (() => void) | undefined;
    for (const id of passes) {
      const stage = getStage(id);
      sky.configure(stage, sun, ambient);
      assert.equal(loads - releases, 2);
      assert.ok(u.gunmaRange.value);
      late?.();
      assert.equal(u.hasValley.value, false);
      pending.get(`/scenery/gunma/${id}-far.webp`)!();
      assert.equal(u.hasPanorama.value, true);
      late = pending.get(`/scenery/gunma/${id}-near.webp`)!;
      assert.ok(late);
      sky.configure(stage, sun, ambient, { night: true, rain: false });
      assert.ok(u.gunmaRange.value && u.hasPanorama.value);
      assert.equal(u.panorama.value.wrapS, THREE.RepeatWrapping);
    }
    late!();
    assert.equal(u.valley.value.colorSpace, THREE.SRGBColorSpace);
    assert.equal(loads, 8);
    sky.configure(getStage('hangar'), sun, ambient);
    assert.equal(releases, loads);
    assert.ok(!u.gunmaRange.value && !u.hasValley.value && !u.hasPanorama.value);
  } finally {
    globalThis.Image = original;
    THREE.TextureLoader.prototype.load = load;
    disposeObject(sky);
  }
});

test('sunward cloud projection matches ground shadows and the daylight haze resets between modes', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const u = sky.material.uniforms, ground = new THREE.MeshLambertMaterial({ name: 'landscape' });
  const skies = new Set<string>(), extinction = new Map<string, number>();
  try {
    sky.bindSurface(ground);
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    ground.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.equal(shader.uniforms.airSun, u.sunDirection);
    assert.equal(shader.uniforms.passAir, u.passAir);
    assert.equal(shader.uniforms.cloudLight, u.cloudLight);
    assert.equal(shader.uniforms.cloudScale, sky.cloudLight.scale);
    for (const id of passes) {
      const stage = getStage(id);
      const palette = sky.configure(landscapeStage(stage, 'auto'), sun, ambient);
      assert.equal(palette.fog, '#' + u.haze.value.getHexString());
      skies.add(palette.sky);
      extinction.set(id, u.passAir.value.x);
      const t = 31, ray = u.sunDirection.value;
      sky.update(t, false);
      const light = sky.cloudLight.value;
      assert.ok(light.z > 0);
      for (const [axis, offset, coord] of [['x','x',-178], ['z','y',1403]] as const) {
        const cloud = coord / 4096 + ray[axis] * .19 / (.16 + ray.y)
          + u.phase.value - u.routeWind.value[offset] * t * .002;
        assert.ok(Math.abs(cloud - (coord / 1024 * sky.cloudLight.scale.value + light[offset])) < 1e-6);
      }
      sky.update(t, true);
      assert.equal(light.z, 0);
      for (const weather of [{ night: false, rain: true }, { night: true, rain: false }]) {
        sky.configure(stage, sun, ambient, weather);
        sky.update(t, false);
        assert.ok(u.gunmaRange.value && !u.passAir.value.x && !light.z);
      }
      sky.configure(landscapeStage(stage, 'fields'), sun, ambient);
      assert.ok(!u.gunmaRange.value && !u.passAir.value.x);
      assert.equal(sky.cloudLight.scale.value, 1);
    }
    assert.equal(skies.size, 4);
    assert.ok(extinction.get('usui')! > extinction.get('akina')!);
    assert.ok(extinction.get('akagi')! > extinction.get('myogi')!);
  } finally { ground.dispose(); disposeObject(sky); }
});
