import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { buildPavement } from '../src/render/pavement.ts';
import { roadShade } from '../src/render/road-shade.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { usuiValley } from '../src/render/usui-scenery.ts';

type Surface = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
function shaderFor(material: Surface) {
  const base = material instanceof THREE.MeshStandardMaterial ? THREE.ShaderLib.standard : THREE.ShaderLib.lambert;
  const shader = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

// No DOM, renderer, or network. Complete texture requests on either side of a map change.
function withTextures(run: (requests: Map<string, { map: THREE.Texture; finish: () => void }>) => void) {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const requests = new Map<string, { map: THREE.Texture; finish: () => void }>();
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      const map = new THREE.Texture();
      const name = url.split('/').at(-1)!;
      assert.ok(!requests.has(name), 'duplicate tile ' + name);
      requests.set(name, { map, finish: () => done?.(map) });
      return map;
    };
    run(requests);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    globalThis.Image = original;
  }
}

test('Gunma scans are local 1K WebP tiles under 2 MiB together', () => {
  let bytes = 0;
  for (const name of ['asphalt_02_diff','mossy_rock_diff','forest_floor_diff','brick_wall_09_diff','brick_wall_09_nor_gl']) {
    const data = readFileSync(new URL('../public/scenery/gunma/' + name + '.webp', import.meta.url));
    assert.equal(data.toString('ascii',8,16), 'WEBPVP8 ');
    assert.equal(data.readUInt16LE(26) & 0x3fff, 1024);
    assert.equal(data.readUInt16LE(28) & 0x3fff, 1024);
    bytes += data.length;
  }
  assert.ok(bytes < 2 * 1024 * 1024);
});

test('Akina scatters leaves inside the shoulders, clear of grates, bridges and tunnel portals', () => {
  const stage = getStage('akina'), track = new Track(stage), sites = passSites(track);
  const root = new THREE.Group(), custom = new THREE.Group();
  try {
    buildPavement(root, track, sites, roadShade(track,sites));
    buildPavement(custom, track, sites, roadShade(track,sites), landscapeStage(stage,'desert'));
    const fittings = (group: THREE.Group) => (group.getObjectByName('pass-fittings') as THREE.Mesh).geometry;
    const first = fittings(custom).attributes.uv.count;
    const { uv, position } = fittings(root).attributes;
    assert.ok(uv.count > first && uv.count < first + 70000);
    let finish = false;
    for (let i = first; i < uv.count; i++) {
      const lane = Math.abs(uv.getX(i) * 5), d = uv.getY(i) * 5;
      assert.ok(lane > track.roadWidth / 2 && lane < track.shoulderEdge);
      assert.ok(Math.abs(d - sites.tunnel) > 42 && Math.abs(d - sites.bridge) > 25);
      assert.ok(Number.isFinite(position.getY(i)));
      if (d > track.length - 100) finish = true;
    }
    assert.ok(finish);
    const verge = (group: THREE.Group) => (group.getObjectByName('pass-shoulders') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
    assert.ok(shaderFor(verge(root)).uniforms.passScan);
    assert.ok(!shaderFor(verge(custom)).uniforms.passScan);
    assert.notEqual(verge(root).customProgramCacheKey(),verge(custom).customProgramCacheKey());
  } finally { disposeObject(root); disposeObject(custom); }
});

test('cut banks and pillars share the mineral scan, including late readiness and disposal', () => {
  const sky = new ScenicSky();
  const surfaces = ['road-cut','bedrock'].map(name => new THREE.MeshStandardMaterial({ name }));
  for (const m of surfaces) m.userData.mossyStone = true;
  try {
    withTextures(requests => {
      sky.bindSurfaces(surfaces);
      const scan = requests.get('mossy_rock_diff.webp')!;
      const shaders = surfaces.map(shaderFor);
      for (const shader of shaders) {
        assert.equal(shader.uniforms.stoneScan.value, scan.map);
        assert.equal(shader.uniforms.stoneReady.value, false);
        assert.match(shader.fragmentShader, /if \(!lightweight\)[\s\S]*if \(stoneReady\)/);
      }
      scan.finish();
      assert.ok(shaders.every(shader => shader.uniforms.stoneReady.value));
      let disposed = 0;
      scan.map.addEventListener('dispose', () => disposed++);
      sky.bindSurfaces([]);
      assert.equal(disposed,1);
    });
  } finally { disposeObject(sky); surfaces.forEach(m => m.dispose()); }
});

test('Usui water shares the sky clock and bridge profile, with late normal maps discarded', () => {
  const sky = new ScenicSky(), root = new THREE.Group();
  const track = new Track(getStage('usui'));
  const elevation = track.elevation(track.length);
  try {
    withTextures(requests => {
      usuiValley(track).build(root, () => elevation);
      const bridge = root.getObjectByName('usui-megane-bridge') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
      const water = root.getObjectByName('usui-lake') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
      const albedo = requests.get('brick_wall_09_diff.webp')!, normal = requests.get('brick_wall_09_nor_gl.webp')!;
      assert.equal(bridge.material.map,null);
      albedo.finish();
      assert.equal(bridge.material.map,albedo.map);
      assert.equal(albedo.map.colorSpace,THREE.SRGBColorSpace);
      assert.equal(normal.map.colorSpace,THREE.NoColorSpace);
      sky.bindSurface(water.material);
      const shader = shaderFor(water.material);
      assert.equal(shader.uniforms.clockTime, sky.material.uniforms.clockTime);
      assert.ok(Math.abs(shader.uniforms.bridgeDeck.value.z - 8.24) < .001);
      assert.equal(shader.uniforms.bridgeOffset.value, root.getObjectByName('usui-hohoemi-bridge')!.position.z - water.position.z);
      assert.match(shader.fragmentShader, /if \(!lightweight && abs\(eye.z\)/);
      let releases = 0;
      normal.map.addEventListener('dispose', () => releases++);
      disposeObject(root);
      root.clear();
      normal.finish();
      assert.equal(releases,1);
      assert.equal(bridge.material.normalMap,null);
    });
  } finally { disposeObject(root); disposeObject(sky); }
});

test('the four daylight profiles reset on rainy, night and custom landscape selections', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  try {
    const direct = new Set<number>();
    for (const id of ['akina','akagi','myogi','usui']) {
      const stage = getStage(id);
      sky.configure(stage,sun,ambient);
      direct.add(sun.intensity);
      sky.configure(stage,sun,ambient,{ rain: true, night: false });
      assert.equal(sky.material.uniforms.clearPass.value, 0);
      sky.configure(stage,sun,ambient,{ rain: false, night: true });
      assert.ok(sun.intensity < 1);
      sky.configure(landscapeStage(stage,'fields'),sun,ambient);
      assert.equal(sun.intensity, 4.45);
    }
    assert.equal(direct.size,4);
  } finally { disposeObject(sky); }
});
